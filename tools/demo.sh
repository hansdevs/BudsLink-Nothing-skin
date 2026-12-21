#!/usr/bin/env bash
set -euo pipefail

if [ "${1:-}" = "--help" ]; then
    cat <<'TEXT'
Usage: tools/demo.sh [variant]

Opens a demo copy of the skinned app with made-up devices. It runs beside the
real BudsLink, talks to no Bluetooth device and saves nothing.

  variant  nothing (default) | multi | apple | off | waiting | empty
TEXT
    exit 0
fi

project=$(cd "$(dirname "$0")/.." && pwd)

exec flatpak run \
    --env=G_RESOURCE_OVERLAYS="/io/github/maniacx/BudsLink=$project/overlay" \
    --filesystem="$project/overlay:ro" \
    --env=BUDSLINK_DEMO="${1:-nothing}" \
    io.github.maniacx.BudsLink
