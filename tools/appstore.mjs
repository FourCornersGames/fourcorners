#!/usr/bin/env node
// App Store Connect API helper (no dependencies). Read-only unless noted.
//
//   node tools/appstore.mjs check                      every app on the account: name, bundle id, Apple id
//   node tools/appstore.mjs versions <app>             recent App Store versions and their state
//   node tools/appstore.mjs reviews <app> [n]          newest customer reviews (default 20)
//   node tools/appstore.mjs analytics <app>            analytics report requests and the reports they offer
//   node tools/appstore.mjs analytics-start <app>      WRITES: ask Apple to start daily analytics reports (once per app)
//   node tools/appstore.mjs report <app> <name> [DAILY|WEEKLY|MONTHLY] [n]   download the newest n report files (default 1)
//   node tools/appstore.mjs get <path>                 raw GET under https://api.appstoreconnect.apple.com/
//
// <app> is a short name below, a bundle id, or an Apple app id.
// The key is a team API key (App Store Connect > Users and Access > Integrations).
// Its .p8 file lives outside the repos; never copy, print or commit it.
// Override with ASC_KEY_PATH, ASC_KEY_ID and ASC_ISSUER_ID (for example on Will's PC).

import { readFileSync } from 'node:fs';
import { createSign } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

const KEY_ID = process.env.ASC_KEY_ID || 'P3Y9KT3W96';
const ISSUER_ID = process.env.ASC_ISSUER_ID || '1e031d03-24ff-4b61-a5dd-4d3592133020';
const KEY_PATH = process.env.ASC_KEY_PATH || `C:/Users/James/.secrets/AuthKey_${KEY_ID}.p8`;

export const APPS = {
	yarntoss: 'ca.fourcornersgames.yarntoss',
	whiskers: 'ca.fourcornersgames.catcafe',
	pocketquest: 'ca.fourcornersgames.idleadventure',
	loaflogic: 'ca.fourcornersgames.ififits',
	dragonshoard: 'ca.fourcornersgames.dragonshoard', // Dragon's Hoard TD (App Store record only)
};

const HOST = 'https://api.appstoreconnect.apple.com';
const b64url = (s) => Buffer.from(s).toString('base64url');

