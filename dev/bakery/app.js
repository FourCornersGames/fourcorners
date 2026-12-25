/* Whiskers Cafe dev panel (the Bakery repo's game; Firebase project catcafe-97a16).
 *
 * The players (each one's players/{uid} summary, which the game's PlayerStats
 * writes), a player's page with the summary and the whole cloud save
 * (saves/{uid}) with a backup download, and config/app.
 *
 * It writes two things. Blocked names (name_blocks/{uid}, see "Names" below).
 * And dev grants (grants/{uid}), coins and Sprinkles
 * given or taken on a player's page. The save itself is never edited here:
 * the game keeps the phone's copy over a web edit of saves/{uid}. grants/{uid}
 * holds running totals ({coins, sprinkles, note, message, by, at}; the message
 * is shown to the player in place of "Enjoy!"); the game reads it
 * and takes in what its save hasn't yet (save field dev_grants), so a grant
 * lands once (Bakery docs/CLOUD_SAVE.md, "Dev grants").
 *
 * Talks to Firebase Auth and Firestore over REST (no SDK). Every read is checked
 * by the game's rules: isDev() in the Bakery repo's firebase/firestore.rules
 * (devs/{uid} with enabled: true). Sign-in happens on the gateway (/dev/).
 *
 * App Check: every Firestore call and token refresh carries an App Check
 * token (X-Firebase-AppCheck), got from reCAPTCHA Enterprise for the
 * "Whiskers Cafe" web app, so the panel keeps working once App Check is
 * enforced (Bakery docs/ACCOUNTS.md, "App Check"). With no token (reCAPTCHA
 * blocked, a failure) the call goes out without it, as before.
 */
"use strict";

const API_KEY = "AIzaSyATfD6ZCIdhCGsVxlsPG0RUvplwkBONjhk"; // Public, same as the game's firebase_auth.gd.
const PROJECT_ID = "catcafe-97a16";
// App Check for the web app. Both are public: the site key only works on
// fourcornersgames.ca, www.fourcornersgames.ca and localhost.
const WEB_APP_ID = "1:403578735093:web:309f632123529539f178bc";
const RECAPTCHA_SITE_KEY = "6LfL70kuAAAAAMDh1xEbfzwa8p5RL7AiR9CAqs3F";
const DOCS = `projects/${PROJECT_ID}/databases/(default)/documents`;
const FS = `https://firestore.googleapis.com/v1/${DOCS}`;
const LIST_MAX = 500;

// The players/{uid} summary fields the table shows: [field, heading, kind].
const COLUMNS = [
	["stars", "Stars", "num"],
	["coins", "Coins", "num"],
	["lifetime_coins", "Lifetime coins", "num"],
	["sprinkles", "Sprinkles", "num"],
	["play_hours", "Hours", "hours"],
	["days_played", "Days", "num"],
	["sessions", "Sessions", "num"],
	["bakeries", "Bakeries", "num"],
	["purchases", "Buys", "num"],
	["ads_watched", "Ads", "num"],
	["version", "Version", "text"],
	["first_seen_unix", "Started", "date"],
	["last_seen", "Last seen", "when"],
];
const TEXT_KINDS = ["text", "when", "date"];

const $ = (sel, root = document) => root.querySelector(sel);
const view = $("#view");

// --- Small helpers -------------------------------------------------------

