#!/usr/bin/env node
// Discord server admin helper for the Four Corners server (no dependencies).
//
//   node tools/discord.mjs guilds                     servers the bot is in
//   node tools/discord.mjs overview                   roles + categories/channels with permission overwrites
//   node tools/discord.mjs roles                      roles, top to bottom, with their permissions
//   node tools/discord.mjs channels                   categories and channels (no overwrites)
//   node tools/discord.mjs members                    members and their roles
//   node tools/discord.mjs bits <NAME,NAME,...>       permission names -> bitfield string
//   node tools/discord.mjs decode <bitfield>          bitfield -> permission names
//   node tools/discord.mjs call <METHOD> <path> [json] [--reason "..."]
//                                                     raw API call under /api/v10 ("{guild}" in path = server id)
//   node tools/discord.mjs export <channelId...> [--anon]
//                                                     messages as text, oldest first (a forum: every post);
//                                                     --anon shows players as "Member 1"... (only @Dev and bots by name)
//   node tools/discord.mjs add-game "<Name>" <emoji> [--apply]
//                                                     a chat channel in 🎮 Games, a channel in 🦖 Testers,
//                                                     the role "<Name> Tester" that opens it,
//                                                     and a game tag in #🐛bugs-and-ideas (dry run without --apply)
//   node tools/discord.mjs retire-game "<Name>" <emoji> [--apply]
//                                                     moves both channels to the hidden 🗄️Archive category
//
// Layout (since 2026-12): 🎮 Games is open to everyone. In 🦖 Testers each channel is for its
// game's "<Game> Tester" role (given by hand), @Mod and @Honeypot. @Playtest Pings only pings.
// Run add-game when a game first goes to testers (release checklist, Part 0).
//
// Changes go through `call`, e.g.
//   node tools/discord.mjs call POST /guilds/{guild}/roles '{"name":"Playtester","permissions":"0"}'
//   node tools/discord.mjs call PUT /channels/<id>/permissions/<roleId> '{"type":0,"allow":"1024","deny":"0"}'
//
// Token: DISCORD_BOT_TOKEN. Never commit it. In Claude cloud sessions the proxy
// injects it for discord.com, so the placeholder below is overwritten.
// Server: DISCORD_GUILD_ID, or the only server the bot is in.

const API = 'https://discord.com/api/v10';
const TOKEN = process.env.DISCORD_BOT_TOKEN || 'proxy-injected';

export const PERMS = [
	'CREATE_INSTANT_INVITE', 'KICK_MEMBERS', 'BAN_MEMBERS', 'ADMINISTRATOR', 'MANAGE_CHANNELS',
	'MANAGE_GUILD', 'ADD_REACTIONS', 'VIEW_AUDIT_LOG', 'PRIORITY_SPEAKER', 'STREAM',
	'VIEW_CHANNEL', 'SEND_MESSAGES', 'SEND_TTS_MESSAGES', 'MANAGE_MESSAGES', 'EMBED_LINKS',
	'ATTACH_FILES', 'READ_MESSAGE_HISTORY', 'MENTION_EVERYONE', 'USE_EXTERNAL_EMOJIS', 'VIEW_GUILD_INSIGHTS',
	'CONNECT', 'SPEAK', 'MUTE_MEMBERS', 'DEAFEN_MEMBERS', 'MOVE_MEMBERS',
	'USE_VAD', 'CHANGE_NICKNAME', 'MANAGE_NICKNAMES', 'MANAGE_ROLES', 'MANAGE_WEBHOOKS',
	'MANAGE_GUILD_EXPRESSIONS', 'USE_APPLICATION_COMMANDS', 'REQUEST_TO_SPEAK', 'MANAGE_EVENTS', 'MANAGE_THREADS',
	'CREATE_PUBLIC_THREADS', 'CREATE_PRIVATE_THREADS', 'USE_EXTERNAL_STICKERS', 'SEND_MESSAGES_IN_THREADS', 'USE_EMBEDDED_ACTIVITIES',
	'MODERATE_MEMBERS', 'VIEW_CREATOR_MONETIZATION_ANALYTICS', 'USE_SOUNDBOARD', 'CREATE_GUILD_EXPRESSIONS', 'CREATE_EVENTS',
	'USE_EXTERNAL_SOUNDS', 'SEND_VOICE_MESSAGES', null, null, 'SEND_POLLS',
	'USE_EXTERNAL_APPS', 'PIN_MESSAGES', 'BYPASS_SLOWMODE',
];

