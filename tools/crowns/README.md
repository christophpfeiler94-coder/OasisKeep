# The crowns

The second and third level of every building that keeps its own model. The old model stays as it is, with its people, goods and moving
parts; a second one, its crown, goes up round it and over it: travertine on the second level, marble, glaze and gilding on the third, each
after a real place on the Silk Road (named in the first lines of its file). The Armoury, the Barracks, the University, the Observatory, the Mill, the Bakery and the Wheat Farm
have whole models of their own (`../stonemason`), the keep too.

- `<building>.py`: one crown, for both levels (`TIER` is 2 or 3).
- `crown.py`: the shared pieces (portal in four `LOOKS`, windcatcher, minaret, drum and dome,
  vault, cone, talar) on top of the Stone Mason's, and
  `strike(...)`, which names a box in which pieces of the old building go once the crown stands. `cuts.mjs` gathers those boxes into
  `src/crown-cuts.js`.
- `build-game.sh market2 market3`: model, bake, pack into `assets/models/crown-*.js`. Without names it builds all. `QUICK=1` for a look
  (about 10 s), `JOBS=3` for several at a time (about 1 GB of memory each). It needs what `../stonemason/build-game.sh` needs, and the stone
  sheets made by `../kurgan/gen_honey.py` and `../ark/gen_marble.py`.

`src/crowns.js` puts them into the game: a crown grows course by course with the work while the one before it is taken down, comes down in
detail with distance and turns with its building. `CROWNED` in `src/dimensions.js` lists the buildings. A yard of joined
stockpiles wears one laid out to its size: `yard.py` makes the sides, corners and gate, `src/yard-model.js` puts them together. `src/crown-stone.js` turns the walls under
a crown to its stone. `tests/crowns.test.mjs` checks stone, plot, budget and boxes.
