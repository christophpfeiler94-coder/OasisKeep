# Oasis Keep

A 3D real-time strategy and castle-building game set in a Silk Road desert: raise walls, farms and
workshops around a keep, feed a town, recruit armies and siege engines, and break rival lords in
skirmishes or two campaigns: the seven-battle story of the Blue Banner, and King of Kings, eight
battles from Persian history (Cyrus the Great to Shah Abbas).

Migrated from the Claude artifact "Oasis Keep" (version `1797500613-27be`).

## Running locally

With Node.js 22.7 or later, install the pinned free dependencies once and start a local game.

```bash
npm ci
npm start
```

Open http://127.0.0.1:8080. The local launcher serves graphics dependencies from disk.
The local server also delivers compressed GLBs as binary files. The game loads the keep,
starting infrastructure and characters, then requests more buildings as they enter the
map. Choosing a building for placement moves its model ahead of distant ones.
For a game on a trusted private network see [Playing together](docs/multiplayer.md).

A static server can also serve the project.

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Three.js (WebGPU build, r187) loads from jsDelivr via the import
map in `index.html`, so the first load needs internet access.

## Layout

- `index.html` – page shell, styles and HUD markup
- `src/` – game code (simulation, economy, military, AI, rendering, UI, audio, saves); the campaigns are
  `src/campaign.js` (the Blue Banner, and the campaign machinery) and `src/campaign-persia.js` (King of Kings)
- `assets/models/` – glTF/GLB models, each wrapped as a JS module exporting a base64 string
- `assets/terrain/`, `assets/vfx/`, `assets/icons/`, `assets/audio/` – terrain, effects, icons, music, SFX and voices (same JS-module wrapping)
- `assets/video/` – lord portrait clips (`.webm`) and stills (`.webp`)

## Notes

- Multiplayer supports the included local network relay, same-browser tabs on static hosting and the original embedded rooms.
- `src/config.js` holds content switches that were written from the Oasis Keep Wiki artifact.

## Graphics and combat

For close views, choose **Resolution → Sharp** and **Detail → Auto** in Options.
Sharp targets a 3840 × 2160 pixel budget at up to 3× supersampling and keeps
native density on larger screens. Auto detail selects building meshes by
projected size. Max keeps the original meshes at every distance.

Building meshes above 8,000 triangles get two simplified index buffers from
a background worker using the same free meshoptimizer package as unit LODs.
If workers or the CDN are unavailable, buildings retain their full geometry.
The cathedral, university, tea farm and chaikhana receive UV repairs at load
time. The atlas measurements in `src/repair-uv.js` are specific to those
exports and should be checked when replacing their GLBs.

Combat uses the existing unit rigs and pose sets. A new target requires a
windup unless a mounted charge is already underway. Arrows track their
intended unit and deal damage on arrival. Siege shots against buildings also
wait for impact. In-flight damage persists across saves.

Run the simulation and rendering math tests with Node.js 22.7 or later.

```bash
npm test
```