const CHANNEL_TYPES = { 0: 'text', 2: 'voice', 4: 'category', 5: 'announcement', 13: 'stage', 15: 'forum', 16: 'media' };

export function bits(names) {
	let v = 0n;
	for (const n of names) {
		const i = PERMS.indexOf(n.trim().toUpperCase());
		if (i < 0) throw new Error(`unknown permission: ${n}`);
		v |= 1n << BigInt(i);
	}
	return v.toString();
}

export function decode(field) {
	const v = BigInt(field || 0);
	return PERMS.filter((n, i) => n && (v >> BigInt(i)) & 1n);
}

export async function api(method, path, body, reason) {
	for (;;) {
		const headers = { Authorization: `Bot ${TOKEN}` };
		if (body !== undefined) headers['Content-Type'] = 'application/json';
		if (reason) headers['X-Audit-Log-Reason'] = encodeURIComponent(reason);
		const res = await fetch(API + path, {
			method,
			headers,
			body: body === undefined ? undefined : JSON.stringify(body),
		});
		if (res.status === 429) {
			const { retry_after = 1 } = await res.json().catch(() => ({}));
			await new Promise((r) => setTimeout(r, retry_after * 1000 + 100));
			continue;
		}
		const text = await res.text();
		const data = text ? JSON.parse(text) : null;
		if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
		return data;
	}
}

let guildId = process.env.DISCORD_GUILD_ID;
export async function guild() {
	if (guildId) return guildId;
	const gs = await api('GET', '/users/@me/guilds');
	if (gs.length !== 1) throw new Error(`bot is in ${gs.length} servers; set DISCORD_GUILD_ID`);
	return (guildId = gs[0].id);
}

export async function getRoles() {
	const roles = await api('GET', `/guilds/${await guild()}/roles`);
	return roles.sort((a, b) => b.position - a.position);
}

export async function getChannels() {
	return api('GET', `/guilds/${await guild()}/channels`);
}

// Categories in order, each with its children; uncategorized channels first.
function tree(channels) {
	const byPos = (a, b) => a.position - b.position || (a.id < b.id ? -1 : 1);
	const cats = channels.filter((c) => c.type === 4).sort(byPos);
	const kids = (pid) => channels.filter((c) => c.type !== 4 && (c.parent_id || null) === pid).sort(byPos);
	return [{ name: '(no category)', id: null, children: kids(null) }, ...cats.map((c) => ({ ...c, children: kids(c.id) }))];
}

function fmtOverwrites(ch, roleName, indent) {
	const out = [];
	for (const o of ch.permission_overwrites || []) {
		const who = o.type === 0 ? `@${roleName(o.id)}` : `member ${o.id}`;
		const allow = decode(o.allow), deny = decode(o.deny);
		const parts = [];
		if (allow.length) parts.push(`allow ${allow.join(', ')}`);
		if (deny.length) parts.push(`deny ${deny.join(', ')}`);
		out.push(`${indent}${who}: ${parts.join(' | ') || '(none)'}`);
	}
	return out;
}

async function printChannels(withOverwrites) {
	const [roles, channels] = await Promise.all([getRoles(), getChannels()]);
	const names = Object.fromEntries(roles.map((r) => [r.id, r.name]));
	const roleName = (id) => names[id] ?? id;
	for (const cat of tree(channels)) {
		if (cat.id === null && !cat.children.length) continue;
		console.log(`\n[${cat.name}]${cat.id ? `  ${cat.id}` : ''}`);
		if (withOverwrites && cat.id) fmtOverwrites(cat, roleName, '    ').forEach((l) => console.log(l));
		for (const ch of cat.children) {
			const synced = cat.id && JSON.stringify(sortOw(ch.permission_overwrites)) === JSON.stringify(sortOw(cat.permission_overwrites));
			console.log(`  ${CHANNEL_TYPES[ch.type] ?? `type${ch.type}`} #${ch.name}  ${ch.id}${withOverwrites && synced ? '  (synced)' : ''}`);
			if (withOverwrites && !synced) fmtOverwrites(ch, roleName, '      ').forEach((l) => console.log(l));
		}
	}
}

const sortOw = (ows = []) => [...ows].map(({ id, type, allow, deny }) => ({ id, type, allow, deny })).sort((a, b) => (a.id < b.id ? -1 : 1));