function esc(value) {
	return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function toast(text, bad = false) {
	const el = $("#toast");
	el.textContent = text;
	el.classList.toggle("bad", bad);
	el.classList.add("show");
	clearTimeout(toast.timer);
	toast.timer = setTimeout(() => el.classList.remove("show"), bad ? 6000 : 2600);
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

// Unix seconds -> the date only, or "" when it isn't known.
function day(v) {
	return Number(v) > 0 ? new Date(v * 1000).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" }) : "";
}

function cell(kind, v) {
	if (kind === "date") return esc(day(v));
	if (kind === "num") return fmt(v);
	if (kind === "hours") return Number(v || 0).toFixed(1);
	if (kind === "when") return esc(when(v));
	return esc(v);
}

function download(filename, text) {
	const a = document.createElement("a");
	a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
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

const docName = (path) => `${DOCS}/${path}`;

// --- Auth (the gateway signs in; this keeps the session fresh) ----------

const auth = { uid: "", idToken: "", refreshToken: "", expiresAt: 0, email: "" };

async function postJson(url, body, form = false, headers = {}) {
	const res = await fetch(url, {
		method: "POST",
		headers: { "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json", ...headers },
		body: form ? new URLSearchParams(body) : JSON.stringify(body),
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
	return data;
}

function setSession(uid, idToken, refreshToken, expiresIn) {
	Object.assign(auth, { uid, idToken, refreshToken, expiresAt: Date.now() + (Number(expiresIn) - 60) * 1000 });
	store("bk-dev-refresh", refreshToken);
}

async function token() {
	if (auth.idToken && Date.now() < auth.expiresAt) return auth.idToken;
	if (!auth.refreshToken) throw new Error("Signed out.");
	const data = await postJson(`https://securetoken.googleapis.com/v1/token?key=${API_KEY}`,
		{ grant_type: "refresh_token", refresh_token: auth.refreshToken }, true, await appCheckHeader());
	setSession(data.user_id, data.id_token, data.refresh_token, data.expires_in);
	return auth.idToken;
}

// --- App Check (reCAPTCHA Enterprise, over REST like the game) -----------

const appCheck = { token: "", expiresAt: 0, pending: null, failedAt: 0 };
const APP_CHECK_RETRY_MS = 60 * 1000;
const APP_CHECK_WAIT_MS = 10 * 1000;

function loadRecaptcha() {
	if (window.grecaptcha?.enterprise) return Promise.resolve();
	return new Promise((resolve, reject) => {
		const s = document.createElement("script");
		s.src = `https://www.google.com/recaptcha/enterprise.js?render=${RECAPTCHA_SITE_KEY}`;
		s.async = true;
		s.onload = resolve;
		s.onerror = () => reject(new Error("reCAPTCHA did not load."));
		document.head.appendChild(s);
	});
}

// reCAPTCHA's answer, swapped for an App Check token (one hour).
async function fetchAppCheck() {
	await loadRecaptcha();
	await new Promise((resolve) => grecaptcha.enterprise.ready(resolve));
	const answer = await grecaptcha.enterprise.execute(RECAPTCHA_SITE_KEY, { action: "fire_app_check" });
	const data = await postJson(
		`https://firebaseappcheck.googleapis.com/v1/projects/${PROJECT_ID}/apps/${WEB_APP_ID}:exchangeRecaptchaEnterpriseToken?key=${API_KEY}`,
		{ recaptchaEnterpriseToken: answer });
	const ttl = parseFloat(data.ttl) || 3600;
	// Renewed 5 minutes before it ends.
	Object.assign(appCheck, { token: data.token, expiresAt: Date.now() + Math.max(60, ttl - 300) * 1000 });
}

// The header for a Firebase call, or {} when there is no token. Never throws;
// after a failure it tries again only after a minute, so it never slows the panel.
async function appCheckHeader() {
	const fresh = () => appCheck.token && Date.now() < appCheck.expiresAt;
	if (!fresh() && Date.now() - appCheck.failedAt > APP_CHECK_RETRY_MS) {
		appCheck.pending ||= Promise.race([
			fetchAppCheck(),
			new Promise((_, reject) => setTimeout(() => reject(new Error("timed out.")), APP_CHECK_WAIT_MS)),
		]).catch((e) => {
			appCheck.failedAt = Date.now();
			console.warn(`AppCheck: ${e.message}`);
		}).finally(() => { appCheck.pending = null; });
		await appCheck.pending;
	}
	return fresh() ? { "X-Firebase-AppCheck": appCheck.token } : {};
}

// Sign out of every game's panel (the gateway's sessions too) and go back to the gateway (/dev/).
function signOutEverywhere() {
	try {
		for (const k of Object.keys(sessionStorage)) if (/^(ia|yt|bk|sh|cg|ll)-dev-|^dev-/.test(k)) sessionStorage.removeItem(k);
	} catch (_) { /* Storage blocked: nothing kept anyway. */ }
	location.href = "/dev/";
}

// --- Firestore REST ------------------------------------------------------

class FsError extends Error {
	constructor(status, message, code = "") { super(message); this.status = status; this.code = code; }
}

async function fs(method, path, body) {
	const res = await fetch(path.startsWith("http") ? path : `${FS}/${path}`, {
		method,
		headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", ...(await appCheckHeader()) },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		let msg = data?.error?.message || `HTTP ${res.status}`;
		if (res.status === 403) msg = "Permission denied by the Firestore rules. Are the dev rules published, and does this account have devs/{uid} with enabled: true?";
		throw new FsError(res.status, msg, data?.error?.status || "");
	}
	return data;
}

async function getDoc(path) {
	try {
		return await fs("GET", path);
	} catch (e) {
		if (e.status === 404) return null;
		throw e;
	}
}

// The newest players first (last_seen), up to LIST_MAX.
async function listPlayers() {
	const rows = await fs("POST", `${FS}:runQuery`, {
		structuredQuery: {
			from: [{ collectionId: "players" }],
			orderBy: [{ field: { fieldPath: "last_seen" }, direction: "DESCENDING" }],
			limit: LIST_MAX,
		},
	});
	return rows.filter((r) => r.document).map((r) => ({ uid: r.document.name.split("/").pop(), ...decodeFields(r.document.fields) }));
}

let playersCache = null;
let devsCache = null;

async function devUids() {
	if (devsCache) return devsCache;
	const rows = await fs("POST", `${FS}:runQuery`, { structuredQuery: { from: [{ collectionId: "devs" }], limit: 100 } }).catch(() => []);
	devsCache = new Set(rows.filter((r) => r.document && decodeFields(r.document.fields).enabled === true).map((r) => r.document.name.split("/").pop()));
	return devsCache;
}

// --- Boot and routing ----------------------------------------------------

async function boot() {
	$("#nav").hidden = $("#who").hidden = true;
	$("#signin").hidden = true;
	view.innerHTML = "";
	auth.refreshToken = auth.refreshToken || store("bk-dev-refresh") || "";
	auth.email = auth.email || store("bk-dev-email") || store("dev-email") || "";
	if (!auth.refreshToken) {
		// One sign-in for every game: the gateway (/dev/) signs in and comes back here.
		location.replace("/dev/#bakery");
		return;
	}
	view.innerHTML = `<p class="loading">Signing in…</p>`;
	try {
		await token();
		const me = await getDoc(`devs/${auth.uid}`);
		if (decodeFields(me?.fields).enabled !== true) {
			throw new Error(`Signed in, but this account isn't a Whiskers Cafe dev: it needs a devs/{uid} document with enabled: true (uid ${auth.uid}).`);
		}
	} catch (e) {
		auth.refreshToken = "";
		store("bk-dev-refresh", null);
		$("#signin").hidden = false;
		$("#signin-error").textContent = e.message;
		view.innerHTML = "";
		return;
	}
	$("#who-name").textContent = auth.email || "dev";
	$("#nav").hidden = $("#who").hidden = false;
	route();
	queryDocs("reports").then((r) => markReports(r.length)).catch(() => {});
}

function route() {
	if (!auth.uid) return;
	const [, name = "players", arg = ""] = location.hash.split("/");
	document.querySelectorAll("#nav a").forEach((el) => {
		if (el.dataset.view === (name === "player" ? "players" : name)) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current");
	});
	window.scrollTo(0, 0);
	if (name === "player" && arg) showPlayer(decodeURIComponent(arg));
	else if (name === "reports") showReports();
	else if (name === "config") showConfig();
	else showPlayers();
}

window.addEventListener("hashchange", route);
$("#sign-out").addEventListener("click", signOutEverywhere);

function failed(e) {
	view.innerHTML = `<div class="card"><h2>Couldn't load that</h2><p class="error">${esc(e.message)}</p></div>`;
}

// --- Players ---------------------------------------------------------------

// players/{uid}.account, as the badge shows it.
const ACCOUNTS = { play_games: "Play Games", game_center: "Game Center", guest: "guest" };

function accountBadge(account) {
	const real = account === "play_games" || account === "game_center";
	return `<span class="badge${real ? " ok" : ""}">${esc(ACCOUNTS[account] || account || "unknown")}</span>`;
}

// Builds before player names (1.1) send no name for Game Center players, so
// those are told apart by their uid.
function playerLabel(p, uid) {
	return p.name || `${ACCOUNTS[p.account] || "No name"} · ${uid.slice(0, 6)}`;
}

async function showPlayers() {
	view.innerHTML = `<p class="loading">Loading players…</p>`;
	try {
		if (!playersCache) playersCache = await listPlayers();
		const devs = await devUids();
		const draw = (q) => {
			const list = playersCache.filter((p) => !q || playerLabel(p, p.uid).toLowerCase().includes(q) || p.uid.toLowerCase().includes(q));
			$("#rows").innerHTML = list.map((p) => `<tr>
				<td><a class="name-link" href="#/player/${encodeURIComponent(p.uid)}">${esc(playerLabel(p, p.uid))}</a>
					${devs.has(p.uid) ? ` <span class="badge accent">dev</span>` : ""}
					${accountBadge(p.account)}</td>
				${COLUMNS.map(([k, , kind]) => `<td class="${TEXT_KINDS.includes(kind) ? "" : "num"}">${cell(kind, p[k])}</td>`).join("")}
			</tr>`).join("");
			$("#shown").textContent = `${list.length} of ${playersCache.length}`;
		};
		view.innerHTML = `
			<div class="toolbar">
				<h1 style="margin:0">Players</h1>
				<span class="muted small" id="shown"></span>
				<span class="spacer"></span>
				<input id="search" type="search" placeholder="Search name or uid" aria-label="Search players">
				<button class="btn ghost small" id="reload" type="button">Reload</button>
			</div>
			<div class="card table-wrap"><table>
				<thead><tr><th>Name</th>${COLUMNS.map(([, h, kind]) => `<th class="${TEXT_KINDS.includes(kind) ? "" : "num"}">${esc(h)}</th>`).join("")}</tr></thead>
				<tbody id="rows"></tbody>
			</table></div>
			<p class="muted small">Newest first (last seen), up to ${LIST_MAX}. From each player's players/{uid} summary, written by the game. Started is the day the game first ran for that player.</p>`;
		draw("");
		$("#search").addEventListener("input", (e) => draw(e.target.value.trim().toLowerCase()));
		$("#reload").addEventListener("click", () => { playersCache = null; devsCache = null; showPlayers(); });
	} catch (e) { failed(e); }
}

// --- One player ---------------------------------------------------------------

async function showPlayer(uid) {
	view.innerHTML = `<p class="loading">Loading player…</p>`;
	try {
		const [pDoc, sDoc, gDoc, devs, names] = await Promise.all([getDoc(`players/${uid}`), getDoc(`saves/${uid}`), getDoc(`grants/${uid}`).catch((e) => ({ failed: e })), devUids(), nameState(uid).catch((e) => ({ failed: e }))]);
		const p = decodeFields(pDoc?.fields);
		const s = decodeFields(sDoc?.fields);
		let save = null;
		try { save = s.save ? JSON.parse(s.save) : null; } catch (_) { save = null; }
		const summary = Object.keys(p).sort().map((k) => {
			const v = p[k];
			const shown = v && typeof v === "object" ? `<code>${esc(JSON.stringify(v))}</code>` : k === "first_seen_unix" ? esc(day(v)) : k === "last_seen" ? `${esc(when(v))} <span class="muted small">${esc(v)}</span>` : esc(typeof v === "number" ? fmt(v) : v);
			return `<tr><th>${esc(k === "first_seen_unix" ? "started" : k)}</th><td>${shown}</td></tr>`;
		}).join("");
		view.innerHTML = `
			<div class="player-head">
				<h1>${esc(playerLabel(p, uid))}</h1>
				${devs.has(uid) ? `<span class="badge accent">dev</span>` : ""}
				${p.account ? accountBadge(p.account) : ""}
				${p.club ? `<span class="badge warn">Club</span>` : ""}${p.no_ads ? `<span class="badge">No Ads</span>` : ""}
				<span class="uid">${esc(uid)}</span>
			</div>
			<div class="grid">
				<div class="card">
					<h2>Summary</h2>
					${pDoc ? `<div class="table-wrap"><table><tbody>${summary}</tbody></table></div>` : `<p class="muted">No players/{uid} summary yet.</p>`}
				</div>
				<div class="card">
					<h2>Cloud save</h2>
					${sDoc ? `
						<table><tbody>
							<tr><th>Stars</th><td>${fmt(s.stars)}</td></tr>
							<tr><th>Coins</th><td>${fmt(s.coins)}</td></tr>
							<tr><th>Saved</th><td>${esc(when(sDoc.updateTime))} <span class="muted small">${esc(sDoc.updateTime)}</span></td></tr>
							<tr><th>Version</th><td>${esc(s.version)}</td></tr>
							<tr><th>Device</th><td><code>${esc(s.device_id)}</code></td></tr>
							<tr><th>Size</th><td>${fmt((s.save || "").length)} characters</td></tr>
						</tbody></table>
						<div class="toolbar" style="margin-top:12px"><button class="btn small" id="backup" type="button">Download Backup</button></div>
						<p class="muted small">Read-only: the game keeps the phone's copy over a web edit of the save. Use Give Coins and Sprinkles instead.</p>` : `<p class="muted">No cloud save.</p>`}
				</div>
				${nameCard(uid, names)}
				${grantCard(uid, save, gDoc)}
				${save ? `<div class="card wide"><h2>Save data</h2><details><summary>Show the whole save (JSON)</summary><pre class="small" style="white-space:pre-wrap;word-break:break-word">${esc(JSON.stringify(save, null, 2))}</pre></details></div>` : ""}
			</div>`;
		$("#backup")?.addEventListener("click", () => download(`catcafe-${uid}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ uid, doc: s }, null, 2)));
		wireGrant(uid, save, gDoc);
		wireName(uid, names);
	} catch (e) { failed(e); }
}

// --- Dev grants (coins and Sprinkles) ------------------------------------------

// What the grants document says was given in all, and what the cloud save says
// its game has taken in (the save's dev_grants), as {coins, sprinkles}.
function grantTotals(save, gDoc) {
	const g = decodeFields(gDoc?.fields);
	const t = (save && save.dev_grants) || {};
	const box = (save && save.dev_gift) || {};
	return {
		given: { coins: Number(g.coins || 0), sprinkles: Number(g.sprinkles || 0) },
		taken: { coins: Number(t.coins || 0), sprinkles: Number(t.sprinkles || 0) },
		// Taken in, but still in the gift box: the player hasn't tapped Open.
		box: { coins: Number(box.coins || 0), sprinkles: Number(box.sprinkles || 0) },
		note: g.note || "",
		message: g.message || "",
		boxMessage: (Number(box.coins || 0) >= 0.5 || Number(box.sprinkles || 0) > 0) ? String(box.message || "") : "",
		at: g.at || "",
	};
}

// The player's coins and Sprinkles as best known, once every gift is opened:
// the cloud save's numbers (from their last upload), what waits in its gift
// box, and any grant not taken in yet.
function knownNow(save, totals) {
	return {
		coins: Number(save?.coins || 0) + totals.box.coins + totals.given.coins - totals.taken.coins,
		sprinkles: Number(save?.sprinkles || 0) + totals.box.sprinkles + totals.given.sprinkles - totals.taken.sprinkles,
	};
}

function grantCard(uid, save, gDoc) {
	if (gDoc?.failed) {
		return `<div class="card"><h2>Give Coins and Sprinkles</h2><p class="error">${esc(gDoc.failed.message)}</p>
			<p class="muted small">Publish the Bakery repo's firebase/firestore.rules (it has grants/{uid}) first.</p></div>`;
	}
	if (!save) return `<div class="card"><h2>Give Coins and Sprinkles</h2><p class="muted">Only for a player with a cloud save.</p></div>`;
	const t = grantTotals(save, gDoc);
	const pending = Math.abs(t.given.coins - t.taken.coins) >= 0.5 || t.given.sprinkles !== t.taken.sprinkles;
	const any = t.given.coins !== 0 || t.given.sprinkles !== 0;
	const boxed = t.box.coins >= 0.5 || t.box.sprinkles > 0;
	const now = knownNow(save, t);
	const row = (key, label) => `
		<label for="g-${key}">${label}</label>
		<div><select id="g-${key}-mode" aria-label="${label}: add or set">
			<option value="add">Add</option><option value="set">Set to</option>
		</select> <input id="g-${key}" type="number" step="1" placeholder="0">
		<span class="hint">now ${fmt(now[key])}</span></div>`;
	return `<div class="card">
		<h2>Give Coins and Sprinkles</h2>
		${pending ? `<div class="notice warn"><b>Not in their game yet:</b> ${signed(t.given.coins - t.taken.coins)} coins, ${signed(t.given.sprinkles - t.taken.sprinkles)} Sprinkles. Their game takes it in within 5 minutes while open, or at its next launch. A build from before dev gifts never does.</div>` : ""}
		${boxed ? `<div class="notice warn"><b>In their gift box, not opened yet:</b> +${fmt(t.box.coins)} coins, +${fmt(t.box.sprinkles)} Sprinkles. It goes to their wallet when they tap Open.</div>` : ""}
		${any && !pending && !boxed ? `<div class="notice ok">Their game has taken in every grant, and every gift is opened.</div>` : ""}
		<div class="fields">
			${row("coins", "Coins")}
			${row("sprinkles", "Sprinkles")}
			<label for="g-note">Note</label>
			<div><input id="g-note" type="text" maxlength="200" placeholder="Why (for us; the player never sees it)" style="width:100%"></div>
			<label for="g-message">Message</label>
			<div><input id="g-message" type="text" maxlength="150" placeholder="Enjoy!" style="width:100%">
			<span class="hint">The player sees it when they open the gift, as typed. Empty says "Enjoy!" (in their language).</span></div>
		</div>
		<p class="muted small" id="g-preview"></p>
		<div class="toolbar"><button class="btn small" id="g-give" type="button">Give</button></div>
		<p class="muted small">Given coins and Sprinkles reach them as a gift box they open (with confetti). Taken ones go at once: out of an unopened gift first, then the wallet, never below 0.
		"Now" is their last cloud save (uploaded every 5 minutes while open) plus any gift not opened yet. Coins keep coming in, so "Set to" lands close for coins, not exact.
		Given in all: ${signed(t.given.coins)} coins, ${signed(t.given.sprinkles)} Sprinkles${t.at ? `, last ${esc(when(t.at))}` : ""}${t.note ? ` (${esc(t.note)})` : ""}.${t.message ? ` Last message: "${esc(t.message)}".` : ""}
		${t.boxMessage ? `<br>Message on their unopened gift: "${esc(t.boxMessage)}".` : ""}</p>
	</div>`;
}

function signed(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n)); }

