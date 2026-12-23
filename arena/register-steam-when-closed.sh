#!/usr/bin/env bash
set -euo pipefail
arena_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
arena_shortcuts="${1:?Pass your Steam config/shortcuts.vdf path}"
# Steam rewrites this file on exit. Never change it while the client is open.
while pgrep -u "$(id -u)" -x steam >/dev/null; do sleep 3; done
python3 "$arena_root/arena/add-steam-shortcut.py" "$arena_shortcuts" \
  "$arena_root/arena/launch-tv.sh" "$arena_root" "$arena_root/arena/public/icon.svg"
