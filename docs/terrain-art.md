# Oasis Keep terrain art brief

Use one **square** PNG, JPEG or WebP per surface. Start with **sand**. It covers the largest area and sets the palette of the entire game. Keep the highest original resolution available for free, up to 4096 × 4096. Avoid upscaling for its own sake.

## Single prompt for Gemini

> Generate one seamless, tileable PBR base color texture for a historical oasis city in the Persian desert. Fill the entire square with pale honey and buff quartz sand, subtle amber variation, very fine wind-sorted grains, delicate shallow dune ripples running obliquely in loose groups, scattered tiny ivory mineral chips and a few grains of dark basalt. Cover about six metres by six metres. Use a straight-down orthographic survey view. Photographic realism at actual scale. Uniform diffuse illumination and flat albedo, with no cast shadows, specular highlights, baked ambient occlusion, vignette, central landmark, or perspective. Match the top and bottom edges and the left and right edges exactly for repetition in both directions. No people, vegetation, buildings, footprints, text, watermarks, borders, inset samples, map legend or collage. A single square full-bleed image.

## Other surfaces

Reuse the prompt, replacing the description and scale with one row below. For grass, allow the vegetation described. For roads, allow the subtle wear described. Request separate files, since a grid reduces usable resolution and introduces seams.

| File stem | Subject | Width in metres |
| --- | --- | ---: |
| sand | Honey desert sand described above | 6 |
| grass | Irrigated short grass in varied olive and sage tones, flecks of straw and small patches of alluvial soil | 4 |
| rock | Weathered limestone scree with angular pale ochre fragments on compact earth | 5 |
| mud | Damp silty shoreline, brown ochre, embedded pebbles, tiny flattened reed fragments, no visible water | 3 |
| water | Dry rounded quartz and basalt pebbles on a fine sandy riverbed. No water, waves, foam, caustics or reflections | 2 |
| road | Worn sun-baked pale earth, small chips of sandstone and fine gravel pressed into the surface, no lane edges | 3 |
| wadi | Parched clay, thin irregular cracks between dusty tawny plates and traces of pale silt | 4 |
| farm | Rich dark tilled earth in small crumbling clods, no plants | 3 |

The renderer supplies the lighting, ripples, water depth and reflections. A painted water surface would move with the bed and create double reflections. Keep all textures free of baked lighting.


## The ground: photographed surfaces

Since 2026-12-28 all eight layers are photographs of real ground, CC0, with measured slope, roughness and occlusion. `tools/scans/ground.json` says
which scan each layer uses and which mean colour it is brought to (tones are scaled as light would do it, and broad blotches evened out, so that
the repeat does not show). Addresses and SHA-256: `tools/scans/ground-sources.json`. Rebuild with `node tools/scans/pack-ground.mjs [cache] [layer ...]`.