function wireGrant(uid, save, gDoc) {
	const btn = $("#g-give");
	if (!btn || gDoc?.failed) return;
	const t = grantTotals(save, gDoc);
	const now = knownNow(save, t);
	// The change each field asks for, as a whole number (0 when empty).
	const delta = (key) => {
		const raw = $(`#g-${key}`).value.trim();
		if (raw === "") return 0;
		const n = Math.round(Number(raw));
		if (!Number.isFinite(n)) return NaN;
		return $(`#g-${key}-mode`).value === "set" ? Math.max(0, n) - Math.round(now[key]) : n;
	};
	const preview = () => {
		const dc = delta("coins"), ds = delta("sprinkles");
		$("#g-preview").textContent = Number.isNaN(dc) || Number.isNaN(ds) ? "Type whole numbers."
			: dc === 0 && ds === 0 ? "" : `Their game gets ${signed(dc)} coins and ${signed(ds)} Sprinkles.`;
	};
	document.querySelectorAll("#g-coins, #g-sprinkles, #g-coins-mode, #g-sprinkles-mode").forEach((el) => el.addEventListener("input", preview));
	btn.addEventListener("click", async () => {
		const dc = delta("coins"), ds = delta("sprinkles");
		if (Number.isNaN(dc) || Number.isNaN(ds)) return toast("Type whole numbers.", true);
		if (dc === 0 && ds === 0) return toast("Nothing to give.", true);
		const message = $("#g-message").value.trim().slice(0, 150);
		if (message && dc <= 0 && ds <= 0) return toast("A message goes with a gift: give some coins or Sprinkles too.", true);
		if (!confirm(`Give this player ${signed(dc)} coins and ${signed(ds)} Sprinkles?${message ? `\nMessage: "${message}"` : ""}`)) return;
		btn.disabled = true;
		try {
			// Running totals, so the game takes in each grant once. The precondition
			// stops two devs' grants at once from losing one.
			const write = {
				update: { name: docName(`grants/${uid}`), fields: {
					coins: { doubleValue: t.given.coins + dc },
					sprinkles: { integerValue: String(t.given.sprinkles + ds) },
					note: { stringValue: $("#g-note").value.trim().slice(0, 200) },
					// For the player, in place of "Enjoy!". Left out when empty, so
					// the write works under rules from before messages.
					...(message ? { message: { stringValue: message } } : {}),
					by: { stringValue: auth.uid },
				} },
				updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }],
				currentDocument: gDoc ? { updateTime: gDoc.updateTime } : { exists: false },
			};
			await fs("POST", `${FS}:commit`, { writes: [write] });
			toast("Given. Their game takes it in within 5 minutes while open.");
			showPlayer(uid);
		} catch (e) {
			btn.disabled = false;
			const raced = ["FAILED_PRECONDITION", "ALREADY_EXISTS", "NOT_FOUND", "ABORTED"].includes(e.code);
			toast(raced ? "Another grant was made meanwhile. Reloaded: check and give again." : e.message, true);
			if (raced) showPlayer(uid);
		}
	});
}

