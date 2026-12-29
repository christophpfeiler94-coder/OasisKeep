# Graphics audit and plan

29 December 2026, commit `dbc9d76`. Asked for by Chris; nothing in it is built until Chris approves.

How to read it: **Measured** is a number from a run, **Seen** is a judgement from pictures or code, **Estimate** is a guess that a trial has to
confirm. Every picture shows High, the Cinematic preset and Ultra Fidelity side by side, with the same camera and clock.

## In short

1. **The renderer is not what holds the picture back.** It already has almost everything a modern browser game uses. The ground, the light's
   colour and the way buildings meet the sand cost more realism than any missing technique.
2. **The Cinematic preset does not earn its cost.** It takes about 2 to 3 times as long as High and differs by 3 to 5 steps of 255
   per pixel. Ultra Fidelity differs by 18 to 30 steps and is faster than Cinematic.
3. **Speed comes first.** At 2560x1440 no setting reaches 60 frames a second on the MacBook Air M3. New effects need savings elsewhere.
4. **My recommendation:** merge the settings into one ladder, win back time, then fix ground, light and building feet. Those three change
   every screen of the game.

![Default height: High, Cinematic, Ultra](graphics-audit/slicewide.jpg)

*Roughly the height at which a match starts. Sand fills most of the picture.*

## What the game already has

Nothing in this list needs to be proposed again.

| Area | In the game today | Where |
|---|---|---|
| Renderer | three.js r187, WebGPU with WebGL 2 as fallback, TSL shaders, forward rendering | `src/render.js`, `src/graphics-api.js` |
| Sun and shadow | up to three shadow cascades, contact shadows (Ultra), cloud shadows | `src/cascades.js`, `src/ultra/look.js` |
| Indirect light | light probes for the whole city, bounced light baked for each building, GTAO, screen-space GI (Cinematic) | `src/irradiance.js`, `docs/light.md`, `src/render-screen.js` |
| Reflections | mirror camera for the lake, prefiltered sky, screen-space reflections (Cinematic) | `src/render-reflections.js`, `src/render-water.js` |
| Image | MSAA, SMAA, FXAA, TAA, TAAU, FSR 1, automatic exposure, bloom, film curve, heat shimmer, motion blur | `src/render-screen.js`, `src/render-exposure.js` |
| Atmosphere | scattering, clouds, dust, rain, snow, wind, fire and smoke from a fluid simulation | `src/atmosphere.js`, `src/render-fire.js` |
| Materials | scanned CC0 materials for buildings, ground and cloth, KTX2 compression, texture budget by zoom | `docs/materials.md`, `docs/terrain-art.md` |
| Geometry | instancing, three detail levels for buildings and plants, two for soldiers, frustum culling and `sight.js` | `src/lod-index.js`, `src/sight.js` |
| Traces | footprints, hoof prints and wheel ruts | `src/tracks.js` |
| Photo mode | lens, depth of field, large pictures; being extended in a thread of its own | `src/render-photo.js`, `src/render-lens.js` |

Missing: culling of what stands behind other things, work prepared on the graphics card (compute, indirect drawing), light shafts, and
charring of burnt buildings.

## The highest settings today

There are two systems with overlapping names. **High Fidelity** has presets (Low, Medium, High, Ultra, Cinematic, Auto). **Ultra Fidelity** is
a separate mode with its own materials, plants, fire and film curve. "Ultra" therefore means two things, and the best picture is not in the preset
that sounds best.

| | High | Cinematic preset | Ultra Fidelity |
|---|---|---|---|
| Resolution | up to the screen's, less when frames are late | up to 4K | gives way sooner |
| Shadows | one map, 4096 | three cascades | two maps and contact shadows |
| Ambient occlusion | light GTAO | GTAO at full resolution, 30 samples | GTAO |
| Extra light | none | screen-space GI and reflections, bloom | own film curve, glow |
| Look | warm, orange | the same as High | more neutral, crisper, brighter sand |

## Speed

**Measured** on a MacBook Air M3 without a fan, 2560x1440 at native resolution, WebGPU, the game rules paused, in the order they ran. Middle
frame time in milliseconds; 16.7 is 60 frames a second.

