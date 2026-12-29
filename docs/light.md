# Bounced light on buildings

Sun falls on sand and walls, and those light up the shade. `src/bounce.js` works that out once for each building model, on a
worker (`src/bounce-worker.js`), when the model is loaded. Nothing is stored in the repository, so a changed model needs no new bake.

- The model becomes about 60 blocks along its longest side. For eight quarters of the sky the sun is let onto the blocks and the
  ground around; 64 to 96 rays from each point of the mesh gather what comes back, over two bounces. About a second a model.
- A point keeps eight bytes (`_bounce8`, one vertex buffer, zero until it is worked out; WebGPU promises eight, a building uses at most seven).
- `src/bounce-light.js` blends the two quarters beside the sun in the vertex stage, for the way the building is turned.
  `buildingLight()` takes the place of `localLight()`: the city's probes are a tile wide and keep a share for the neighbours.
- `dials.near` is how strongly the bounce shows (1 is what the sums say, the game uses more), `dials.sky` how far the finer shade
  replaces the tile-wide one.
- The sand before a sunlit wall is no longer darkened as if it lay in the shade (`shade()` in `src/render-ground.js`).

Town walls of every level, and the sandstone towers, gates and stairs, have no numbers of their own. `rampartLight()` works their light
out in the shader: how much of the view from a face is sand beyond the wall's own shadow. Wall pieces are instances, each turned its own
way, which `modelWorldMatrix` does not know, so `buildingLight()` would take the wrong side of the sky there. The finer towers and gates
are single models and use `buildingLight()`.

## The photograph

**Photograph** in photo mode (`develop` in `src/render.js`, `src/darkroom.js`, sums in `src/develop.js`) guesses none of this. It is fetched
when it is first used and costs the game nothing otherwise.

- 400 samples. Each draws the view with the real models and materials, moved within a pixel, with a point of the sun's disc as the
  only light, and keeps colour, normal and depth. A focus moves the eye across the lens.
- For each sample the whole town is drawn along one direction, from below and from above, four surfaces deep (`LAYERS`), lit as in the
  game. A point takes the light of the first surface it meets that way, or of the sky. All points share a direction: no grain.
- The guesses (sky light, probes, bounce) are switched off for the view and on for the town, which stands for the further bounces (`mood`).
- Each layer lays one more texture over every material. `roomyLimits` asks the graphics card for more than sixteen; a surface that
  still does not fit is missing from the collected light, not from the picture.
- Mirrors on metal and tiles still show the sky, not the neighbours. The lake mirrors the town as in the game.
- `node tools/fidelity/photo.mjs slice street` makes photographs of the staged scenes beside the game's view (`SAMPLES`, `SIZE`, `API=webgl`).

## Not covered

Not covered by the light of the game: Sultanhan, Ulugh Beg, the
mausoleum, bazaar, madrasa and the first observatory. They keep the light they had. The bounce knows one colour, warm sand, and
does not see the building next door.