async function printRoles() {
	for (const r of await getRoles()) {
		const flags = [r.managed && 'managed/bot', r.hoist && 'hoisted', r.mentionable && 'mentionable'].filter(Boolean);
		const color = r.color ? ` #${r.color.toString(16).padStart(6, '0')}` : '';
		console.log(`${String(r.position).padStart(3)}  @${r.name}  ${r.id}${color}${flags.length ? `  (${flags.join(', ')})` : ''}`);
		const p = decode(r.permissions);
		console.log(`       ${p.includes('ADMINISTRATOR') ? 'ADMINISTRATOR' : p.join(', ') || '(no permissions)'}`);
	}
}

async function printMembers() {
	const roles = Object.fromEntries((await getRoles()).map((r) => [r.id, r.name]));
	let after = '0';
	for (;;) {
		const page = await api('GET', `/guilds/${await guild()}/members?limit=1000&after=${after}`);
		for (const m of page) {
			const name = m.nick || m.user.global_name || m.user.username;
			console.log(`${name} (${m.user.username}${m.user.bot ? ', bot' : ''})  ${m.user.id}  ${m.roles.map((id) => '@' + (roles[id] ?? id)).join(' ') || '-'}`);
		}
		if (page.length < 1000) break;
		after = page[page.length - 1].user.id;
	}
}

// --- Messages export ----------------------------------------------------------

async function messages(channelId) {
	const all = [];
	let before = '';
	for (;;) {
		const page = await api('GET', `/channels/${channelId}/messages?limit=100${before && `&before=${before}`}`);
		all.push(...page);
		if (page.length < 100) break;
		before = page[page.length - 1].id;
	}
	return all.reverse();
}

// With --anon, members who are not @Dev and not bots show as "Member 1", "Member 2"...
// (studio rule: no players' real names in our own exports).
const anon = { on: false, keep: new Set(), names: new Map() };
function author(u) {
	const name = u.global_name || u.username;
	if (!anon.on || u.bot || anon.keep.has(u.id)) return name;
	if (!anon.names.has(u.id)) anon.names.set(u.id, `Member ${anon.names.size + 1}`);
	return anon.names.get(u.id);
}

async function startAnon() {
	const dev = (await getRoles()).find((r) => r.name === 'Dev');
	let after = '0';
	for (;;) {
		const page = await api('GET', `/guilds/${await guild()}/members?limit=1000&after=${after}`);
		for (const m of page) if (dev && m.roles.includes(dev.id)) anon.keep.add(m.user.id);
		if (page.length < 1000) break;
		after = page[page.length - 1].user.id;
	}
	anon.on = true;
}

function fmtMessage(m) {
	const when = m.timestamp.slice(0, 16).replace('T', ' ');
	const who = author(m.author);
	const extra = [
		...(m.attachments || []).map((a) => `[file: ${a.filename}]`),
		m.embeds?.length ? `[${m.embeds.length} embed(s)]` : '',
	].filter(Boolean).join(' ');
	return `[${when}] ${who}: ${m.content}${extra ? ' ' + extra : ''}`;
}