| Scene | High | Cinematic | Ultra Fidelity |
|---|---|---|---|
| Town by the lake | 22.8 | 55.1 | 43.4 |
| The same, wide | 21.6 | 46.6 | 32.6 |
| City, wide | 20.1 | 50.3 | 38.3 |
| City, close | 27.0 | 95.9 (67.9 cooled) | 58.7 (38.0 cooled) |
| Castle | 28.6 | 85.2 | 62.5 |
| Battle, 400 figures | 18.6 | 53.7 | 50.2 |
| Palm grove | 26.7 | 93.7 (69.6 cooled) | 76.6 (30.4 cooled) |
| Town by the lake, again at the end | 28.3 | 167.1 | 71.5 |

- **Heat:** the same scene took up to three times as long at the end of a run. Later rows look slower than they are, so compare within a row only roughly.
- **Where the time goes in Ultra** (one scene, cool): ambient occlusion 14.3 ms, shadows 11.6, plants 8.7, finish 8.7. The parts overlap and
  do not add up. Later scenes gave impossible values and are left out.
- **Processor:** 4 to 9 ms in High, 10 to 20 in Ultra.
- **Memory as the renderer counts it:** grows while scenes change, from 0.7 to 1.4 GB in High and from 1.0 to 1.7 GB in Cinematic.
- **First appearance:** the worst single frame while a new scene loaded was 0.6 to 2.4 s in High, 0.2 to 2.7 s in Ultra and once 18 s in Cinematic.
- **At 1920x1080, High:** town 14.9 to 16.6, grove 19, battle 19.4 to 22 ms.

Not measured: a desktop graphics card, battles with the rules running, other browsers, flicker in motion. The 1 % low values are in the result
files (`graphics-audit/bench-audit-*.json`), but shader compilation distorts them.

## The ten most visible weaknesses

Ordered by what a fix gives at play distance for each millisecond. Costs are **estimates** for High at 1440p.

### 1. Sand is one even surface

![City](graphics-audit/city.jpg)

- **Seen:** the ground between buildings is empty and has one tone. From above, the wind ripples form an even pattern that runs right up to the
  doorsteps. A city should have trodden earth, tracks from door to door, rubbish and damp spots.
- **Cause:** composition and shader. The land map knows trodden earth, but it hardly shows. Ripples do not stop where people walk.
- **Fix:** a slowly updated map of use (doors, roads, wells, yards) that flattens ripples, darkens and compacts the ground; three sizes of colour
  variation; dunes with real relief only where nobody builds.
- **Cost:** 0.5 to 1 ms. **Undo:** one dial in `src/render-terrain.js`. **Priority:** critical. **Effort:** medium.

### 2. Everything has the colour of the light

![Castle](graphics-audit/castle.jpg)

- **Measured:** 98 % of the castle picture lies between orange and yellow. The darkest tenth is brown (86, 67, 49), although open shade under a blue
  sky is cooler.
- **Cause:** warm sun, warm bounce, warm sand and a warm film curve add up in High. Ultra is more neutral, but its sand turns pale.
- **Fix:** one film curve for all settings, with less yellow in the grade, bluer sky light in the shade and sand set by a measured reference.
  Sunset needs more contrast between sun and shade.
- **Cost:** about 0. **Undo:** old curve kept as a choice. **Priority:** critical. **Effort:** small. This changes the look, so it needs your eye.

### 3. Buildings stand on the sand like models on a table

![City, close](graphics-audit/cityclose.jpg)

- **Seen:** plinths meet the ground in a clean straight line. No sand blown against the wall, no stains, no worn threshold.
- **Cause:** the ground does not know the shape of a building's foot; High has only a soft shade there.
- **Fix:** sand banked on the windward side, dirt splashed up the lowest half metre, a worn way at each door, a few stones and shards. Bring
  Ultra's banked sand to High in a cheap form.
- **Cost:** 0.3 to 0.8 ms. **Undo:** a switch per effect. **Priority:** critical. **Effort:** medium.

### 4. The best-sounding preset is slow and hardly looks different

![Palms](graphics-audit/palms.jpg)

