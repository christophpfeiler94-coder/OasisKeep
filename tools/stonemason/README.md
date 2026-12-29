# The Stone Mason

The second and the third level of the Armoury (2x2), the Barracks (3x3), the University and the Observatory (4x4), the Mill, the Bakery and the Wheat Farm (2x2), in the stone of the
keep's own second and third level: the honey travertine of `../kurgan`, the white marble of `../ark`. They stand on the plots the
buildings already have.

- `dress.py <name> <2|3>` is the mason. It borrows the vocabulary of `../ark/ark.py` (round merlons, coping, turned mouldings, bands of
  inlay, domes), runs the building's own script (`../civic/<name>.py`) with those pieces in place of the plain ones, and then `lay` gives
  every face that is still in the town's stone its place in the new one: broad faces in herringbone or ashlar, narrow ones as a course of
  coping, small ones as one stone. Doors, lattices and medallions come from the keep's sheets too. Glass, books, brass and arms stay.
- `armoury.py`, `barracks.py`, `university.py`, `observatory.py` say what the levels add: round corner towers and shafts on the second,
  lanterns, minarets and trees in relief on the third.
- The Observatory has no Blender script. `survey.mjs` writes down every face of `../observatory-shell.mjs` with the name of its material and
  `observatory.py` builds from that, with a new floor for the roof. Its instruments and its banner stay the game's (`src/observatory.js`).
- `bridge.py` is the bridge over a canal at the two levels of Masonry (`RESEARCH.roads`), as wide as the road it carries. `SIZE=2x1` in the environment is the
  size: tiles of water, with an arch over each, and lanes. There are six sizes to a level (`SPANS`, `LANES` in `src/crossing.js`); `src/render-bridges.js` puts
  them together for wider and longer ones. The curve of its road, `level`, is `stoneLevel` there: people walk by it, so a change has to be made in both places.
  `node tools/shot-bridge.mjs 1 2 3` photographs them, `tests/bridges.test.mjs` checks them.
- `hovel.py` dresses the two finer homes (`../civic/hovel2.py`, `hovel3.py`); `hovel_wash.py` weathers their stone like the rest, wood and cloth like the homes'.
- `mill.py`, `bakery.py` and `wheatfarm.py` are whole models of their own (`build()`), on the shared pieces of `grain.py`. Wheel, stones, ovens, bench, stall,
  tower and threshing floor stand where `../civic/<name>.py` has them, so that worker, smoke and moving parts fit every level. Each has a colour: blue domes
  for the mill, fired clay for the bakery, green glaze for the farm (`grain_wash.py` turns the town's turquoise).
- `wall.py` and `stairs.py` are the town wall and the stairs onto it. Their measures are those of `../stone/build.py` and of `wallKit` in `src/render.js`.
  `node tools/shot-wall.mjs 1 2 3` photographs them, `tests/walls.test.mjs` checks them.
- `gate.py` is both gates in it, the small and the great one, as whole models. Foot and belt lie at the heights of `wall.py`. `node tools/shot-gate.mjs 1 2 3`
  photographs them, `tests/gates.test.mjs` checks them.
- `wash.py` is the weather: dust at the foot and on the ledges, faint rain; half as much on the marble.
- `build-game.sh [armoury2 ...]` runs the whole chain, some three minutes a building; `QUICK=1` bakes a smaller sheet. It needs the sheets of both
  stones in `../kurgan/textures` and `../ark/textures` (`gen_honey.py`, `gen_marble.py`).

A change to a building's own script reaches its upper levels only when they are built again. Moving parts, water and cloth are those of
the first level (`SPECS` in `src/render-assets.js`), so they have to stay where they are. `tests/stonemason.test.mjs` checks the models.
Pictures for the panels: `node tools/render-civic.mjs armoury2 armoury3 ...`.

Outputs (`out/`, `game/`) are not committed.
