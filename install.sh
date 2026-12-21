#!/usr/bin/env bash
set -euo pipefail

app=io.github.maniacx.BudsLink
tested_version=0.2.2
project=$(cd "$(dirname "$0")" && pwd)
installed_skin="$HOME/.var/app/$app/data/nothing-skin"

if ! flatpak info "$app" >/dev/null 2>&1; then
    echo "BudsLink ($app) is not installed as a Flatpak." >&2
    exit 1
fi

installed_version=$(flatpak info "$app" | awk '/^ *Version:/ {print $2}')
if [ "$installed_version" != "$tested_version" ]; then
    echo "Note: this skin was made for BudsLink $tested_version; $installed_version is installed."
    echo "If the window looks wrong or stays empty, run ./uninstall.sh."
fi

mkdir -p "$installed_skin"
rsync -a --delete "$project/overlay/" "$installed_skin/"
rm -rf "$HOME/.var/app/$app/cache/nothing-skin"

flatpak override --user \
    --env=G_RESOURCE_OVERLAYS="/io/github/maniacx/BudsLink=$installed_skin" "$app"

flatpak kill "$app" 2>/dev/null || true

if [ "${1:-}" != "--no-launch" ]; then
    sleep 1
    setsid flatpak run "$app" >/dev/null 2>&1 &
fi

echo "Nothing skin installed in $installed_skin"
