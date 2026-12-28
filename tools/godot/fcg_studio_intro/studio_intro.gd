class_name FcgStudioIntro
extends Control
## The standard Four Corners Games loading animation. It is the first scene of every studio mobile app.
##
## Shared copy: fourcorners repo, tools/godot/fcg_studio_intro/. Do not edit the copy in an app.
## Change the shared copy, then run install.ps1 again for each app. See README.md.
##
## The boot splash (studio_splash.png, made by render_studio_splash.gd) is the first frame of this
## scene: the square four-corners logo on white. Then the blue corner flashes 4 times, the corners
## slide apart and "Four Corners Games" forms between them. Then the screen fades into the app's
## first scene. A tap, a key or Back skips to that fade. Same animation, colours, timing and font as
## YarnToss, Whiskers Cafe, Pocket Quest and Bolt Bucket (fourcorners repo, brand/make_logo_animation.py).
##
## Settings (Project Settings, all optional):
##   fcg/studio_intro/next_scene  The scene after the intro. Default res://ui/main_menu.tscn.
##   fcg/studio_intro/fade_to     The fade colour. Use the app's background colour, so the hand-off has no flash.
##
## The app loads on the main thread with a plain change_scene_to_file. Godot's threaded loading has
## open Android bugs (YarnToss had a stuck first launch with it, Sept 2026). The screen shows the full
## fade colour at that moment, so the load's freeze is not visible.

signal leaving(scene_path: String)

const DEFAULT_NEXT_SCENE: String = "res://ui/main_menu.tscn"
const DEFAULT_FADE_TO: Color = Color("ffffff")
## Lato Semibold, SIL Open Font License 1.1. See Lato-OFL.txt next to this script.
const FONT: Font = preload("Lato-Semibold.ttf")

## Studio brand colours (the light theme of fourcornersgames.ca).
const BG: Color = Color("ffffff")
const INK: Color = Color("16191d")
const ACCENT: Color = Color("3347c4")
const FLASH: Color = Color("dfe3fb")  # The blue corner blinks toward this.

const UNIT: float = 1.54  # Screen px per logo unit. The logo is 100 units square.
const STROKE: float = 12.0  # Stroke width, in logo units.
const TEXT_EN: String = "Four Corners Games"
const TEXT_FR: String = "Jeux Quatre Coins"
const FONT_SIZE: int = 56
const TEXT_PAD: float = 34.0  # Gap between the text and the strokes of the corners.

## Timeline, in seconds from the first frame.
const FLASH_START: float = 0.25
const FLASH_PERIOD: float = 0.3
const FLASH_COUNT: int = 4
const EXPAND_START: float = 1.55
const EXPAND_TIME: float = 0.65
const TEXT_START: float = 1.75
const TEXT_TIME: float = 0.85
const HOLD_END: float = 3.1
const FADE_TIME: float = 0.3
const DESIGN_WIDTH: float = 720.0  # Logical width at which the drawing has its full size.
## The most one frame can advance the timeline: a slow first frame pauses the animation, it does not skip it.
const MAX_FRAME_STEP: float = 1.0 / 30.0

## One corner per entry: which way it points, and whether it is the blue one.
const CORNERS: Array = [
	[Vector2(-1, -1), false], [Vector2(1, -1), false],
	[Vector2(1, 1), true], [Vector2(-1, 1), false],
]

## True for a tool that draws one frame and stops (render_studio_splash.gd, screenshots).
var still: bool = false
## True in tests: do not change the scene, only emit "leaving".
var dry_run: bool = false
## Start the timeline at this time, in seconds (screenshots).
var start_time: float = 0.0
## Empty: the studio name in the language in use (French: Jeux Quatre Coins).
var label_override: String = ""

var next_scene: String = DEFAULT_NEXT_SCENE
var fade_to: Color = DEFAULT_FADE_TO

var _t: float = 0.0
var _fit: float = 1.0  # 1.0, or less when the logical width is narrower than DESIGN_WIDTH.
var _corner_points: Array[PackedVector2Array] = []
var _char_x: PackedFloat32Array = []  # The final x of each character, from the centre.
var _text_width: float = 0.0
var _label_text: String = TEXT_EN
var _fade: ColorRect
var _fading: bool = false
var _leaving: bool = false


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	next_scene = str(ProjectSettings.get_setting("fcg/studio_intro/next_scene", DEFAULT_NEXT_SCENE))
	var fade_setting: Variant = ProjectSettings.get_setting("fcg/studio_intro/fade_to", DEFAULT_FADE_TO)
	fade_to = fade_setting if fade_setting is Color else Color(str(fade_setting))
	_label_text = label_override if label_override != "" else studio_name(TranslationServer.get_locale())
	_t = start_time
	for corner in CORNERS:
		_corner_points.append(corner_polyline(corner[0]))
	_relayout()
	_fade = ColorRect.new()
	_fade.color = Color(fade_to, 0.0)
	_fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_fade)
	resized.connect(func() -> void:
		_relayout()
		queue_redraw())
	if still:
		set_process(false)
		return
	# Headless runs (boot checks, CI) go straight to the next scene, so they still load and check it.
	if DisplayServer.get_name() == "headless" and not dry_run:
		_leaving = true
		get_tree().change_scene_to_file.call_deferred(next_scene)