// --- Names: reports, blocks and strikes ------------------------------------------
//
// name_blocks/{uid}: {blocked, strikes, by, at} (Bakery docs/ACCOUNTS.md,
// "Blocked names"). Blocking a name, in one commit: adds it to the list and one
// strike, puts the made-up name on the player's friend profile and on the
// requests they sent, and deletes the reports about them. The game then asks for a
// new name; at MAX_STRIKES it only allows the made-up one.

const MAX_STRIKES = 3; // Same as PlayerNames.MAX_STRIKES and the rules.

// PlayerNames.made_up(): Godot's String.hash() (djb2, 32 bits) of the uid.
function madeUpName(uid) {
	let h = 5381;
	for (const c of uid) h = (Math.imul(h, 33) + c.codePointAt(0)) >>> 0;
	return `Whiskers ${String(h % 10000).padStart(4, "0")}`;
}

const isMadeUp = (name) => /^Whiskers [0-9]{4}$/.test(name);

async function queryDocs(collection, field, value) {
	const rows = await fs("POST", `${FS}:runQuery`, { structuredQuery: {
		from: [{ collectionId: collection }],
		...(field ? { where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: { stringValue: value } } } } : {}),
		limit: 300,
	} });
	return rows.filter((r) => r.document).map((r) => ({ path: r.document.name.slice(DOCS.length + 1), ...decodeFields(r.document.fields) }));
}

