/* Loaf Logic dev panel (the IfIFits repo's game; Firebase project loaflogic-fcg).
 *
 * Two lists, and it never writes:
 * - Play stats (players/{uid}): players of 14 or over who said Yes to "Share
 *   Play Stats?" (1.44.0 or later), under a random ID. app/autoload/player_summary.gd.
 * - Cloud saves (saves/{uid}): players who tapped Sign In. data (JSON of the
 *   progress), rev, saved_at, format.
 * The two IDs are not linked, on purpose: one person can be in both lists, so
 * never add them up. There are no names: the game never reads one.
 *
 * Firebase Auth and Firestore over REST (no SDK). Every read is checked by the
 * game's rules: isDev() in the IfIFits repo's firebase/firestore.rules
 * (devs/{uid} with enabled: true). Sign-in happens on the gateway (/dev/).
 */
"use strict";

const API_KEY = "AIzaSyCVOeATddBKqkgQheE3umrEjnyANutDSZY"; // Public, same as the game's firebase_config.gd.
const PROJECT_ID = "loaflogic-fcg";
const DOCS = `projects/${PROJECT_ID}/databases/(default)/documents`;
const FS = `https://firestore.googleapis.com/v1/${DOCS}`;
const LIST_MAX = 500;

// The table: [field, heading, kind].
const COLUMNS = [
	["level", "Level", "num"],
	["stars", "Stars", "num"],
	["best", "Best Endless", "num"],
	["coins", "Coins", "num"],
	["themes", "Themes", "num"],
	["bestStreak", "Best streak", "num"],
	["started", "First save", "date"],
	["saved", "Last save", "when"],
];
const STAT_COLUMNS = [
	["level", "Level", "num"],
	["stars", "Stars", "num"],
	["best", "Best Endless", "num"],
	["coins", "Coins", "num"],
	["themes", "Themes", "num"],
	["adsRewarded", "Reward ads", "num"],
	["adsBetween", "Ads between levels", "num"],
	["sessions", "Sessions", "num"],
	["days", "Days played", "num"],
	["version", "Version", "text"],
	["platform", "Phone", "text"],
	["started", "Since", "gameday"],
	["seen", "Last seen", "when"],
];
const PLATFORMS = { android: "Android", ios: "iPhone", other: "Other" };
// AdService.PLACEMENTS: what a reward ad was watched for.
const AD_NAMES = {
	free_coins: "Free coins", revive: "Second Chance", solution: "Level solution", booster: "Booster",
	streak_saver: "Streak saver", theme_trial: "Theme trial", level_end: "End of a level", endless_game_over: "End of Endless",
};
const TEXT_KINDS = ["when", "date", "gameday", "text"];

// app/data/themes.json and strings.csv. Midnight Box is free for everyone.
const THEMES = {
	cafe_cream: "Cafe Cream", sage_garden: "Sage Garden", plum_night: "Plum Night", harbour_teal: "Harbour Teal",
	sunset_peach: "Sunset Peach", rainy_cafe: "Rainy Day Café", aquarium: "Aquarium", japanese_garden: "Japanese Garden",
	cozy_christmas: "Cozy Christmas", midnight_magic: "Midnight Magic", midnight: "Midnight Box",
};

const $ = (sel, root = document) => root.querySelector(sel);
const view = $("#view");

// --- Small helpers -------------------------------------------------------

