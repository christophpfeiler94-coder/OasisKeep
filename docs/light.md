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

Not covered: Sultanhan, Ulugh Beg, the
mausoleum, bazaar, madrasa and the first observatory. They keep the light they had. The bounce knows one colour, warm sand, and
does not see the building next door.
