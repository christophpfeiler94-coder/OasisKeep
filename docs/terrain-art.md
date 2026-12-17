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

