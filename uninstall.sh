#!/usr/bin/env bash
set -euo pipefail

app=io.github.maniacx.BudsLink
app_folder="$HOME/.var/app/$app"

flatpak override --user --unset-env=G_RESOURCE_OVERLAYS "$app"

rm -rf "$app_folder/data/nothing-skin" "$app_folder/cache/nothing-skin"
rm -f "$app_folder/data/nothing-skin-state.json"

flatpak kill "$app" 2>/dev/null || true
sleep 1
setsid flatpak run "$app" >/dev/null 2>&1 &

echo "Nothing skin removed. BudsLink is back to stock."