- **Measured:** Cinematic against High differs by 3.1 to 5.4 of 255 per pixel in seven views; Ultra Fidelity by 17.9 to 30.2.
- **Seen:** Cinematic's palms look like broad-leaved plants. High and Ultra show the right feathery crowns.
- **Cause:** screen-space GI and full-resolution occlusion cost much and are nearly invisible under this light. The palms' leaves are cut
  out with the help of MSAA (`alphaToCoverage`). Cinematic draws with SMAA and without MSAA, so the leaf cards are cut far too generously or, on the borrowed plants, not at all.
  Grass and reeds suffer too, and by the code so does every other choice of anti-aliasing. Seen again in the cloud with WebGL.
  **Repaired since** (`hardCut` in `src/foliage.js`); the pictures show the state before.
- **Fix:** one ladder of settings (see below). The palm fault is a repair and should come first.
- **Cost:** saves time. **Undo:** old settings still load. **Priority:** critical. **Effort:** small for the palms, medium for the ladder.

### 5. A coloured disc under every soldier

![Skirmish](graphics-audit/skirmish.jpg)

- **Seen:** in a battle the glowing discs are brighter than the men. The dark patches on the sand in this picture are leftovers of the test, see
  "Small faults".
- **Cause:** a design choice: discs are always on, and wider in a fight.
- **Fix:** full disc only for selected men and while Alt is held; otherwise a thin, dim ring that fades in close view. Cloth already carries the colour.
- **Cost:** none. **Undo:** an option "Unit markers: always, subtle, selected". **Priority:** high. **Effort:** small. It touches readability, so it is your decision.

### 6. Too clean and too alike

![Street](graphics-audit/street.jpg)

- **Seen:** walls without soot, water stains or repairs. Copies of a building are identical and mostly face the same way.
- **Cause:** weathering is weak and the same for each copy.
- **Fix:** give each building its own age: tint, stains below eaves and spouts, soot at kitchens and forges, patched plaster, and small
  parts that come and go. The 393 findings of `building-review.md` stay the list for single models.
- **Cost:** 0.3 to 0.6 ms. **Undo:** one strength dial. **Priority:** high. **Effort:** medium.

### 7. Long walls repeat

![Castle wall](graphics-audit/castleclose.jpg)

- **Seen:** the same stones and the same merlons over the whole length; the top edge is a straight line.
- **Cause:** a small kit of wall pieces with one outline.
- **Fix:** four variants of each piece (broken merlon, repaired patch, bulge, missing stone), a slightly uneven top, streaks below the walk.
- **Cost:** about 0 with cheaper far pieces, which are needed anyway. **Undo:** variant 0 is today's wall. **Priority:** high. **Effort:** medium.

### 8. Night is grey

![City at night](graphics-audit/citynight.jpg)

- **Seen:** the ground is flat grey. Lamps light small orange spots and most windows are dark. Ultra's night is too bright.
- **Cause:** little moonlight contrast, short lamp range, no light from inside for many buildings.
- **Fix:** clear blue moonlight with real shadows, wider and softer lamp light through the existing probes, lit windows on all homes.
- **Cost:** 0.2 to 0.5 ms. **Undo:** night profile as data. **Priority:** medium. **Effort:** medium.

### 9. The lake is a turquoise sheet

![Grove](graphics-audit/grove.jpg)

- **Seen:** very even turquoise from above, with parallel bands of waves close up. The shore itself is good.
- **Cause:** colour depends on depth too simply; waves run in one direction and at one scale.
- **Fix:** greener, siltier shallows, darker depth, calm and ruffled patches from the wind, weed near the bank.
- **Cost:** about 0.2 ms. **Undo:** dials that Ultra already uses. **Priority:** medium. **Effort:** small.

### 10. Fire does not leave marks

![Fire](graphics-audit/blaze.jpg)

- **Seen:** flames are bright shapes without a glowing core, and walls tint evenly red. The building under them does not char.
- **Cause:** fire is drawn beside the building; its material does not know about it.
- **Fix:** soot and charring that grow from the seat of the fire and stay until repaired, embers in the beams, smoke that takes the sun's light.
- **Cost:** 0.2 ms, only on burning buildings. **Undo:** a switch. **Priority:** medium. **Effort:** medium.

**What is already strong:** riders and foot soldiers close up, the garden and the palace, the reeds and shore, the scree and rock fields.

![Riders](graphics-audit/riders.jpg)

## Where the limits come from

