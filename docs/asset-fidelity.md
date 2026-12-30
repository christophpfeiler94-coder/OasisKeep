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
The four acacias reuse the orchard, the pool is the water of all basins (see "Water in buildings").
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

The goods wagon (`tools/wagon.mjs`, `node tools/bake-wagon.mjs`) is a
two-wheeled hand cart in three levels, body and wheel apart, so that the
wheels roll with the distance pushed. `src/porter.js` bends the peasant's
own walk into eight pushing steps with his palms on the crossbar.
`node --test tests/wagons.test.mjs` covers the study, the paving, trips of
three loads, a road torn up under way and saved games.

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

### Timber, leather and metal

`node tools/bake-joinery.mjs` rebuilds the siege materials. Pass a cache
directory as the first argument to reuse the original scans. The builder
checks the SHA-256 values of the 24 source maps in `tools/joinery-sources.json`.
They come from [Poly Haven under CC0](https://polyhaven.com/license).

| Materials | Artists |
| --- | --- |
| [Rough Wood](https://polyhaven.com/a/rough_wood), [Brown Planks 08](https://polyhaven.com/a/brown_planks_08), [Fabric Leather 01](https://polyhaven.com/a/fabric_leather_01), [Brown Leather](https://polyhaven.com/a/brown_leather), [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) | Rob Tuytel |
| [Dark Wood](https://polyhaven.com/a/dark_wood) | Dario Barresi, Dimitrios Savva and Rico Cilliers |
| [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01) | Dimitrios Savva and Rico Cilliers |
| [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04) | Amal Kumar |

The eight finishes include three wood treatments, sewn hide, oxidized
iron, tarnished brass, cut ends with growth rings and twisted hemp.
The last two use original procedural relief and scanned grain. The
timber charts follow the longest axis across faces and bevels. Grain
curves around the wheel rims. Each rectangular face also carries the
distances to its edges for localized scuffs. The oxide mask increases
roughness and reduces metallic reflection where rust covers the steel.

The 4096 × 2048 colour sheet contains eight 1024-square repeats. Each
has its own mip chain and four linear channels for the tangent normal
(X and Y), roughness and metal coverage. The large greyscale download
stores those channels side by side. Distant views start with 256-square
repeats. Zooming close to an engine requests both full sheets together
as an upgrade. If a sheet is incomplete the previous pair stays active.
Photographs wait for the full pair when the scene contains siege gear.

`node --test tests/joinery.test.mjs` checks the channels and the wood
grain on rotated and bevelled beams, rim sections and sawn ends.

To edit the siege train in Blender 4.3, run the following from the
repository root. These two steps work offline with the checked-in assets.

```sh
node tools/export-engines.mjs
blender --background --factory-startup --python-exit-code 1 --python tools/blender-engines.py
```

The export writes 32 standard PNGs to `artifacts/OasisKeep-Siege-PBR`.
Open `artifacts/OasisKeep-Siege.blend` and play frames 1–256 at 30 fps.
Each machine has a separate collection. The wheel bearings, straps,
arms and windlasses use transforms sampled from the runtime. Ammunition
disappears on release. The study shows the mechanisms in place without
the field crews, projectile flight, weather or shader-driven edge wear.
All eight finishes and the palm banner are embedded in the Blender file.

## Equipment and armour

`node tools/bake-forge.mjs` builds the 22 meshes in `forge.bin`. The
articulated bowstrings and the hauling line keep the same UV pattern as
the hands move. Blades, bows, heads, hafts, handles, baskets and the
convex shield carry workshop surfaces or charted inlay. A sabre has a flat
spine, a dark fuller that runs out before the point and one bevel ground to
the cutting edge; the drawn arrow has a leaf head and three barred vanes. The moving
figures use the same material IDs as the buildings. In a long shot
the renderer uses the cheaper vertex swatches. If the file is absent,
the original equipment remains available.

The Immortal is generated by `tools/immortal/make.sh`. `paint.py` paints
his 2048 colour atlas, `build.py` poses the former halberdier's skeleton
(`source.mjs` takes him from the history) and
builds robe, scale corslet, helmet, mail veil, wicker shield, spear and
quiver round its joints, and `pack.mjs` writes 16 pose frames which share
one UV set. It prints the clearance of shaft, head, quiver, robe and
shield in every pose. Only his eyes, hands and boots come from the
halberdier. `_wcol.a = -3` marks metal painted in a unit's own atlas.
The war drummer (`tools/drummer/make.sh`) uses the same method. Its build
prints how far each mallet is from the skin in every frame: 0.001 of his
height on the four strokes.
The crossbowman (`tools/crossbowman/make.sh`) wears two Tripo H3.5 models,
man and crossbow, each made from one picture of the figure `build.py` draws
in code. So they share the skeleton's proportions and need no rig of their
own: `tripo.py` ties every vertex to bones, to the hull of cloth round the
legs or to the quiver, and moves it through the poses of `build.py`. Fists,
string and bolt stay in code, because a grip and a drawn string must be
exact. `source/` holds both models reduced to 13,500 and 2,600 triangles.
`DRAFT=1` reuses the last atlas while poses are being worked on.
The Dune Prospector (`tools/prospector/make.sh`) is a Tripo H3.5 model too,
made from a Nano Banana 3 picture and textured at 4K; the game holds his
picture at 2K. His arms are longer than the skeleton's, so `build.py` first
draws them onto it joint by joint. His fists are code. `source/`
holds him reduced to 14,000 triangles.
His spadeful (`work0-7`) has a pace of its own, `src/spadework.js`: the blade
goes in under his foot, the shaft is levered down, the load is lifted and
thrown aside. The same file says where the blade is in each frame, for the
prospector and for the slave in a canal. After a change of the poses copy the
numbers `build.py` prints; `tests/spadework.test.mjs` compares them with the
shovel's rows in `assets/models/hands.js`. `src/render-spadework.js` draws the sand on the blade, the hole, the
heap that grows and is blown away, and the sign over a selected digger. All of
it is display only.
`node tools/render-portrait.mjs immortal` redraws his portrait alone and
`tools/shot-units.mjs` photographs units in the real renderer.

- `node --test tests/immortals.test.mjs` covers his cost, replacements,
  saves, network seats and older recordings.
- `node --test tests/crossbowman.test.mjs` covers the goods chain, the
  fletcher's order, the shot and its phases, rivals, saves and recordings.
- `node --test tests/forge.test.mjs` checks charts, material packing,
  all three sword variants and twelve work loops.
- `npm run test:stream` checks the actual grip positions and fallback.
- `npm run audit:models -- ../poses --only=swordsman,engineer --views=back,front-attack3,front-work8`
  renders individual keys as well as a view of the back.

## Arms and yard gear

Spears, swords, bows, crossbows, shields, helms, lamellar coats, straw men,
archery butts, casks, quivers, racks, benches, chests, fire bowls and rolled
hides are built by `tools/civic/arms.py` and stand in the yards and halls of
the barracks, armoury and tannery. Each is made as the real thing is: a bevel
and a fuller on the blade, a socketed leaf head bound to an ash shaft, staves
under iron hoops, sackcloth stuffed with straw and roped to a post. They share
the photographic layers of the great buildings (`tools/civic/README.md`), so
steel, straw, sackcloth and old wood answer the light alike everywhere.

The same pieces bundled for a porter, for a wagon and for the store are
`assets/models/arms.bin` (`tools/civic/goods.py`, then
`node tools/pack-goods.mjs`): six goods of 1,100 to 1,350 triangles, with two
coarser levels on the same vertices. `src/arms.js` fetches them with the first
barracks, armoury or tannery, which bring the materials anyway. Until then, or
if the file is missing, the goods of `workshop.bin` or a crate stand in.

Arrows in flight, in the sand and in the walls are shaped in code by
`src/missiles.js`: 7 sides to the shaft, sinew bindings, a horn nock, a ridged
head and three barred goose vanes. Beyond 13 tiles a 20-triangle shape takes
over. Arrows that miss stand at slightly different angles and depths.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `burlap` | Poly Haven `hessian_230`, colormass and Rico Cilliers | CC0 |
| `oldwood` | Poly Haven `rough_wood`, Rob Tuytel | CC0 |
| `leather` | Poly Haven `fabric_leather_02`, Rob Tuytel | CC0 |
| `straw`, `target`, `shield`, `steel`, `lamellar` | generated for this game with ElevenLabs (Nano Banana) | project's own |

Rope, twine, feathers, ash, horn and lacquer are drawn by
`tools/civic/gen_props.py` as eight strips of one layer. The script also makes
the photographs tile, evens their light and derives their relief.

- `node --test tests/arms.test.mjs tests/missiles.test.mjs` checks the goods
  file, its levels, materials and size, and the shape of both arrows.

## Dervish: the shared bake

The rigged figures share their original skins and clips with revision
`70d842e`. The painter works in rest coordinates, so stitching lines up
across cuts, and `tools/chart-skin.py` unwraps a proxy that gives faces more
space. `tools/remap-skin.mjs` verifies that coincident corners have matching
joints and weights; only the UV splits change. The engineer and the healer
were baked this way too until they got new bodies (see "Archer, spearman,
slave and the men who followed"); of the figures on foot the dervish is left.

The game reads the checked-in models directly. For art changes only,
start from the original wrappers. The baker verifies the decoded GLB
hashes before writing and refuses to resample a previous bake.

```sh
base=70d842e0f4d50cc886ec5c004199369f16b541a4
mkdir -p artifacts/wardrobe
git show "$base:assets/models/dervish.js" > artifacts/wardrobe/dervish.js
python3 -m venv artifacts/uv-env
. artifacts/uv-env/bin/activate
python3 -m pip install numpy xatlas==0.0.11
node tools/bake-skins.mjs artifacts/wardrobe dervish
```

- `node --test tests/crew-skins.test.mjs` checks the saved GLBs against
  the original oriented corners, skinning, hierarchy, inverse bind
  matrices and clips. It also samples the decoded artwork.
- `SHOTS=artifacts/crew npm run test:crew` renders the ram, catapult,
  casting and hammer sequences through the game camera, and checks the
  prepared poses, both levels of detail and intermediate crank grips.
  Omit `SHOTS` to skip saving the screenshots.

## Dervish and mounted troops

The bake above serves the dervish, the whirling healer. The
horse archer, camel knight and war elephant have new models, described
under "Mounts with 8K artwork" below. The free camels and the
pack camels come from `tools/living/camels.py`. Start with the pinned files on every run. Do
not use fresh output as input. The new charts share the original face
artwork and cloth, with fabric colour repairs on the cloak and legs.

The table compares the prepared near meshes against the first audit
after the crew repair. Each value is the percentage of textured surface
with over 8:1 directional stretch. The peak includes all sampled poses
and the distance mesh. Changes to paint alone cannot lower these values.

| Figure | Idle before | Idle after | Peak before | Peak after |
| --- | ---: | ---: | ---: | ---: |
| Dervish | 1.631 | 0.015 | 12.866 | 0.942 |

The dervish’s source clip reverses near the half turn. The renderer
takes rotation out of the stored poses and rotates the instance once
per 1.2 seconds. This keeps the staff moving in an arc between keys.
The feet and sleeves are separated from the skirt and waist by tracing
connected surfaces in the rest pose. A temporary copy holds the corrected
weights for the frame bake. The original skeleton and source weights
remain available. The fingers curl as a group around the staff.

- `node --test tests/dervish.test.mjs tests/crew-skins.test.mjs` checks
  the two turns, contact with both sides of the staff, the animated
  skin and the archived geometry, weights and clips.
- `npm run test:crew` also checks the mounted keys, the dervish and the
  actual instance heading between whirl keys.
- `npm run audit:models -- artifacts/riders --only=dervish,horsearcher,camelknight --views=front,back,rear,front-attack0,front-attack7,front-walk3,far`
  renders the poses using the same rotations as the game.

## Mounts with 8K artwork

At the closest zoom a figure shows its artwork sharp while it has at least one texel for every pixel of the screen. Measured on all
figures, only the big ones fell short with 2K colour: war elephant .66, horse archer .82, camel knight .90 (and the Ramlak .51, switched
off for now). People on foot have 1.5 to 2.5 texels per pixel, so finer artwork would not show on them.

The three were made anew: Nano Banana 3 pictures from four sides, then Tripo H3.5 multiview with "extreme" 8K colour. Their movements are
worked out by the game from a plain skeleton, so H3.5's finer surface was worth more than the tidier mesh of Smart Mesh.

| Figure | Triangles | Colour, normal game | Colour, Ultra | Model file |
| --- | ---: | ---: | ---: | ---: |
| War elephant | 89,238 | 4096 | 8192 | 4.73 MB (was 2.07) |
| Horse archer | 28,974 | 4096 | 8192 | 4.29 MB (was 2.47) |
| Camel knight | 34,987 | 4096 | 8192 | 4.20 MB (was 2.96) |

1. `tools/mounts/unpack.mjs` unpacks Tripo's export.
2. `python3 tools/mounts/rig.py <unpacked> <out> [units]` (numpy, scipy, Pillow) places the joints and weighs the skin. Tripo gives one closed skin
   in which the arms are grown to the body; the tool parts them, closes the openings and rounds the inner arm.
3. `node tools/mounts/pack.mjs <in.glb> <out.js>` writes the game file with 4K colour.
4. The 8K colour of Ultra lies apart in `assets/ultra/units/colour/` (about 9 MB each) and is fetched when Ultra first shows the figure. A graphics
   card that cannot hold 8192 keeps the 4K colour. The wasm encoder of `pack.mjs` breaks at this size; use Khronos KTX-Software:
   `ktx create --format R8G8B8_SRGB --assign-tf srgb --generate-mipmap --encode basis-lz --clevel 1 --qlevel 160 in.png out.ktx2`

Tripo's metal and roughness maps for these three are unusable, so `tools/ultra/unit-surfaces.py` works the surface out from the paint and
takes only the relief from Tripo.

`node tools/shot-units.mjs warelephant archer` with `VIEWS=howdah` photographs the archers in their seats.

## Archer, spearman, slave and the men who followed

The next weakest figures up close: the slave had colours by the corner and no artwork, the archer and the spearman mitten hands and washed-out
paint. They were made anew from Nano Banana 3 pictures of four sides with Tripo Smart Mesh P2.0 and "extreme" 8K colour. Smart Mesh was the
choice here because hands, elbows and knees have to bend: its even mesh has every finger apart. 2048 px of the 8K are used; at the closest zoom
that is still more than one texel per pixel.

| Figure | Triangles without weapons | Model file |
| --- | ---: | ---: |
| Archer | 13,655 | 2.48 MB (was 1.99) |
| Spearman | 14,847 | 2.41 MB (was 1.78) |
| Slave, with and without torch | 13,241 | 3.52 MB (was 1.51) |
| Swordsman | 14,266 | 2.41 MB (was 2.17) |
| Halberdier | 13,810 | 2.20 MB (was 1.72) |
| Engineer, 48 poses | 14,968 | 5.24 MB (was 2.66) |
| Hakim | 13,217 | 2.29 MB (was 2.10) |

Swordsman, halberdier, engineer and hakim followed the same way. They are baked poses now, no longer rigs solved at load time.

- `sh tools/foot/make.sh <originals>` rebuilds models, hands and Ultra maps. The movements are those of the former models (`tracks.json`);
  the grips are posed anew in `poses.py`, and the fingers close round spear, bow, shovel and torch.
- The slave is an ordinary unit now (`UNIT_SPECS`). His second set of frames, `torch_<frame>` in the same file, is the unit `slave@torch`.
- Shovel, torch and the shield on the spearman's back are parts of their own (`src/unit-weapons.js`). `hands.js` says where they go:
  `T` = grip, direction and side of what the slave holds, `B` = place, front and side of the shield.
- What a man holds is named by his pose: swordsman, halberdier and engineer have `T` too, the swordsman's shield is `B`, and `G` in the
  engineer's rows holds where his hands grip the ram's bar and the winch (`src/siege-crew.js`). At an engine his hammer is put away (`T` without a
  direction). `tests/foot-soldiers.test.mjs` checks all of these grips.
- `VIEWS=dig,torch node tools/shot-units.mjs slave` photographs him at work.
- **Cloth.** Tripo paints cloth flat, so its material comes from scans: dyed cloth (blue in the paint, red for a rival) is the wool twill Poly
  Haven `poly_wool_herringbone`, undyed cloth is `rough_linen` (both CC0), made into `assets/materials/cloth-surface.webp` by
  `tools/foot/cloth.py`. `src/cloth.js` holds the threads, `src/figure-surface.js` the whole surface of a figure. Every clothed figure
  wears it, in High with maps of half the size in `assets/units/` (`tools/ultra/halve-units.mjs` takes them out of Ultra's). A repeat covers .62 m instead of the
  true .27, since true threads are finer than a pixel at the closest zoom. `ULTRA=1 node tools/shot-units.mjs …` shows the surfaces of
  Ultra where the mode itself cannot run.
- The shovel of the slave, the miner and the prospector is one mesh, `src/shovel.js`. `tools/shovel/source.jpg` is a Nano Banana 3 picture of its
  front and back; the mesh follows the measured outline, so rust, rivets and seam lie where they belong. `tools/shovel/paint.py` takes the
  lamp light off the picture, unrolls the shaft and derives relief, roughness and metal, `tools/shovel/pack.mjs` writes both sheets
  (`assets/units/shovel*.ktx2`, 800 by 512). In `_wcol` it carries finish 30, which `src/armour.js` draws from these sheets.

## Goats and children

The five goats of the dairy and the children in the streets are photographs turned into bodies: one studio picture each
(ElevenLabs, Nano Banana), a Tripo H3.5 model with 4K colour, then `tools/living/`. `plain.mjs` unpacks the export and
brings its colour to 2K, `reduce.py` welds the picture seams and takes 60,000 triangles down to 8,000 or 9,000.
`goats.py` gives every vertex its place along the neck and bends that neck in three joints, so the animal is one skin with
no hinge; the muzzle is solved to the height of the grass or of the water in the trough. `children.py` samples Tripo's own
clips on a Mixamo skeleton: a stride of the walk, a stride of the run and a pass with the foot. `tools/immortal/pack.mjs`
packs the frames. They are drawn on the soldiers' pose batches, with the same far level, by `src/render-life.js`, and stream
in only when a farm or a child first comes into view; until then the farm keeps its older carved herd. `herdPose` in
`src/herd.js` times the goats and keeps the drinker in step with the ripples. `tests/living.test.mjs` holds feet, muzzles,
timing and file sizes to account.

The Ramlak, the burrower of the Animal Trainer, is an original beast: a Nano Banana 3 picture, a Tripo H3.5 model with 8K colour (the
game holds it at 2K), `plain.mjs`, `reduce.py` down to 16,000 triangles, then `ramlak.py` and `pack.mjs`. It is 5.4 tiles
long. Its body has no joints: every vertex knows its place along the spine, and each of its 37 poses is a line in space the body
follows. Its head was made wide open, and each pose says how far the four scythe jaws swing in and the split skull closes: it breaks
out of the sand gaping and snaps shut as it comes down. `LONG`, `GAIT` and `HOLE` there go with `fitGaits` in `render-assets.js` and
`TUNNEL.hole` in `beasts.js`. Its tunnels (ridge, mouths) are drawn in the material of the dunes by `src/render-beasts.js`. `source/ramlak.glb` holds it reduced.

The hen and the rooster of the yards came the same way: one Nano Banana 3 picture each, a Tripo H3.5 model with 4K colour (the
game holds it at 2K), `plain.mjs`, `reduce.py` down to 5,000 triangles, then `chickens.py <hen|rooster>` and `pack.mjs`. The
neck bends and stretches while the body tips over the hips, so the beak reaches the ground; the shanks swing from the hock over
flat feet. `src/poultry.js` walks three birds about a doorstep, whole strides at a time, and lets them peck, look about and crow.
A second coat makes the dark hen. Their Ultra surfaces are built by `tools/ultra/` like those of the other figures.

The birds in the air are a rock dove and a steppe eagle, each from two Nano Banana 3 pictures at 4K, one from straight above and one
from straight below, given to Tripo H3.5 as front and back, with detailed geometry and "extreme" 8K colour. The game holds the
colour at 2K. A dove has 6,400 triangles, an eagle 7,400. `birds.py <dove|eagle>` lifts the head, which looks down in the pictures,
folds the legs under the tail and bends each wing along one line from shoulder to tip: eight poses of a beat and two of the glide.
`src/birds.js` leads seven doves round the town in bursts of beats and glides, and two eagles in wide circles over the keep. The
second coat makes the dark doves. `SHOTS=dir node tools/shot-world-anim.mjs birds dove eagles eagle` photographs them.

## Lanterns

The street lantern and the hand lantern on the bazaar's rugs are modelled and painted by `tools/lanterns/` and drawn by
`src/lanterns.js`. `plan.py` holds the measures and the layout of one 1024 px sheet, about 1,500 px to a tile. `paint.py` paints
that sheet from photographs, chart by chart: colour in `assets/materials/lantern.webp`, slope, metal and roughness in
`lantern-surface.webp`. `shape.py` models both lanterns with Blender's Python module in three levels, and traces from every
corner how much of the sky it sees and how much of the flame. That goes into `assets/models/lanterns.bin` with the shape.

    cd tools/lanterns && python3 paint.py && python3 shape.py      # needs Python 3.13, bpy, numpy, opencv-python

| Triangles | Near | Middle | Far |
| --- | ---: | ---: | ---: |
| Street lantern | 6,042 | 1,991 | 390 |
| Hand lantern | 4,378 | 937 | 96 |

By day one looks through the panes to the bars behind. At night the glass shader finds where the line of sight passes the wick
and draws the flame there, so it stands in the middle of the lamp from every side. In the middle and far levels the pierced screen
is painted on the pane instead of modelled. The haze around a lamp thins out as the camera comes near. Everything follows
`lanternPower`, and the light pools on the street are as before. Without the three files the plain lamp of
`assets/models/crafted.js` stays in place, as it does while they load.

| Photograph in `tools/lanterns/photos/` | Source |
| --- | --- |
| `brass`, `verdigris`, `iron`, `glass` | made for this game with ElevenLabs, Nano Banana |
| `stone` | Poly Haven, Worn Rock Natural 01, Dimitrios Savva and Rob Tuytel, CC0 |
| `../civic/photos/oldwood` | Poly Haven, Rough Wood, Rob Tuytel, CC0 |

`tools/civic/lamps.py` is the same lantern for the great buildings, in layers their shared material set already has. It takes the
place of `lantern()` in `tools/civic/kit.py` when a building script imports it. `tests/lanterns.test.mjs` checks budgets, height,
winding, baked light and the fallback.

## Yards, tea house and stores

The Chaikhana, goat farm, tannery, Animal Trainer (`camelyard`), stockpile and granary are built in Blender by `tools/civic/` on the shared
materials. The stores are modelled empty. Their goods are eleven loose pieces in `assets/models/stores.bin`, laid out by
`src/stores.js` from what each store holds (`b.goods`), so nothing is shown that is not there. `tests/stores.test.mjs` holds the bays, the
counts and the piece sizes to account.

The date baskets there hold some 260 single dates each (19,500 triangles near, 2,700 far). The panniers of the pack camels are filled from
`assets/models/loads.bin` (`tools/civic/loads.py`), one load for each kind of goods, which goes with the body of the camel as it walks. The
roaming camel (`dromedary`) is Chris's own Tripo model, cut from 1.94 million to 14,000 triangles and posed by `tools/living/camels.py`.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `clay_plaster` | Poly Haven `patterned_clay_plaster`, Amal Kumar | CC0 |
| `limewash` | Poly Haven `white_plaster_rough_01`, Rob Tuytel | CC0 |
| `thatch` | Poly Haven `thatch_roof_angled`, Rob Tuytel and Dimitrios Savva | CC0 |
| `earth`, and `assets/materials/yard.webp` | Poly Haven `dirt_floor`, eye-candy.xyz | CC0 |
| `clods` | Poly Haven `brown_mud_dry`, Rob Tuytel | CC0 |
| `fieldstone` | Poly Haven `rustic_stone_wall`, Dimitrios Savva | CC0 |
| `boards` | Poly Haven `weathered_brown_planks`, Dimitrios Savva and Rico Cilliers | CC0 |
| `linen` | Poly Haven `rough_linen`, colormass and Rico Cilliers | CC0 |
| `planebark` | Poly Haven `bark_platanus`, Dimitrios Savva | CC0 |
| `khesht`, `firedbrick`, `darkbeam`, `sandstone`, `logbark`, `sawnlog`, `limestone_split`, `wroughtiron`, `sacking`, `goathide`, `wheatstraw`, and the `_height` maps of four of them | generated for this game with ElevenLabs (Nano Banana) | project's own |

The stockpile and the goods in it wear full PBR sets made from the last row by `tools/civic/gen_stock.py`: colour, relief and a
roughness for every pixel, and for iron a metalness that gives way where it rusts. They are the layers marked `"pbr"` in
`tools/civic/layers.json`, always the last ones; their roughness sheets follow the normals in `civic-normal.bin`. The two seals on
each ingot are relief in the `iron_seal` layer.

A joined storage yard has no model of its own. `src/yard-model.js` takes the stockpile apart into its loose pieces and lays them
out again over the larger rectangle: the inner walls go, the floors meet, and the hoist, ladder and scales stand only once.
`yardBeds` spreads the goods over all of it.
On the second and third level it wears galleries, corner towers and one or two gates to its size, from the kit of `tools/crowns/yard.py`.

## The forge

The smithy (`blacksmith`) is built by `tools/civic/blacksmith.py` on the same shared materials, with eight of its own from
`tools/civic/gen_forge.py`. The game shows about 38,500 triangles near and simplifies them to about half and a quarter for the two farther levels. The model file is
1.4 MB; the eight layers add about 2.8 MB to the download of the shared set.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `firecoals`, `forgefloor`, `anvilface`, `bellowshide`, `burntclay`, `wateredsteel` | generated for this game with ElevenLabs | project's own |

Coals and hot iron glow by themselves and light the yard: `src/hearth-glow.js` adds the baked firelight and lets it flicker, the
fluid flames of `src/combustion.js` stand in the coals, and one real light follows them. All of it hangs on one number, the heat of
the mesh, which rises when the smith goes to work, sinks to embers when they walk off and goes out without a smith. The bellows and
their beam move only while they work. The Low profile has small sprite flames instead of the fluid ones.
`tests/smithy.test.mjs` checks the plot, the budget, the moving parts, the hearth's place and the fire.

## The fletcher

The bow- and arrow-maker's house (`fletcher`) is built by `tools/civic/fletcher.py` on the shared materials, with four of its own from
`tools/civic/gen_fletcher.py`: limewash, a floor under shavings, carved cedar, and a sheet of eight bands with what a composite bow is
made of. It has 29,600 triangles near, about 14,200 in the middle and 8,000 far; the model file is 0.9 MB (4.7 MB before) and the
four layers add about 1.3 MB to the download of the shared set.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `limecoat`, `woodshavings`, `bowbands`, `bowlacquer`, `carvedcedar` | generated for this game with ElevenLabs | project's own |

The work reads from the street to the wall: wood laid to season, the shaving bench where the bowyer kneels with a stave under the
drawknife, horn and sinew laid on a bow in its bending form, the tiller on the wall, finished bows strung and unstrung, and for the
arrows shafts drying on the terrace, the fletching table, sheaves in wicker and an archery butt. `fletcher_wash.py` weathers the cedar,
stains the lime and treads the paths into the baked shade sheet.

A house of so many small pieces is nearly all seams, and the simplifier used to stop at them. For buildings listed in `LOOSE`
(`src/building-worker.js`) it may stitch seams of the pattern and drop what is too small to see, while points where two materials meet
stay as they are. `tests/fletcher.test.mjs` checks the plot, the budget at all three distances, the cloth, and that the bowyer kneels on
the floor with the stave under their hands.

## The Dune Excavator and the Marble Quarry

Both were drawn first with Nano Banana 3 and then built in Blender on the shared materials (`tools/civic/excavator.py`,
`tools/civic/marblequarry.py`), with three materials of their own from `tools/civic/gen_marble.py`. The excavator has about 38,000 triangles
near, the quarry about 32,000; the files are 1.4 and 1.2 MB. The bare rock, the carried block and the marble in store are in
`marble.bin` and `stores.bin`.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `marble_cut`, `marble_wild` | made for the game with Nano Banana 3, cut by hand so that they repeat | own |

`tests/marble.test.mjs` covers where the deposits lie, the survey and the dig, who may build on them, saves and older recordings.

## The iron mine

The mine (`ironmine`) is built by `tools/civic/ironmine.py` on the shared materials, with five of its own from `tools/civic/gen_mine.py`:
ironstone, its weathered top, haematite, the same ore broken small, and the trodden floor. It has 44,700 triangles near, about 19,900 in the middle and 9,700
far; the model file is 2.0 MB (4.2 MB before) and the five layers add about 1.7 MB to the download of the shared set.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `cliffside` | Poly Haven `cliff_side`, James Ray Cock, Jenelle van Heerden and Dario Barresi | CC0 |
| `rockface` | Poly Haven `rock_face`, Greg Zaal and Dario Barresi | CC0 |
| `ironore` | made for the game with Nano Banana 3, cut by hand so that it repeats | own |
| `laterite` | Poly Haven `red_laterite_soil_stones`, Amal Kumar | CC0 |
| `redgravel` | Poly Haven `terrain_red_01`, Rob Tuytel | CC0 |

Before it stood a crenellated wall with a carpet and a palm on a rock, over rails with a tub. Now it is won the way iron was won in
medieval Iran: a low adit held up by timber sets follows the seam, a hand windlass stands in its ring of spoil over the air shaft, the ore
comes out on a wooden sledge over worn planks, and the miner breaks and shovels it on the sorting floor. The hill is worked out as a solid
(`tools/civic/bedrock.py`): beds of unequal thickness on a slope, broken by joints into blocks that lean on each other, with the ore as one
of the beds, so it comes to light all round the hill and where the ledge cuts it. The light on the rock follows that solid, not the
thinned mesh, and bevels and curves of timber, rope and wicker are rounded off the same way (`SMOOTH` in `tools/bake-building.py`).

While a miner works here the windlass turns, the sledge goes in and out and three oil lamps light the tunnel; without one they stop and
go out. `tests/ironmine.test.mjs` checks the plot, the budget at all three distances, the materials, that the moving parts keep time, and
that the miner stands on the floor with the ore before their shovel.

## The woodcutter

The woodcutter's yard (`woodcutter`) is built by `tools/civic/woodcutter.py` on the shared materials, with six of its own from
`tools/civic/gen_woodcutter.py`: the trunk of a date palm under its trimmed leaf bases, its sawn end with strands and no rings, sawn palm
wood, a roof of dry fronds, a floor of chips and dust, and a door painted blue long ago. It has 38,300 triangles near, about 18,400 in the
middle and 8,000 far; the model file is 1.4 MB (4.4 MB before) and the six layers add about 2.1 MB to the download of the shared set.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `datepalm` (trunk, dry fronds, sawn end and ground in one picture) | generated for this game with ElevenLabs (Nano Banana 3) | project's own |

Everything comes from the tree the worker fells. A whole trunk is hauled up on crossed poles, so that two can saw it lengthwise, one on
top and one below; the frame saw stands in the cut. The store needs no beam, it is vaulted in mud brick. Trunks and sawn boards dry under
a roof of fronds that stands on palm trunks, billets are split on the block and stacked by the door, and this morning's crowns lie in the
yard still green. `woodcutter_wash.py` greys the old ends, bleaches the thatch and treads the paths into the baked shade sheet.

The leaf bases are cut from the photograph one by one and set on a grid that closes (4 round, 6 up); `trunk` in `woodcutter.py` builds
raised ones on the same grid where they show, the near ones full and round (`boot`).

Its curves and bevels are rounded off by normals of its own: `SMOOTH=1` in `tools/bake-building.py` takes the mean of the faces that meet at a
corner, across the seams of the pattern, and the baked shade follows the same surface. `normals: true` in `SPECS` (`src/render-assets.js`) makes
the game keep them; without it the game computes its own, which are hard at every seam. `tests/woodcutter.test.mjs` checks the plot, the budget at all three distances, the pennant,
the materials and the raised trunk.

## The quarry

The quarry (`quarry`) is built by `tools/civic/quarry.py` on the shared materials, with four of its own from `tools/civic/gen_quarry.py`:
bedded sandstone, its weathered crust, a face fresh from the pick, and a floor of dust and chips. It has 42,800 triangles near, about
23,200 in the middle and 15,200 far with its moving parts; the model file is 1.4 MB (4.0 MB before) and the four layers add about
1.3 MB to the download of the shared set.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `cliffbeds` | Poly Haven `cliff_side`, James Ray Cock, Dario Barresi and Jenelle van Heerden | CC0 |
| `sandcrust` | Poly Haven `sandstone_cracks`, Rob Tuytel | CC0 |
| `limegravel` | Poly Haven `stadium_limestone_gravel_floor`, Dimitrios Savva | CC0 |
| `stonechips` | Poly Haven `concrete_debris`, Amal Kumar | CC0 |
| `pickedface` | generated for this game with Nano Banana 3 through ElevenLabs | project's own |

The hill is one solid of beds, hard ones standing out and soft ones worn back, from which the quarrymen have cut their steps. It has the
colour of the outcrops round it and goes down into the ground, so it stands in the terrain on every side. The work reads from the face to
the gate: slots for the next wedges, a block being split off, one on rollers, one in the sling of the crane above the sledge, the mason's
bench under an awning, and a column base, a drum and tied blocks ready to leave. Its curves and worn edges are shaded round by normals
of the model's own (`SMOOTH=1` in `tools/bake-building.py`).

The crane is one machine (`src/hoist.js`): the treadwheel winds as much rope as the falls give up, the block goes up, hangs a while and
comes down again. It starts only with a quarryman at work, and a block in the air is brought down before it rests.
`tests/quarry.test.mjs` checks the plot, the budget at all three distances, the cloth, the crane, and that the sledge comes down on the
wedges.

## The date grove

The date farmer's yard (`datefarm`) is built by `tools/civic/datefarm.py` on the shared materials, with six of its own from
`tools/civic/gen_grove.py`: woven palm leaf, a roof of plaited fronds, heaped dates in four stages of ripeness, palm trunk, damp soil and
straw clay. It has 56,100 triangles near, about 19,700 in the middle and 8,700 far (52,400, 34,200 and 19,000 before); the model file is
1.7 MB (4.8 MB before) and the six layers add about 2.2 MB to the download of the shared set.

Basins, banks, posts, stones and jars are round in their shape (`post`, `cobble`, `blob`, `lathe`) and in their shade: `SMOOTH=75` in
`tools/bake-building.py` writes normals that run round every edge below 75 degrees, so that a date of five sides looks like a fruit. The
relief of clay and soil holds only soft forms. The packed normals keep one direction for 4 x 4 points, and single straws turned into
squares; the straw is in the colour.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `grovesoil`, `grovesoil_height` | Poly Haven `farm_soil`, Amal Kumar | CC0 |
| `kahgil` | generated for this game with ElevenLabs (Nano Banana) | project's own |

Weave, fronds, dates and trunk are drawn in code. The yard tells the year of a date: this morning's bunches on a mat, sorting baskets under
the arbour, four mats on the flat roof where the fruit turns from gold over red and amber to dark, sacks that bleed their syrup down the
ribbed floor of the press, and the copper pan that boils it down. The well sweep swings, and the water moves (`src/render-runnel.js`): it
falls from the stone tank into a runnel round the yard and stands in the four basins being watered.

The twelve palms are `datepalm` in `tools/blender-grove.py`. Each carries seven bunches on arching stalks, with the dates threaded along
their strands. They hang green after the harvest and ripen to gold, amber or brown, bunch by bunch. `tests/datefarm.test.mjs` checks the
plot, the budget at all three distances, the cloth, the four mats, the water against its banks and beds, and the bunches.

The slender `cypress` of the same file stands in the garden and in the courts of the Kalyan Minaret and Shah-i-Zinda: 400 plumes of folded needles close
up, cut-out sprays further off, on a dark closed heart. Its places are `COURT_TREES` in `src/grove.js`, and it appears once the
building is complete. `blender --background --python tools/blender-grove.py -- --only cypress` leaves the other plants byte for byte as they were.

## The spearmaker and the siege workshop

Both are built in code like the forge and the fletcher (`tools/civic/spearmaker.py`, `tools/civic/siegeworks.py`) on the shared materials, with
five of their own: `pebble_court`, `new_timber` and `spear_parts` from `tools/civic/gen_spears.py`, `siege_yard` and `plan_floor` from
`tools/civic/gen_siege.py`. All five start from free photographs or are drawn in code; nothing was generated.

| | Triangles near, middle, far | Before | Model file | Before |
| --- | --- | --- | --- | --- |
| Spearmaker | 31,000, 12,400, 4,300 | 44,200, 31,500, 21,500 | 1.5 MB | 4.8 MB |
| Siege workshop | 45,100, 18,000, 6,300 | 47,000, 33,000, 22,900 | 2.1 MB | 4.5 MB |

Moving parts come on top: 2,500 triangles at the lathe, 4,200 for the hoist and the frame in the lane. The five layers add about 1.4 MB to the
download of the shared set.

| Source of `tools/civic/photos/` | Origin | Licence |
| --- | --- | --- |
| `riverpebble`, `riverpebble_height` | Poly Haven `multicolored_pebble_floor`, Dimitrios Savva | CC0 |
| `pineboard`, `pineboard_height` | Poly Haven `coated_pine`, Charlotte Baglioni and Rico Cilliers | CC0 |
| `cherrybark` | Poly Haven `sakura_bark`, Charlotte Baglioni | CC0 |
| `maple` | Poly Haven `white_maple_veneer`, Jenelle van Heerden | CC0 |
| `canes` | Poly Haven `bamboo_wall`, Amal Kumar | CC0 |
| `yardgravel`, `yardgravel_height` | Poly Haven `gravelly_sand`, Dario Barresi | CC0 |

**The spearmaker** tells a spear from the pole to the lance: bark poles along the side, the bench with the drawknife, a bed of embers where a shaft
is warmed and the notched post in which it is bent true, the lathe, the oil trough, the bench where heads are set in hot pitch, horsehair in
madder red drying on the roof, and a rack of finished spears at the corner, two of them riders' lances with pennons. The turner kneels at the
lathe and drives it with a bow: bow and shaft run on one clock (`stroke` in `src/render.js`), so that the string never slips. The house is clay
drawn into pleats, after the fortress houses of Khorezm, with a high ayvan on one turned column.

**The siege workshop** is the yard of the engineers. On its flat roof the master has drawn a throwing engine full size on rubbed gypsum, and shows
the prince a model under the awning. Below lie finished wheels, saws and axes; before the house the beam of a trebuchet bound with rope, the
wheelwright's stand, a log in the saw, a rope being laid, hewn balls with the ring that gauges them, fire pots in straw and pitch on the fire.
The half-built siege tower with its scaffold and hoist stands where it can be seen from afar, with the town's banner down its front.

An engine on order grows in the lane (`src/engine-yard.js`). The finished engine is taken apart into its separate timbers, sorted from the wheels
up and lowered into place in 26 lots over the seven seconds the work takes; one order in hand costs two draw calls and no geometry of its own.
The engineers walk in and work at its sides, the hoist on the tower runs, the coals are blown up, and the finished engine rolls out of the lane.
For that, battles begun under `state.roster` 9 put a new engine before the mouth of the lane and gather its crew on the side the workshop faces;
older saves and recordings keep the first free tile round the building. `tests/siege-yard.test.mjs` checks both plots, the budget at all three
distances, the cloth, that the lane is as wide as a siege tower, the hoist, the lathe, and an engine from the order to the street.

## Hands at work, people at home

`src/workmates.js` holds everybody who is drawn at a building without being counted by the game: the two sawyers of the woodcutter, the
man at the quarry's wheel and the mason beside him, the man at the mine's windlass and the one who pushes the sledge into the adit, the
man at the well sweep of the date grove, the sawyer on the log at the siege workshop (while an engine is on order), and those who come
and go at the homes, the keeps, the Kalyan mosque and Shah-i-Zinda. `src/render-life.js` draws them (`folk`).

The peasant has no skeleton. `armBender` in `src/porter.js` takes one of his finished frames and bends both arms to a place, leaning him
as far as his arms need; `LABOUR` lists the frames made that way when the game loads (24, about 0.1 s and 3.6 MB). A worker has no clock
of his own: `STATIONS` reads the saw, the wheel, the drum or the skin he holds, so hand and tool cannot drift apart. To add one, give his
place and the way he faces in model units, a set from `LABOUR` or one of the model's own, and `drive`.

`ROUTES` are walks from one door to another with stops on the way. Nobody appears in the open, and the time alone says who is where, so
nothing is saved. By night most stay in. `tests/workmates.test.mjs` measures it all on the finished models: palms on the tool, feet on the
floor, nobody through a wall or a tree. `node tools/shot-world-anim.mjs sawyers well home` photographs them.

## The garden

The garden (`garden`) is built by `tools/civic/garden.py` on the shared materials, with one of its own from `tools/civic/gen_garden.py`: a
sheet of petals, leaves, fruit and moss, drawn in code. It is a paradise garden on two levels after Fin in Kashan and the terraces of Shiraz. A
kushk of eight carved columns stands on the terrace, with carpets, tied curtains, lanterns, a skirt of turquoise tile and a small dome; water runs
down a carved slope between niches into an eight-pointed pool and over its spouts into three channels between beds of roses, irises,
tulips and lavender.

It has 45,400 triangles near, a third of them flowers, about 18,100 in the middle and 6,300 far (26,000, 26,000 and 18,800 before). The model file is 2.0 MB (1.2 MB before),
the new layer adds 0.3 MB to the shared set, and the painted sheet's guide is gone. The cypresses are the game's own, the water comes from
`src/render-basin.js` and moves, the curtains sway below their cords, and lanterns, niches and oil lamps come up with the street lamps.
`tests/garden.test.mjs` checks the plot, the budget at all distances, the cloth, the water against its stone, the falls and the trees.

## The market

The market (`market`) is built by `tools/civic/market.py` on the shared materials, with two of its own drawn in code by
`tools/civic/gen_bazaar.py`: striped linen for the awnings, and a sheet of silks, block prints, Rishtan plates, fruit, nuts, chilli and tea. A lane
leads from the street to a tall gate with the town's palm between two open shops, carpets and silk on the left, lamps, copper and china on the
right. In front stand the fruit stall under its awning, the spice merchant under a parasol, a potter's spread and the public scales. A cat sleeps
on the carpets.

It has 64,400 triangles near (47,500 before) and the model file is 2.4 MB (4.3 MB before); `tests/market.test.mjs` prints and limits the two
levels for further away. The wind moves the awnings, the hanging silks and the pennants, some thirty lanterns come up with the street lamps, and
the beam of the scales tips whenever something is laid in a pan (`weighing` in `src/workmates.js`). The two merchants come out in the morning and
go in at night; customers and a child walk the lane by day (`ROUTES.market`). On levels two and three the same market stands under the trading
dome; `tools/crowns/market.py` names what the dome takes away.

## The bathhouse

`tools/civic/bathhouse.py` keeps the looks of the house before it (two lime domes set with stars of glass, a horseshoe door in turquoise tile, a
girdle of roped logs, the banner with the palm, towels on the wall) and is built round its water. The parapet and the roof are clear at eight
places, half a tile either side of the middle of each wall, where a channel or the chain of a cistern can come in (`BATH` in
`src/aqueduct-kit.js`). At the street stands a fountain (`src/bath-fount.js`), behind the house the stokehole with its coals. All of it shows
whether the bath is open: water in the basin and at the spout, steam over the domes, the lamps in the hall.

It has 22,900 triangles near (27,500 before) and the file is 1.2 MB (4.3 MB before). `tools/crowns/bathhouse.py` keeps the same places clear
on levels two and three and frames the fountain with an arch; only the one at the left of the front goes through the portal's screen.
`tests/bathhouse.test.mjs` holds them to it. Pictures: `SHOTS=dir IN=left,-1 node tools/shot-bathhouse.mjs 1 2 3`.

## Water in buildings

`src/render-basin.js` puts the water of the oasis into tanks, pools, troughs, fountains and wells: the same waves and capillaries, the bending
of light, the colour depth takes away, the net of sunlight on the bed, and the sky on the surface. A building asks for it with `water` in
`SPECS` (`src/render-assets.js`) or in `src/precincts.js`, a list of basins in the measures of its model (in tiles where the model has no
origin of its own):

```js
water: [{ x: 12.5, y: 1.19, z: 14.8, r: 1.99, n: 16, floor: 'glazed', bowl: { y: 2.43, r: .92 }, jets: 6, reach: 1.45 }]
```

A basin is round (`r`, `n` corners), `w` by `d`, or a `rim` of points. `floor` is a name in `FLOORS` (field stones, paving, lime, glazed tiles,
or the dark of a well) or a function from a place on the bed to its colour; `depth` and `silt` (0 clear, 1 as brown as a ditch) make the
colour of the water. Basins that are alike share a mesh. `falls` beside `water` lists sheets of water that leave a lip or glide down a slope
(`x`, `y`, `z`, `w`, `run`, `drop`, `turn`, `bow`); they are drawn with the jets. The citadel lists its court's under `pools`,
as their floor of marble differs for a rival. For instanced buildings take `basinSheet` and one `basinWater` material, as
`src/render-civic.js` does for reservoirs and aqueducts. The well has water in its shaft and in the pail beside it. The runnel of the date grove, the goats' trough and the vats of the tannery keep their own.

## Aqueducts

`src/aqueduct-kit.js` holds the masonry (brick piers, four-centred arches, a channel lined with lime) and the lifting gear, in tiles, with the
pier at the origin and the way out along +x. Every colour there names a scan in `STUFF`. `src/waterworks.js` reads the map and says which way
the water runs and how each pier joins its neighbours. It changes no rules; those are in `src/water.js`.

| Neighbour | What is built |
| --- | --- |
| Oasis, river, own canal | A water wheel, one for every stretch along the water. It stands still where the canal is dry. |
| Well | A chain of clay pots that lifts out of a sump beside the well |
| Cistern that is fed | The channel runs over the rim and pours in. The fall gets shorter as the tank fills. |
| Cistern that feeds the line | A chain of pots that lifts out of the tank |
| Bathhouse | The channel goes in over the parapet and pours into a basin on the roof, one for each bath (`bathFeeds`). From a cistern against its wall a chain of pots lifts it. |
| Keep | The channel meets the wall |
| Nothing, at the end of a fed line | A spout with a basin below |

`src/render-waterworks.js` turns the wheels and chains with the clock of the cloth. `channelSheet`, `spoutFall` and `splashWater` in
`src/render-basin.js` are the running water, the fall and its foam. `tests/waterworks.test.mjs` checks the ways of the water and the budget.

With Masonry (`RESEARCH.roads`) aqueducts change stone like the town wall: travertine at level I, marble at level II. It is the same kit:
`make(lo, level)` leaves out the parts for brick alone (`only: 1`) and adds those of the finer levels (`from`, with `band` for a row of the
trims sheet or `skin` for a whole sheet). `stoneClad` in `src/render-waterworks.js` gives every corner its place on the keep's sheets, and
`waterworksStone` in `src/building-detail.js` is the material, a rival's with red for blue. Wheels, drums and pots stay wood and clay.

## The cistern

`src/cistern-kit.js` is an open tank (hauz) in the aqueduct's brick: blind arches, a stone rim, steps down to the water, and a gauge with a
ring for every quarter. It has no door on any level: people take water at the spout over a trough in the front (`fount`; on the upper levels
part of `tools/crowns/reservoir.py`, places in `FOUNT`). Under a crown the tank is laid in the crown's stone with `stoneClad`.

## The peasant

He is made from the rigged original (25,401 triangles, 87 joints with every finger bone, 8K colour) by `tools/peasant/make.sh`:

1. `fit.py`, `frames.py`: his skeleton is laid on each of the 95 poses of the first, cruder peasant, whose hand tracks say where a
   tool has to be and whose shins and belt say how his legs fold: skin alone lets a knee under the robe bend backwards. The robe hangs from both legs at once and its lining moves with its outside, or it would tear in a crouch.
2. `fingers.py`: each finger bends at its three joints until its own skin touches a haft of the tool's thickness, and the thumb
   closes over it from the other side. Hands that hold nothing hang loose or half closed, and the bread tray lies on both palms.
3. `reduce.py`, `paint.py`: small tears in the scan are closed and he goes down to 7,904 triangles, of which hands and forearms
   keep all 1,571 they had. He is painted anew from the 8K colour (the near-black shadow painted
   under his shirt above the belt is lifted, since bending opens that fold): body in 2048 x 2048, skin of the arms in a strip below
   (`HAND_CHART` in `src/lod-index.js`, which keeps the fingers whole in the light figure too).
4. `drape.py`, `bake.py`, `write.mjs`: where he kneels or squats (craft, milk, lift) robe and trousers follow the first man's cloth,
   since bones turn a robe inside out there. The finished poses go to `assets/models/peasant.js`, and the places where his real hands hold things to
   `assets/models/hands.js`, with his shoulder joint at the end of each row for `armBender`.

```sh
npm ci && pip install numpy scipy pillow xatlas
sh tools/peasant/make.sh ancient-man-rigged.glb     # about three minutes; the original is kept with the project files, not here
```

A new tool radius belongs in `JOBS` in `fingers.py` and in `RAD` in `fit.py`. `tests/peasant-hands.test.mjs` checks that the fists
close round their tools. After a rebuild his Ultra maps have to be made again (`docs/ultra-fidelity.md`).
His arms are shorter than the stretched ones of the first man: at the saw, the winch and the well he leans in further and his hips
come forward (`STEP` in `src/porter.js`).

The smith's hammer is a forged cross-peen hammer in `tools/forge.mjs` (788 triangles; `node tools/bake-forge.mjs`): a waisted head with
chamfers, a round struck face, a wedge in the eye and an oval ash haft that swells towards the hand. The spearmaker uses it too.

## Pitch

`src/ditch-kit.js` cuts the one straight trench model into pieces, `src/trenches.js` says how a tile joins its neighbours, and `render.js`
(`putDitch`) lays the pieces. The opening in the ground, the pitch and the height soldiers wade at all follow `ditch()` there. Pictures of
every arrangement: `SHOTS=dir node tools/shot-pitch.mjs`.

`src/pitch-pool.js` lays one black, still surface into all trenches. It mirrors sky, posts and buildings through the picture the
oasis renders for its own water (`optics` in `src/render-water.js`), with an oily film, slow bubbles and drifting haze over it.
When it burns, the skin breaks into glowing cracks. In a view without water the mirror is rendered only if a trench is visible.

## Fortress masonry (walls, towers, gates, stairs, bridge)

`wall`, `tower`, `bastion`, `watchtower`, `gatehouse`, `greatgate`, `stairs` and the masonry of the `bridge` share one family of
stone. `src/fort-stone.js` holds its material: texture arrays of single stones, dealt out by the shader by course and place in the
world. No tile of wall repeats, and courses run on from a wall into towers and gates because every course is counted from the ground
(`course()` in `tools/stone/mason.py`, `KIND` in `src/fort-stone.js`; the two must agree).

**Files**

| File | What it is | Size |
|---|---|---|
| `assets/materials/fort-colour.bin` | colour, 5 layers of 2048 px, KTX2 | 3.98 MB |
| `assets/materials/fort-surface.webp` | relief, cavity and weather, 6 layers of 1024 px | 1.25 MB |
| `assets/materials/fort-small.webp`, `fort-surface-small.webp` | the first look while the large ones load | 93 KB |
| `assets/models/{wall,tower,bastion,watchtower,gatehouse,greatgate,stairs}.js` | the pieces | 12.2 MB |
| `tools/stone/` | everything needed to build them again | |

**Sources and licences.** Every stone is cut out of two scanned walls from Poly Haven (CC0), listed in [materials.md](materials.md). Timber, iron, cloth, tiles, domes and carving are kept from the models which stood here before and keep their licences. The
masonry itself is built by `tools/stone/build.py`. The bridge keeps its geometry in `workshop.bin`; only its stone is new.

**Building the stone** (Python 3.13 with `pip install bpy==5.3.1 numpy opencv-python pillow`; `npm ci`, then
`npm i --no-save ktx2-encoder@0.5.4`)

    python3 tools/stone/gen_stone.py        # sheets, relief, small ones; colours to tools/stone/out/
    node tools/stone/pack-stone.mjs         # colours -> fort-colour.bin

`tools/stone/out/` is scratch and can be deleted afterwards.

**Building the pieces** (with the same packages; `build.py` needs `bpy`, which is Blender as a Python module)

`build.py` takes the kept parts from the *earlier* models, which these ones replaced. Take those from the commit before this change
(`ac3bbbb`), not from the working tree. For every piece but the wall, which needs no source:

    git show ac3bbbb:assets/models/tower.js > /tmp/old/tower.js
    node tools/plain-glb.mjs /tmp/old/tower.js /tmp/plain/tower.glb
    python3 tools/stone/build.py /tmp/plain /tmp/built tower
    node tools/stone/pack-fort.mjs /tmp/built tower

A build is repeatable to the byte. The great gate takes about 90 seconds, the others less.

**Settings**

- `TWIN_BATTLEMENTS` in `src/fort-stone.js`: `true` is a row of merlons on both edges with a walk between, `false` the single row in
  the middle as before. Both are in the wall's file, nothing has to be built again.
- `QUARRY` in the same file is the tone of all the stone, for all eight pieces at once.

**Testing**

    node --test tests/fort-stone.test.mjs   # sheets, heights, budgets, courses from the ground, a free walk on the wall
    CHROME=<path> node tools/test-render.mjs

A face wound the wrong way is a hole in the game and the tests do not look for it. After a change to `build.py` look at every piece
from above and from behind, and hover the tower: its roof opens and shows the parapet from within.

## The paved road

A road tile is one flat square, two triangles at every distance. All that shows is in a sheet of its own, 5 by 5 tiles large:
worn slabs with patches of small setts between them. `src/render-road.js` lays it over the world by position and at an angle, so a
straight street doesn't meet the same stones again for some 27 tiles. There is no second version for far away; the mipmaps do that work.

`src/road-map.js` keeps a small map of the distance to the road's edge, four texels to a tile. From it the shader sets the sand that
fills the joints and buries the outer stones (the real ground shows through there, so it is always the right sand, mud or snow), and
the pale polish along the middle. A road that leads to no store gets a little more sand. Rain darkens the stones and gives them a sheen, snow
settles on them, and lamps light them.

`tools/road/gen_road.py` makes the sheets `assets/materials/paving*.webp` from the pictures in `tools/road/photos/`: it turns the
two pictures against each other, sews them together along the joints and tints single stones. The full sheets load when a road
comes near; the small ones (120 KB together) come with the first models and are all that Low quality uses. `tests/road.test.mjs`
holds the road map, the tiling and the download size to account.

Masonry (university, `RESEARCH.roads`) replaces the slabs with fine brick, then with marble: `src/render-royal.js` has the floors and the low walls,
`roadShape` in `src/road-map.js` decides where walls, posts and openings stand. `tools/road/gen_royal.py` makes the sheets
`assets/materials/royal1*.webp` and `royal2*.webp`. Nothing of them loads until a lord has the study.

| Source of `tools/road/photos/` | Origin | Licence |
| --- | --- | --- |
| `flagstones`, `cobbles` and their `_height` maps, `honeybricks`, `marblebricks`, `marbleslabs` | generated for this game with ElevenLabs (Nano Banana) | project's own |

## The Ark Citadel

The keep's third level is built of the same marble as the third level of the roads. `tools/ark/gen_marble.py` lays its ten sheets with
the photographs and the rules of `tools/road/gen_royal.py`, `src/ark-marble.js` draws them, `tools/ark/ark.py` is the model and
`tools/ark/README.md` tells the rest. The great buildings' shared set (`tools/civic/layers.json`) is not touched: the citadel's own
materials have numbers from 200 up, and everything that is not marble comes from the shared set as before.

- The herringbone doesn't repeat. The first sheet holds 128 single stones, each with its half of the joint, and the shader deals one to
  every place in the bond, turned one way or the other. From afar the stones' own tones fade, so that the wall does not flicker.
- The model's sheet is its baked shade with the weather in it (`tools/ark/ark_wash.py`), its alpha the light of the lamps, which comes up at night.
- Its edges are rounded in the model, and its normals come with it instead of being worked out in the game (`normals: true` in `SPECS`).
  Noise on the marble must be placed by where a point stands, not by which way the wall faces: the latter draws stripes round the towers.
- A rival's citadel has red jasper where one's own has lapis. The turquoise domes stay as they are.
- The marble loads when a citadel does: 140 KB of small sheets first, the full ones (3 MB) after.

| Source of `tools/ark/carvings/` | Origin | Licence |
| --- | --- | --- |
| `relief`, `islimi` (height maps of the tree panels and the vines) | generated for this game with ElevenLabs (Nano Banana 3) | project's own |

## The keep's first level

A tower house of 2,700 single stones, made in Blender (`tools/civic/keep.py`, see `tools/civic/README.md`): four round towers with lookouts, a gate
under the town's banner, the steward's stall, an oriel, a vine, and a court on the roof among the bowmen. 104,000 triangles near, fewer from a
distance. Its fires and windows are lit after dark. The garrison stands behind the merlons at the posts in `SPECS.keep`. The posts of a dynasty
stand between its gate and its towers (`src/render-civic.js`). `TIME=177 node tools/shot-building.mjs keep` photographs it by night.

## The great flag over a keep

`src/keep-flag.js` makes the flag of a dynasty or of a campaign's honour. `silk.js` moves a coarse net, `drape` lays a finer cloth through it,
gathered between the rings and with a gold fringe. The drawing (`damask`, or `src/standard-art.js`) gives colour only; `needlework` tells embroidery
from ground in it and raises stitches, hems and seams. The weave is the figures' scanned wool (`cloth.js`); timber, bronze, rope and stone of the
mast are the town's scans. With the sun behind it the field glows. All keeps share one mast.

## The keep's second level

A travertine keep in the stone of the roads' second level, Masonry I, on 5 x 5 tiles (`src/keep-plot.js`). `tools/kurgan/keep2.py` is
the model and borrows its pieces from the citadel's script; `tools/kurgan/gen_honey.py` lays the eight sheets with the road's own
bricks; `tools/kurgan/README.md` tells the rest. `src/ark-marble.js` draws both stones (`SETS`): here the herringbone lies upright, as on the
road, there on the slant. A town downloads the travertine (2.4 MB) and the model (3 MB) only when a keep reaches the second level;
until they are there the first keep stays. The model writes its own normals, which round off bevels and curves.

## The bridges of the royal roads

A canal's bridge is drawn from the workshop kit until its lord has studied Masonry (`RESEARCH.roads`). Then `src/render-bridges.js` sets one of twelve models
over it (`assets/models/bridge2-1x1.js` and so on: level, tiles of water, lanes), built by `tools/stonemason/bridge.py` in the stone of the roads. The new bridge
rises course by course over the old one in five seconds. Its models are fetched when the first bridge of that level and size is needed; until then the old one stands.

## The walls of the upper levels

With Masonry the town wall and its stairs change stone as well: `wall2`, `wall3`, `stairs2`, `stairs3` (`tools/stonemason/wall.py`, `stairs.py`). A
wall model holds six pieces and their simpler twins for far off, side by side; `src/wall-kit.js` takes it apart, and `src/render.js` cuts and joins
the pieces like those of the plain wall, with the same measures. A tile holds whole repeats of every band, so no joint shows. One's own walls rise in
five seconds when the study is done, a rival's change at once.

A wall two tiles wide or more shows the face of the single wall on every side that looks out on open ground, whichever way it runs, mitred at
the corners (`broadFaces`, `broadSides` in `src/wall-kit.js`). Stairs side by side on one wall are one broad flight with a parapet at either end
(`src/stair-kit.js`). Both are cut out of the models of the single pieces, in all three stones.

The gates go with them: `gatehouse2`, `gatehouse3`, `greatgate2`, `greatgate3` (`tools/stonemason/gate.py`). Each is a whole model which `src/crowns.js`
puts in the place of the plain gate, by `gateLook` in `src/wall-kit.js`. A great gate that has been developed wears the crown of its own level instead.
Its last half tile of wall on either side is laid by `src/render.js` from the kit of the walls beside it.

## The Stone Mason's buildings

The homes of the second and third level (`hovel2`, `hovel3`) are his work too: `tools/stonemason/hovel.py`.

The Armoury, the Barracks, the University and the Observatory have a model of their own for each level. The first keeps the town's stone,
the second is laid in the travertine of the keep's second level, the third in the marble of the Ark Citadel (`SETS` in
`src/ark-marble.js`; nothing was added to either). `tools/stonemason/dress.py` runs a building's own script with the citadel's pieces in
place of the plain ones, and `tools/stonemason/README.md` tells the rest. `stoneModel` in `src/dimensions.js` picks the model by the
building's level; until it is there the building keeps the look of its first level. A town downloads a model (1.2 to 2.3 MB) only when a
building reaches that level.

## The crowns: levels two and three of all other buildings

Every other building keeps its model and gets a second one round and over it, in the same two stones: windcatchers over the Reservoir, a
pigeon tower on the Goat Farm, a trading dome over the Market. `tools/crowns/README.md` tells how they are made, `src/crowns.js` shows them. One
mesh more for a building, no new stone; a town downloads a crown (0.2 to 1.2 MB) only when a building starts on that level, and until it is
there the building keeps its old look.

The old walls under a crown take on its stone (`src/crown-stone.js`): earth, brick and sandstone turn to honey travertine on the second
level and to marble on the third, at the pace of the work. Colour alone cannot tell ochre stone from wood or grain, so each kind of
building names its masonry: by layer (`layeredWall`), by the scan it is made of (`WALLS` in `src/scan-buildings.js`) or by workshop finish
(`crowned` in `src/render-workshop.js`). It is a number on the mesh (`userData.facing`), so all levels share one material.

## The Kalyan Minaret and Shah-i-Zinda

Built in code (`tools/timurid/`) in place of the generated models: 51,000 and 64,000 triangles close up with their own normals, one shared set
of buff brick and glazed tile (`SETS.timurid` in `src/ark-marble.js`, 5.5 MB after 270 KB of small sheets) laid from CC0 scans. A rival's
cobalt turns red, the turquoise stays. `tools/timurid/README.md` names every source and tells how to rebuild them.

## Wheat and tea fields

`src/crops.js` grows the fields from cut-out stalks, ears, blades and tea sprigs on real geometry: shoots, green and ripe wheat,
stubble, and tea hedges that lose their light new leaf when picked. `tools/make-crops.py` cuts them out of two pictures generated
for this game with ElevenLabs (Nano Banana) into `assets/materials/crops.webp`, with every smaller size kept as full as the first
so that a distant field does not thin out. A coarser tile takes over far away.

## Helmets, plumes and turbans

`src/helmet-fit.js` measures each soldier's own helmet, and `src/insignia.js` beats the gilded caps of the three ranks to that
shape. The dynasties' headgear in `src/regalia.js` is cloth: `src/turban.js` says how the windings cross, and both the mesh and
the picture come from those numbers. `tools/bake-insignia.mjs` presses two photographed sheets in `tools/sources` (generated for
this game with ElevenLabs) into colour, normal, roughness and occlusion, in `assets/materials/insignia*.webp`. Dyes are set in
`src/turban.js`; run the tool again after changing them. `VIEWS=ranks,houses,housesnear node tools/shot-units.mjs swordsman archer
horsearcher` photographs the result.

## Repairs to finished models

`tools/repair` mends a packed model without making it again. `glb.mjs unpack` writes its arrays and paint, `repair.py` changes
them (it looks at the model straight from one side, cuts, adds and repaints there), `glb.mjs pack` puts them back. The recipes
for the bakery, pitch trench, spearmaker, killing pit and fletcher are in `repair.py`; each starts from the model as it
was before the repair (commit `d325f52`), so do not run one on its own result.

The trench and the killing pit reach below the ground (`sunk` in `render-assets.js`). `render-ground.js` keeps the shape of the
opening in the blue channel of the footprint atlas, and the ground and the dune sand are left out there. Whoever walks in a
trench stands .12 below the ground.

## The artifacts of the dunes

The eight artifacts (`src/render-relics.js`, rules in `src/relics.js`) are Tripo H3.5 models from text with "extreme" texture, one take each, two
for the sword. `tools/relics/pack.mjs` thins the exports from 0.5 to 2 million triangles to 14,000. It counts the normals while thinning,
or smooth metal looks shattered. `tools/relics/pictures.mjs` takes the pictures in the panel from the packed models. In the game the metal is
drawn at 60 percent with a sky to mirror, because pure metal goes black over sand. Each file is loaded when its artifact first shows.