function esc(value) {
	return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function store(key, value) {
	try {
		if (value === undefined) return sessionStorage.getItem(key);
		if (value === null) sessionStorage.removeItem(key);
		else sessionStorage.setItem(key, value);
	} catch (_) { /* Storage blocked. */ }
	return null;
}

function fmt(n) { return Number(n || 0).toLocaleString("en-CA", { maximumFractionDigits: 0 }); }

// A Date / ISO string / unix seconds -> "5 min ago" or a date.
function when(v) {
	const ms = typeof v === "number" ? v * 1000 : Date.parse(v);
	if (!ms) return "";
	const mins = Math.round((Date.now() - ms) / 60000);
	if (mins < 1) return "just now";
	if (mins < 60) return `${mins} min ago`;
	if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
	return new Date(ms).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

function day(v) {
	const ms = Date.parse(v);
	return ms ? new Date(ms).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" }) : "";
}

function cell(kind, v) {
	if (kind === "num") return fmt(v);
	if (kind === "date") return esc(day(v));
	if (kind === "gameday") return esc(gameDay(v));
	if (kind === "when") return esc(when(v));
	return esc(v);
}

// --- Firestore values ----------------------------------------------------

function decode(v) {
	if (!v || typeof v !== "object") return null;
	if ("stringValue" in v) return v.stringValue;
	if ("integerValue" in v) return Number(v.integerValue);
	if ("doubleValue" in v) return Number(v.doubleValue);
	if ("booleanValue" in v) return v.booleanValue;
	if ("timestampValue" in v) return v.timestampValue;
	if ("nullValue" in v) return null;
	if ("mapValue" in v) return decodeFields(v.mapValue.fields);
	if ("arrayValue" in v) return (v.arrayValue.values || []).map(decode);
	return null;
}

function decodeFields(fields) {
	const out = {};
	for (const [k, v] of Object.entries(fields || {})) out[k] = decode(v);
	return out;
}

// --- Auth (the gateway signs in; this keeps the session fresh) ----------

const auth = { uid: "", idToken: "", refreshToken: "", expiresAt: 0, email: "" };

async function token() {
	if (auth.idToken && Date.now() < auth.expiresAt) return auth.idToken;
	if (!auth.refreshToken) throw new Error("Signed out.");
	const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${API_KEY}`, {
		method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: auth.refreshToken }),
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
	Object.assign(auth, { uid: data.user_id, idToken: data.id_token, refreshToken: data.refresh_token, expiresAt: Date.now() + (Number(data.expires_in) - 60) * 1000 });
	store("ll-dev-refresh", data.refresh_token);
	return auth.idToken;
}

// Sign out of every game's panel (the gateway's sessions too) and go back to the gateway (/dev/).
function signOutEverywhere() {
	try {
		for (const k of Object.keys(sessionStorage)) if (/^(ia|yt|bk|sh|cg|ll)-dev-|^dev-/.test(k)) sessionStorage.removeItem(k);
	} catch (_) { /* Storage blocked: nothing kept anyway. */ }
	location.href = "/dev/";
}

// --- Firestore REST (reads only) ------------------------------------------

async function fs(method, path, body) {
	const res = await fetch(`${FS}${path}`, {
		method,
		headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		const err = new Error(res.status === 403
			? "Permission denied by the Firestore rules. Are the dev rules published, and does this account have devs/{uid} with enabled: true?"
			: data?.error?.message || `HTTP ${res.status}`);
		err.status = res.status;
		throw err;
	}
	return data;
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

// A saves/{uid} document -> what the panel shows.
function player(doc) {
	const f = decodeFields(doc.fields);
	let d = null;
	try { d = JSON.parse(f.data); } catch (_) { /* Shown as unreadable. */ }
	const readable = !!d && typeof d === "object";
	d = obj(d);
	const owned = Array.isArray(d.owned_themes) ? d.owned_themes.map(String).filter((t) => t !== "midnight") : [];
	return {
		uid: doc.name.split("/").pop(), readable,
		level: num(d.level_reached), best: num(d.high_score), coins: num(d.coins),
		stars: Object.values(obj(d.stars)).reduce((sum, n) => sum + num(n), 0),
		owned, themes: owned.length, theme: String(d.theme || "midnight"),
		boosters: Object.entries(obj(d.boosters)).filter(([k]) => k !== "revision").map(([k, n]) => [k, num(n)]),
		streak: num(d.streak), bestStreak: num(d.best_streak), dailyDone: num(d.daily_done),
		freeDay: num(d.free_coins_day), freeCount: num(d.free_coins_count),
		started: doc.createTime, saved: doc.updateTime,
	};
}

// A players/{uid} document -> what the panel shows.
function stat(doc) {
	const f = decodeFields(doc.fields);
	const ads = Object.entries(obj(f.ads_rewarded)).map(([k, n]) => [k, num(n)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
	const owned = (Array.isArray(f.themes) ? f.themes : []).map(String).filter((t) => t !== "midnight");
	return {
		uid: doc.name.split("/").pop(), account: f.account === true,
		level: num(f.level), stars: num(f.stars), best: num(f.best_score), coins: num(f.coins), bestStreak: num(f.best_streak),
		owned, themes: owned.length, theme: String(f.theme || "midnight"),
		ads, adsRewarded: ads.reduce((sum, [, n]) => sum + n, 0), adsBetween: num(f.ads_between),
		sessions: num(f.sessions), days: num(f.days_played), started: num(f.started),
		version: String(f.version || ""), platform: PLATFORMS[f.platform] || "Other", seen: f.last_seen,
	};
}

let statCache = null;

async function stats() {
	if (statCache) return statCache;
	const rows = await fs("POST", ":runQuery", { structuredQuery: {
		from: [{ collectionId: "players" }],
		orderBy: [{ field: { fieldPath: "last_seen" }, direction: "DESCENDING" }],
		limit: LIST_MAX,
	} });
	statCache = rows.filter((r) => r.document).map((r) => stat(r.document));
	return statCache;
}

let cache = null;

async function players() {
	if (cache) return cache;
	const rows = await fs("POST", ":runQuery", { structuredQuery: {
		from: [{ collectionId: "saves" }],
		orderBy: [{ field: { fieldPath: "saved_at" }, direction: "DESCENDING" }],
		limit: LIST_MAX,
	} });
	cache = rows.filter((r) => r.document).map((r) => player(r.document));
	return cache;
}

// --- Boot and routing ----------------------------------------------------

async function boot() {
	auth.refreshToken = store("ll-dev-refresh") || "";
	auth.email = store("ll-dev-email") || store("dev-email") || "";
	if (!auth.refreshToken) {
		// One sign-in for every game: the gateway (/dev/) signs in and comes back here.
		location.replace("/dev/#loaflogic");
		return;
	}
	view.innerHTML = `<p class="loading">Signing in…</p>`;
	try {
		await token();
		const me = await fs("GET", `/devs/${auth.uid}`).catch((e) => { if (e.status === 404) return null; throw e; });
		if (decodeFields(me?.fields).enabled !== true) {
			throw new Error(`Signed in, but this account isn't a Loaf Logic dev: it needs a devs/{uid} document with enabled: true (uid ${auth.uid}).`);
		}
	} catch (e) {
		store("ll-dev-refresh", null);
		$("#signin").hidden = false;
		$("#signin-error").textContent = e.message;
		view.innerHTML = "";
		return;
	}
	$("#who-name").textContent = auth.email || "dev";
	$("#nav").hidden = $("#who").hidden = false;
	route();
}