// Everything the panel knows about one player's name.
async function nameState(uid) {
	const [profile, blocks, player] = await Promise.all([getDoc(`profiles/${uid}`), getDoc(`name_blocks/${uid}`), getDoc(`players/${uid}`)]);
	const b = decodeFields(blocks?.fields);
	return {
		profile: !!profile, blocksDoc: blocks,
		shown: profile ? decodeFields(profile.fields).name || "" : decodeFields(player?.fields).name || "",
		blocked: b.blocked || [], strikes: Number(b.strikes || 0), at: b.at || "",
	};
}

// The list keeps each blocked name as typed and in small letters. The rules'
// lower() changes only A to Z, so a name with accents is also kept the way
// lower() leaves it.
function nameForms(name) {
	const az = (s) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
	return [name, name.toLowerCase(), az(name), az(name.toUpperCase())];
}

function writeBlocks(uid, st, blocked, strikes) {
	return {
		update: { name: docName(`name_blocks/${uid}`), fields: {
			blocked: { arrayValue: { values: blocked.map((n) => ({ stringValue: n })) } },
			strikes: { integerValue: String(strikes) },
			by: { stringValue: auth.uid },
		} },
		updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }],
		currentDocument: st.blocksDoc ? { updateTime: st.blocksDoc.updateTime } : { exists: false },
	};
}

