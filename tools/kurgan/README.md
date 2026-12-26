# The keep's second level

A kurgan, the walled house of a lord of Khiva: battered walls between four round towers, a tall gate with a cedar balcony over its
arch, and on the roof a terrace for the bowmen with garden beds, two pavilions and a domed hall between low wings. It is laid in the honey travertine herringbone of the first royal road
(`royal1`, the roads' second level), at the road's own scale, and stands on
5 x 5 tiles, one more on every side than the first keep, at much the same height. `src/keep-plot.js` finds and takes that plot.

- `gen_honey.py` lays its eight sheets with the bricks and the rules of `../road/gen_royal.py` and the drawings of `../ark/gen_marble.py`.
  Nothing in them was generated for this building. `node tools/ark/pack-marble.mjs honey` packs them into `assets/materials/honey-*`.
- `keep2.py` is the model, 10 units to a tile. It borrows its pieces (runs of moulding, arches, domes, merlons) from `../ark/ark.py`, so
  its materials keep the names `ark_*`; `layers.json` gives them the numbers of `SETS.honey` in `src/ark-marble.js`.
- `keep2_wash.py` is the weather: streaks under the bands, dust at the foot, the worn walk, soot over the braziers.
- `build-game.sh` runs the whole chain, about three minutes; `QUICK=1` leaves the stone and bakes a smaller sheet.

What the game has to know stands in `SPECS.keep2` (`src/render-assets.js`): `deck` is `WALK` here, `posts` the places of the garrison,
`standard` the tower that carries the banner of the lord's house. The pennant and the two hanging banners move by `CLOTH.keep2`
(`src/cloth-regions.js`). A change to any of these has to be made in both places; `tests/keep2.test.mjs` checks them.

Outputs (`textures/`, `out/`, `game/`) are not committed.
