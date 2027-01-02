#!/usr/bin/env bash
set -euo pipefail
arena_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
arena_game="$arena_root/native/PokemonArena.x86_64"
if [[ ! -x "$arena_game" ]]; then
  printf '%s\n' 'The native Pokémon Arena game is missing. Run arena/build-native.sh first.' >&2
  exit 1
fi
# The rules service stays alive when the TV game exits, preserving phone seats.
systemctl --user start pokemon-arena.service pokemon-arena-tv-bridge.service
for attempt in {1..24}; do
  if curl -fsS http://127.0.0.1:3001/ >/dev/null 2>&1; then break; fi
  sleep 0.25
done
export ARENA_ASSETS="$arena_root/arena/public"
# Keep Steam's runtime and overlay environment: this is a native Linux game.
exec "$arena_game" "$@"