| Source | Share in the ten | Verdict |
|---|---|---|
| Composition of the world | 1, 3, 6, 7 | the biggest lever |
| Light and colour | 2, 8 | cheap, large effect |
| Shaders and materials | 1, 3, 9, 10 | targeted work |
| Models | 7, parts of 6 | variants, no general rebuild |
| Animation | battle lines look uniform | needs a test with moving armies first; the test scene places men in rows |
| Renderer | 4 and speed | tidy up and save, no new engine |

## One ladder of settings

| Level | For | Contents | Target |
|---|---|---|---|
| Low | weak machines | as today | as today |
| Medium | older laptops | as today | 60 fps |
| **High** (default) | MacBook Air M3 | today's High, plus fixes 1 to 10 in their cheap form | 60 fps with adaptive resolution |
| **Ultra** | good graphics cards | today's Ultra Fidelity mode | 30 fps or better on the Air |
| **Cinematic** | strong desktop cards | Ultra plus the few extras that show | playable on such a card, still to be tested |
| **Reference** | still pictures | photo mode | seconds to minutes a picture |

The old presets "Ultra" and "Cinematic" of High Fidelity would lead to the new levels. Saved choices keep working. Custom settings, automatic
detection and "Find the best settings" stay. Switching must not load a level's files before it is chosen, which already holds for Ultra Fidelity.

### Cinematic Fidelity

Ultra Fidelity, plus: relief of about 2 cm in stone and sand near the camera, steady temporal anti-aliasing, light shafts in dust and smoke, voxel
GI as a trial against the existing probes, a middle detail level for soldiers and higher detail nearby. Each part goes in only
if a blind comparison at play height finds it. Drop from it: screen-space GI at full cost and occlusion at full resolution.

### Reference Fidelity

This is the photo mode, not a level for playing. It draws one picture many times with shifted pixels, sun and lens and adds them up:
soft shadows, clean edges, true depth of field, all detail at its finest. Path tracing is a **trial**: the library `three-gpu-pathtracer` now
needs WebGPU and takes only standard materials, while our ground, plants and soldiers use shaders of their own. They would have to be baked first.
The work belongs to the thread "Add photo mode for town pictures".

## What I would not do now

| Technique | Why |
|---|---|
| Ray tracing on the graphics card | I found no browser that offers it to web pages |
| Meshlets, virtual textures | large work; today's limits are pixels and shading, not triangle count |
| Strand hair, fine skin shading | a head is a few pixels tall at play distance |
| Cloth simulation for each soldier | the wind motion of Ultra does it for a fraction |
| Ground that deforms under armies | tracks already do it for the eye; paths would have to follow |
| Physical debris for the rules | rules must run alike on every computer in multiplayer; debris can be for show only |
| Another engine | nothing on the list of ten needs one |

## Roadmap

Each stage ends with pictures of the fixed views, times on the Mac and your approval. All work is for display only; rules, footprints and saves stay.

### Stage A: foundation

| Task | Files | Done when | Budget |
|---|---|---|---|
| Leaves cut out properly without MSAA (built, still to be seen on the Mac); no leftover shade of an earlier map | `foliage.js`, `render.js` | palms match High with every anti-aliasing choice | 0 |
| Older plants of High stop blending, as the new ones already do | `render-grove.js`, `render-light.js` | no pale rims, grove faster | saves, estimate 1 to 2 ms |
| Middle detail level for soldiers (today about 15,000, then 3,500 triangles) | `render-assets.js` | no visible jump | saves in battles |
| Far models for the 27 building models that keep more than 12,000 triangles | `building-worker.js` | same picture at 155 px | saves |
| Draw at lower resolution and scale up with TAAU, as a trial | `render-screen.js`, `steady.js` | no smearing on moving soldiers | saves, estimate 4 to 8 ms at 1440p |
| Cheaper occlusion and shadows in Ultra | `render-post.js`, `cascades.js` | Ultra under 33 ms in all views, cool | saves |
| A limit for texture memory | `render-assets.js` | does not grow over ten scene changes | |
| One ladder of settings | `render-quality.js`, `fidelity.js`, `menu.js` | old choices still load | 0 |

**Outcome, 29 December 2026** (you chose "Repairs and speed only"; MacBook Air M3, 2560x1440, old and new in turns):

