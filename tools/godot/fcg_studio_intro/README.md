# Four Corners loading animation (Godot)

The standard studio intro for every Four Corners Games mobile app.
It is the first scene on each launch. It lasts about 3.4 seconds. A tap skips it.

1. The boot splash shows the square four-corners logo on white.
2. The blue corner flashes 4 times.
3. The corners slide apart and "Four Corners Games" forms between them.
   In French it shows "Jeux Quatre Coins".
4. The screen fades into the app's first scene.

This folder (`fourcorners/tools/godot/fcg_studio_intro/`) is the only master copy.
Each app has a copy in `res://addons/fcg_studio_intro/`. Do not edit an app's copy.
Edit this folder, then copy it to each app again.

The design system ("Four Corners Design System" artifact) has the rules for the intro.

## Add it to an app

1. Copy the files into the app:

   ```powershell
   .\install.ps1 -App C:\Users\James\Projects\<Repo>\app
   ```

2. In `project.godot`, set the first scene and the boot splash:

   ```ini
   [application]
   run/main_scene="res://addons/fcg_studio_intro/studio_intro.tscn"
   boot_splash/bg_color=Color(1, 1, 1, 1)
   boot_splash/image="res://addons/fcg_studio_intro/studio_splash.png"
   boot_splash/fullsize=false
   boot_splash/use_filter=true
   ```

3. Add the intro settings (both are optional):

   ```ini
   [fcg]
   studio_intro/next_scene="res://ui/main_menu.tscn"
   studio_intro/fade_to=Color(0.0549, 0.0667, 0.0941, 1)
   ```

   - `next_scene`: the scene after the intro. The default is `res://ui/main_menu.tscn`.
   - `fade_to`: the fade colour. Use the app's background colour, so the hand-off has no flash.
     The default is white.

4. Render the boot splash once. It needs a real window, not `--headless`:

   ```powershell
   & $env:GODOT --path <app> --resolution 720x1280 -s res://addons/fcg_studio_intro/render_studio_splash.gd --quit-after 600
   ```

   Commit the new `studio_splash.png` with the app.
   The first time, Godot prints "Non-existing or invalid boot splash". That is normal: the file does not exist yet.
   Then run `--headless --import` once, so Godot imports the new image.

## Rules

- Do not change the colours, the timing or the font in an app. All apps show the same intro.
- Do not put a game logo or a loading card into this scene. Show those in the app's first scene.
- The intro loads the next scene on the main thread (`change_scene_to_file`).
  Do not use `load_threaded_request`. It has open Android bugs (YarnToss, Sept 2026).
- Headless runs skip the intro and load the next scene at once. Boot checks and CI still test the app.
- Back skips the intro. It never quits the app.

## Tests and screenshots

Properties for tests and tools (set them before you add the node to the tree):

- `dry_run = true`: do not change the scene. Only emit `leaving(scene_path)`.
- `still = true`: draw one frame and stop.
- `start_time = 2.6`: start the timeline at that time (for a screenshot of the full name).
- `label_override = "..."`: show other text (for a text-length check).

`FcgStudioIntro.studio_name(locale)` gives the studio name for a locale.

## Licences

- Lato Semibold: SIL Open Font License 1.1. See `Lato-OFL.txt`. Keep that file with the font.
- The logo drawing is code (the same path as the studio SVG). It has no image file.

## Which apps use it

| App | Intro | Notes |
|---|---|---|
| Card Game | this shared copy | first app on the shared copy (2026-11-20) |
| YarnToss | own copy, `scripts/studio_intro.gd` | adds the Granny loading card after the intro |
| Whiskers Cafe | own copy, `scripts/studio_intro.gd` | |
| Pocket Quest | own copy, `scripts/studio_intro.gd` | |
| Bolt Bucket (APK, archived) | own copy, `app/ui/studio_intro.gd` | the base for this shared copy |
| If I Fits | none yet | add it before it goes on Play |

The older apps can move to the shared copy when someone works on them next.
