# Copies the standard Four Corners loading animation into a Godot app.
# Usage:  .\install.ps1 -App C:\Users\James\Projects\<Repo>\app
# The app gets res://addons/fcg_studio_intro/. Run it again to update an app to the newest shared copy.
# Then follow README.md (project settings, boot splash). It does not change project.godot.
param([Parameter(Mandatory = $true)][string]$App)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path (Join-Path $App 'project.godot'))) { throw "No project.godot in $App" }
$src = $PSScriptRoot
$dst = Join-Path $App 'addons\fcg_studio_intro'
New-Item -ItemType Directory -Force $dst | Out-Null
foreach ($f in 'studio_intro.gd', 'studio_intro.tscn', 'render_studio_splash.gd', 'Lato-Semibold.ttf', 'Lato-OFL.txt', 'README.md') {
    Copy-Item (Join-Path $src $f) (Join-Path $dst $f) -Force
}
Write-Host "Copied the studio intro to $dst"
Write-Host "Next: set run/main_scene and the boot splash (README.md), then run render_studio_splash.gd."