async function blockName(uid, name) {
	const st = await nameState(uid);
	if (!name || isMadeUp(name)) return toast("That is a made-up name: there is nothing to block.", true), false;
	if (st.blocked.includes(name)) return toast("That name is already blocked.", true), false;
	if (!st.profile) return toast("This player has no friend profile, so no other player sees their name.", true), false;
	const strikes = st.strikes + 1;
	const made = madeUpName(uid);
	if (!confirm(`Block the name "${name}"?\n\nFriends see "${made}" from now on. This is strike ${strikes} of ${MAX_STRIKES}.${strikes >= MAX_STRIKES ? "\nThey can't choose a name any more." : "\nTheir game asks them to choose a new name."}`)) return false;
	const [asked, reports] = await Promise.all([queryDocs("requests", "from", uid), queryDocs("reports", "to", uid)]);
	const rename = (path) => ({ update: { name: docName(path), fields: { name: { stringValue: made } } }, updateMask: { fieldPaths: ["name"] }, currentDocument: { exists: true } });
	const names = [...new Set([...st.blocked, ...nameForms(name)])];
	// Only a name still shown is replaced: they may have changed it since the report.
	const same = (n) => String(n).toLowerCase() === name.toLowerCase();
	await fs("POST", `${FS}:commit`, { writes: [
		writeBlocks(uid, st, names, strikes),
		...(same(st.shown) || strikes >= MAX_STRIKES ? [rename(`profiles/${uid}`)] : []),
		...asked.filter((r) => same(r.name) || strikes >= MAX_STRIKES).map((r) => rename(r.path)),
		...reports.map((r) => ({ delete: docName(r.path) })),
	] });
	toast(`Blocked. Strike ${strikes} of ${MAX_STRIKES}.`);
	return true;
}

