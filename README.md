# fourcorners

The Four Corners Games studio site, served at https://fourcornersgames.ca
(GitHub Pages, see `CNAME`). Plain static HTML and one stylesheet, no build
step. Every page exists in English and French (Quebec's language rules), and
each links to its other-language twin.

## Layout

```
/                      studio home (games, about, contact)
/fr/                   French home
/cookies.html          website privacy and cookies (the site itself, not the games)
/fr/temoins.html       its French twin
/refunds.html          refund policy for purchases in all three games
/fr/remboursements.html  its French twin
/yarntoss/             YarnToss game page
/yarntoss/privacy.html, terms.html, delete-account.html
/fr/yarntoss/          French game page
/fr/yarntoss/confidentialite.html, conditions.html, supprimer-compte.html
/yarntoss/img/         game art (webp) for the game page and home card
/catcafe/              Whiskers Cafe game page (the game's repo is FourCornersGames/Bakery)
/catcafe/privacy.html, terms.html, delete-account.html
/fr/catcafe/           French game page
/fr/catcafe/confidentialite.html, conditions.html, supprimer-compte.html
/catcafe/img/          Whiskers Cafe art (webp), made from the game's own PNGs
/idleadventure/        Pocket Quest game page
/idleadventure/privacy.html, terms.html, delete-account.html
/fr/idleadventure/     French game page
/fr/idleadventure/confidentialite.html, conditions.html, supprimer-compte.html
/idleadventure/img/    Pocket Quest art (webp), made from the game's own original art
/primaldawn/           Primal Dawn (in testing): text-only page, noindex, not linked from the home page yet
/primaldawn/privacy.html, terms.html, delete-account.html
/fr/primaldawn/        its French twin
/fr/primaldawn/confidentialite.html, conditions.html, supprimer-compte.html
/assets/fonts/         self-hosted Host Grotesk (night pages), Lato (studio) and Baloo 2 (YarnToss), with their OFL licences
/assets/night/         the night design: home page and the three released games' pages (see below)
/brand/                logo files and the logo animation script
/404.html
/robots.txt            allows everything, points to the sitemap
/sitemap.xml           every public page with its other-language twin; made by tools/sitemap.py
/favicon.svg           the icon (follows light/dark), plus favicon.ico (16/32/48, for older
/apple-touch-icon.png  browsers) and the 180 px iPhone home-screen icon, both made from brand/
```

**After adding, removing or renaming a page, run `python3 tools/sitemap.py`**
and commit the new `sitemap.xml`. It skips `/dev/`, the 404 page and any page
marked `noindex` (the redirect stubs). New pages need a `<title>`, a
`<meta name="description">`, the three icon `<link>`s and the hreflang pair.

Fonts and images are all self-hosted, so visiting the site never contacts a
third party (the privacy policies rely on that).

## Night design (2026-12-23)

The home page and the YarnToss, Whiskers Cafe and Loaf Logic pages, in both languages, use the night
design in `/assets/night/`. They don't load `style.css` or `site.js`; every other page still does.

- `home.css`, `home.js`: the home page. `home.js` draws the intersection with three.js
  (`three.min.js`, r160, MIT, self-hosted). Scrolling moves the camera between the key frames in `K`,
  one corner per game, and "Meet <game>" flies into that corner's screen before its page opens.
  A little scroll in one direction picks the next corner and starts one smooth move; the page's own scroll
  position catches up behind the pinned words (`seat`, `go` and `rests` in `home.js`). Don't replace this with
  CSS scroll-snap: mouse wheels spring back and swipes get stuck at the last corner.
  Four cars, one per lane and timed never to meet, drive in the opening view only.
  The opening view has a "See our games" cue that goes away at the first scroll (`#cue`), and its corners are links:
  `pick` in `home.js` tells which corner is under the pointer. If still-top changes, update the numbers there.
- `/assets/badges/`: the official App Store and Google Play badges. Use them unmodified, App Store first, both
  the same height (40px or more), with a quarter of that height clear around them. No hover effects.
- `game.css`, `game.js`: the game pages. The first pictures in `.dev` are in the same order as `SHOT` in
  `home.js`, so the page opens on the gameplay you flew into. Change both together.
- **Without 3D** (none available, too slow, no graphics card, or it crashes), `home.js` switches to
  `flat()`: the same scroll between pictures of the scene, `img/still-*.webp` (`-m` for tall windows).
  Phones get a lighter 3D scene (`lite`). With scripts off, `noscript.css` stacks the same pictures. With
  reduced motion, nothing moves by itself.
- To test the 3D on a computer without a graphics card, open `/#hq`: it skips the speed checks.
- Don't put `overflow` on `body` in these pages: it takes over the page's scrolling on iPhones.
- `img/bg-*.webp` (each corner without its screen, `-m` for phones) and `img/still-*.webp` are renders of
  the home scene. Remake them if the scene changes.
- `img/` and `img/fr/` screenshots are cropped from the App Store listings (English and French). Swap in
  the original captures if you have them.
- After changing a css or js file here, raise its `?v=` date in all eight pages.
- ToppleBLOBS is on the home page as "coming soon" and has no page yet; its button goes to Discord. Its
  giraffe is a real level from the game. Pocket Quest is not on the home page (it isn't releasing soon),
  but its pages stay up.

## Chess Analyzer (2026-12-19)

Chess Analyzer, a free chess game review (Stockfish runs in the visitor's
browser), is its own site: https://chess.fourcornersgames.ca, on Firebase
Hosting (project `fcg-chess`). Code, privacy pages and deploy are in its repo
(`FourCornersGames/Chess`). It has no accounts and no cookies. This site only
links to it (footer "Other projects") and mentions it on the website privacy
page (`cookies.html`, `fr/temoins.html`). Do not add Chess Analyzer pages here.

## Bolt Bucket moved (2026-11-17)

Bolt Bucket (it was called Shop Hand) no longer lives in this repo. It is its own site:
https://boltbucket.fourcornersgames.ca, on Firebase Hosting. Its code, tests, privacy pages and deploy
script are in the app repo (`FourCornersGames/BoltBucket`, local folder `DroidTycoonCompanion`, folder `web/`).
Do not add Bolt Bucket pages here.

- **The redirect stubs stay.** `/shophand/` and `/fr/shophand/` (index, privacy, terms, delete-account and the
  French twins) are small redirect pages to the new site. They keep the `#fragment`. Never delete them: old links
  and installed copies still use them.
- `shophand/sw.js` and `fr/shophand/sw.js` are self-destroying service workers. They delete the old
  `shophand*` caches, unregister themselves and send open pages to the new site. Keep them here for a long
  time, so every browser that still has the old worker finds them. The old manifests are gone on purpose.
- `cookies.html` and `fr/temoins.html` only say that Bolt Bucket has its own site and policy.
- The dev panel stays here: `/dev/boltbucket/` (see "Dev panel" below). `/dev/shophand/` is a redirect stub.

## Studio-wide legal pages

`/cookies.html` (and `/fr/temoins.html`) says the site sets **no cookies**, has
no analytics, ads, pixels or embeds, and has no forms, which is why there is no
cookie banner. Keep it true: before adding analytics, a cookie, an embedded
video/map/widget, a third-party font or script, or a form, update that page
(both languages) and, where the law requires it (Quebec's Law 25, the EU/UK),
add a consent prompt that is off by default. `/refunds.html` (and
`/fr/remboursements.html`) summarizes the purchase rules in each game's terms;
change both if the terms change. Both are linked from every page's footer
(Policies column) and from each game page's Help & legal section.

The footer has five columns: the brand, Games (the game pages), Other
projects (Guides, Chess Analyzer, Bolt Bucket), Policies and Studio. The Guides
link stays in the footer on every page: it is the hub's sitewide internal link
(search visibility), so don't move it behind another page. Each game's own privacy policy, terms and deletion page
are linked from that game's page (top bar and Help & legal), not from the
footer.

Every footer names the registered partnership, Four Corners G.P. on English
pages and Quatre Coins S.E.N.C. on French ones (its declared English and
French names), and so does each game's privacy policy, terms and deletion
page. The "Who we are" sections and the home page give both names. The studio
name itself is Four Corners Games on English pages and Jeux Quatre Coins on
French ones (header, footer, titles and text); "le Four Corners", the place the
studio is named after, stays as is.

Colour contrast: text colours were checked against WCAG AA (4.5:1) in light
and dark (see the comment at the top of `style.css`); check new colours the
same way.

## Old URLs are redirect stubs - keep them

`/privacy.html`, `/terms.html`, `/delete-account.html` and
`/fr/confidentialite.html`, `/fr/conditions.html`, `/fr/supprimer-compte.html`
were the YarnToss legal pages before they moved under `/yarntoss/`. Shipped
game builds (`scripts/legal_links.gd` in YarnToss) and the Play Console
listing may still point at them, so they stay as small redirect pages
(meta refresh + JS that keeps any `#fragment`). Never delete them.

The three `/cardgame/` pages and their `/fr/cardgame/` twins are the same kind of
stub: they lead to `/primaldawn/`. Test builds of the game open them. Keep them.

## Each game has its own legal pages

A privacy policy has to describe what that specific game collects, so each
game gets its own set under `/<game>/` (and `/fr/<game>/`), with its own
account-deletion page if it has accounts. To add a game:

1. Copy `yarntoss/` and `fr/yarntoss/` to the new game's folder.
2. Rewrite the privacy policy for what the new game actually does (data,
   services, ages, purchases, ads). Keep the shared parts (who we are, your
   rights, the CAI, security, contact).
3. Add a `.theme-<game>` block in `style.css` (colours and display font, plus
   the game-page tokens `--pop`, `--ink`, `--go`, `--go-shade`) and put it on
   each page's `<body>`.
4. Add the game to both home pages (a corner in `assets/night/home.js`) and to the Games
   column of every page's footer, and add it to the refund policy and the website privacy page's list
   of games (both languages).

## Whiskers Cafe

Whiskers Cafe (named 2026-11-07; it was CatCafe, then briefly Whisker's Cafe) is the cat bakery game (`ca.fourcornersgames.catcafe`,
Firebase project `catcafe-97a16`). If the name changes, change the page text,
not the `/catcafe/` URLs: the Play Console and the game's Google sign-in screen
link to them. Its legal pages already describe rewarded ads (AdMob) and Google
Play purchases (Sprinkles, No Ads, Bakery Club), which the game adds in its M4
milestone; update them if what ships differs. It is out on
Google Play and the App Store (December 2026). `catcafe/img/` is the app icon,
characters and the village picture from `assets/art/` in the game's repo, and
`feature.webp` / `og.jpg` are made from them; its store screenshots are in
`assets/night/img/`.

## Pocket Quest

Pocket Quest (named 2026-11-07; it was IdleAdventure) is the fantasy idle RPG (`ca.fourcornersgames.idleadventure`,
Firebase project `idleadventure-fcg`, repo `../IdleAdventure`). Its privacy
policy describes what the game does as of November 2026: anonymous Firebase
accounts, one cloud save per server with five older copies (Firestore, US),
random hero names, World / System chat and private messages with block and
report (Realtime Database, US), Google Play Games linking, and server time.
Purchases (Google Play) and rewarded ads (AdMob with Google's consent form)
are described as coming; update the pages when they ship, and when rankings,
Families or the Arena make more of a player visible to others. The
delete-account page describes Settings -> Account -> Delete Account; the game
must have that button before the page is used in Play Console's Data safety
form. There is no store art yet: `idleadventure/img/` holds the hero rigs,
creatures, a familiar and a hunting ground from the game's own original art
(never third-party sprites), and `feature.webp` / `og.jpg` are made from them.
Swap in the real feature graphic and screenshots once they exist.

## Game art

`yarntoss/img/` holds web copies of the YarnToss Play Store listing art
(`assets/store_listing/` in the YarnToss repo: feature graphic, screenshots,
icon) and a few character sprites, resized and converted to webp. Only
listing/marketing art belongs here - don't publish game builds or asset
dumps (see the web-build retirement note in YarnToss's `CLAUDE.md`).

## Discord notices

Two things post to the team Discord channel, through the same webhook
YarnToss uses:
- **Commits:** a repo webhook (Settings -> Webhooks) pointed at the Discord
  webhook URL with `/github` on the end, content type `application/json`.
  Posts every push, on any branch.
- **"Site updated"**: `.github/workflows/site-live-discord.yml`, on every push
  to `main`. It waits for GitHub Pages to finish building that commit, then
  posts that it's live (or that the build failed, or never finished within
  10 minutes). Needs the plain webhook URL (no `/github`) as the
  `DISCORD_WEBHOOK_URL` repo secret; without it the workflow does nothing.

## Dev panels: the gateway (`/dev/`)

`/dev/` is the way into every game's dev panel (James, 2026-11-06). **One
sign-in**: the email and password are tried on each game's own Firebase project
at once (each game has its own accounts), each game's own rules decide whether
that account is a dev there, and a card per game says **Open** or why not ("no
account with this email and password", "not a dev here yet: needs ..."). Each
game's session is kept in `sessionStorage` under the keys its panel already
reads (`ia-dev-*`, `yt-dev-*`, `bk-dev-*`, `sh-dev-*`, `cg-dev-*`, `ll-dev-*`), so a panel opens signed in. A panel
with no session sends you to `/dev/#<game>` and comes back after sign-in;
**Sign out** in any panel signs out of all of them; every panel has an
**All Games** link. For one sign-in to open every game, give your dev account
the **same email and password** in each game's Firebase project. To add a game:
a `GAMES` entry in `dev/gateway.js` (public API key, project, panel path,
sessionStorage keys, how it decides who is a dev). The gateway borrows the
Pocket Quest panel's stylesheet.

## Dev panel (`/dev/bakery/`, Whiskers Cafe)

The players (each one's `players/{uid}` summary, newest first, with a
search), a player page (the summary, the cloud save's stars, coins, device and
version, the whole save as JSON, a backup download) and `config/app`.
**Give Coins and Sprinkles** on a player page (2026-12-13) writes running
totals to `grants/{uid}`; the game takes in what its save hasn't yet, within 5
minutes while open or at its next launch (Bakery `docs/CLOUD_SAVE.md`, "Dev
grants"). **Reports** (2026-12-24) lists the names that players reported, with Block Name
and Dismiss; a player page has Block Name and Undo Last Strike (Bakery
`docs/ACCOUNTS.md`, "Blocked names"). The save itself is never edited here: the game keeps the phone's
copy over a web edit. The Bakery repo's rules give `isDev()` accounts
(`devs/{uid}` with `enabled: true`) read access to `players/`, `saves/`,
`names/`, `devs/`, `grants/`, `reports/`, `name_blocks/`, `profiles/` and
`requests/`, and write access to `grants/` and `name_blocks/` (plus a made-up
name in place of a blocked one). Whiskers Cafe needs **Email/Password sign-in switched on**
(Authentication → Sign-in method) and a dev login with a `devs/{uid}` document.

## Dev panel (`/dev/loaflogic/`, Loaf Logic)

Read-only, no names. Two lists that are not linked, so never add them up:
- **Play Stats** (`players/{uid}`): players of 14 or over who said Yes to "Share
  Play Stats?" (1.44.0 or later): level, stars, coins, themes, ads watched,
  sessions, days played, version, last seen. Empty until stats are switched on
  (IfIFits `docs/PLAYER_SUMMARY_PLAN.md`).
- **Cloud Saves** (`saves/{uid}`): players who tapped Sign In.

The IfIFits repo's rules give `isDev()` accounts (`devs/{uid}` with
`enabled: true`) read access. It needs **Email/Password sign-in switched on**
and a dev login (IfIFits `docs/ACCOUNTS.md`, "Dev panel").

## Dev panel (`/dev/yarntoss/`)

A hidden page for the YarnToss devs: both leaderboards, every player's full
cloud save (click a name) with editing, rename history, `config/*` docs, and
dev messages that pop up in every open game. Not linked from anywhere and
marked `noindex`, but the URL is not the protection: everything goes through
Firestore with the dev's own login, and the rules only allow it for accounts
whose `scores/{uid}` has `is_dev: true` (see YarnToss's `docs/firebase.md`,
"Web dev panel"). It's the one page that talks to a third party (Google's
Firebase APIs), and only once a dev signs in.

- Sign in with the **email and password** of a dev account (Play Games-only
  accounts can't sign in on the web; YarnToss's doc says how to add one).
- `dev/yarntoss/game-data.js` holds the names of achievements, catalogue
  entries, skins, cosmetics, Workshop upgrades and rooms, copied from the game.
  After changing any of those in YarnToss, regenerate it:
  `python tools/yarntoss_dev_data.py ../YarnToss`
- What the panel can edit (`EDITABLE` in `app.js`) must match what the game
  adopts after a dev edit (`CloudSave._adopt_field()` in YarnToss).

## Dev panel (`/dev/idleadventure/`)

A hidden page for the Pocket Quest devs: the servers, each server's players
(characters, chat names, names held, dev / ban flags), and a player page that
releases or changes a name, sets Dev / Banned, edits the cloud save (a few
quick fields or the raw JSON, with a backup download) and restores a cloud
history copy. Not linked from anywhere and marked `noindex`, but the URL is not
the protection: everything goes through Firestore and the Realtime Database with
the dev's own login, and the game's rules only allow it for accounts with
`admins/{uid}` in both (the Pocket Quest repo's `firebase/` rules and
`docs/multiplayer.md`, "Dev panel", which also has the one-time setup). Like
the YarnToss panel, it only talks to Google's Firebase APIs once a dev signs in.

- Sign in with the **email and password** of an admin account (guest and Play
  Games accounts can't sign in on the web).
- A save edit raises `save_counter` by 1000 so the player's game takes it at
  its next launch; edit while that player's game is closed, or the running game
  overwrites it. Change `COUNTER_BUMP` / `encodeSave()` in `app.js` together
  with the game's `OnlineRules` if the save document's shape changes.

## Dev panel (`/dev/boltbucket/`)

A hidden page for the Bolt Bucket admins (Firebase project `shophand-fcg`; the page is https://boltbucket.fourcornersgames.ca; `/dev/shophand/` is a redirect stub to this panel):
the players, a player page and the **Trusted** switch. Not linked from anywhere and marked `noindex`,
but the URL is not the protection: everything goes through Firestore with the dev's own login, and the
rules only allow it for accounts with `admins/{uid}` and `enabled: true` (`isAdmin()` in the app repo's
`firebase/firestore.rules`; plan in `docs/WEB_PLAN.md`, "Dev panel"). Like the other panels, it only talks
to Google's Firebase APIs once a dev signs in, and the `/dev/` gateway opens it (its Bolt Bucket card checks
the `admins/{uid}` document).

- **Privacy rule (owner decision, strict): the studio never sees players' emails or real names.** The panel
  shows only the player's chosen name, the uid, the account kind (`guest`, `google` or `email`, saved by the
  page in `users/{uid}.kind`) and the save data. It never reads Auth user records (no Identity Toolkit
  lookups), emails, display names or photos. Keep it that way when you add features.
- **Players:** every `users` document, newest save first, 100 at a time with **Load more**. Search is by name
  and covers the rows loaded so far. Columns: name, kind, last save, droids owned, Trusted.
- **Player page** (`#/player/<uid>`): name, uid, kind, last save, a summary of the save, the whole save as
  JSON (collapsed), **Download backup** (the same JSON the Bolt Bucket page imports) and **Rename**. The rules
  let an admin change only `name`, with `updated` set to the server time, so the player's device takes the
  new name at its next sync.
- **Trusted:** on creates `art_readers/<uid>` (`{by, at}`, after a confirm), off deletes it. Trusted players
  can see the droid images (`private_art`). Only trust people you know. Read-only for everything else: the
  panel cannot edit a save.
- Sign in with the **email and password** of the admin account (the same email and password as the other
  games). The `admins/{uid}` document is made in the Firebase console, never by a client.

## Dev panel (`/dev/cardgame/`, Card Game)

A hidden page for the Card Game devs (Firebase project `cardgame-fcg`; "Card Game" is a working name). It shows
who asked for access to the web Card Editor and lets a dev give or remove access with one click. Not linked from
anywhere and marked `noindex`; the protection is the Firestore rules, which only allow it for accounts with an
`admins/{uid}` document with `enabled: true` (CardGame repo). It talks only to Google's Firebase APIs, with the
dev's own login (REST, no SDK). The `/dev/` gateway opens it (its Card Game card checks `admins/{uid}`).

- **Access requests** (`access_requests/{uid}`): newest first, with name, note, short uid (click to copy) and date.
  **Give access** creates `editors/{uid}` (`enabled: true`, the name, the server time) and deletes the request in
  one commit. **Dismiss** deletes the request.
- **Editors** (`editors/{uid}`): **Disable** / **Enable**, **Remove** and an inline rename (1 to 40 characters).
- **Account tags**: **Mark as tester** or **Mark as dev** takes the player's 8-character friend code (not a uid)
  and an optional note. An account has one tag at a time. The game server reads the tag on every request.
  - **Dev** (`devs/{uid}`): every card, unlimited coins, the ready-made decks, the test rules and the dev tools.
    Other players see a DEV badge.
  - **Tester** (`testers/{uid}`): the ready-made decks, and nothing else.
  - Both hold `enabled`, the note and the server time. **Turn off** / **Turn on** and **Remove**.
    The note is for us (which device): never a real name or an email.
- **Drafts inbox** (read-only): counts per kind and the newest 50 drafts. Import them into the game with
  `node tools/pull_drafts.mjs` in the CardGame repo. Draft art is listed without its `b64` field (a field mask);
  **Estimate size** reads the images one at a time to add up their size.
- **One-time setup:** turn on Email/Password sign-in in the `cardgame-fcg` Firebase project. Create a dev login
  with the same email and password as the other games. Then run `node tools/editors.mjs admin-add <uid>` in the
  CardGame repo to make that account an admin.
