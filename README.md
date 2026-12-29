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

## First visit

- Choose **Campaign** and pick a seal on either map. **Campaign honours** shows
  personal bests, six unlockable standards and a portable record of both campaigns.
- Choose **Skirmish** to try a dynasty, build a landmark, shape a custom map or
  experiment with [rules and weather](docs/rules.md).
- Select soldiers and right-drag to deploy a line. Hold Shift to queue orders.
  Touch controls support pan, pinch, twist and formation orders. See [controls](docs/controls.md).
- Press **P** for photo mode. Fly close to the lake, change the sun angle and
  lens settings, then capture a 3840 × 2160 PNG. Press **V** for the tactical map.
- In the pause menu, export a replay to watch a battle from another angle or
  export a save to continue playing on another device.

## Static hosting

A static server can also serve the project.

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Three.js (WebGPU build, r187) loads from jsDelivr via the import
map in `index.html`, so the first load needs internet access.

`npm run build` writes a smaller copy for the web to `dist/`: only the game itself, with compact models and Three.js from the
same address. `vercel.json` tells Vercel to run it. On Vercel `api/rooms.js` also relays online battles, so friends can join from anywhere. On a plain static host, multiplayer works between tabs of one browser only.

## Layout

- `index.html` – page shell, styles and HUD markup
- `src/` – game code (simulation, economy, military, AI, rendering, UI, audio, saves); the campaigns are
  `src/campaign.js` (the Blue Banner, and the campaign machinery) and `src/campaign-persia.js` (King of Kings)
- `assets/models/` – wrapped GLBs, indexed mesh data and the compressed grove library
- `assets/materials/` – texture atlases, relief maps, light probes and terrain layers
- `assets/terrain/`, `assets/vfx/`, `assets/icons/`, `assets/audio/` – terrain, effects, icons, music, SFX and voices
- `assets/video/` – lord portrait clips (`.webm`) and stills (`.webp`)
- `tools/` – local server, test runners, procedural art tools and Blender scripts (`tools/kurgan/` builds the keep's second level, `tools/ark/` the Ark Citadel)

## Notes

- Multiplayer supports online rooms on Vercel, the included local network relay, same-browser tabs on static hosting and the original embedded rooms.
- `src/config.js` holds content switches that were written from the Oasis Keep Wiki artifact.

## Graphics and combat

For close views, choose **Resolution → Sharp** and **Detail → Auto** in Options.
Sharp targets a 3840 × 2160 pixel budget at up to 3× supersampling and keeps
native density on larger screens. Auto detail selects building meshes by
projected size. Max keeps the original meshes at every distance.

The High preset uses **Resolution → Smooth**: up to the screen's own density,
fewer pixels while frames come late, and more again once they are on time
(`src/steady.js`). Choose **Native** to hold the full density at any cost.

**Options → Graphics → Find my best settings** draws a town of its own
(`src/test-town.js`) with one look after another, as fast as the computer can,
and names the highest that keeps 60 frames a second. A second click sets it.
The rules are in `src/best-settings.js`.

Building meshes above 8,000 triangles get two simplified index buffers from
a background worker using the same free meshoptimizer package as unit LODs.
If workers or the CDN are unavailable, buildings retain their full geometry.
The tea farm and chaikhana receive UV repairs at load
time. The atlas measurements in `src/repair-uv.js` are specific to those
exports and should be checked when replacing their GLBs.

The [building review](docs/building-review.md) lists what to improve on every
model, in order of importance. The [observatory](docs/roof-art.md) uses separate UV charts for the facade,
roof and instruments. The [terrain and foliage notes](docs/terrain-art.md)
cover the supplied grass tile, sky lighting, free material sources and the
Blender build for the eight tree and shrub types. Each has three levels of
detail. The renderer streams the 4096-pixel grove colour sheet and 2048-pixel
surface sheet as their on-screen size increases.

Combat uses the existing unit rigs and pose sets. A new target requires a
windup unless a mounted charge is already underway. Arrows track their
intended unit and deal damage on arrival. Siege shots against buildings also
wait for impact. In-flight damage persists across saves.

In **Options → Sound**, try the Battle, Building, Oasis and Footsteps samples.
Zoom in on a charge to hear hooves, passing arrows and shield impacts move
across the field. The [sound and effects notes](docs/effects.md) cover the
recordings, visual cues, accessibility controls and checks.

The painted interface and its pictures are described in the
[interface art notes](docs/interface-art.md).

## Testing

Run the simulation and rendering math tests with Node.js 22.7 or later.

```bash
npm test
npm run test:campaign -- --seconds=600
```

The campaign run plays 15 missions and two skirmishes for up to ten minutes of
game time each. It compares the final state after a save round trip with replay
playback. Victories and defeats can both be valid outcomes.

The browser tests use locally installed Chrome or Chromium. Set `CHROME` to
the executable if it is outside the usual locations. Run the tests one at a
time on memory-constrained machines. Each starts its own loopback server.

| Command | Coverage |
| --- | --- |
| `npm run test:stream` | Native and static asset loading, texture upgrades, fallback models |
| `npm run test:render` | Tree zoom levels, farm growth, irrigation, Low preset |
| `npm run test:honours` | Campaign maps, export and import, scores, standards, narrow screens |
| `npm run test:touch` | Touch, keyboard and mouse controls, formations and queued orders |
| `npm run test:rooms` | Two-player synchronization, signals, replay and disconnects |
| `npm run test:planning` | Background planning compared with the main-thread simulation |
| `node tools/test-photo.mjs` | The Photograph button on a real graphics card: progress, saving, giving up, settings afterwards |
| `npm run test:audio` | Positional sound, foley decoding, rain, voice limits, fallbacks and audio settings |
