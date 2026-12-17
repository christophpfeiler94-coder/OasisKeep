# Oasis Keep

A 3D real-time strategy and castle-building game set in a Silk Road desert: raise walls, farms and
workshops around a keep, feed a town, recruit armies and siege engines, and break rival lords in
skirmishes or two campaigns: the seven-battle story of the Blue Banner, and King of Kings, eight
battles from Persian history (Cyrus the Great to Shah Abbas).

Migrated from the Claude artifact "Oasis Keep" (version `1797500613-27be`).

## Running locally

It is a static site using ES modules, so serve the folder over HTTP rather than opening
`index.html` from disk:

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

- Online multiplayer (`src/net.js`) uses the Claude artifact runtime's `window.claude` rooms. Outside
  claude.ai it reports "offline"; single-player and campaign are unaffected.
- `src/config.js` holds content switches that were written from the Oasis Keep Wiki artifact.