// Takes the newest block and its strike back (a mistake).
async function undoBlock(uid) {
	const st = await nameState(uid);
	if (!st.strikes) return false;
	const newest = (st.blocked[st.blocked.length - 1] || "").toLowerCase();
	const last = st.blocked.find((n) => n.toLowerCase() === newest) || ""; // As it was typed.
	const left = st.blocked.filter((n) => n.toLowerCase() !== newest);
	const strikes = st.strikes - 1;
	if (!confirm(`Take back the last strike, and allow "${last}" again?\n\n${strikes} strike(s) are left. The player can choose the name again in Settings → Account.`)) return false;
	await fs("POST", `${FS}:commit`, { writes: [strikes > 0 ? writeBlocks(uid, st, left, strikes)
		: { delete: docName(`name_blocks/${uid}`), currentDocument: { updateTime: st.blocksDoc.updateTime } }] });
	toast("Taken back.");
	return true;
}

// Runs a button's action; reloads when it did something.
function act(button, action, reload) {
	button.addEventListener("click", async () => {
		button.disabled = true;
		try {
			if (await action()) return reload();
		} catch (e) {
			toast(["FAILED_PRECONDITION", "ALREADY_EXISTS", "ABORTED"].includes(e.code) ? "Someone changed this meanwhile. Try again." : e.message, true);
		}
		button.disabled = false;
	});
}

