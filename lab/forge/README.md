# Forge at sunset: a light study

A test, kept apart from the game. It takes the game's own forge and shows it with light that really bounces, dusty air,
materials that react differently, dirt and wear, and a camera look. Nothing in the game loads these files.

    cd lab/forge && python3 -m http.server 8010      # then open http://localhost:8010 in a browser with WebGPU

- `scene.js` lays out the scene (forge, sand with drifts and footprints, dunes, palms) and builds the search tree for light rays
- `sky.js` works out the colour of sun and sky from the height of the sun
- `shaders.js` holds materials, sun, fire, air, the live view, the bounced-light map, the photo (path tracing) and the final picture
- `engine.js` connects them; `app.js` and `index.html` are the page
- `data/` is a copy of the forge's mesh and the material layers it uses, plus `wear.jpg` (corners in red, edges in green)

Live view: ordinary triangles for what is visible, one traced sun shadow per pixel, and a light map of the forge and yard that
keeps gathering bounced light while the sun or fire changes. Photo: complete light paths, up to 700 per pixel, then a filter
that fades out as the grain does.

`node measure.mjs` (from the repository after `npm ci`, with Chrome installed) times both on this computer and saves pictures.