function route() {
	if (!auth.uid) return;
	const [, name, arg = ""] = location.hash.split("/");
	const tab = name === "saves" || name === "player" ? "saves" : "stats";
	for (const a of document.querySelectorAll("#nav a")) {
		if (a.dataset.view === tab) a.setAttribute("aria-current", "page");
		else a.removeAttribute("aria-current");
	}
	window.scrollTo(0, 0);
	if (name === "player" && arg) showPlayer(decodeURIComponent(arg));
	else if (name === "stat" && arg) showStat(decodeURIComponent(arg));
	else if (name === "saves") showPlayers();
	else showStats();
}

window.addEventListener("hashchange", route);
$("#sign-out").addEventListener("click", signOutEverywhere);

function failed(e) {
	view.innerHTML = `<div class="card"><h2>Couldn't load that</h2><p class="error">${esc(e.message)}</p></div>`;
}

const themeName = (id) => (Object.hasOwn(THEMES, id) ? THEMES[id] : id);
const adName = (id) => (Object.hasOwn(AD_NAMES, id) ? AD_NAMES[id] : id);
const label = (p) => `Player ${p.uid.slice(0, 6)}`;
const td = (kind) => (TEXT_KINDS.includes(kind) ? "" : "num");
// The save's game day, 20261225 -> 2026-12-25.
const gameDay = (n) => (n > 0 ? String(n).replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3") : "never");

const middleOf = (list) => { const l = [...list].sort((a, b) => a - b); return l.length ? l[Math.floor((l.length - 1) / 2)] : 0; };
const table = (rows) => `<table><tbody>${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td class="num">${esc(v)}</td></tr>`).join("")}</tbody></table>`;
const themeCounts = (all) => {
	const owners = {};
	for (const p of all) for (const t of new Set(p.owned)) owners[t] = (owners[t] || 0) + 1;
	return Object.entries(owners).sort((a, b) => b[1] - a[1]);
};

// --- Play stats --------------------------------------------------------------

// How many players are in each range of ten levels.
function levelBands(all) {
	const bands = {};
	for (const p of all) { const b = Math.floor((Math.max(p.level, 1) - 1) / 10); bands[b] = (bands[b] || 0) + 1; }
	return Object.keys(bands).map(Number).sort((a, b) => a - b).map((b) => [`Level ${b * 10 + 1} to ${b * 10 + 10}`, fmt(bands[b])]);
}

async function showStats() {
	view.innerHTML = `<p class="loading">Loading play stats…</p>`;
	try {
		const all = await stats();
		const since = (days) => all.filter((p) => Date.now() - Date.parse(p.seen) < days * 864e5).length;
		const sum = (f) => all.reduce((n, p) => n + f(p), 0);
		const byAd = {};
		for (const p of all) for (const [k, n] of p.ads) byAd[k] = (byAd[k] || 0) + n;
		const themes = themeCounts(all);
		view.innerHTML = `
			<div class="toolbar">
				<h1 style="margin:0">Play stats</h1>
				<span class="muted small">${fmt(all.length)}${all.length === LIST_MAX ? " (the newest only)" : ""}</span>
				<span class="spacer"></span>
				<button class="btn ghost small" id="reload" type="button">Reload</button>
			</div>
			<div class="notice">Only players of 14 or over who said Yes to "Share Play Stats?" are here, from version 1.44.0. So this is a part of the players, not all of them. Play Console and App Store Connect show installs.</div>
			<div class="grid">
				<div class="card"><h2>Overview</h2>${table([
					["Seen in the last 24 hours", fmt(since(1))], ["Seen in the last 7 days", fmt(since(7))], ["Seen in the last 30 days", fmt(since(30))],
					["Came back on another day", fmt(all.filter((p) => p.days > 1).length)],
					["Middle level", fmt(middleOf(all.map((p) => p.level)))], ["Highest level", fmt(all.reduce((m, p) => Math.max(m, p.level), 0))],
					["Signed in", fmt(all.filter((p) => p.account).length)],
				])}</div>
				<div class="card"><h2>Ads watched</h2>${table([
					["Reward ads", fmt(sum((p) => p.adsRewarded))],
					...Object.entries(byAd).sort((a, b) => b[1] - a[1]).map(([k, n]) => [`· ${adName(k)}`, fmt(n)]),
					["Ads between levels", fmt(sum((p) => p.adsBetween))],
				])}</div>
				<div class="card"><h2>Levels reached</h2>${all.length ? table(levelBands(all)) : `<p class="muted">Nobody yet.</p>`}</div>
				<div class="card"><h2>Themes unlocked</h2>${themes.length ? table(themes.map(([t, n]) => [themeName(t), fmt(n)])) : `<p class="muted">None yet.</p>`}</div>
			</div>
			<div class="card table-wrap" style="margin-top:16px"><table>
				<thead><tr><th>Player</th>${STAT_COLUMNS.map(([, h, kind]) => `<th class="${td(kind)}">${esc(h)}</th>`).join("")}</tr></thead>
				<tbody>${all.map((p) => `<tr>
					<td><a class="name-link" href="#/stat/${encodeURIComponent(p.uid)}">${esc(label(p))}</a></td>
					${STAT_COLUMNS.map(([k, , kind]) => `<td class="${td(kind)}">${cell(kind, p[k])}</td>`).join("")}
				</tr>`).join("")}</tbody>
			</table></div>
			<p class="muted small">Newest visit first. "Since" is the day the player said Yes. Ads, sessions and days count from that day. A reinstall makes a new player.</p>`;
		$("#reload").addEventListener("click", () => { statCache = null; showStats(); });
	} catch (e) { failed(e); }
}

async function showStat(uid) {
	view.innerHTML = `<p class="loading">Loading player…</p>`;
	try {
		const p = (await stats()).find((x) => x.uid === uid);
		if (!p) throw new Error("No play stats for this player in the list.");
		view.innerHTML = `
			<div class="player-head"><h1>${esc(label(p))}</h1><span class="uid">${esc(p.uid)}</span></div>
			<div class="grid">
				<div class="card"><h2>Progress</h2>${table([
					["Level", fmt(p.level)], ["Stars", fmt(p.stars)], ["Best Endless score", fmt(p.best)], ["Best streak", fmt(p.bestStreak)],
				])}</div>
				<div class="card"><h2>Shop</h2>${table([
					["Coins", fmt(p.coins)], ["Themes unlocked", p.owned.map(themeName).join(", ") || "None"], ["Theme in use", themeName(p.theme)],
				])}</div>
				<div class="card"><h2>Ads watched</h2>${table([
					["Reward ads", fmt(p.adsRewarded)], ...p.ads.map(([k, n]) => [`· ${adName(k)}`, fmt(n)]), ["Ads between levels", fmt(p.adsBetween)],
				])}</div>
				<div class="card"><h2>Visits</h2>${table([
					["Said Yes on", gameDay(p.started)], ["Last seen", when(p.seen)], ["Sessions", fmt(p.sessions)], ["Days played", fmt(p.days)],
					["Version", p.version], ["Phone", p.platform], ["Signed in", p.account ? "Yes" : "No"],
				])}</div>
			</div>
			<p class="muted small">Read-only. This ID is random and not linked to a cloud save.</p>`;
	} catch (e) { failed(e); }
}

// --- Players with a cloud save ---------------------------------------------

async function showPlayers() {
	view.innerHTML = `<p class="loading">Loading players…</p>`;
	try {
		const all = await players();
		const since = (days) => all.filter((p) => Date.now() - Date.parse(p.saved) < days * 864e5).length;
		const levels = all.filter((p) => p.readable).map((p) => p.level);
		const middle = middleOf(levels);
		const themes = themeCounts(all);
		view.innerHTML = `
			<div class="toolbar">
				<h1 style="margin:0">Signed-in players</h1>
				<span class="muted small">${fmt(all.length)}${all.length === LIST_MAX ? " (the newest only)" : ""}</span>
				<span class="spacer"></span>
				<button class="btn ghost small" id="reload" type="button">Reload</button>
			</div>
			<div class="notice">Only players who tapped Sign In are here. One person can also be in Play Stats, under another ID, so don't add the two lists up.</div>
			<div class="grid">
				<div class="card"><h2>Overview</h2><table><tbody>
					<tr><th>Saved in the last 7 days</th><td class="num">${fmt(since(7))}</td></tr>
					<tr><th>Saved in the last 30 days</th><td class="num">${fmt(since(30))}</td></tr>
					<tr><th>Middle level</th><td class="num">${fmt(middle)}</td></tr>
					<tr><th>Highest level</th><td class="num">${fmt(Math.max(0, ...levels))}</td></tr>
				</tbody></table></div>
				<div class="card"><h2>Themes unlocked</h2>${themes.length
					? `<table><tbody>${themes.map(([t, n]) => `<tr><th>${esc(themeName(t))}</th><td class="num">${fmt(n)}</td></tr>`).join("")}</tbody></table>`
					: `<p class="muted">None yet.</p>`}</div>
			</div>
			<div class="card table-wrap" style="margin-top:16px"><table>
				<thead><tr><th>Player</th>${COLUMNS.map(([, h, kind]) => `<th class="${td(kind)}">${esc(h)}</th>`).join("")}</tr></thead>
				<tbody>${all.map((p) => `<tr>
					<td><a class="name-link" href="#/player/${encodeURIComponent(p.uid)}">${esc(label(p))}</a>${p.readable ? "" : ` <span class="badge bad">unreadable</span>`}</td>
					${COLUMNS.map(([k, , kind]) => `<td class="${td(kind)}">${cell(kind, p[k])}</td>`).join("")}
				</tr>`).join("")}</tbody>
			</table></div>
			<p class="muted small">Newest save first. First save is the day the player first signed in and saved, not the day they installed the game. Play Stats has the ads watched.</p>`;
		$("#reload").addEventListener("click", () => { cache = null; showPlayers(); });
	} catch (e) { failed(e); }
}

// --- One player --------------------------------------------------------------

async function showPlayer(uid) {
	view.innerHTML = `<p class="loading">Loading player…</p>`;
	try {
		const p = (await players()).find((x) => x.uid === uid);
		if (!p) throw new Error("No cloud save for this player in the list.");
		const rows = (list) => `<table><tbody>${list.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>`;
		view.innerHTML = `
			<div class="player-head"><h1>${esc(label(p))}</h1><span class="uid">${esc(p.uid)}</span></div>
			${p.readable ? "" : `<div class="notice warn">The progress in this save can't be read, so the numbers below are 0.</div>`}
			<div class="grid">
				<div class="card"><h2>Progress</h2>${rows([
					["Level", fmt(p.level)], ["Stars", fmt(p.stars)], ["Best Endless score", fmt(p.best)],
					["Daily Puzzle streak at the last save", fmt(p.streak)], ["Best streak", fmt(p.bestStreak)], ["Last Daily Puzzle win", gameDay(p.dailyDone)],
					["First save", day(p.started)], ["Last save", when(p.saved)],
				])}</div>
				<div class="card"><h2>Shop</h2>${rows([
					["Coins", fmt(p.coins)], ["Themes unlocked", p.owned.map(themeName).join(", ") || "None"], ["Theme in use", themeName(p.theme)],
					...p.boosters.map(([k, n]) => [`Booster: ${k}`, fmt(n)]),
					["Free-coin ads", p.freeCount > 0 ? `${fmt(p.freeCount)} on ${gameDay(p.freeDay)}` : "None on the last day saved"],
				])}</div>
			</div>
			<p class="muted small">Read-only. The save doesn't say if a theme was bought with coins or with money.</p>`;
	} catch (e) { failed(e); }
}

boot();
