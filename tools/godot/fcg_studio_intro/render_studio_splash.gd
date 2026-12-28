extends SceneTree
## Renders the boot splash: res://addons/fcg_studio_intro/studio_splash.png, the first frame of the
## studio intro. The boot splash then hands off into the intro with no visible cut. Run it once after
## install.ps1, and again when the logo, colours or layout of the intro change:
##
##   godot --path <app> --resolution 720x1280 -s res://addons/fcg_studio_intro/render_studio_splash.gd --quit-after 600
##
## Needs a real window (not --headless). The intro runs in its `still` mode, so it does not animate or leave.

const OUTPUT_PATH: String = "res://addons/fcg_studio_intro/studio_splash.png"

var _frame: int = 0


func _process(_delta: float) -> bool:
	_frame += 1
	if _frame == 1:
		var intro: Control = (load("res://addons/fcg_studio_intro/studio_intro.tscn") as PackedScene).instantiate()
		intro.set("still", true)
		root.add_child(intro)
	if _frame == 10:
		var image := root.get_texture().get_image()
		image.convert(Image.FORMAT_RGBA8)
		image.save_png(ProjectSettings.globalize_path(OUTPUT_PATH))
		print("Saved %s" % OUTPUT_PATH)
		return true
	return false
