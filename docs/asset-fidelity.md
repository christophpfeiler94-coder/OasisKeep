# Model inspection and material sources

Run `npm ci`, set `CHROME` to a Chromium executable if needed, then run
`npm run audit:models -- artifacts/models --views=front,back,play,walk,attack`.
The tool starts a local server, prepares the shipping models through the
game loader and writes a WebP turntable and an `audit.json` report. The
local diagnostic page alone exposes the full registry. Other options include

- `--only=buildings,archer,bridge` to select groups or specific entries
- `--size=1536` for larger captures and `--views=detail,roof,square,far` for alternate angles
- `--metrics` to check draw buffers without a gallery
- `--resume` to keep previously written views from the same revision
- `--gpu` to require WebGPU and read the multisampled target offscreen

The report measures the mesh after UV repair, fitting and posing. For each
mapped triangle it computes the two directional texel densities from the
surface-to-texture Jacobian. `flat` is the area with collapsed UVs.
`stretched` is the remaining area with a density ratio above 8 to 1.
`sparse` uses the smaller directional density against a quarter of the
model median. These percentages refer to mapped area, including hidden
faces. Explicit paint, projected materials and procedural shaders can
still carry detail without a conventional albedo UV. Deliberately narrow
leaf charts and engraved trim can trigger the ratio test. Check the images
before deciding which surfaces to change. The neutral inspection lighting
does not reproduce a city’s sun, terrain, neighbouring shadows or weather.

## Shared surface library

`node tools/bake-workshop.mjs [cache]` rebuilds the preview and full
material array from the 36 hash-pinned files in `tools/workshop-sources.json`.
Downloads are only needed to rebuild from an empty cache. The game uses
local textures, with one repeating mip chain per finish. A texel records
relative luminance with cavity shading, two tangent normal components and
roughness. Each channel is encoded in its own greyscale panel to preserve
detail through WebP compression. Separate colour, surface and geometric
scales let the original painted atlases keep their local colours.

