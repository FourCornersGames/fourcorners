# Roadmap: studio website

Last update: 2026-12-19 (footer "Other projects" column, Chess Analyzer).

Status keys: `[ ]` open, `[~]` in work. Delete an item when it is done. Git history keeps the record.

Rules: Jay approves every push to the live site. Everything is in English and French (Quebec French, "vous"). Self-hosted only: no third-party scripts, fonts, analytics or cookies. The old design is kept in the tag `site-before-redesign-2026-12-06`.

## Next

- [ ] Chess Analyzer: merge the footer "Other projects" column (it links to https://chess.fourcornersgames.ca) only once that site is live. Then submit chess.fourcornersgames.ca in Google Search Console and Bing Webmaster Tools.
- [ ] Decide whether to drop the Bolt Bucket line from the home page now that the footer links to Bolt Bucket on every page (it was added 2026-12-16 to connect the two sites for search).
- [~] Guides (search content): each guide lives in `guides/<slug>/` and `fr/guides/<slug>/`, is in the sitemap, and is listed on the hub (`/guides/`, `/fr/guides/`). The only site link to the hub is the footer "Guides" link (in the "Other projects" column since 2026-12-19, still on every page). Never link comparison guides (ones that name other studios' games) from the home page or game pages; guides only about our games may be linked from their game page. Loaf Logic stays first on the hub. After each new guide, submit its URL in Google Search Console and Bing Webmaster Tools.
- [ ] Whiskers Cafe guide: add the Google Play link (`ca.fourcornersgames.catcafe`) when the listing is public. It links only to `/catcafe/` now.
- [ ] Next guides: Loaf Logic-only articles (for example "A cat puzzle game without timers or pressure"). Jay picks the topic.
- [ ] Between 2026-12-25 and 2027-01-01: repeat the ChatGPT genre searches for Loaf Logic, YarnToss and Whiskers Cafe, and compare with the first test.

- [ ] Phone check of the new home page on a real phone: the scroll motion (CSS scroll-driven animations since 2026-12-06), the fixed header over the hero, and reduced motion. The Pocket Quest line wraps its arrow onto a second line on narrow phones.
- [ ] French art: the YarnToss and Whiskers Cafe feature images have English text baked in. Make French versions for the French pages.
- [ ] Bring the new look to the game pages (YarnToss, Whiskers Cafe, Pocket Quest): the same stage style and motion as the home page. Only the Loaf Logic page has the new style now.
- [ ] Contrast check with a tool on the YarnToss and Whiskers Cafe stage gradients (checked by eye only).
- [ ] Loaf Logic page: the gallery crops the play and win screenshots a little (`style.css`, gallery `aspect-ratio: 9/16`). Show them whole.
- [ ] Loaf Logic page: replace the small inline styles on the hero logo and the spotlight figure with rules in `style.css`.
- [ ] Discord: check if the server has a French channel before the site says so.

## Later

- [ ] When Whiskers Cafe or Pocket Quest launches: change its status pill, add its store badges, and update the trademark line if a new store is added.
- [ ] A press kit page (logos, screenshots, short text) for each released game.