| Layer | Source | By |
| --- | --- | --- |
| sand | [Ground 080](https://ambientcg.com/view?id=Ground080) | ambientCG, Lennart Demes |
| grass | [Ground 037](https://ambientcg.com/view?id=Ground037) | ambientCG, Lennart Demes |
| rock (scree) | [Dry Ground Rocks](https://polyhaven.com/a/dry_ground_rocks) | Poly Haven, Rob Tuytel |
| mud | [Brown Mud Dry](https://polyhaven.com/a/brown_mud_dry) | Poly Haven, Rob Tuytel |
| water (bed) | [Ganges River Pebbles](https://polyhaven.com/a/ganges_river_pebbles) | Poly Haven, Amal Kumar |
| road | [Gravelly Sand](https://polyhaven.com/a/gravelly_sand) | Poly Haven, Dario Barresi |
| wadi | [Mud Cracked Dry 03](https://polyhaven.com/a/mud_cracked_dry_03) | Poly Haven, Dario Barresi, Dimitrios Savva |
| farm | [Farm Soil](https://polyhaven.com/a/farm_soil) | Poly Haven, Amal Kumar |

A repeat covers about two tiles (`uvScale` in `src/render-terrain.js`), some two to three times life size, so that grain still reads from the height
the game is played at.

`src/growth.js` lends the presets High, Ultra and Cinematic the blades, dry tufts, pebbles, palms, acacias and scrub of Ultra Fidelity
(`src/ultra/ground-cover.js`, `flora.js`); how dense: `GROWTH`. Low and Medium keep the plants of `src/render-grove.js`.

## The pictures before that

Seven color sources come from the supplied `OasisKeep-NanoBanana3.zip`, archive SHA-256 `9bffba8bda24d40c00279b41f4766fb3cc38b6b4c9f4889e16b53711b84eb69d`. These originals are 1024 × 1024 JPEGs. Keep that archive for future rebuilds. The individual `assets/materials/*.json` records identify the source and SHA-256 for each surface.

The grass is the replacement `ref_grass.jpg` from `ref_grass.zip`, archive SHA-256 `c686afed83968b649678d1da8e22a2df772467da0f9428a44c869fb18f40021a`. It already tiles across both axes. The native 512 × 512 pixels are losslessly packed into the full-detail WebP. The renderer uses a compressed preview at wide zoom. Clover and flower heads have separate surface relief and roughness estimates. Three original Blender meshes add leaves and stems at close range. They move with wind and passing units. The game culls them over occupied or submerged plots.

For the seven larger originals, the build cuts a path of least color difference through a 64-pixel overlap. A narrow feather softens the transition and a second pass does the same for the other axis. The result is a 960 × 960 repeating pattern per image. The desert combines this pattern with high-frequency quartz grain from a native 4096 × 4096 scan. The combined map is 4096 × 4096. The references were supplied as base color only, so the normal slopes, occlusion and roughness are approximations derived from local gradients and the material type.

Additional assets use [Poly Haven's CC0 licence](https://polyhaven.com/license).

| Use | Source and artist |
| --- | --- |
| Fine sand grain | [Sand 03](https://polyhaven.com/a/sand_03) by Charlotte Baglioni |
| Day and night | [Kloofendal 38d Partly Cloudy](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) and [Qwantani Night](https://polyhaven.com/a/qwantani_night_puresky) by Greg Zaal and Jarod Guest |
| Palm trunks | [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark) by Dimitrios Savva and Rico Cilliers |
| Cut leaf bases and stalks | [Palm Bark](https://polyhaven.com/a/palm_bark) by Charlotte Baglioni |
| Acacia limbs | [Tree Bark 03](https://polyhaven.com/a/tree_bark_03) by Rob Tuytel |
| Shrub leaves | [Shrub 03](https://polyhaven.com/a/shrub_03) by Rico Cilliers |
| Compound leaves | [Island Tree 01](https://polyhaven.com/a/island_tree_01) by Rob Tuytel and Rico Cilliers |
| Dry twig masks | [Wild Rooibos Bush](https://polyhaven.com/a/wild_rooibos_bush) by James Ray Cock and Jenelle van Heerden |

The terrain tools run offline on local files. The game reads the compiled files directly. The tools require Node.js 22 or later, `sharp@0.34.5` and `three@0.187.0`. Developers can install the two packages with `npm install --no-save --package-lock=false sharp@0.34.5 three@0.187.0`.

1. Unpack the original archive into a separate directory such as `../nano`. For replacements, follow [the Work Mode brief](WORKMODE.txt) and use the exact stems from the table. Square PNG, JPEG and WebP files from 256 to 8192 pixels are supported.
2. Run `node tools/pack-terrain.mjs ../nano ../staged --grain=../textures/sand_03_diff_4k.jpg` to reproduce the maps. The grain option is optional. Only supplied layers are processed. Inspect the results and copy matching `.webp` and `.json` outputs to `assets/materials/`. Edit this source list to reflect any replacements.
3. After rebuilding the archive textures, run `node tools/pack-terrain.mjs tools/sources/clover assets/materials` to restore the replacement grass. Use `blender --background --factory-startup --python tools/blender-botany.py` for the plant geometry. For a sky rebuild use both original 4K HDR files and run `node tools/pack-sky.mjs ../textures` from the repository root.
4. Verify with `npm test`, then inspect the surface at close, medium and strategic zoom and with the day/night cycle enabled. The surface texture array contains tangent X/Y, roughness and occlusion. The renderer keeps 512 px previews and requests larger images according to the number of pixels per tile, nearby layer coverage and the memory budget.

As an alternative for anyone without the supplied originals, the packer also accepts standard Poly Haven files for the CC0 materials listed in `tools/pack-terrain.mjs`. Use the JPG diffuse (4K for sand, 2K for the other seven), OpenGL normal (1K), and packed AO / roughness / metallic (1K) files for each layer. Do not mix scan and custom source files in the same folder.


## Groves

The eight new Blender models include a fruiting date palm, a tall leaning palm, a paired stand, an acacia, three types of scrub and a cultivated date palm. The upper branches lean away from walls while the cut stump and woodcutter keep the same target. Farm fruit grows from the crown and changes color as the field ripens.

A shared 1024-pixel color atlas and 512-pixel surface map load first. Visible trees promote these to 4096 and 2048 pixels when their projected height warrants it. The surface map stores the OpenGL normal in red and green, roughness in blue and ambient occlusion in alpha. The color atlas uses its own alpha for cutout fronds. Each texture has a mip chain. A missing large map keeps its preview. A missing mesh or preview leaves the earlier orchard available.

The nearest palm has individually folded and twisted leaflets. At medium zoom its bent fronds keep the same attachment points and outline. Farther away the game draws fewer, simpler fronds. Each species uses at most three instanced batches. Complementary dither masks fade across a short transition in gameplay. Low skips the finest mesh and its texture upgrade. Still captures choose a single mesh per plant for the target resolution.

### Rebuild with free tools

1. Run `npm ci` and `node tools/bake-grove.mjs`. The baker caches only the named CC0 inputs under `artifacts/grove` and checks their SHA-256 values against `tools/grove-sources.json`. Pass an existing source directory as the first argument for an offline bake.
2. Run `blender --background --factory-startup --python-exit-code 1 --python tools/blender-grove.py -- --blend`. Blender 4.3.2 produces `assets/models/grove.bin` and an editable `artifacts/OasisKeep-Grove.blend` with both images packed into the file. The rows are the three detail levels. Blender does not need to be installed to play.
3. Run `node --test tests/grove.test.mjs` and `npm run test:stream`. The browser check includes the shared high-resolution texture request and fallback to the original trees.

## Water rendering

Terrain and physical water use Three.js nodes compiled for WebGL 2 and WebGPU. The directional wave spectrum has separate native GLSL and WGSL functions. The surface combines view-dependent refraction through a depth approximation, wavelength-dependent absorption, planar reflections, a 1.333 index of refraction and sun caustics from a periodic ray density map. Rendered rain, impacts, boats and steps disturb a 45 Hz damped height field near the camera. This solver is separate from the deterministic city water network.

The results are a real-time approximation. Bank depth comes from the distance to dry cells. The surface does not simulate full three-dimensional fluids or provide underwater cameras. The scene mirror scales back at distance. In low quality it falls back to sky lighting. GTAO is screen-space ambient occlusion, so it only sees the geometry visible to the camera.


A worker builds 64 slices of a small Phillips wave spectrum with a two-dimensional inverse FFT. The GPU interpolates the slices of a repeating 1 MiB volume and adds long Gerstner orbits, rain impulses and a finer normal layer. The spectrum is tuned for sheltered water. It damps near the banks, where a current map deflects surface detail along the channel. The view-footprint and normal variance soften distant highlights.

To rebuild the diffuse sky probes after changing the panoramas, run `node tools/bake-sky.mjs ../textures` with the original 4K HDR files. The generated spherical harmonics live in `assets/materials/sky-sh.js`.

The observatory's specular probe uses the same two HDR inputs. Run `node tools/bake-reflections.mjs ../textures` to rebuild `assets/materials/sky-gloss.webp`. Seven GGX convolutions are stored in octahedral coordinates for each sky with a one-pixel apron for bilinear filtering. The loader decodes the square-root radiance, blends adjacent roughness levels and rotates each sky with the sun or stars. It leaves diffuse lighting to the spherical harmonics. The lower hemisphere is an approximation of sand or moonlit ground.

## Dunes

`src/dunes.js` describes the dunes of a map as crest lines across one prevailing wind, for the rules and the picture alike (see [the rules](rules.md#dunes)). `src/render-dunes.js` turns each crest line into its own strip of mesh, with vertices on the crest and separate normals for the windward slope and the slip face. The whole map takes 45,000 to 71,000 triangles in at most nine draw calls. The sand is the ground's own shader, so a dune's foot has no seam. It adds large wind ripples that fade out before they could shimmer, a smooth slip face with slide marks and coarser sand at its foot. The ripples of the flat desert follow the same wind.

Sand smoking off the tall crests is one more transparent mesh. It is hidden on Low, at wide zoom, in rain and snow, and when weather effects are off. `node tools/shot-dunes.mjs` photographs the dunes in the real renderer.

## Land cover and planting

The tiles stay the rule; the picture is drawn from distances to them. `src/land-cover.js` reads the map into eight soft fields at half a tile: distance to the green, the rock, the iron and the water, then palm litter, gravel, trodden earth and richness of the grass. They are two more layers of the ground's relief texture, so they cost no extra binding and are filtered at a distance. The ground's shader breaks each border with two sizes of noise: meadow, a hem of dry grass and bare soil, silt of varying width at the water, scree round the rock, a rust stain over iron. Wind ripples stop where grass, stones or feet hold the sand.

`src/planting.js` places everything that lies or grows on that ground: thickets on the margins of an oasis, in washes and in the lee of dunes, reeds in beds, boulders along the strike of their rock field and scree falling away from it. It depends on the map alone, so nothing moves when a house is built; the house only clears its own tile. Ways are worn from every house to its lord's keep and join up on the way.

All of it is scenery. No rule, save or replay reads it (`tests/landscape.test.mjs`). `node tools/shot-landscape.mjs` photographs every map and the fixed spots.