function nameCard(uid, st) {
	if (st.failed) return `<div class="card"><h2>Name</h2><p class="error">${esc(st.failed.message)}</p></div>`;
	const can = st.profile && st.shown && !isMadeUp(st.shown);
	return `<div class="card">
		<h2>Name</h2>
		<table><tbody>
			<tr><th>${st.profile ? "Friends see" : "Name (no friends yet)"}</th><td>${esc(st.shown || "(no name)")}</td></tr>
			<tr><th>Strikes</th><td>${st.strikes} of ${MAX_STRIKES}${st.at ? ` <span class="muted small">last ${esc(when(st.at))}</span>` : ""}</td></tr>
			${st.blocked.length ? `<tr><th>Blocked</th><td>${esc(st.blocked.filter((n, i, all) => all.findIndex((m) => m.toLowerCase() === n.toLowerCase()) === i).join(", "))}</td></tr>` : ""}
		</tbody></table>
		<div class="toolbar" style="margin-top:12px">
			${can ? `<button class="btn small" id="n-block" type="button">Block Name</button>` : ""}
			${st.strikes ? `<button class="btn ghost small" id="n-undo" type="button">Undo Last Strike</button>` : ""}
		</div>
		<p class="muted small">Blocking shows "${esc(madeUpName(uid))}" to friends at once and gives one strike. The game asks for a new name at its next start. After ${MAX_STRIKES} strikes they can't choose a name. They keep their cafe and what they bought.</p>
	</div>`;
}

function wireName(uid, st) {
	const block = $("#n-block"), undo = $("#n-undo");
	if (block) act(block, () => blockName(uid, st.shown), () => showPlayer(uid));
	if (undo) act(undo, () => undoBlock(uid), () => showPlayer(uid));
}

async function showReports() {
	view.innerHTML = `<p class="loading">Loading reports…</p>`;
	try {
		const reports = await queryDocs("reports");
		// One row for each reported player and name.
		const groups = new Map();
		for (const r of reports) {
			const key = `${r.to}/${r.name}`;
			if (!groups.has(key)) groups.set(key, { uid: r.to, name: r.name, at: r.at, paths: [] });
			const g = groups.get(key);
			g.paths.push(r.path);
			if (r.at > g.at) g.at = r.at;
		}
		const rows = await Promise.all([...groups.values()].map(async (g) => ({ ...g, st: await nameState(g.uid) })));
		rows.sort((a, b) => b.paths.length - a.paths.length || (a.at < b.at ? 1 : -1));
		view.innerHTML = `
			<h1>Name Reports</h1>
			<p class="muted">Names that players reported in the Friends tab. Block Name gives a strike and clears every report about that player. Dismiss deletes the report and changes nothing for the player.</p>
			${rows.length ? `<div class="table-wrap"><table>
				<thead><tr><th>Reported name</th><th>Friends see now</th><th>Reports</th><th>Strikes</th><th>Last report</th><th></th></tr></thead>
				<tbody>${rows.map((g, i) => `<tr>
					<td><a href="#/player/${esc(g.uid)}">${esc(g.name)}</a></td>
					<td>${g.st.profile ? esc(g.st.shown || "(no name)") : `<span class="muted">account deleted</span>`}</td>
					<td>${g.paths.length}</td><td>${g.st.strikes} of ${MAX_STRIKES}</td><td>${esc(when(g.at))}</td>
					<td><button class="btn small" data-block="${i}" type="button">Block Name</button> <button class="btn ghost small" data-dismiss="${i}" type="button">Dismiss</button></td>
				</tr>`).join("")}</tbody></table></div>` : `<p class="muted">No reports.</p>`}`;
		rows.forEach((g, i) => {
			act($(`[data-block="${i}"]`), () => blockName(g.uid, g.name), showReports);
			act($(`[data-dismiss="${i}"]`), async () => {
				await fs("POST", `${FS}:commit`, { writes: g.paths.map((p) => ({ delete: docName(p) })) });
				return true;
			}, showReports);
		});
		markReports(reports.length);
	} catch (e) { failed(e); }
}

// The number of reports waiting, on the Reports link.
function markReports(count) {
	const link = $('#nav a[data-view="reports"]');
	if (link) link.textContent = count ? `Reports (${count})` : "Reports";
}

// --- Config ---------------------------------------------------------------

async function showConfig() {
	view.innerHTML = `<p class="loading">Loading config…</p>`;
	try {
		const doc = await getDoc("config/app");
		const c = decodeFields(doc?.fields);
		view.innerHTML = `
			<h1>Config</h1>
			<div class="grid"><div class="card">
				<h2>config/app</h2>
				${doc ? `<table><tbody>${Object.keys(c).sort().map((k) => `<tr><th>${esc(k)}</th><td>${esc(JSON.stringify(c[k]))}</td></tr>`).join("")}</tbody></table>` : `<p class="muted">No config/app document.</p>`}
				<p class="muted small"><code>min_version</code> is the oldest Play build allowed to play (the game's UpdateGate). Change it in the Firebase console for now.</p>
			</div></div>`;
	} catch (e) { failed(e); }
}

boot();
