# Steam artwork

Wesley supplied `Khuze7t.png` on 23 December 2026 and selected its colourful Pokémon collage for the Steam entry. Copy it unchanged to `pokemon-collage.png` in this directory, then run:

```sh
python3 arena/install-steam-art.py ~/.local/share/Steam/userdata/145500573/config
```

The installer finds the existing Pokémon Arena shortcut ID, backs up its previous images and writes only its horizontal, portrait and hero images. Steam scales the original image for each location. The game retains its Poké Ball application icon. Artwork binaries are local assets, excluded from Git.

The following unused Steam variants were generated with the built-in imagegen tool before the collage was selected. They remain in this local directory as visual references; the wide stadium informed the in-game polished marble and lighting:

- `arena-wide.png`: a luminous circular night stadium, teal court, orange fire to the left and cyan water to the right, gold “ARENA” typography, landscape composition with a clear centre. No characters.
- `arena-portrait.png`: the same original stadium illustration recomposed as a 2:3 portrait with the title in the upper third, fire and water framing the court.
- `arena-icon.png`: a gold A inside a teal stadium emblem with orange flame and cyan water around its rim, on navy.

The supplied collage is used directly; the native 3D floor, stadium and attack effects are rendered geometry/shaders, not the generated image displayed as a backdrop.
