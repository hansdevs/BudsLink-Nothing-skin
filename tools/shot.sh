#!/usr/bin/env bash
set -euo pipefail

usage() {
    cat <<'TEXT'
Usage: tools/shot.sh <out.png> [variant] [page] [dark|light] [WIDTHxHEIGHT]

Saves a picture of a demo copy of the skinned app, drawn on a hidden display.

  variant  nothing (default) | multi | apple | off | waiting | empty
  page     equalizer | controls | settings | about | menu | stock | connect

Environment:
  SHOT_DEVICE=1                show the second device of the variant
  SHOT_SCALE=1                 pixels per logical pixel (default 2)
  DEMO_SET='{"eq-preset":5}'   override saved values of the demo headphone
  DEMO_ACCENT=--accent-red     use an accent colour
TEXT
}

if [ $# -lt 1 ]; then
    usage
    exit 1
fi

project=$(cd "$(dirname "$0")/.." && pwd)
out=$(realpath -m "$1")
variant=${2:-nothing}
page=${3:-}
scheme=${4:-dark}
size=${5:-384x800}
display="wayland-budslink-shot-$$"
overlay_notices="GResources overlay|as a resource overlay|as resource overlay"

mkdir -p "$(dirname "$out")"

kwin_wayland --virtual --socket "$display" --width 1400 --height 1800 \
    --no-lockscreen --no-global-shortcuts >/dev/null 2>&1 &
hidden_compositor=$!
trap 'kill "$hidden_compositor" 2>/dev/null || true' EXIT

for _ in $(seq 50); do
    [ -S "$XDG_RUNTIME_DIR/$display" ] && break
    sleep 0.1
done

WAYLAND_DISPLAY="$display" timeout 40 flatpak run \
    --env=G_RESOURCE_OVERLAYS="/io/github/maniacx/BudsLink=$project/overlay" \
    --filesystem="$project/overlay:ro" \
    --filesystem="$(dirname "$out")" \
    --env=BUDSLINK_DEMO="$variant" \
    --env=BUDSLINK_DEMO_SCHEME="$scheme" \
    --env=BUDSLINK_DEMO_SET="${DEMO_SET:-{\}}" \
    --env=BUDSLINK_DEMO_ACCENT="${DEMO_ACCENT:-}" \
    --env=BUDSLINK_SHOT="$out" \
    --env=BUDSLINK_SHOT_PAGE="$page" \
    --env=BUDSLINK_SHOT_SIZE="$size" \
    --env=BUDSLINK_SHOT_SCALE="${SHOT_SCALE:-2}" \
    --env=BUDSLINK_SHOT_DEVICE="${SHOT_DEVICE:--1}" \
    io.github.maniacx.BudsLink 2>&1 | grep -v -E "$overlay_notices" || true