The [Poly Haven](https://polyhaven.com/license) source materials are CC0.

| Material | Artist |
| --- | --- |
| [Sandstone Blocks 04](https://polyhaven.com/a/sandstone_blocks_04), [White Sandstone Bricks](https://polyhaven.com/a/white_sandstone_bricks), [Rough Wood](https://polyhaven.com/a/rough_wood), [Reed Roof 04](https://polyhaven.com/a/reed_roof_04), [Brown Leather](https://polyhaven.com/a/brown_leather) | Rob Tuytel |
| [Old Sandstone 02](https://polyhaven.com/a/old_sandstone_02), [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks) | Dimitrios Savva |
| [Clay Block Wall](https://polyhaven.com/a/clay_block_wall) | Amal Kumar |
| [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark) | Dimitrios Savva and Rico Cilliers |
| [Rough Linen](https://polyhaven.com/a/rough_linen), [Quatrefoil Jacquard Fabric](https://polyhaven.com/a/quatrefoil_jacquard_fabric), [Cotton Jersey](https://polyhaven.com/a/cotton_jersey) | colormass and Rico Cilliers |

End grain, intertwined wicker, hammered metal and geometric faience are
original procedural designs built by the same tool. The eight patterns in
`tools/fibre-surfaces.mjs` add fur, feather coverts, linked mail, lamellar
plates, rope, exposed rock, skin and soil. Two layers sit side by side in
each row of the download to keep the longest edge below 8192 pixels.
All 24 finishes share one sampler. Mesh IDs reserve 16 for 4K inlay and
use bit 5 for team dye. Those IDs are distinct from the GPU slice number.

## Workshop meshes

`node tools/bake-faience.mjs` draws a shared 4096-square inlay and textile
sheet and its 1024 preview. `node tools/bake-workshop-models.mjs` builds
the matched near, medium and distant meshes. Both run locally from the
checked-in source. Each model has its own UV charts, layer IDs, roughness,
metalness and baked ambient visibility. The geometry pack is gzip-compressed
and indexed. The original GLB props remain available as a fallback.

The bridge has a walkable deck with two slopes. The art tools and renderer
share the height function in `src/crossing.js`. Ray tests compare all three
meshes with the actual walking surface. The cut palm ends have radial cracks
and scattered vascular bundles. The trunk keeps a cylindrical chart and the
cut faces use planar discs. The palisade uses separate core and connecting
sections so runs and corners can extend in any direction.

`tools/market.mjs` builds 17 cargo types and seven market props. All
14 resources have distinct models, including fresh fish and flour.
The backs of the tea leaves and the insides of open containers have
their own faces. Market rugs, jar bands and lantern screens use the
same inlay sheet as the bridge. Cargo follows the interpolated crown of
the porter without inheriting the tilt of his head. Storage uses the
height of each mesh to space its stacks. The streaming test also checks
the eight carry frames and deliberately serves an incomplete workshop
file to exercise the original model fallback.

For the coloured ornament, `tools/bake-faience.mjs` also rasterizes
the joint profile, gilded details, lattice height and weave from the
original masks. It writes XY normals, metal coverage and roughness to
independent greyscale panels at 512 and 2048 pixels per channel. The
render path decodes the panels as linear data. The metal channel stays
off for dyed carpets and silk.

## Courtyards and vaulted halls

`node tools/bake-precincts.mjs` builds the new architectural models. Pass
individual building keys to work on particular buildings. The hand-laid
charts, physical openings, rib normals, dome seams, masonry courses and
woodwork are defined in `tools/iwan.mjs`. Floor slabs use a small chamfer.
Buildings use progressively simpler meshes in the distance and use the same
site plan for placement and gameplay. The original source art remains
available for recovery from an incomplete asset download.

The Great Madrasa has a shaded double gallery, three ribbed domes, four
minarets, a reflecting pool and a pair of winged deer beneath a sunburst.
The four acacias and moving pool reuse the orchard and cistern materials.
The artwork and model of the main pointed arch share the same quadratic
curve. The court is a game design inspired by historic brick and faience
buildings in Central Asia. It is not a survey of a particular monument.
`node tools/render-civic.mjs madrasa` bakes its menu icon.

The Trading Domes use four open, lined entrances, a screened crown and
eight market stalls. Each awning and its supporting ropes follow the same
sag curve. The close dome uses staggered, bevelled brick courses with
fewer headers near the top. At medium zoom the central dome keeps the
brick faces. At a distance the five domes use curved sections with
separate tapered UVs. Ray tests check the crossing and the underside
of the vault at all three scales.

The goat farm combines a thatched pen, a stone trough and five individual
goats. Four narrow UV gores per body keep the grain of the hair aligned
with the animal. Two zoom levels animate the necks and a third joins all
five goats into one draw. The water material times its ripples to the
drinking motion. `tests/herd.test.mjs` checks the feet, water line and
clearance of the trough rim through the animation.

## Siege engines

`node tools/bake-engines.mjs` builds the ram, siege tower, catapult,
trebuchet and packed wagon in `assets/models/engines.bin`. Together they
use one set of indexed rigid components. The same throwing frame fits a
bastion. Each wheel uses road distance divided by its radius. Rope slings,
the counterweight, drawbridge cables and ammunition pivot in local space
before the chassis follows the ground. That keeps UVs fixed on moving
parts. The original GLBs remain a fallback.

The model builder and game share dimensions in `src/engines.js` and
`src/siege-crew.js`. Engineers have eight pushing poses and twelve
winding poses. Inverse kinematics fits them to the rails and cranks.
Ammunition leaves each launcher 0.22 seconds after the order to fire.
The arm, missile and impact share the same simulation timing. No physics
library or online service is required.

- `node --test tests/engines.test.mjs` checks the UVs, bearings, hand
  targets, tower cable ends, release positions, sling clearance and LODs.
- `npm run test:stream` checks the hand sockets in the actual character
  assets and exercises recovery with a deliberately broken engine batch.
- `python3 tools/render-portraits.py` renders all recruitment miniatures
  with the game models. Run from a checkout served on localhost port 8010.

## Equipment and armour

`node tools/bake-forge.mjs` builds the 22 meshes in `forge.bin`. The
articulated bowstrings and the hauling line keep the same UV pattern as
the hands move. Blades, bows, heads, hafts, handles, baskets and the
convex shield carry workshop surfaces or charted inlay. The moving
figures use the same material IDs as the buildings. In a long shot
the renderer uses the cheaper vertex swatches. If the file is absent,
the original equipment remains available.

The swordsman's second shield was fused to the shoulder. The replacement
lining uses a 39-point sewing pattern and the backplate follows three
axes derived from the torso. Scale is measured before attaching the
weapons. The engineer and halberdier solve both hands against one rigid
handle in their two-handed actions. The simulation's contact keys stay
unchanged.

- `node --test tests/forge.test.mjs` checks charts, material packing,
  backplate rigidity, all three sword variants and twelve work loops.
- `npm run test:stream` checks the actual grip positions and fallback.
- `npm run audit:models -- ../poses --only=swordsman,engineer --views=back,front-attack3,front-work8`
  renders individual keys as well as a view of the back.
