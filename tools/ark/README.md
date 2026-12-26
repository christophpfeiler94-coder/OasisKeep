# The Ark Citadel

The third level of the keep, modelled in Blender (bpy) after the Ark of Bukhara: high battered walls ribbed with round bastions, a
ramp up to a tall gate between two towers, the music gallery over the gate, and behind it the court with the throne, the pillared
hall under the great dome, the mosque and the treasury. Its walls are the marble herringbone of the finest royal road (`royal2`), at the
road's own scale, so the paving seems to run up the ramp and on into the court.

- `gen_marble.py` lays the ten sheets of its marble from the photographs and with the setting rules of `../road/gen_royal.py`:
  herringbone, ashlar, trims, pierced screens, star panels, the great medallion, carved relief, the gate's leaves, dome tiles and the
  flowering-tree panels. `python3 gen_marble.py dome` makes one of them.
- `carvings/` holds the height maps of the relief and the tree panels, generated with ElevenLabs (Nano Banana 3).
- `pack-marble.mjs` packs them into `assets/materials/ark-*`, 512 px to a sheet, and small ones for the first look.
- `ark.py` is the model, 10 units to a tile. `WALK` is the height of the walk behind the parapet
  (`deck` in `SPECS.arkkeep`), `COURT` that of the court; a change to either has to be made in both places.
- `ark_wash.py` is the weather: streaks under ledges, dust at the foot, floors worn where people walk, soot over lamps.
- `layers.json` gives the sheets their numbers, from 200 up. The shared set of `../civic` keeps its own and is used for wood, plants,
  cloth and metal. Where those textures have not been made, `ark.py` puts small stand-ins into `../civic/textures`: remove them before
  packing the shared set.
- Curves and eased edges are real geometry: `eased()` takes the corners off a profile, `stone()` lets one whole stone run round an edge, and
  the bake writes rounded normals (`SMOOTH`, and `LEAFY` for the plants, in `../bake-building.py`; `normals: true` in `SPECS`). Without
  those the game works its own out of the faces and every seam of the pattern shows as a hard edge.
- It has about 180,000 triangles close up. `FINE` in `src/building-worker.js` keeps the two far levels at about 50,000 and 28,000.
- `build-game.sh` runs the whole chain, about ten minutes; `QUICK=1` leaves the marble and bakes a smaller sheet.

In the game `src/ark-marble.js` draws it. The herringbone is not a repeating picture: the shader deals each stone out of 128, so no patch
of wall comes twice. The sheet's alpha is the light of its lamps, which comes up at night. `node tools/shot-citadel.mjs` photographs the
result; `tests/ark-marble.test.mjs` holds sizes, sheets and the walk to account.

The pools in the court hold the oasis's own water (`src/render-basin.js`). Their places are `pools` in `SPECS.arkkeep`, their floor, white
vines on lapis, is `poolFloor` in `src/ark-marble.js`.

Outputs (`textures/`, `out/`, `game/`) are not committed.