## The studio name for a locale: "Jeux Quatre Coins" in French, "Four Corners Games" in all others.
static func studio_name(locale: String) -> String:
	return TEXT_FR if locale.to_lower().begins_with("fr") else TEXT_EN


## The text positions for the current fit.
func _relayout() -> void:
	_fit = clampf(size.x / DESIGN_WIDTH, 0.5, 1.0) if size.x > 0.0 else 1.0
	var fs: int = _font_size()
	_char_x = PackedFloat32Array()
	_text_width = FONT.get_string_size(_label_text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	for i in _label_text.length():
		_char_x.append(FONT.get_string_size(_label_text.substr(0, i), HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
				- _text_width / 2.0)


func _font_size() -> int:
	return maxi(int(round(FONT_SIZE * _fit)), 8)


func _process(delta: float) -> void:
	_t += minf(delta, MAX_FRAME_STEP)
	queue_redraw()
	if _t >= HOLD_END and not _fading:
		skip()


func _input(event: InputEvent) -> void:
	if still or _fading:
		return
	var tapped: bool = (event is InputEventScreenTouch and event.pressed) \
			or (event is InputEventMouseButton and event.pressed) \
			or (event is InputEventKey and event.pressed and not event.echo)
	if tapped:
		get_viewport().set_input_as_handled()
		skip()


func _notification(what: int) -> void:
	# Back never quits the app from the intro. It skips the intro.
	if what == NOTIFICATION_WM_GO_BACK_REQUEST and not still:
		skip()


## Go to the next scene now: fade for FADE_TIME, then change the scene.
func skip() -> void:
	if _fading:
		return
	_fading = true
	var tw := create_tween()
	tw.tween_property(_fade, "color:a", 1.0, FADE_TIME)
	tw.finished.connect(_leave)
	leaving.emit(next_scene)


func _leave() -> void:
	if _leaving:
		return
	_leaving = true
	if dry_run:
		return
	get_tree().change_scene_to_file(next_scene)


func _draw() -> void:
	var centre := size / 2.0
	draw_rect(Rect2(Vector2.ZERO, size), BG)

	var flash := 0.0
	var ft := _t - FLASH_START
	if ft >= 0.0 and ft < FLASH_PERIOD * FLASH_COUNT:
		flash = pow(sin(PI * fmod(ft, FLASH_PERIOD) / FLASH_PERIOD), 2.0)

	# Far enough apart that the left and right strokes clear the text by TEXT_PAD.
	var unit: float = UNIT * _fit
	var spread := _text_width / 2.0 + TEXT_PAD * _fit + STROKE * unit / 2.0 - 42.0 * unit
	var dx := spread * _ease_in_out_cubic(clampf((_t - EXPAND_START) / EXPAND_TIME, 0.0, 1.0))

	for i in CORNERS.size():
		var dir: Vector2 = CORNERS[i][0]
		var colour := ACCENT.lerp(FLASH, flash) if CORNERS[i][1] else INK
		_draw_stroke(_corner_points[i], centre + Vector2(dir.x * dx, 0.0), colour, unit)

	# Letters appear from the middle outward. Each fades in as it rises into place.
	var p := clampf((_t - TEXT_START) / TEXT_TIME, 0.0, 1.0)
	if p <= 0.0:
		return
	var fs: int = _font_size()
	var baseline := centre.y + (FONT.get_ascent(fs) - FONT.get_descent(fs)) / 2.0
	var mid := (_label_text.length() - 1) / 2.0
	for i in _label_text.length():
		var ch := _label_text[i]
		if ch == " ":
			continue
		var delay := absf(i - mid) / mid * 0.45
		var lp := _ease_out_cubic(clampf((p - delay) / 0.55, 0.0, 1.0))
		if lp <= 0.0:
			continue
		var pos := Vector2(centre.x + _char_x[i], baseline + 9.0 * _fit * (1.0 - lp))
		draw_char(FONT, pos, ch, fs, Color(INK, lp))


## The rounded stroke of a corner, drawn as capsules (a line per segment and a disc at every point).
func _draw_stroke(points: PackedVector2Array, offset: Vector2, colour: Color, unit: float) -> void:
	var width := STROKE * unit
	var moved := PackedVector2Array()
	for point in points:
		moved.append(point * unit + offset)
	draw_polyline(moved, colour, width, true)
	for point in moved:
		draw_circle(point, width / 2.0, colour, true, -1.0, true)


## One corner as a polyline in logo units, centred on the middle of the logo:
## an arm, a radius-6 bend, then the other arm. Same path as the studio SVG.
static func corner_polyline(dir: Vector2) -> PackedVector2Array:
	var points := PackedVector2Array([Vector2(dir.x * 42.0, dir.y * 16.0)])
	for i in 13:
		var a := deg_to_rad(90.0 * i / 12.0)
		points.append(Vector2(dir.x * (36.0 + 6.0 * cos(a)), dir.y * (36.0 + 6.0 * sin(a))))
	points.append(Vector2(dir.x * 16.0, dir.y * 42.0))
	return points


static func _ease_out_cubic(x: float) -> float:
	return 1.0 - pow(1.0 - x, 3.0)


static func _ease_in_out_cubic(x: float) -> float:
	return 4.0 * x * x * x if x < 0.5 else 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0
