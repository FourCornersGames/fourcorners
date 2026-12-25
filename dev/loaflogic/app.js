/* Loaf Logic dev panel (the IfIFits repo's game; Firebase project loaflogic-fcg).
 *
 * Only players who signed in: the game sends nothing for anyone else. It reads
 * each one's cloud save (saves/{uid}: data (JSON of the progress), rev,
 * saved_at, format) and never writes. There are no names: the game never
 * reads one, so a player is the start of their Firebase uid.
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
const TEXT_KINDS = ["when", "date"];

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
	document.querySelector("#nav a").setAttribute("aria-current", "page");
	window.scrollTo(0, 0);
	if (name === "player" && arg) showPlayer(decodeURIComponent(arg));
	else showPlayers();
}

window.addEventListener("hashchange", route);
$("#sign-out").addEventListener("click", signOutEverywhere);

function failed(e) {
	view.innerHTML = `<div class="card"><h2>Couldn't load that</h2><p class="error">${esc(e.message)}</p></div>`;
}

const themeName = (id) => (Object.hasOwn(THEMES, id) ? THEMES[id] : id);
const label = (p) => `Player ${p.uid.slice(0, 6)}`;
const td = (kind) => (TEXT_KINDS.includes(kind) ? "" : "num");
// The save's game day, 20261225 -> 2026-12-25.
const gameDay = (n) => (n > 0 ? String(n).replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3") : "never");

// --- Players ---------------------------------------------------------------

async function showPlayers() {
	view.innerHTML = `<p class="loading">Loading players…</p>`;
	try {
		const all = await players();
		const since = (days) => all.filter((p) => Date.now() - Date.parse(p.saved) < days * 864e5).length;
		const levels = all.filter((p) => p.readable).map((p) => p.level).sort((a, b) => a - b);
		const middle = levels.length ? levels[Math.floor((levels.length - 1) / 2)] : 0;
		const owners = {};
		for (const p of all) for (const t of new Set(p.owned)) owners[t] = (owners[t] || 0) + 1;
		const themes = Object.entries(owners).sort((a, b) => b[1] - a[1]);
		view.innerHTML = `
			<div class="toolbar">
				<h1 style="margin:0">Signed-in players</h1>
				<span class="muted small">${fmt(all.length)}${all.length === LIST_MAX ? " (the newest only)" : ""}</span>
				<span class="spacer"></span>
				<button class="btn ghost small" id="reload" type="button">Reload</button>
			</div>
			<div class="notice">Only players who tapped Sign In are here. The game sends us nothing for anyone else, so this is not the number of players. Play Console and App Store Connect show installs.</div>
			<div class="grid">
				<div class="card"><h2>Overview</h2><table><tbody>
					<tr><th>Saved in the last 7 days</th><td class="num">${fmt(since(7))}</td></tr>
					<tr><th>Saved in the last 30 days</th><td class="num">${fmt(since(30))}</td></tr>
					<tr><th>Middle level</th><td class="num">${fmt(middle)}</td></tr>
					<tr><th>Highest level</th><td class="num">${fmt(levels[levels.length - 1])}</td></tr>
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
			<p class="muted small">Newest save first. First save is the day the player first signed in and saved, not the day they installed the game. The game doesn't count ads watched.</p>`;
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