- Ultra is 3 to 5 ms faster (three pairs of runs). High gains little: 1 to 3 ms in two pairs, between 2 ms faster and 1 ms slower in the last. Most of it comes from the ambient shading, which
  now reads depth from a copy with one sample a pixel (`flat-depth.js`), and not from fewer triangles.
- Soldiers have a middle level and get all their lighter bodies from a worker (`figure-worker.js`): the lake town
  settles after loading as early as before or a second earlier.
- Far models for heavy buildings were tried and taken back on High: they keep the shape but smear paint and soft shade. Ultra had the same fault on
  the great gate and now uses them only below 190 pixels.
- Texture memory does not grow without end: after one round through the scenes it stays where it is, so there is no limit to build.
- TAAU no longer drops frames, and saves 4 to 12 ms, but dissolves moving soldiers into dots and blurs palms. It stays an option and is not recommended.
- Tools for the next round: `tools/fidelity/census.mjs` (what is drawn), `dials.mjs` (what each part costs), `memory.mjs`, `levels.mjs`.

### Stage B: the picture at play height (weaknesses 1, 2, 3, 5)

Colour and light first, because every later choice depends on it. Then the ground, the feet of buildings, the discs.
**Budget:** at most 2 ms on High, and only after Stage A has saved at least as much.
**Done when** you prefer the new picture in at least eight of ten pairs at match height.

### Stage C: Ultra and Cinematic (weaknesses 6 to 10)

Ageing of buildings, wall variants, night, water, charring. In High in their cheap form. Then the Cinematic trials: relief, light shafts, voxel GI.
**Budget:** 1.5 ms on High; Ultra stays at 33 ms or less.

### Stage D: Reference

Accumulated photo mode, then the path tracing trial. No cost while playing.

### Stage E: watch, do not build

Drawing decided on the graphics card, voxel GI for moving things, ray tracing in browsers, sparse textures.

**Dependencies:** A before B, colour before ground, the ladder before Cinematic. **Undo:** every task is its own pull request with a switch, and
the switch goes only after your approval.

**Risks:** flicker of fine ground detail in motion, soft picture from upscaling, sand that hides units, more shader variants and so longer
first loading. Each is part of the checks below.

## How to check progress

- **Pictures:** `tools/fidelity/shots.mjs`, the 24 views of this audit, WebGPU, 1920x1200, same clock. Always judge at match height first.
- **Speed:** `tools/fidelity/bench.mjs`, versions in turns (old, new, old, new), one minute of rest between, first scene repeated at the end.
- **Still to add:** a sandstorm view, a siege with men in motion, a recording for flicker, a run with the rules on, one desktop graphics card.
- **A change counts** when the gain can be named in one sentence from a picture at match height. More work for the graphics card is not a gain.

## Small faults found on the way

- Shade of earlier buildings can stay on the ground when a new map without any buildings starts in the same window. Found in the test scenes; in a real match it should hardly occur, because the first building repaints it.
- Ultra Fidelity can show a lake without water or missing soldiers for a moment while it loads.
- The game asks the graphics card for 16 textures in a shader although the M3 allows 48. One Ultra material needs 17 and fails (noted on 28 December, not checked again).

## Decisions for you

1. **One ladder of settings** in place of presets plus a separate Ultra Fidelity mode? *I recommend yes.*
2. **Colour:** move from orange towards the more neutral look of Ultra, with warmer sand than Ultra has now? *I recommend yes, with three samples to choose from.*
3. **Discs under soldiers:** subtle by default, full when selected? *I recommend yes, with an option.*
4. **Target:** MacBook Air M3, 60 fps on High with adaptive resolution, 30 fps on Ultra? *I recommend yes.*
5. **Start:** Stage A, then colour and ground from Stage B? *I recommend yes.*

## Sources

Our own measurements and code, `docs/ultra-fidelity.md`, `docs/building-review.md`, `docs/light.md`;
[WebGPU in browsers](https://github.com/gpuweb/gpuweb/wiki/implementation-status);
[three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer); three.js r187 as installed (`VXGINode`, `GodraysNode`).
One person's work with one assistant: no team of specialists reviewed this. The model figures come from `npm run audit:models -- --metrics`.
