#!/usr/bin/env bash
set -euo pipefail
arena_url="${ARENA_TV_URL:-http://localhost:3000/tv}"
# The installed user service keeps the room alive when the TV window closes.
if systemctl --user cat pokemon-arena.service >/dev/null 2>&1; then
  systemctl --user start pokemon-arena.service
fi
if [[ "$arena_url" == http://localhost:3000/* ]]; then
  for attempt in {1..20}; do
    if curl -fsS http://localhost:3000/health >/dev/null 2>&1; then break; fi
    sleep 0.25
  done
fi
# Keep this game's cookies/session separate from normal browsing and Xbox Cloud.
unset LD_PRELOAD LD_LIBRARY_PATH
if command -v flatpak >/dev/null 2>&1 && flatpak info --user com.microsoft.Edge >/dev/null 2>&1; then
  exec flatpak run --user com.microsoft.Edge \
    --user-data-dir="$HOME/.var/app/com.microsoft.Edge/config/pokemon-arena" \
    --no-first-run --no-default-browser-check --disable-background-mode \
    --ozone-platform=x11 --window-size=1920,1080 --force-device-scale-factor=1 \
    --kiosk "$arena_url" "$@"
fi
for browser in chromium chromium-browser google-chrome-stable google-chrome; do
  if command -v "$browser" >/dev/null 2>&1; then
    exec "$browser" --user-data-dir="${XDG_DATA_HOME:-$HOME/.local/share}/pokemon-arena/browser" --kiosk --no-first-run "$arena_url" "$@"
  fi
done
if command -v firefox >/dev/null 2>&1; then
  arena_profile="${XDG_DATA_HOME:-$HOME/.local/share}/pokemon-arena/firefox-profile"
  mkdir -p "$arena_profile"
  exec firefox --no-remote --profile "$arena_profile" --kiosk "$arena_url" "$@"
fi
printf '%s\n' 'Install Edge, Chromium or Firefox to display the TV arena.' >&2
exit 1
