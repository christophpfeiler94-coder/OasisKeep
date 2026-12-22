# Fishing hut and fishing boat

The fishing hut (`SPECS.fishinghut` in `src/render-assets.js`), geometry and textures both made by scripts: a
mud-plastered fisherman's house under laid palm fronds with a wind-catcher and a boarded porch, a jetty on driven
piles, a net drying in the shallows, a rack of fish, a smoking oven, *gargoor* (the dome fish traps of the Gulf) and,
as its own node, a clinker-built double-ended *hoori* with a painted strake, eyes on the bow and a furled lateen sail.
10 units = 1 map tile, z up, front = -Y (the game's +Z). y > 0 stands on the shore, y < 0 in the lake, z = 0 is the
ground and z = .16 the water.

- `gen_textures.py` – tileable timber, paint, thatch, fronds, plaster, stone, rope, basketry, net, fish skin, clay and
  cloth. `LIFT` brightens them for the game, where the lake front usually lies in the building's own shade.
- `build.py` – the model, using the mesh kit of `tools/citadel/build.py`. The boat's hull is lofted from `half`,
  `sheer` and `keel` (half-breadth, gunwale and keel along its length). It prints the `pivot` and `axis` for
  `SPECS.fishinghut`: the hull's middle at the waterline, and the direction of its keel.
- `check_boat.py` – rocks the boat through the game's full wobble and reports anything it would touch and how far its
  floor stays above the highest wave. Run it after moving the boat or the jetty.
- `render.py` – quick Cycles previews with a stand-in lake.
- `build-game.sh` – everything, through `tools/bake-building.py` and `tools/pack-building.mjs`, to
  `assets/models/fishinghut.js`. `SKIP_TEX=1` keeps the textures already made.

The fisherman stands on the jetty at `WORK_SPOTS.fishinghut` in `src/economy.js`: its `h` is the deck's height
(`DZ` / 10), and the deck must stay clear around x -2.2, y -5.0. `node tools/shot-hut.mjs` photographs the hut on a
real shore with him at work. `textures/`, `out/` and `game/` are not committed.
