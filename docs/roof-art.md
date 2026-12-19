# Observatory and teahouse models

The observatory occupies a 4 × 4 footprint. The terrace covers 255 degrees of the tower, leaving space for the descending astronomical quadrant. The walls, instruments and floor are separate meshes in a common coordinate system. The tower uses a new exterior built for these dimensions. The original model remains available as a fallback if the new geometry cannot be loaded.

## Observatory exterior

The main arcade has 17 bays and three storeys. The sloping wing has five bays and two storeys. Two lower pairs of bays give way to the projecting entrance. Each of the remaining 57 windows has an arched reveal, a sill and a fitted cedar screen. The returns inside the sighting slot face the engraved rails. Tile courses stop at the entrance so the middle band does not cross the transom.

`tools/observatory-shell.mjs` constructs each arch from concentric profiles. The arch stones follow cumulative distance along the curve. The doors, lattice and spandrels use flat projections. Only the plain masonry between the upper trim and the descending parapet changes height. The sill, jambs and roof coping have separate end faces.

| Detail | Exterior triangles | Visibility rays during bake |
| --- | ---: | ---: |
| Close | 36,360 | 2,361,024 |
| Middle | 14,020 | 571,520 |
| Distant | 4,170 | 103,776 |

`tools/observatory-trims.mjs` defines 20 padded regions on a single trim sheet. `tools/glazed-tiles.mjs` draws the patterns. `tools/bake-facade.mjs` builds limestone, sandstone, brick, glaze, wood and brass surface data. The game first streams a 1024 × 1024 colour preview and a 512 × 512 linear RGBA map of height, roughness, metalness and cavity visibility. Close views and photo exports request 4096 × 4096 colour and 2048 × 2048 surface data. The components stream independently and never replace a larger image with a late preview.

Regenerate from a source checkout after `npm ci` with the following commands.

```sh
node tools/bake-facade.mjs
node tools/bake-arcade.mjs
node tools/render-civic.mjs observatory
node --test tests/arcade.test.mjs tests/roofs.test.mjs
```

For local modelling, `node tools/bake-arcade.mjs --quick` writes a preview with no baked occlusion. Rebuild without the flag before generating the portrait or committing. The tests reject unlit previews.

## Terrace and fallback

The original model's 51-triangle roof fan used almost no UV area. Four other faces from the ceiling crossed the opening. If the original model is used, `src/observatory-deck.js` removes these faces after the model is placed in game coordinates and before the LOD worker builds its copies. The survey checks both counts. If a replacement source model changes them, update the survey before attempting the repair.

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

The custom armillary sphere, celestial globe, sighting quadrant, open manuscript, desk, pen and standard also replace five surveyed component groups on the fallback model. If the geometry survey or optional art fails, the original instruments stay on the fallback. The sky chart includes approximate bright-star patterns, a decorative background and a graticule. The chart is intended for decoration. The rings and globe turn around a tilted polar axis once per 360-second game day.

Run `node tools/star-atlas.mjs` to recreate the 2048-square instrument atlas. The drawings are generated from geometry, with no external fonts or image services. Run `node tools/bake-instruments.mjs` to rebuild the three levels of the solid objects. The tool computes visibility for each rigid assembly and stores 20-byte quantized vertices with meshoptimizer compression. The hanging palm standard has its own cloth shader. Rebuild the observatory menu icon last.
