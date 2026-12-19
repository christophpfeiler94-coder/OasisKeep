# Observatory and teahouse models

The four-tile observatory has an open quadrant. Its original 51-triangle roof fan used almost no UV area. Four other faces from the ceiling crossed the opening. The replacement in `src/observatory-deck.js` removes these faces after the model is placed in game coordinates and before the LOD worker builds its copies. The survey checks both counts. If a replacement source model changes them, update the survey instead of guessing at which faces to discard.

The new deck has a continuous planar UV chart with an even density of 1,280 texels per tile. The surrounding vault, sill and railing are separate geometry. The Timurid monument reuses the artwork on a circular chart rotated to match its sighting rails. Both roofs receive shadows from the instruments.

The atlas is generated in linear game coordinates by `node tools/observatory.mjs`. Its angular scale is divided into 360 marks around the full circle. The standard roof exposes only the portion along the parapet. The terrace retains its original opening.

| Map | Size | Data |
| --- | --- | --- |
| `observatory-small.webp` | 1024 × 1024 | Initial sRGB colour |
| `observatory.webp` | 4096 × 4096 | Close view sRGB colour |
| `observatory-surface.webp` | 1024 × 1024 | Linear height, roughness, metallic and occlusion in RGBA |

The close view promotes one shared texture and keeps the mip chain for later zoom changes. Photo mode waits for the requested models and full colour map when exporting a fixed-size PNG. The teahouse has a separate UV chart for its wind-driven striped awning and curved hem. `src/textiles.js` draws a repeat for each side's colours.

Run `npm test` to check geometry and material maps. With Chromium or Chrome available, `npm run test:stream` checks the fitted models, shared texture and all three detail levels in an actual browser. Set `CHROME` to the browser executable if needed.

Rebuild the transparent menu artwork with `node tools/render-civic.mjs` or name a subset such as `node tools/render-civic.mjs observatory`. The renderer fits an orthographic camera to the projected model, renders at 1024 × 1024 with three-point lighting and downsamples the result to 256 × 256.

## Observatory instruments

The armillary sphere, celestial globe, sighting quadrant, open manuscript, desk, pen and standard use five surveyed source component groups. If the geometry survey or optional art fails, the original models stay in the scene. The sky chart includes approximate bright-star patterns, a decorative background and a graticule. The chart is intended for decoration. The rings and globe turn around a tilted polar axis once per 360-second game day.

Run `node tools/star-atlas.mjs` to recreate the 2048-square instrument atlas. The drawings are generated from geometry, with no external fonts or image services. Run `node tools/bake-instruments.mjs` to rebuild the three levels of the solid objects. The tool computes visibility for each rigid assembly and stores 20-byte quantized vertices with meshoptimizer compression. The hanging palm standard has its own cloth shader. Rebuild the observatory menu icon last.
