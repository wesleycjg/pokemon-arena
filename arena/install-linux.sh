#!/usr/bin/env bash
set -euo pipefail
arena_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$HOME/.local/bin" "$HOME/.config/systemd/user" "$HOME/.local/share/applications"
chmod +x "$arena_root/arena/launch-tv.sh"
ln -sfn "$arena_root/arena/launch-tv.sh" "$HOME/.local/bin/pokemon-arena-tv"
cat > "$HOME/.config/systemd/user/pokemon-arena.service" <<SERVICE
[Unit]
Description=Pokémon Arena local rules server
After=network.target
[Service]
WorkingDirectory=$arena_root
ExecStart=$arena_root/runtime/bin/node $arena_root/arena/server.cjs
Environment=HOST=0.0.0.0
Environment=PORT=3000
Restart=on-failure
RestartSec=2
[Install]
WantedBy=default.target
SERVICE
cat > "$HOME/.config/systemd/user/pokemon-arena-tv-bridge.service" <<SERVICE
[Unit]
Description=Pokémon Arena native TV connection
After=pokemon-arena.service
Requires=pokemon-arena.service
[Service]
WorkingDirectory=$arena_root
ExecStart=$arena_root/runtime/bin/node $arena_root/arena/native-bridge.cjs
Restart=on-failure
RestartSec=2
[Install]
WantedBy=default.target
SERVICE
cat > "$HOME/.local/share/applications/pokemon-arena.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Pokémon Arena
Comment=Two phones. One 3D stadium.
Exec=$HOME/.local/bin/pokemon-arena-tv
Icon=$arena_root/arena/public/icon.svg
Terminal=false
Categories=Game;
StartupWMClass=PokemonArena
DESKTOP
systemctl --user daemon-reload
systemctl --user enable --now pokemon-arena.service
systemctl --user enable --now pokemon-arena-tv-bridge.service
printf '%s\n' 'Pokémon Arena installed. Open it from Steam or your applications menu.'
