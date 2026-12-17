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


## Shipping sources and build

The included materials are derived from [Poly Haven's CC0 assets](https://polyhaven.com/license). They can ship in the free game, including commercial distributions. A Gemini handoff is an optional replacement workflow. The included scans do not require a Google account or generation credits.

| Material | Source and artist |
| --- | --- |
| Sand | [Sand 03](https://polyhaven.com/a/sand_03) by Charlotte Baglioni |
| Riverbed | [Ganges River Pebbles](https://polyhaven.com/a/ganges_river_pebbles) by Amal Kumar |
| Bank | [Brown Mud 02](https://polyhaven.com/a/brown_mud_02) by Rob Tuytel |
| Grass | [Grass Ground](https://polyhaven.com/a/grass_ground) by Charlotte Baglioni |
| Rock | [Dry Ground Rocks](https://polyhaven.com/a/dry_ground_rocks) by Rob Tuytel |
| Road | [Gravelly Sand](https://polyhaven.com/a/gravelly_sand) by Dario Barresi |
| Wadi | [Mud Cracked Dry Riverbed 002](https://polyhaven.com/a/mud_cracked_dry_riverbed_002) by Dimitrios Savva and Dario Barresi |
| Soil | [Farm Soil](https://polyhaven.com/a/farm_soil) by Amal Kumar |
| Day and night | [Kloofendal 38d Partly Cloudy](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) and [Qwantani Night](https://polyhaven.com/a/qwantani_night_puresky), both by Greg Zaal and Jarod Guest |

The terrain tools run offline on local files. The game reads the compiled files directly. The tools require Node.js 22 or later, `sharp@0.34.5` and `three@0.187.0`. Developers can install the two packages with `npm install --no-save --package-lock=false sharp@0.34.5 three@0.187.0`.

- For the original scans, use the standard Poly Haven JPG filenames for diffuse (4K for sand, 2K for the other seven), OpenGL normal (1K), and packed AO / roughness / metallic (1K). Use both 4K HDR files for the skies.
- For a custom set, follow [the Work Mode brief](WORKMODE.txt), unpack the original images in a separate folder and use the exact stems from the table. Square PNG, JPEG and WebP files from 256 to 8192 pixels are supported. Do not mix provider filenames and custom images in the same folder.
- Run `node tools/pack-terrain.mjs path/to/inputs path/to/staging`. It processes only the supplied layers. Inspect the results and copy the matching `.webp` and `.json` outputs to `assets/materials/`. Edit this source list to reflect replacements. For the sky run `node tools/pack-sky.mjs path/to/HDRs` from the repository root.
- A single source image has no measured normal or roughness. The build tool creates an approximate slope and cavity map from local luminance gradients, uses a material-specific roughness and blends a narrow overlap to join the edges. This reduces the output width by about 6.5% and preserves the grain without resampling the centre. The original source file stays unchanged.
- Verify with `npm test`, then inspect the surface at close, medium and strategic zoom and with the day/night cycle enabled. The surface texture array contains tangent X/Y, roughness and occlusion. The renderer keeps 512 px previews and requests larger images according to the number of pixels per tile, nearby layer coverage and the memory budget.

## Water rendering

Terrain and physical water use Three.js nodes compiled for WebGL 2 and WebGPU. The directional wave spectrum has separate native GLSL and WGSL functions. The surface combines view-dependent refraction through a depth approximation, wavelength-dependent absorption, planar reflections, a 1.333 index of refraction and sun caustics from a periodic ray density map. Rendered rain, impacts, boats and steps disturb a 45 Hz damped height field near the camera. This solver is separate from the deterministic city water network.

The results are a real-time approximation. Bank depth comes from the distance to dry cells. The surface does not simulate full three-dimensional fluids or provide underwater cameras. The scene mirror scales back at distance. In low quality it falls back to sky lighting. GTAO is screen-space ambient occlusion, so it only sees the geometry visible to the camera.