// Apple tokens may live at most 20 minutes; make a fresh one every 15.
let token, tokenExp = 0;
function getToken() {
	const now = Math.floor(Date.now() / 1000);
	if (token && now < tokenExp - 60) return token;
	tokenExp = now + 15 * 60;
	const unsigned = b64url(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' })) + '.' +
		b64url(JSON.stringify({ iss: ISSUER_ID, iat: now, exp: tokenExp, aud: 'appstoreconnect-v1' }));
	const sig = createSign('SHA256').update(unsigned)
		.sign({ key: readFileSync(KEY_PATH, 'utf8'), dsaEncoding: 'ieee-p1363' }, 'base64url');
	return (token = `${unsigned}.${sig}`);
}

export async function api(method, path, body) {
	const url = path.startsWith('http') ? path : `${HOST}/${path.replace(/^\//, '')}`;
	const res = await fetch(url, {
		method,
		headers: {
			Authorization: `Bearer ${getToken()}`,
			...(body ? { 'Content-Type': 'application/json' } : {}),
		},
		body: body ? JSON.stringify(body) : undefined,
	});
	const text = await res.text();
	const data = text ? JSON.parse(text) : {};
	if (!res.ok) {
		const e = data.errors?.[0];
		const err = new Error(`${method} ${path}: ${res.status} ${e ? `${e.code}: ${e.detail || e.title}` : text}`);
		err.status = res.status;
		throw err;
	}
	return data;
}

// GET every page of a list.
export async function all(path) {
	const out = [];
	for (let next = path; next; ) {
		const page = await api('GET', next);
		out.push(...page.data);
		next = page.links?.next;
	}
	return out;
}

const appCache = {};
async function appId(a) {
	if (!a) throw new Error('name an app: ' + Object.keys(APPS).join(', '));
	if (/^\d+$/.test(a)) return a;
	const bundle = APPS[a.toLowerCase()] || a;
	if (appCache[bundle]) return appCache[bundle];
	const r = await api('GET', `v1/apps?filter[bundleId]=${encodeURIComponent(bundle)}&fields[apps]=name,bundleId`);
	if (!r.data.length) throw new Error(`no app with bundle id ${bundle} on this account`);
	return (appCache[bundle] = r.data[0].id);
}

async function reportsFor(id) {
	const reqs = await all(`v1/apps/${id}/analyticsReportRequests?limit=50`);
	const out = [];
	for (const rq of reqs) {
		const reps = await all(`v1/analyticsReportRequests/${rq.id}/reports?limit=200`);
		out.push({ request: rq, reports: reps });
	}
	return out;
}

const [cmd, arg, arg2, arg3, arg4] = process.argv.slice(2);
try {
	switch (cmd) {
		case 'check': {
			const apps = await all('v1/apps?fields[apps]=name,bundleId,sku&limit=200');
			console.log(`OK   key ${KEY_ID}: ${apps.length} app(s)`);
			for (const a of apps) console.log(`     ${a.attributes.name.padEnd(30)} ${a.attributes.bundleId.padEnd(36)} ${a.id}`);
			break;
		}
		case 'versions': {
			const id = await appId(arg);
			const r = await api('GET', `v1/apps/${id}/appStoreVersions?limit=10&fields[appStoreVersions]=versionString,appStoreState,platform,createdDate`);
			for (const v of r.data) {
				const t = v.attributes;
				console.log(`${t.platform.padEnd(8)} ${t.versionString.padEnd(10)} ${t.appStoreState.padEnd(28)} ${t.createdDate?.slice(0, 10)}`);
			}
			break;
		}
		case 'reviews': {
			// The reviewer nickname is left out on purpose (studio player-data rule).
			const id = await appId(arg);
			const n = Math.min(+arg2 || 20, 200);
			const r = await api('GET', `v1/apps/${id}/customerReviews?sort=-createdDate&limit=${n}` +
				'&fields[customerReviews]=rating,title,body,territory,createdDate');
			for (const rv of r.data) {
				const t = rv.attributes;
				console.log(`${t.rating}★ ${t.createdDate.slice(0, 10)} ${t.territory}: ${t.title ? t.title + ' — ' : ''}${(t.body || '').trim()}`);
			}
			if (!r.data.length) console.log('(no reviews)');
			break;
		}
		case 'analytics': {
			const list = await reportsFor(await appId(arg));
			if (!list.length) console.log('(no report requests yet: run analytics-start once)');
			for (const { request, reports } of list) {
				const a = request.attributes;
				console.log(`request ${request.id} ${a.accessType}${a.stoppedDueToInactivity ? ' (stopped: inactive)' : ''}`);
				for (const rp of reports) console.log(`   ${rp.attributes.category.padEnd(22)} ${rp.attributes.name}`);
			}
			break;
		}
		case 'analytics-start': {
			const id = await appId(arg);
			const have = await all(`v1/apps/${id}/analyticsReportRequests?limit=50`);
			if (have.some((r) => r.attributes.accessType === 'ONGOING' && !r.attributes.stoppedDueToInactivity)) {
				console.log('An ONGOING request already exists. Nothing to do.');
				break;
			}
			const r = await api('POST', 'v1/analyticsReportRequests', { data: {
				type: 'analyticsReportRequests',
				attributes: { accessType: 'ONGOING' },
				relationships: { app: { data: { type: 'apps', id } } },
			} });
			console.log(`Started request ${r.data.id}. Apple makes the first reports in 1 or 2 days.`);
			break;
		}
		case 'report': {
			// <name> matches the report name, case-insensitive, e.g. "App Store Discovery and Engagement Standard".
			if (!arg2) throw new Error('name a report (see: analytics <app>)');
			const gran = (arg3 || 'DAILY').toUpperCase();
			const want = arg2.toLowerCase();
			const found = (await reportsFor(await appId(arg))).flatMap((x) => x.reports)
				.filter((rp) => rp.attributes.name.toLowerCase().includes(want));
			if (!found.length) throw new Error(`no report matches "${arg2}"`);
			const rp = found.find((x) => x.attributes.name.toLowerCase() === want) || found[0];
			const inst = (await all(`v1/analyticsReports/${rp.id}/instances?filter[granularity]=${gran}&limit=200`))
				.sort((a, b) => b.attributes.processingDate.localeCompare(a.attributes.processingDate))
				.slice(0, Math.max(+arg4 || 1, 1));
			if (!inst.length) { console.log(`(no ${gran} files yet for "${rp.attributes.name}")`); break; }
			let header = true;
			for (const i of inst.reverse()) {
				for (const seg of await all(`v1/analyticsReportInstances/${i.id}/segments`)) {
					const buf = Buffer.from(await (await fetch(seg.attributes.url)).arrayBuffer());
					const lines = gunzipSync(buf).toString('utf8').trimEnd().split('\n');
					console.log((header ? lines : lines.slice(1)).join('\n'));
					header = false;
				}
			}
			break;
		}
		case 'get':
			console.log(JSON.stringify(await api('GET', arg), null, 2));
			break;
		default:
			console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 11).join('\n'));
	}
} catch (e) {
	console.error(e.message);
	process.exit(1);
}
