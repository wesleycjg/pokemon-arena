#!/usr/bin/env bash
set -euo pipefail
arena_url="${ARENA_TV_URL:-http://localhost:3000/tv}"
for browser in chromium chromium-browser google-chrome-stable google-chrome; do
  if command -v "$browser" >/dev/null 2>&1; then
    exec "$browser" --kiosk --no-first-run "$arena_url"
  fi
done
if command -v firefox >/dev/null 2>&1; then
  exec firefox --kiosk "$arena_url"
fi
printf '%s\n' 'Install Chromium or Firefox to display the TV arena.' >&2
exit 1
