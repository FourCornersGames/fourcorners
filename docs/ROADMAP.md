# Roadmap: studio website

Last update: 2026-12-06 (home page motion as CSS scroll-driven animations, smooth in Chrome and Firefox; games in order YarnToss, Whiskers Cafe, Loaf Logic). Keep this file current in the same session as each change.

Status keys: `[ ]` open, `[~]` in work. Delete an item when it is done. Git history keeps the record.

Rules: Jay approves every push to the live site. Everything is in English and French (Quebec French, "vous"). Self-hosted only: no third-party scripts, fonts, analytics or cookies. The old design is kept in the tag `site-before-redesign-2026-12-06`.

## Next

- [ ] YarnToss Instagram smart link (`/yarntoss/get/`, `/fr/yarntoss/get/`, logic in `yarntoss/get/go.js`): put the App Store Connect provider token in `PROVIDER_TOKEN`. Until then, App Store links from it carry no campaign (`pt`, `ct`). Play links already carry `utm_campaign` from `?c=<name>`.
- [ ] Phone check of the new home page on a real phone: the scroll motion (CSS scroll-driven animations since 2026-12-06), the fixed header over the hero, and reduced motion. The Pocket Quest line wraps its arrow onto a second line on narrow phones.
- [ ] French art: the YarnToss and Whiskers Cafe feature images have English text baked in. Make French versions for the French pages.
- [ ] Bring the new look to the game pages (YarnToss, Whiskers Cafe, Pocket Quest): the same stage style and motion as the home page. Only the Loaf Logic page has the new style now.
- [ ] Contrast check with a tool on the YarnToss and Whiskers Cafe stage gradients (checked by eye only).
- [ ] Loaf Logic page: the gallery crops the play and win screenshots a little (`style.css`, gallery `aspect-ratio: 9/16`). Show them whole.
- [ ] Loaf Logic page: replace the small inline styles on the hero logo and the spotlight figure with rules in `style.css`.
- [ ] Discord: check if the server has a French channel before the site says so.

## Later

- [ ] When Loaf Logic, Whiskers Cafe or Pocket Quest launches: change its status pill, add its store badges, and update the trademark line if a new store is added.
- [ ] Loaf Logic store badges and policy updates for real ads (Loaf Logic `docs/ROADMAP.md`, Phase 3).
- [ ] A press kit page (logos, screenshots, short text) for each released game.
