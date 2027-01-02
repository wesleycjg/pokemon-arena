#!/usr/bin/env bash
set -euo pipefail
arena_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
godot_bin="${GODOT_BIN:-godot}"
template="${GODOT_RELEASE_TEMPLATE:-$arena_root/arena/native/.build/linux_release.x86_64}"
if [[ ! -f "$template" ]]; then
  printf '%s\n' 'Provide the Godot 4.8 Linux release export template in GODOT_RELEASE_TEMPLATE.' >&2
  exit 1
fi
mkdir -p "$arena_root/arena/native/.build" "$arena_root/native"
node "$arena_root/arena/generate-native-card-index.cjs"
if [[ "$template" != "$arena_root/arena/native/.build/linux_release.x86_64" ]]; then
  cp "$template" "$arena_root/arena/native/.build/linux_release.x86_64"
fi
"$godot_bin" --headless --path "$arena_root/arena/native" --editor --import 2>&1 | tee "$arena_root/arena/native/.build/import.log"
if rg -q "SCRIPT ERROR" "$arena_root/arena/native/.build/import.log"; then
  exit 1
fi
"$godot_bin" --headless --path "$arena_root/arena/native" --export-release 'Linux BC250' "$arena_root/native/PokemonArena.next.x86_64"
chmod +x "$arena_root/native/PokemonArena.next.x86_64"
mv -f "$arena_root/native/PokemonArena.next.x86_64" "$arena_root/native/PokemonArena.x86_64"
printf '%s\n' "Built native game: $arena_root/native/PokemonArena.x86_64"