// Every post in a forum: the open ones and the archived ones.
async function forumThreads(forum) {
	const active = (await api('GET', `/guilds/${await guild()}/threads/active`)).threads.filter((t) => t.parent_id === forum.id);
	const archived = [];
	let before = '';
	for (;;) {
		const page = await api('GET', `/channels/${forum.id}/threads/archived/public?limit=100${before && `&before=${encodeURIComponent(before)}`}`);
		archived.push(...page.threads);
		if (!page.has_more || !page.threads.length) break;
		before = page.threads[page.threads.length - 1].thread_metadata.archive_timestamp;
	}
	const seen = new Set();
	return [...active, ...archived].filter((t) => !seen.has(t.id) && seen.add(t.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
}

export async function exportChannel(channelId) {
	const ch = await api('GET', `/channels/${channelId}`);
	const out = [`# #${ch.name} (${CHANNEL_TYPES[ch.type] ?? ch.type}, ${ch.id})`];
	if (ch.type === 15 || ch.type === 16) {
		const tagName = Object.fromEntries((ch.available_tags || []).map((t) => [t.id, t.name]));
		for (const t of await forumThreads(ch)) {
			const tags = (t.applied_tags || []).map((id) => tagName[id] ?? id);
			const state = t.thread_metadata?.locked ? 'locked' : t.thread_metadata?.archived ? 'closed' : 'open';
			out.push('', `## ${t.name}  (${state}${tags.length ? `; tags: ${tags.join(', ')}` : ''})`);
			for (const m of await messages(t.id)) out.push(fmtMessage(m));
		}
	} else {
		for (const m of await messages(ch.id)) out.push(fmtMessage(m));
	}
	return out.join('\n');
}

// --- Game channels ------------------------------------------------------------

export const LAYOUT = {
	games: '🎮 Games', testers: '🦖 Testers', archive: '🗄️Archive',
	forum: '🐛bugs-and-ideas', pingRole: 'Playtest Pings', modRole: 'Mod', honeypotRole: 'Honeypot',
};

export const slug = (name) => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const gameChannelName = (name, emoji) => `${emoji}${slug(name)}`;
export const testerChannelName = (name, emoji) => `${emoji}${slug(name)}-testers`;
export const testerRoleName = (name) => `${name} Tester`;

const cat = (channels, name) => channels.find((c) => c.type === 4 && c.name === name);
const inCat = (channels, parent, name) => parent && channels.find((c) => c.parent_id === parent.id && c.name === name);
const ow = (o) => ({ id: o.id, type: o.type, allow: o.allow, deny: o.deny });

// Steps print as bullets; `do` runs only with --apply and looks the server up again first.
export async function runSteps(steps, apply) {
	if (!steps.length) return console.log('Nothing to do.');
	for (const s of steps) {
		console.log(`- ${s.desc}`);
		if (apply) await s.do();
	}
	console.log(apply ? '\nDone.' : '\nDry run: nothing changed. Add --apply to make these changes.');
}

async function needCat(name) {
	const c = cat(await getChannels(), name);
	if (!c) throw new Error(`category "${name}" is missing`);
	return c;
}

export async function addGameSteps(name, emoji, channels = null, roles = null) {
	channels ??= await getChannels();
	roles ??= await getRoles();
	const steps = [];
	const g = await guild();
	const chat = gameChannelName(name, emoji), test = testerChannelName(name, emoji);
	if (!inCat(channels, cat(channels, LAYOUT.games), chat)) steps.push({
		desc: `Create text channel #${chat} in ${LAYOUT.games} (open to everyone)`,
		do: async () => {
			const parent = await needCat(LAYOUT.games);
			await api('POST', `/guilds/${g}/channels`, {
				name: chat, type: 0, parent_id: parent.id, topic: `Chat about ${name}. Bugs and ideas go in #${LAYOUT.forum}.`,
				permission_overwrites: (parent.permission_overwrites || []).map(ow),
			}, `add-game ${name}`);
		},
	});
	const roleName = testerRoleName(name);
	if (!roles.some((r) => r.name === roleName)) steps.push({
		desc: `Create the role @${roleName} (no permissions; give it by hand to ${name} testers)`,
		do: () => api('POST', `/guilds/${g}/roles`, { name: roleName, permissions: '0' }, `add-game ${name}`),
	});
	if (!inCat(channels, cat(channels, LAYOUT.testers), test)) steps.push({
		desc: `Create text channel #${test} in ${LAYOUT.testers} (@${roleName}, @${LAYOUT.modRole} and @${LAYOUT.honeypotRole} only)`,
		do: async () => {
			const parent = await needCat(LAYOUT.testers);
			const role = (await getRoles()).find((r) => r.name === roleName);
			if (!role) throw new Error(`role @${roleName} is missing`);
			await api('POST', `/guilds/${g}/channels`, {
				name: test, type: 0, parent_id: parent.id, topic: `${name} testing: builds, feedback and test notes.`,
				permission_overwrites: [...(parent.permission_overwrites || []).map(ow), { id: role.id, type: 0, allow: bits(['VIEW_CHANNEL']), deny: '0' }],
			}, `add-game ${name}`);
		},
	});
	const forum = inCat(channels, cat(channels, LAYOUT.games), LAYOUT.forum);
	if (!forum?.available_tags?.some((t) => t.name === name)) steps.push({
		desc: `Add the tag "${emoji} ${name}" to #${LAYOUT.forum}`,
		do: async () => {
			const f = inCat(await getChannels(), await needCat(LAYOUT.games), LAYOUT.forum);
			if (!f) throw new Error(`#${LAYOUT.forum} is missing`);
			if (f.available_tags.length >= 20) throw new Error('the forum already has 20 tags (the Discord limit)');
			const tags = f.available_tags.map(({ id, name, moderated, emoji_id, emoji_name }) => ({ id, name, moderated, emoji_id, emoji_name }));
			await api('PATCH', `/channels/${f.id}`, { available_tags: [...tags, { name, emoji_name: emoji }] }, `add-game ${name}`);
		},
	});
	return steps;
}

export async function retireGameSteps(name, emoji) {
	const channels = await getChannels();
	const g = await guild();
	const steps = [];
	if (!cat(channels, LAYOUT.archive)) steps.push({
		desc: `Create the hidden category ${LAYOUT.archive} (Jay and Will only)`,
		do: async () => {
			const everyone = g; // the @everyone role id is the server id
			await api('POST', `/guilds/${g}/channels`, {
				name: LAYOUT.archive, type: 4, permission_overwrites: [{ id: everyone, type: 0, allow: '0', deny: bits(['VIEW_CHANNEL']) }],
			}, `retire-game ${name}`);
		},
	});
	for (const [catName, chName] of [[LAYOUT.games, gameChannelName(name, emoji)], [LAYOUT.testers, testerChannelName(name, emoji)]]) {
		const ch = inCat(channels, cat(channels, catName), chName);
		if (!ch) continue;
		steps.push({
			desc: `Move #${chName} to ${LAYOUT.archive} (hidden; its history stays)`,
			do: async () => {
				const a = await needCat(LAYOUT.archive);
				await api('PATCH', `/channels/${ch.id}`, { parent_id: a.id, permission_overwrites: (a.permission_overwrites || []).map(ow) }, `retire-game ${name}`);
			},
		});
	}
	return steps;
}

async function main(argv) {
	const [cmd, ...args] = argv;
	switch (cmd) {
		case 'guilds':
			for (const g of await api('GET', '/users/@me/guilds')) console.log(`${g.name}  ${g.id}`);
			break;
		case 'overview':
			console.log('=== Roles (top = highest) ===');
			await printRoles();
			console.log('\n=== Channels ===');
			await printChannels(true);
			break;
		case 'roles': await printRoles(); break;
		case 'channels': await printChannels(false); break;
		case 'members': await printMembers(); break;
		case 'bits': console.log(bits(args.join(',').split(',').filter(Boolean))); break;
		case 'decode': console.log(decode(args[0]).join(', ') || '(none)'); break;
		case 'call': {
			const ri = args.indexOf('--reason');
			const reason = ri >= 0 ? args.splice(ri, 2)[1] : undefined;
			const [method, rawPath, json] = args;
			if (!method || !rawPath) throw new Error('usage: call <METHOD> <path> [json] [--reason "..."]');
			const path = rawPath.includes('{guild}') ? rawPath.replaceAll('{guild}', await guild()) : rawPath;
			const out = await api(method.toUpperCase(), path, json ? JSON.parse(json) : undefined, reason);
			console.log(out === null ? 'ok (no content)' : JSON.stringify(out, null, 2));
			break;
		}
		case 'export': {
			const ids = args.filter((a) => a !== '--anon');
			if (!ids.length) throw new Error('usage: export <channelId...> [--anon]');
			if (args.includes('--anon')) await startAnon();
			for (const id of ids) console.log(await exportChannel(id), '\n');
			break;
		}
		case 'add-game':
		case 'retire-game': {
			const apply = args.includes('--apply');
			const [name, emoji] = args.filter((a) => a !== '--apply');
			if (!name || !emoji) throw new Error(`usage: ${cmd} "<Name>" <emoji> [--apply]`);
			await runSteps(cmd === 'add-game' ? await addGameSteps(name, emoji) : await retireGameSteps(name, emoji), apply);
			if (cmd === 'add-game') console.log(`\nBy hand: give @${testerRoleName(name)} to the ${name} testers, and add ${name} to #📖faq if it lists the games.`);
			break;
		}
		default:
			console.log('usage: node tools/discord.mjs guilds|overview|roles|channels|members|bits|decode|call|export|add-game|retire-game  (see header)');
			process.exitCode = cmd ? 1 : 0;
	}
}

// Run main only when started directly (not when imported). pathToFileURL makes this work on Windows too.
const { pathToFileURL } = await import('node:url');
const isMain = !!process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

// Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY=1 (Node >= 22.21).
// Behind a proxy (Claude cloud sessions), re-run ourselves with it set.
if (isMain && process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) {
	const { spawnSync } = await import('node:child_process');
	const r = spawnSync(process.execPath, process.argv.slice(1), {
		stdio: 'inherit',
		env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' },
	});
	process.exit(r.status ?? 1);
} else if (isMain) {
	main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}
