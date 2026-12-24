# Building review

A review of all 58 building models in Oasis Keep: look, geometry, textures, materials, historical fit, consistency and speed.
Six specialists reviewed the models, then challenged each other's findings, and two further checkers tested the result.
Two parts of the game were changed on request along the way: the stockpile and its goods got new materials (each store
now shows only its own goods), and shadows now start at the foot of every building. Everything else is a proposal.

The game moved on during the review. The stockpile, granary, goat farm, tannery and tea house were rebuilt and the camel yard is new;
their entries were written afresh by one reviewer from new pictures, without the second opinion the others had.

**The verdict.** Most models are good; shared faults hold them back. The best work in the set (observatory, fishing hut, great madrasa, bridge)
shows the level the rest can reach. Four things stand between today and that level:

1. A handful of visible faults, most of them small to repair.
2. Three colour families that don't belong to one city.
3. One surface finish per building, so stone, cloth and metal react alike.
4. Western castle forms where Bukhara and Khiva offer better ones.

The list holds 457 findings: 9 P0, 146 P1, 237 P2 and 65 P3.

| Priority | Meaning |
| --- | --- |
| P0 | Visibly broken, or breaks the illusion at normal play distance |
| P1 | A big gain in quality |
| P2 | Worthwhile polish, or a fault only visible close up |
| P3 | An ambitious extra |

**Colour target.** The great madrasa is the reference. On the neutral stage, stone and monuments should measure hue 30-34 and saturation
0.44-0.52; houses, workshops and mud brick hue 28-32 and saturation 0.52-0.62. No wall above hue 35 or below 26. These are relative
values from rendered pictures, not paint values.

## Visibly broken: fix these first

| Building | What is wrong | Fix | Effort |
| --- | --- | --- | --- |
| Bakery | A solid twisted grey sculpture about 0.37 tile high stands in the chimney as frozen smoke, also when the bakery is idle, beside the real particle smoke. | Delete all vertices above the rim (y above about 0.75, x 0.27 to 0.39, z -0.30 to -0.20), close the flue with a dark disc 0.03 tile down. | S |
| Wall | Wall pieces don't touch: the middle of the body ends at x = ±0.49, so every joint leaves a slit of about 0.02 tile. Daylight shows through when you look nearly square-on. | Stretch the segment 3% in x only (SPECS wall length 1.02 to 1.05, ym 2.0 to 1.94, zm 2.1 to 2.04, which keeps height and depth). The body then reaches +-0.504 and closes. Check wallKit cuts, corners and stairs. Not tested yet. | S |
| Kalyan Minaret | The banner on the left wall is a flat, saturated violet-blue patch with frayed white edges and no emblem. All other buildings have the palm banner or a clean cloth. | Delete the polygons and hang the shared cloth banner (0.32 x 0.75 tile) there with a rod, wind data and team colour. | S |
| Pitch Trench | The outer edge is a razor-straight square of orange soil and paving bits lying on the sand, one tile wide, with even a flat green grass smudge. | Delete the soil apron. Let the terrain shader paint disturbed earth along the trench with a noisy falloff of 0.2 to 0.3 tile, the way canals are painted into the ground. | M |
| Gatehouse | Built into a wall line, both neighbouring walls run into the archway: rough block ends stand between the carved jambs, cover the open leaves and narrow the passage to about 0.24 tile, half a man's height. The arch springs from nothing. | One condition in putWall (src/render.js): add no extra half segment when the neighbour is a 'gatehouse'. Keep it for the great gate, where the piece ends inside the drum. The arch then regains its full 0.55 tile instead of 0.22. | S |
| Spearmaker | The awning is torn into one white and two blue triangles that end over nothing; stripes don't continue across the tear and one dissolves into a smear. It shows in the default view as a white star on the roof. | Cut the canvas along the middle rafter (delete the cloth triangles behind local z = -0.02), add a straight rolled hem and repaint the smeared stripe. No new cloth mesh needed. | S |
| Killing Pit | It is a pit that stands above the ground: a kerbed block about 0.12 tile high with vertical sides sits on the sand like a tray, because the floor was lifted to ground level so the stakes show. | Quick version: drop the slab at load, keep a 0.03-tile lip and lay a dark disc with painted depth just above the ground. Real version: cut a hole into the terrain. The game has no terrain cut to reuse (canals are only painted onto flat ground), so that is a large job. | M |
| Paved Road | The far version is one flat brown box without any joints, and it switches in while the road is still large on screen. In one straight run some tiles are paved and the next three are blank, so the road looks unfinished. | Today: pass a distance for paving and kerb only, setLod(geo, 60), as the foliage already does with 55; the near tile is only about 490 triangles. Then add the baked slab texture for the far quad and drop the distance again. | S |
| Fletcher | The rear wall is corrupted across its full width: a net of thin yellow veins over mauve-brown, ending dead at the pale corner stones. It is hidden in the default view and shows as soon as the player turns the camera. It is hidden in the starting view and shows as soon as the camera is turned. | Put one flat cover panel with the sandstone finish over the three mauve fields and keep the two legible tile bands (costs one draw). Clean alternative: repaint those charts and rebuild the compressed texture. | M |

## Quick wins in code

Each is a small change in one or two places. All 14 were tried in a copy of the game, with pictures before and after. With all of them applied, the copy passed the game's full test run.

| # | Change | Helps | Exact change | Tested |
| --- | --- | --- | --- | --- |
| 1 | Cloth stops shining like tile | Every blue banner and awning tagged as cloth | src/building-detail.js:71: `glaze = ceramic(rgb);` -> `glaze = mat.userData.building==='mercpost' ? float(0) : mat.userData.cloth ? ceramic(rgb).mul(attribute('_sway','vec4').x.lessThan(0).select(1,0)) : ceramic(rgb);` | Works. The mercenary post shows no visible change (largest difference 5 of 255). Tiles, domes and the blue tile band on the spearmaker keep their glaze. In the stables picture the darker walls come from no 4, which was on in the same run. |
| 2 | Open the gatehouse passage | The arch gets its full width back in every wall line | src/render.js:777: `if (!nb \|\| nb.type === 'wall') continue;` -> `if (!nb \|\| nb.type === 'wall' \|\| nb.type === 'gatehouse') continue;` | Works. None seen. The great gate, towers, bastion and keep keep their half segment (raw/big-near identical). |
| 3 | Close the gaps between wall pieces | Every wall in the game | src/render-assets.js:92: `wall: { file: 'wall', length: 1.02, ym: 2.0, zm: 2.1 }` -> `length: 1.05, ym: 1.94, zm: 2.04` | Works. Good one: the thin light streaks in the wall's shadow vanish as well. Two-wide walls (scaled .99 in putWall) close too. Merlons of neighbouring tiles overlap by .03 tile, not visible. |
| 4 | Bring the civic stone into the city's colour | Barracks, armoury, tannery, cathedral, university | src/civic-materials.js:2: add `vec3` to the import from 'three/tsl'; src/civic-materials.js:71: `export const civicPaint=()=>paint.sample(tile.xy).depth(layer).bias(-.35).rgb;` -> `const grade=select(layer.equal(0),vec3(.86,.76,.94),select(layer.equal(5),vec3(.92,.77,.95),select(layer.equal(11),vec3(.80,.74,.98),vec3(1))));` and `export const civicPaint=()=>paint.sample(tile.xy).depth(layer).bias(-.35).rgb.mul(grade);` | Works with change. Reaches every building with these three layers: walls are about 6% darker. Chaikhana improves too; goat farm and camel yard change only in small parts (2-3% limestone). The rebuilt tannery hardly has these layers and does not need the grade. Keep unaffected. src/arms.js uses civicPaint as well, so any siege engine part with these layers gets the same tint; not pictured. |
| 5 | Make metal look like metal | Brass, gold and steel on seven civic and castle models | src/building-detail.js:92: `civicMetal.mul(.25)` -> `civicMetal.mul(.85)`; at the end of dressCivic add `mat.envNode=glossySky();`; at the top add `import { glossySky } from './render-reflections.js';` | Works. Metal gets a bit darker between its highlights. Visible close up only; the whole picture changes by less than 1 level. |
| 6 | Keep the road's paving at normal zoom (done: the road was rebuilt) | Every road at the starting camera | src/render-civic.js:39: `if (!wet) set.setLod(surface(make[key](true)));` -> `if (!wet) set.setLod(surface(make[key](true)),key==='paving'\|\|key==='kerb'?60:null);` | Works. The distance is fixed, so the Low profile also draws the slabs out to 60. Only roads change. Checked in stills only; whether the fine slabs shimmer at 45 while the camera moves was not tested. |
| 7 | Make a dry aqueduct look dry | Aqueducts without water | src/architecture.js:60: `block(blue, 0, .848, 0, .31, .022, .31)` -> `block(0x76634e, 0, .848, 0, .31, .022, .31)` | Works. Flowing water is a separate quad at height .913, above this block (top .87), so a working aqueduct is unchanged. `blue` is still used elsewhere in the file. |
| 8 | Take the white smears off the canal | All canals | src/render.js:1028: `glint.mul(0.25)` -> `glint.mul(0.06)` | Works. Only the canal overlay. The weak current (flow * 0.1) remains, so movement is now very faint. |
| 9 | Lower the palisade | Timber walls, now as tall as stone ones | src/render.js:843: `hash(b.x, b.y) * 6, 1, 1, 1);` -> `hash(b.x, b.y) * 6, 1, .74, 1);` and src/render.js:844: `palArm.put(palArm.next(), cx, 0, cz, yaw, 1, 1, 1);` -> `..., yaw, 1, .74, 1);` | Works. The siege ladder for palisades (already scaled .76, top about 1.04) now rises .15 above the stakes instead of ending below them, an improvement. src/dimensions.js:6 still says palisade: 1.1 (health bar, projectile height); set it to .9 to match, optional and not in the patch. |
| 10 | Put the stairs on their own shadow | All wall stairs | src/render-ground.js:57: `for (let i=0;i<pts.length;i+=2) dab(x+c*pts[i]+s*pts[i+1], y+c*pts[i+1]-s*pts[i]);` -> `const moved = b.type === 'stairs', k = moved ? mesh.scale.x : 1;` / `const ox = moved ? mesh.position.x*samples : x, oy = moved ? mesh.position.z*samples : y;` / `for (let i=0;i<pts.length;i+=2) dab(Math.round(ox+c*k*pts[i]+s*pts[i+1]), Math.round(oy+c*pts[i+1]-s*k*pts[i]));` | Works with change. Only stairs take the new path. All other buildings get whole numbers as before, so rounding changes nothing for them. |
| 11 | Stop wood grain on stone | Quarry and well, close up | src/building-detail.js:21: remove 'quarry' and 'well' from the wood set -> `const wood=new Set(['blacksmith','woodcutter','siegeworks','spearmaker','stockpile','fletcher']);`; src/building-detail.js:22: add them to stone -> `const stone=new Set(['market','hovel','dungeon','granary','stables','teafarm','chaikhana','chapel','quarry','well']);` | Works with change. The posts and beams of the quarry and well lose the extra oak grain too; their painted grain carries them. No other building changes. |
| 12 | Use a lighter tree in the madrasa court | About 45,600 triangles per madrasa | src/render-precincts.js:29: `parts.push({node:kind,geo,mat:[mat,mat]` -> `parts.push({node:kind,geo:mid,mat:[mat,mat]`; src/render-precincts.js:30: `lods:[geo,mid,lo],refine` -> `lods:[mid,mid,lo],refine` | Works. Only the madrasa has trees in its precinct plan. `geo` is then unused in the destructuring on line 28, harmless. |
| 13 | Calm the shimmer on painted roofs | Fishing hut, watchtower and other painted roofs | src/building-detail.js:65: `.bias(float(-.44))` -> `.bias(close.mul(-.44))` | No visible effect. Harmless and in the patch, but optional: a small gain in calm for about as much loss in sharpness. |
| 14 | Square the mercenary tent to the grid | Mercenary post | src/render-assets.js:154: `mercpost: { file: 'mercpost', fit: 1.96 }` -> `mercpost: { file: 'mercpost', fit: 1.96, yaw: -0.192 }` | Works. `fit` scales by the outer box, so the tent grows about 4% (height 1.505 -> 1.562); plinth now 1.85 x 1.81 tiles, inside its 2 x 2 plot. |

## Order of work

### 1. Repair what is broken

The quick wins in code first, then the faults inside single models. Nothing here needs a new model.

- **The 14 quick wins** (S each). All tried in a copy of the game: ten work as written, three with a small change, one brings nothing visible. A finished patch exists, but it still has to be merged with the stockpile work by hand.
- **Trim boxes at load** (M). Drop named triangles when a model loads, as the observatory deck already does. Removes the bakery's solid smoke, palm crowns growing out of walls, baked-in weeds and solid flames without repacking any model.
- **Fletcher wall, spearmaker awning, Kalyan lantern floor and banner** (S to M). Four local repairs of visible damage.

### 2. One look for the city

Today three families stand side by side: warm worn workshops, lemon-cream civic buildings and orange generated monuments. These steps bring them together before anybody spends time on single models.

- **Colour grade per building** (S). One table in the shader. Turns about nine texture repaints from days into hours, among them the garden, dungeon, Shah-i-Zinda and the royal stables.
- **Full materials for the other new yards** (M). Give granary, tannery, goat farm and camel yard the kind of materials the stockpile now has: colour, relief and roughness for every pixel.
- **A finish for every surface, not for every building** (L). Give each vertex a finish number so stone, wood, cloth, metal and glaze behave differently in one model. It reaches 36 buildings and is what the three dynasty landmarks need most.
- **Lit windows at night** (S for civic, M for the rest). The lantern control and an example on the observatory exist already. 28 buildings stay dark today.
- **Variation between copies** (S to M). Hovels, walls and roads change tint, stains and small parts by position, so a quarter stops looking copied.
- **Moving cloth on the last eleven buildings** (S). Their flags are still stiff while the others wave.

### 3. Make room on the graphics card

Pays for the detail that follows. The town figures below are calculated, not measured in the running game.

- **Compress textures** (S to M). Colour sheets in the smaller format they already fit, and the last uncompressed sheets as KTX2. Compare domes and plain plaster for banding before switching.
- **Distance levels for walls, stairs and trenches** (M). 80 wall tiles cost 381,000 triangles at any zoom today.
- **Baked far models** (M for the tool, then S each). 26 buildings keep more than 12,000 triangles when they are smaller than 155 pixels. Do this after the colour and repair work, because any later change makes a baked model wrong.
- **Cheap shadow models and grouped drawing of far buildings** (M). Uses the baked far models again.

### 4. Rebuild for authenticity

The large jobs. Each replaces a western form with one from Bukhara, Khiva, Samarkand or Yazd.

- **Castle kit: wall, gatehouse, tower, stairs, then keep** (L). Battered mud-brick and brick, half-round buttresses, round-topped merlons and a real wall-walk. Build them together, because they share scale, stone and parapet.
- **Dynasty landmarks** (M to L). After the finish work: woven brick for the Samanid tomb, a carved stone portal for the Sultan Han, and a sunken arc for Ulugh Beg.
- **Wrong building types** (L). Market as a domed crossing (charsu), mill as a vertical-axis windmill, chapel without its mission front, cathedral with an eastern Christian face, armoury in working clothes.
- **Buildings that show what they hold** (M to L). Done for stockpile and granary: each shows its own real stock. Armoury and bakery come next, with the same set of goods.

## Every building

Sorted by how much there is to gain. Effort: S under half a day, M one to two days, L three days or more. Gain: 1 to 5, how much a player would notice. Triangles and texture memory are given as now → target.

### 1. Ulugh Beg's Observatory

A brave idea with toy-like execution: the great arc rides on the roof like a ski jump, the drum is covered in blocks of saturated teal, and each arcade window has a golden cross. The finely painted deck shows how good the rest could be.

Scores: silhouette 7, geometry 4, textures 4, materials 3, authenticity 4, consistency 2, performance 8 (average 4.6).  
Triangles close / mid / far: 15,912 / 10,592 / 2,436 → 15,912 / 10,000 / 2,600. Textures on the GPU: 95.1 → 12.6 MB. Download: 5.69 MB.

Keep: Unmistakable: a round drum with a giant arc is unique in the game and readable even in the far view; The circular instrument deck with star compass and degree ring is beautiful and sharp; Very economical: 15,912, 10,592 and 2,436 triangles in 556 KB.

- **P1 · authenticity · effort L · gain 5.** The two arc rails stand on top of the roof, rise to 4.2 tiles and end in a gallows-like frame. The Fakhri sextant was a masonry arc of about 40 m radius inside the building, sunk in a rock-cut trench below ground and enclosed by walls up to roof height.  
  *Fix:* Cut a real slit 0.55 tile wide through deck and drum. Let the arc start 0.4 tile below ground at the south, run between two stone-faced walls and still rise 0.8-1.0 tile above the parapet, so it stays readable from afar. Clad it with pale marble, brass degree marks and a narrow stair, and leave the front third open so players can look in.
- **P1 · materials · effort M · gain 5.** Every surface of the drum carries the same torn rock: turquoise bands look like painted cliff, brass rails like orange wood. Inside lies a deck with finely painted tile, so the break in quality is glaring.  
  *Fix:* Same per-vertex finish job as the mausoleum: glazed tile (roughness 0.25), brass, marble for the arc and small buff brick for the drum. Reuse the shared faience sheet for the panels.  
  *Code:* src/observatory.js
- **P1 · authenticity · effort M · gain 5.** The wall is saturated teal and navy from ground to top, built of box frames with nested diamonds. The reconstruction is a brick cylinder with three storeys of arcades and restrained glazed-brick (banna'i) ornament.  
  *Fix:* Make buff brick about 65% of the visible wall. Add girih in turquoise and cobalt glazed bricks inside the frames, one white-on-lapis inscription band of 0.22 tile under the cornice, and tile spandrels only at the doors. Replace diamonds by eight-point stars in the plane of the wall.
- **P1 · authenticity · effort S · gain 4.** The gold window bars form a tall upright with one crossbar a little above the middle: more than twenty times a Christian cross around a Timurid observatory.  
  *Fix:* Quick step: two uprights and three crossbars of equal weight. Better: an eight-fold plaster star lattice, together with the new wall panels.
- **P1 · performance · effort S · gain 4.** Far drops the glazed arcade: the lower half of the drum goes near-black navy and the deck loses its instrument and tile rings. The building changes colour at the switch.  
  *Fix:* Average the arcade colours per bay into the far vertex colours and keep one ring of deck tile.
- **P1 · silhouette · effort M · gain 4.** The drum is 2.7 tiles high and about 5.5 in diameter, or 1:2. The original is reconstructed as about 46 m across and some 30 m high (roughly 2:3) with three storeys; here it looks like a low drum or a cake tin.  
  *Fix:* Raise the drum to 3.5-3.6 tiles with three arcades: 24 bays of 0.95, 0.9 and 0.75 tile height, each with a recessed pointed arch 0.12 deep. With the arc now inside, the total height remains near 4.2.  
  *Code:* tools/monuments.mjs
- **P1 · performance · effort S · gain 1.** The deck uses the observatory roof atlas, 4096 px RGBA8: 95 MB for one roof (shared if an observatory is also built).  
  *Fix:* KTX2: about 13 MB.  
  *Code:* src/observatory.js:71-78
- **P2 · geometry · effort M · gain 4.** The portal is a flat navy frame with an unworked gold plank on top and a dark blue slab in place of a door. It is hardly taller than the neighbouring windows.  
  *Fix:* Pishtaq 1.35 wide and 2.6 high, projecting 0.3: ten-point star mosaic, iwan 0.35 deep with four tiers of muqarnas, carved double door 0.42 x 0.75 tile and three brick steps.
- **P2 · geometry · effort S · gain 3.** The parapet consists of separate straight blocks with open wedge gaps and overlapping corners. White and brass rods lie loose on the roof ring like spokes.  
  *Fix:* Build one closed curved parapet with 48 segments and 0.18-tile pointed merlons (one per half bay). Inlay the 32 hour lines flat in the deck texture instead of round rods.
- **P3 · animation · effort L · gain 5.** It speeds research and lengthens the range of bowmen, but the instruments stand still.  
  *Fix:* At noon let a disc of sunlight travel along the marble arc and light the current degree. At night let the armillary sphere turn, astronomers with lamps walk the deck, and a constellation appear above the drum when research finishes.  
  *Code:* src/civilizations.js

### 2. Bakery

A lovely shop front with a great oven dome, undone by a solid lump of grey 'smoke' in the chimney and palms growing from the wall.

Scores: silhouette 8, geometry 5, textures 6, materials 6, authenticity 7, consistency 8, performance 5 (average 6.4).  
Triangles close / mid / far: 35,593 / 23,558 / 14,726 → 35,593 / 9,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.49 MB.

Keep: Bread shelves, flour sack and peel are readable and appetising; Beehive oven with chimney breaks the box and separates it from hovels; Consistent indigo and cream cloth ties it to the town.

- **P0 · geometry · effort S · gain 5.** A solid twisted grey sculpture about 0.37 tile high stands in the chimney as frozen smoke, also when the bakery is idle, beside the real particle smoke.  
  *Fix:* Delete all vertices above the rim (y above about 0.75, x 0.27 to 0.39, z -0.30 to -0.20), close the flue with a dark disc 0.03 tile down.
- **P1 · animation · effort S · gain 4.** The particle smoke starts at y 0.88, about 0.28 tile above the chimney rim, so it will hang in the air once the solid smoke is gone.  
  *Fix:* The measured flue spans x 0.25-0.36 and z -0.27 to -0.17, so its centre is about [0.305, 0.75, -0.22]. The proposed x of 0.29 is 0.03 tile off centre. The blacksmith (0.85 against a top of 0.846) and bathhouse emitters are correct.  
  *In this codebase:* src/render-assets.js:133: smoke [0.29, 0.88, -0.238] to [0.305, 0.75, -0.22].
- **P1 · geometry · effort S · gain 4.** Two palm crowns grow out of the left wall, 0.8 to 1.3 tiles up, with no trunk.  
  *Fix:* Delete both. If green is needed, set one pot plant beside the door.
- **P1 · textures · effort M · gain 4.** The main rear wall is stretched into horizontal brown smears with a dark blotch, and changes to vertical streaks in its lower third.  
  *Fix:* Reproject with the front plaster over coursed brick at about 550 texels per tile; add a 0.15 tile window with lattice, a woodpile 0.6 tile long and soot next to the oven.
- **P1 · authenticity · effort M · gain 4.** Round scored loaves look European, and the clay oven opens at the side like a pizza oven only.  
  *Fix:* Lead with round tanur flatbreads slapped on the oven wall and stacked, plus long dimpled sheets baked on pebbles. Keep the domed oven and add a sunken tanur with a round top opening 0.18 tile wide. Avoid barbari loaves: that bread is usually traced to 19th-century Tehran.
- **P2 · materials · effort S · gain 4.** The oven fire is a dull brown patch, by day and in shade, so the heart of the building is dark.  
  *Fix:* Add an emissive ember bed inside, flickering at 2-4 Hz, with a warm glow on the arch at night only while baking.  
  *In this codebase:* Small emissive quad inside the oven, one pool for bakery and blacksmith.
- **P2 · performance · effort M · gain 3.** 35,593 triangles close, 23,558 mid and 14,726 far; from 125-155 px down the far mesh is on screen most of the time.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Keep the dome, chimney, two cloths and the shelf line. Target 35,593 / 9,000 / 2,000.
- **P2 · materials · effort M · gain 3.** Stone pits and crack lines from the one limestone finish run over the bread, the door and the cream awning stripes.  
  *Fix:* Use the per-vertex finish ID: limestone on walls, linen on awnings, oak on door and shelves, no finish on bread.
- **P2 · materials · effort S · gain 2.** The blue roof cloth looks like plastic. The paint is clean; the shader treats blue cloth as glazed tile.  
  *Fix:* Same cloth switch as for the stockpile: no glaze where the cloth tag is set.
- **P3 · readability · effort L · gain 4.** Shelves are always full, even when there is no flour.  
  *Fix:* Split bread into three shelf groups that fill with output and empty on pick-up, plus a baker's peel sliding in and out of the oven.  
  *In this codebase:* Pooled bread props on empty shelves, updated on change, near only. L holds because the shelves must be cut empty.

### 3. Wall

The most repeated piece in the game. The sculpted stone is good, but the pieces don't quite touch, every tile is identical, and the masonry belongs to a western castle.

Scores: silhouette 5, geometry 4, textures 7, materials 7, authenticity 3, consistency 6, performance 4 (average 5.1).  
Triangles close / mid / far: 4,766 / 4,766 / 4,766 → 4,766 / 2,600 / 900. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.64 MB.

Keep: Real sculpted relief with a proper normal map: the crispest masonry of the set at 1,476 texels per tile; String course, corbels and darker plinth give the wall a base, middle and top; The kit in render.js handles corners, diagonals, thick walls, breaches and stair openings.

- **P0 · geometry · effort S · gain 5.** Wall pieces don't touch: the middle of the body ends at x = ±0.49, so every joint leaves a slit of about 0.02 tile. Daylight shows through when you look nearly square-on.  
  *Fix:* Stretch the segment 3% in x only (SPECS wall length 1.02 to 1.05, ym 2.0 to 1.94, zm 2.1 to 2.04, which keeps height and depth). The body then reaches +-0.504 and closes. Check wallKit cuts, corners and stairs. Not tested yet.  
  *In this codebase:* src/render-assets.js:89: length 1.02 to 1.05, ym 2.0 to 1.94, zm 2.1 to 2.04 (keeps height and depth). Test straight, corner, T and diagonal.
- **P1 · authenticity · effort L · gain 5.** Square-block masonry with box machicolations and square merlons is a western castle wall. Khiva and Bukhara have tall battered mud-brick walls with half-round buttresses and rounded or stepped merlons over a continuous parapet.  
  *Fix:* New segment: foot 0.55 tile deep and wall-walk 0.38 deep (battered outside face), mud plaster with straw flecks and exposed brick at the plinth, a parapet 0.25 tile high with round-topped merlons and a slit in every second one. Every fourth tile of a straight run gets a half-round buttress of 0.35 tile radius.
- **P1 · consistency · effort M · gain 4.** Each tile is the same mesh with the same stains, and its two end merlons land side by side at the joint. The result is a stamp repeated every tile with a doubled tooth.  
  *Fix:* Space merlons so half a gap falls at each end (five merlons at 0.2 tile pitch), make three body variants chosen by a position hash, and add a world-space tint and dirt mask of 3 to 5 tiles wavelength.  
  *In this codebase:* Vary by position hash in the shader (tint, stain offset, mirrored end merlon). No new pools.
- **P1 · geometry · effort M · gain 4.** There is no wall-walk. Merlons run through the full wall thickness, so soldiers have teeth on both sides of them and no floor or parapet to stand behind.  
  *Fix:* Put merlons 0.10 tile thick on the outer edge only, a floor 0.22 tile wide behind them at the present walking height, and a low 0.05 tile kerb on the town side: 0.37 tile in all.
- **P1 · performance · effort M · gain 3.** The wall has no mid or far LOD: 4,766 triangles per tile at every distance, so a 100-tile enceinte costs about 477,000 triangles plus the shadow passes.  
  *Fix:* Reduced versions of every wall piece, swapped by distance, with the block relief left to the normal map. Target 4,766 / 2,600 / 900; with a rebuilt wall 1,200 and 250.  
  *In this codebase:* Lower the limit at src/render-assets.js:474 from 24000 to 3000 indices and cut the wall kit once per level. Changing the limit alone does nothing for the kit pieces.
- **P2 · geometry · effort S · gain 3.** Where stairs meet the wall the crest is cut and a paved plane is laid on top at y = 1.035. The merlon stubs poke through it, so stone and paving interlock in a jagged pattern.  
  *Fix:* Cut the flat variants at y = 1.02 and lift the paved plane to 1.045, or ship a modelled landing tile with side kerbs.
- **P2 · geometry · effort M · gain 3.** The corbels exist on one face only, and putWall rotates a tile only by 0 or 90 degrees. On half of a closed city wall the corbels therefore face the town.  
  *Fix:* Give putWall an outward direction (flood fill from the keep, or the side with fewer own buildings) and turn the segment by 180 degrees where needed. This becomes essential once the parapet is one-sided.  
  *Code:* src/render.js
- **P2 · textures · effort S · gain 1.** 1476 texels/tile on a 1-tile object: a full 4096 sheet and a 4.64 MB download.  
  *Fix:* Re-encode at 2048: still 738 texels/tile for a quarter of the memory.
- **P3 · animation · effort M · gain 2.** A wall looks the same new, old, wet or patched after a siege.  
  *Fix:* Add a repair variant with fresh, paler plaster patches and timber scaffolding while hit points are being restored, and rain-darkened streaks below the parapet.

### 4. Kalyan Minaret

Good at a glance: the banded brick shaft and the bulging lantern are unmistakably Kalyan. Up close the crown is melted, the lantern floor has a hole and the banner is a raw blue patch. As the 'tallest tower of the desert' it hardly tops an ordinary watchtower.

Scores: silhouette 7, geometry 5, textures 7, materials 6, authenticity 7, consistency 4, performance 5 (average 5.9).  
Triangles close / mid / far: 24,142 / 20,838 / 16,444 → 24,142 / 8,000 / 2,000. Textures on the GPU: 22.4 → 2.8 MB. Download: 4.52 MB.

Keep: Banded relief brick with changing patterns is the strongest brickwork among the generated models; Correct ingredients: tapering shaft, turquoise frieze below the corbel, arcaded lantern; Casts a superb long shadow and reads well at play size.

- **P0 · textures · effort S · gain 4.** The banner on the left wall is a flat, saturated violet-blue patch with frayed white edges and no emblem. All other buildings have the palm banner or a clean cloth.  
  *Fix:* Delete the polygons and hang the shared cloth banner (0.32 x 0.75 tile) there with a rod, wind data and team colour.  
  *In this codebase:* Trim is S; the banner should come from the shared banner pool, not an own mesh.
- **P1 · silhouette · effort M · gain 5.** At 6.27 tiles to the tip it is only 0.4 tile taller than the normal watchtower (5.86) and practically equal to the madrasa (6.16). The game calls it the tallest tower of the desert.  
  *Fix:* Raise the minaret to about 7.8 tiles on its 1.55-tile base. That gives the real proportion of roughly 5:1 (about 45.6 m on 9 m) and stands 1.9 tiles above the watchtower. Shrink the rest of the complex by 10-15% and check camera and selection height.  
  *Code:* src/defs.js
- **P1 · geometry · effort M · gain 5.** The two muqarnas corbels below and above the lantern are irregular lumps like dripping wax; some cells are torn off and small holes appear on the lower ring.  
  *Fix:* Replace by built geometry: three tiers of 32 pointed cells below (each 0.05 tile out, 0.09 high) and four tiers above, with radial symmetry and 0.01-tile bevels. The lantern itself should have 16 narrow arches as on the original, instead of about eight wide openings.
- **P1 · geometry · effort S · gain 4.** The lantern floor has a large elliptical hole through which the background shows, with loose splinters standing in it. Certain on the inspection stage from four sides; probable but not proven in the in-game shot. In the game it is only a small bright spot at normal distance.  
  *Fix:* Close the floor with a brick disc at the level of the arch sills, and close the hole in the lower corbel ring and the pale gap under the dome at the same time. Remove the splinters.  
  *In this codebase:* S: append a 32-segment disc to the body index at load, as src/observatory-deck.js does for its roof.
- **P1 · materials · effort S · gain 3.** The shaft is a glowing terracotta orange with no colour change over its height. The original is pale buff, with bands told apart by shadow.  
  *Fix:* Grade the non-glazed part to a stage median of hue 31-33, sat .50-.55. Brick 205/170/125 (hue 34, sat .39 as paint) is a good source value.
- **P2 · geometry · effort L · gain 4.** The mosque remnant behind is warped: portal head sags, its left wing leans, the merlons are rounded lumps and a separate domed cube stands askew at the back. The tower hides the tiled portal from the default view.  
  *Fix:* Rebuild as an L-shaped corner of the Kalyan Mosque with right angles: 0.35-tile-deep portal, six blind arches and four flat brick domes on the roof. Swap tower and portal so that the portal opens towards the camera.
- **P2 · performance · effort S · gain 3.** 24,142 triangles close, 20,838 mid and 16,444 far: 68% remain in the far model, the worst ratio of all monuments.  
  *Fix:* Rebuild the shaft as a turned shape with 48, 24 and 12 sides and all relief in a normal map. Target 24,142 / 8,000 / 2,000.
- **P2 · authenticity · effort M · gain 3.** Entrance door and stair are at ground level on the shaft. The real minaret is entered by a small bridge from the roof of the Friday mosque.  
  *Fix:* Close the base with brick bands and enter the tower by a small brick bridge, 0.8 tile long on one arch, from the mosque roof to a door about 1.4 tiles up the shaft. It joins two parts that stand unrelated today. Do it together with the rebuild of the mosque corner.
- **P3 · animation · effort M · gain 4.** The gameplay (watchmen shooting 11 tiles, call to prayer) is not visible on the model.  
  *Fix:* Place two archers and a muezzin in the lantern, give a dawn and dusk call with a ring of light over the city, and light a signal fire in the lantern at night. By legend the tower guided caravans as a beacon.  
  *Code:* src/defs.js

### 5. Samanid Mausoleum

Correct plan, wrong skin. The cube, dome, corner domelets, gallery and corner columns are all there, but the famous woven brick has become a patchwork of orange and white blocks, and the dome is covered with cliff rock. The jewel of brick architecture deserves the finest brickwork in the game.

Scores: silhouette 7, geometry 5, textures 3, materials 3, authenticity 6, consistency 3, performance 8 (average 5).  
Triangles close / mid / far: 36,372 / 11,236 / 1,592 → 36,372 / 10,000 / 1,700. Textures on the GPU: 0 → 0 MB. Download: 0.87 MB.

Keep: Right typology: tapering effect of the cube, four identical sides, arcaded gallery, engaged columns, low dome with four domelets; Pattern is real relief geometry and throws true shadows; good base for a proper version; Very light: 847 KB, mid 11,236 and far 1,592 triangles, all without a colour texture.

- **P1 · textures · effort S · gain 5.** The wall panels mix seven brick tones from yellow through rust to burnt orange, with near-white sticks between. From play distance this reads as a checkerboard of rubble. The original uses one buff brick colour, and light alone draws the pattern.  
  *Fix:* Reduce to one base tone (about 205/165/115 as seen) with at most 4% variation per brick, and colour the white sticks the same. Do this first. Then build the weave from three horizontal bricks alternating with three vertical ones, 0.02 tile deep, with dark joints.  
  *In this codebase:* The shader multiplies vertex colour by .82/.77/.71, so enter about 222/187/138 to see 205/165/115.  
  *Code:* tools/monuments.mjs
- **P1 · materials · effort M · gain 5.** One coarse sandstone layer is projected over everything. Dome, small domes, door and arch stones get the same torn rock, so the dome looks like a canyon wall or a wooden beehive and not like brick.  
  *Fix:* Give the baked masonry a finish index per vertex (brick, plaster, timber, brass, glaze, cloth) and pick the matching layer from the shared library. For the dome reuse the brick courses of brickDome() in tools/bazaar.mjs. One job for all three dynasty landmarks.  
  *In this codebase:* Same day: fade cavity and grain with close in :104 as a stop-gap.  
  *Code:* src/building-detail.js
- **P1 · authenticity · effort M · gain 4.** Each side has a closed plank door with three brass bands under a black, empty tympanum. The mausoleum was conceived with four open arches; the view through the chamber is part of its lightness.  
  *Fix:* Remove the doors and black panels, open all four arches (1.13 wide, 1.9 high) and model a plain chamber: squinches, a dark brick floor and one cenotaph 0.9 x 0.35 tile with a green cloth. Let the light from the gallery fall in.  
  *Code:* tools/monuments.mjs
- **P1 · geometry · effort M · gain 4.** The portal is only an arch. The framing that makes the facade famous is missing: a stepped rectangular frame, spandrels with square rosettes, and the band of brick roundels ('pearls').  
  *Fix:* Add three nested frames, each stepping back 0.035 tile; a border of 26-30 roundels of 0.055 tile diameter; two carved square plaques of 0.16 tile in the spandrels; and small engaged columns at the opening.
- **P1 · geometry · effort S · gain 3.** Dome and cube are joined by a smooth flared collar with a white ring, so the dome seems to be set on a dish. The roof slab around it is a thin blank tray with a sharp 0.06-tile edge.  
  *Fix:* Drop the collar and ring; let the dome rise straight from the roof with a small brick step (0.05 tile). Slope the roof 3-4 degrees outwards, round its edge and end the wall with two courses of dog-tooth brick.
- **P1 · performance · effort S · gain 3.** At far the timber screen in the door becomes an open black hole and the diaper brickwork is lost.  
  *Fix:* Fill the doorway with a brown quad and bake the average diaper colour into the walls.
- **P2 · authenticity · effort S · gain 3.** The gallery has eight openings per side, with big white lintels like battlements. The original has ten small arches per side, framed by little columns.  
  *Fix:* Set n to 10, spacing 0.315 tile, opening 0.17 wide and 0.27 high, paired colonnettes of 0.03 tile, brick imposts instead of white stone and 0.15-tile-deep reveals in place of black panels.  
  *Code:* tools/monuments.mjs
- **P2 · readability · effort S · gain 3.** Neither the building nor its plot shows who owns it, and it stands on a bare plinth. Among orange desert and orange towers this trophy disappears.  
  *Fix:* Two Samanid house standards (red field from src/regalia.js, stripe in player colour, 1.1 tiles high) at the front corners, a 0.35-tile brick path on all four axes, two mulberry trees and low graves. Make use of the free margin of the 4 x 4 plot.  
  *Code:* src/render-assets.js
- **P3 · animation · effort M · gain 3.** This is the building where light itself is the ornament. At present nothing changes over the day.  
  *Fix:* Once the brick is uniform: tune relief depth to low sun, open the gallery for moving light spots on the chamber floor, and glow all openings warm at night. When soldiers recover morale, send a faint golden dust ring from the plinth.

### 6. Barracks

Well-built geometry in the wrong costume. It is yellower and much cleaner than its neighbours, says 'jewelled palace' where it should say 'garrison', and is the odd one out on any street.

Scores: silhouette 7, geometry 7, textures 6, materials 5, authenticity 4, consistency 3, performance 5 (average 5.3).  
Triangles close / mid / far: 41,870 / 26,617 / 22,838 → 41,870 / 10,000 / 2,500. Textures on the GPU: 5.6 → 2.8 MB. Download: 1.93 MB.

Keep: Rich, readable massing: round tower, gate block, square flag tower and walled drill yard give four distinct heights; Shared repeating materials stay sharp at any zoom (masonry repeats every 0.64 tile on a 1024 px layer, about 1600 px per tile) in a 1.4 MB file; Yard storytelling is right: sparring ring, straw men, butts, spear racks, crossbow bench.

- **P1 · consistency · effort S · gain 5.** Every stone surface is a greenish yellow cream while the rest of the town is warm ochre. This, more than brightness, is what makes it look like a toy from another set. The same shift affects armoury and tannery because they share the material set.  
  *Fix:* Grade the shared stone layers (blocks, limestone, flags, then stucco) from lemon to warm sand. This corrects all five lemon-coloured civic buildings at once and leaves the keep alone, because it uses other layers.  
  *In this codebase:* Add a gain per layer in civicPaint(), src/civic-materials.js. See quick win 4 for the tested values.
- **P1 · authenticity · effort M · gain 5.** It reads as a palace: star tile covers the whole gate front, tower drum, parapet bands, square tower and even the dwarf yard wall, with two gold-ribbed domes. A 15-stone recruit building competes with the madrasa and cathedral.  
  *Fix:* Strip about 70% of the tile. Keep one glazed inscription band over the arch and a turquoise fillet on the gate. Remove tile from the yard wall, Hall bands, tower drum and the 'Keep' tower; use brick laid in relief patterns (hazarbaf) in its place. Drop the drill-hall dome to a low bare-brick dome. Model it on a fortified ribat: Ribat-i Malik near Navoi (11th c.) has a severe wall articulated by engaged half-columns and one ornate portal.
- **P1 · textures · effort M · gain 4.** No wear at all. Walls are the same tone from plinth to parapet, the drill ring is a clean disc, steps are unworn, and there is no soot above the four fire bowls and no water streak under the parapet. The older workshops beside it carry painted grime, edge wear and cracks.  
  *Fix:* Bake broad wear into the existing 2048 px shade sheet, which already multiplies the tile: dust 0-0.25 tile up the walls at 35-45% strength, runs about 0.1 tile wide under the merlon gaps, 6-8% tone variation. The sheet is too coarse for fine soot and chips, so put those in decal quads or a worn variant layer of the shared array.
- **P1 · geometry · effort M · gain 4.** Everything is ruler-straight with near-sharp arrises and machine-equal merlons. The generated buildings have 0.02-0.04 tile rounded, chipped edges that catch a highlight, so the two families do not share an edge language.  
  *Fix:* In kit.py give box(), merlons() and ledge() a 0.015-0.02 tile chamfer with bevel-averaged normals on close LOD only, jitter merlon height and yaw by +-3% / 1.5 deg, break one merlon in twelve. Drop hidden box backs to pay for it.  
  *In this codebase:* Merlons, copings and stair edges only, close model only, at most 35,000 triangles close; middle and far stay without.
- **P1 · readability · effort M · gain 4.** Seen from the usual height the yard props vanish and the building differs from the armoury only by the round tower; both have tiled gate, turquoise dome, square flag tower and flag at the same corner.  
  *Fix:* Take the domes off the barracks, keep the round tower as its signature with an open timber lookout roof, and double the size of the drill ring (0.8 to 1.2 tile across) with a trampled sand floor in place of polished paving.
- **P2 · textures · effort S · gain 3.** The star tile is far too fine: one repeat is 0.3 tile, so the lines are under a pixel at normal zoom and the facade becomes a grey-green shimmer rather than glazed pattern.  
  *Fix:* Double the repeat to 0.6 tile (1.2 on the gate spandrel) and give each star a plain brick surround; cross-fade to a flat averaged colour once a repeat is under 20 px.  
  *In this codebase:* S: .bias(-.35) to .bias(-.1). A larger tile repeat needs new UVs, so M.
- **P2 · consistency · effort S · gain 3.** The palm crest on the gate banner and flag is a stubby dome of fronds on a post and reads as a mushroom or umbrella; the tower banner carries a different, thin palm. The generated buildings share a clear seven-frond palm.  
  *Fix:* Draw one master palm (seven separated fronds, visible trunk, base line) and use it in the shared banner layer for all civic buildings.
- **P2 · geometry · effort M · gain 3.** Two storeys fit in 1.16 tiles, about 4.4 m at 0.45 tile per man, and the terrace parapet is only about a quarter of a man high. The straw men are 0.30 tile tall, two thirds of a recruit. It reads as a doll's house as soon as a unit stands beside it.  
  *Fix:* Make the Hall one tall storey with a mezzanine slit row in place of the lattice gallery, raise merlons to 0.22 tile on a 0.10 tile base, scale straw men by 1.45 and the butts by 1.2.
- **P2 · performance · effort M · gain 3.** The far mesh keeps 22,838 of 41,870 triangles (55%) for a building about 100 px wide, more than the mercenary post or blacksmith at that distance.  
  *Fix:* Have tools/civic/barracks.py export its own far part (boxes, 8-sided drum and domes, merlon rows as one toothed strip, no props) instead of simplifying at runtime. Target 25,886 / 10,000 / 2,500; up to 35,000 close if the edges are bevelled.  
  *Code:* src/building-worker.js
- **P3 · animation · effort L · gain 4.** The drill yard is static although it is the building's best idea.  
  *Fix:* While a unit is training, show one or two recruits striking the straw men with the existing swordsman and spearman animation sets, let a straw man rock on its post, and light the four fire bowls at dusk.

### 7. Sultan Han

The plan is right and rare in games: gate, court with raised kiosk mosque, side arcades and vaulted winter hall. But it is a grey-box: plain blocks, cube merlons, a hall roof made of half-pipes and none of the carved stone that makes Seljuk portals famous.

Scores: silhouette 6, geometry 4, textures 3, materials 3, authenticity 6, consistency 4, performance 8 (average 4.9).  
Triangles close / mid / far: 20,904 / 8,100 / 2,812 → 20,904 / 8,100 / 2,812. Textures on the GPU: 0 → 0 MB. Download: 0.62 MB.

Keep: Convincing plan of Sultan Han near Aksaray (1229): court, kiosk on four arches, winter hall with a dome over its nave; Low wide mass contrasts well with vertical monuments; striped awnings help readability; Cheap: 20,904, 8,100 and 2,812 triangles, 600 KB.

- **P1 · authenticity · effort L · gain 5.** The gate, the whole point of the building, has turquoise vertical strips with white and blue diamonds, two large tiles and an orange-white zebra arch. The original is a projecting stone portal, entirely covered in carved geometric interlace, with a pointed stalactite niche.  
  *Fix:* Rebuild the portal in pale cream stone: 2.2 wide, 2.9 high, projecting 0.35. Three nested bands with carved stars and knots, a seven-tier stalactite niche over a flat-arched door, and two small corner columns. No tile. Two-tone arch stones are fine (Konya has them), but in cream and warm grey instead of orange and white.  
  *Code:* tools/monuments.mjs
- **P1 · materials · effort M · gain 5.** One projected sandstone layer covers wood, awnings, blue dome and brass alike: earth roofs and walls look like split rock, with faint rock marks on cloth and dome.  
  *Fix:* Same per-vertex finish job as the mausoleum: fine ashlar for walls, weave for awnings, planed wood, beaten clay for roofs. If time is short, give cloth and glaze a plain finish first; those two look worst.  
  *Code:* src/building-detail.js
- **P1 · performance · effort S · gain 4.** At far both courtyard awnings (red/white and green/white) and the turquoise portal trim disappear: the caravanserai turns into plain beige boxes.  
  *Fix:* Keep each awning as 2 quads in averaged stripe colours and one turquoise quad per portal: under 60 triangles.
- **P1 · authenticity · effort M · gain 4.** The kiosk mosque wears a bright blue dome with a gold tip and the winter hall a round, clay-brown one. Seljuk stone buildings of Anatolia have bare stone, and lantern domes under pointed conical or pyramidal stone caps.  
  *Fix:* Give the kiosk a flat stone roof with a low parapet and carved interlace on its four arches. Put an octagonal drum with eight slit windows and a stone cone 0.95 tile high over the hall. That cone becomes the landmark in the skyline (exact outer shape of the restored lantern: check).
- **P1 · geometry · effort M · gain 3.** The hall roof is five half-cylinders laid on a flat slab, with flat end walls, coarse facets, random tints and no connection to the wall below.  
  *Fix:* Make one continuous stepped roof: a raised central nave (1.2 wide, 0.35 higher) and transverse vaults as soft low ridges under one earth cover, 24 segments near, one shared colour, stone gutter spouts every 0.8 tile, ends closed by the parapet.
- **P2 · geometry · effort S · gain 4.** On the back wall three free-floating stone rails run in two groups straight across the slit windows, leaving a bare stretch in the middle. It looks like a fence.  
  *Fix:* Remove the rails; add seven alternating buttress towers (half-round, octagonal, prismatic; 0.45 wide, up to the parapet) on the back and sides, with one slit window of 0.05 x 0.3 tile per bay and continuous ashlar.
- **P2 · readability · effort M · gain 4.** The caravanserai earns tolls but there is no trade in it: no animals, bales, well or fire. The two awnings and a carpet are lost in a bare court.  
  *Fix:* Stage the court with existing assets: four resting camels, bales and saddles along the west arcade, a watering trough, two cooking fires, and wooden gates with iron fittings. Show a crowd according to the current toll, more with a road.
- **P2 · silhouette · effort S · gain 3.** The corner towers end in smooth, wide stone discs that look like stools, and the merlons are loose cubes in changing colours. The outline lacks a crown.  
  *Fix:* Drop the discs. Take the towers 0.2 tile above the wall and finish them with a stone cap or a simple flat platform with four merlons. Replace cubes with 0.16-wide pointed stone merlons in one colour, or a plain coping as on the real han.
- **P3 · animation · effort L · gain 4.** The 10-second toll, doubled with a road, stays a number.  
  *Fix:* At each payout, let a small caravan pass through the open gate, unload and leave a coin flash. At dusk the gates close and lanterns light up in the arcades.  
  *Code:* src/civilizations.js

### 8. Shah-i-Zinda

The best idea among the monuments: the climbing street of tombs is instantly recognisable. The execution betrays its generated source: melted steps, smeared tile, cut-off cones for finials, a five-tile-high blank back wall and a broken front edge.

Scores: silhouette 9, geometry 5, textures 6, materials 5, authenticity 8, consistency 4, performance 5 (average 6).  
Triangles close / mid / far: 20,000 / 14,071 / 12,343 → 20,000 / 10,000 / 2,500. Textures on the GPU: 22.4 → 2.8 MB. Download: 3.85 MB.

Keep: Genuine to the site: entrance portal below, stairs, two rows of tombs with facing portals and mixed plain and ribbed domes; Excellent stepped silhouette, different from every other building; Kufic band under the ribbed domes and cobalt floral portals are convincing at medium distance.

- **P1 · geometry · effort L · gain 5.** The entire rear and right rear are one vertical cliff of uniform brick, about five tiles wide and up to four tiles high, without door, buttress, ledge or slope. As a player turns the camera, half of the monument becomes a blank box.  
  *Fix:* Shah-i-Zinda climbs the slope of old Afrasiab, so turn the back into the hill. First step: buttresses, three blind arches and an earth bank over the lower half. Full version: terraces with 12-18 brick grave slabs, two retaining walls and a small dome for the rear chamber.
- **P1 · textures · effort M · gain 5.** Tile paint bleeds outside its frame: blue smears run down the jambs of nearly every portal along the street, spandrel ornament is a hand-drawn daisy blob, and inscriptions dissolve into scribbles.  
  *Fix:* Cut the portal faces out as separate flat panels and map them to the shared 4096 faience sheet already used by bazaar and madrasa (839 texels per tile). Use four panel designs: carved turquoise terracotta, cobalt with white thuluth, ten-point girih and floral majolica. Add a 0.03-tile raised frame.  
  *In this codebase:* One merged inlay mesh for the building; KTX2 first.
- **P1 · materials · effort S · gain 4.** Walls are saturated orange in every light and swallow the gold and turquoise. Samarkand brick is pale buff to rose; next to the barracks the whole hill looks oversaturated.  
  *Fix:* No repaint needed: building-detail.js already separates tile from stone with ceramic(). Apply the grade to the non-glazed part only, saturation about -28% and hue +4 degrees, until the stage median reads hue 31-33, sat .50-.55.  
  *In this codebase:* Per-building grade with ceramic() as the mask.
- **P1 · geometry · effort M · gain 4.** Domes and drums are visibly polygonal and slightly dented, and finials are plain orange pyramids without knob, crescent or stem. One small dome has lost its glaze halfway and fades into brown brick.  
  *Fix:* Replace the seven glazed domes with clean lathed ones: 40 segments near, 20 mid, 10 far; four-centred profile; 24 ribs on two, plain on five. Add a shared brass finial (three balls and a stem, 0.22 tile). Repaint the bald dome or finish it deliberately in brick.
- **P1 · geometry · effort M · gain 4.** The staircase, the heart of the site, consists of irregular melted ridges that look like wooden planks; treads have different heights and merge with the side walls.  
  *Fix:* Rebuild it as straight flights: five groups of eight risers, 0.055 tile high and 0.11 deep, brick-on-edge treads with pale worn centres and 0.4-tile landings before each tomb. Keep walkers' width of 0.9 tile.
- **P2 · geometry · effort S · gain 3.** The front edge of the base ends in torn triangles under the steps, and the ground slab hangs as a thin jagged plate over the sand.  
  *Fix:* Trim the slab with a clean polygon and close it with a 0.06-tile brick kerb; bury the lowest course 0.03 tile below ground and add a sand drift decal at both corners.
- **P2 · performance · effort M · gain 2.** 20,000 triangles close, 14,071 mid and 12,343 far, so the far LOD saves only 38% on a model of about 60 px.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Hill block, eight domes and six portal faces are enough. Target 20,000 / 10,000 / 2,500.
- **P3 · authenticity · effort L · gain 3.** Two famous signatures are missing: the pair of high-drummed domes at the foot of the stairs and the glittering relief-tile portals of the middle group.  
  *Fix:* Give the two domes behind the left entrance wing drums 0.7 tile high with a Kufic band and group them as twins. Make one middle portal a hero asset with real carved relief (normal plus 0.02-tile displacement in geometry) and pilgrims with lamps climbing at dusk.

### 9. Pitch Trench

Connected in a run it works as a dark line of danger. Seen alone or close up it is an above-ground plank planter with holes in the mesh and a hard square of foreign soil.

Scores: silhouette 4, geometry 3, textures 4, materials 3, authenticity 5, consistency 3, performance 6 (average 4).  
Triangles close / mid / far: 5,556 / 5,556 / 5,556 → 5,556 / 2,200 / 700. Textures on the GPU: 5.6 → 0.7 MB. Download: 0.24 MB.

Keep: The sector kit makes straights, corners and ends join up; The dark strip between pale banks is easy to spot from the play camera; Cheap: 5,556 triangles.

- **P0 · consistency · effort M · gain 4.** The outer edge is a razor-straight square of orange soil and paving bits lying on the sand, one tile wide, with even a flat green grass smudge.  
  *Fix:* Delete the soil apron. Let the terrain shader paint disturbed earth along the trench with a noisy falloff of 0.2 to 0.3 tile, the way canals are painted into the ground.
- **P1 · silhouette · effort M · gain 5.** It is called a ditch, but the planks and posts rise about 0.26 tile, over half a man's height. A single tile looks like a wooden well with eight stumps. Enemies would have to climb in.  
  *Fix:* The game can't sink anything below ground yet: the terrain is a flat opaque plane. So lower the planks to 0.08 tile, add spoil banks on both sides and keep the floor at ground level in near-black. A truly sunken trench needs a terrain cut, which is a large job shared with canal and killing pit.
- **P1 · geometry · effort S · gain 4.** The mesh has holes: bright slits show through the rope wraps and plank joints on the far bank.  
  *Fix:* Close the gaps: rebuild posts and rope as simple closed solids and make the planks 0.03-tile thick boxes instead of single-sided shells.
- **P1 · materials · effort S · gain 4.** The pitch itself is a flat matte dark brown, like dry mud. Its danger and flammability do not come across.  
  *Fix:* Use a near-black liquid material with roughness 0.15 to 0.25, a slow ripple normal, faint oily colour, a few half-sunken straw bundles and a crusted matte rim.
- **P2 · geometry · effort S · gain 3.** The posts are oversized cubes (about 0.17 tile wide, a third of a man) with cracked stone-like tops and thick padded collars instead of rope. They read as bollards.  
  *Fix:* Round posts of 0.05 tile diameter, irregularly spaced, tied with two thin rope turns.
- **P2 · performance · effort S · gain 2.** Mid and far LODs are missing (0 and 0). Trenches are drag-built, so 40 tiles cost over 200,000 triangles at any distance.  
  *Fix:* Add two reduced versions of every trench piece. Target 5,556 / 2,200 / 700; with a new trench 900 and 250.  
  *In this codebase:* Cut pitchKit once per level, as for the wall kit.
- **P3 · animation · effort M · gain 4.** Before and after ignition deserve their own look; naphtha throwers and fire traps were a speciality of Islamic armies.  
  *Fix:* Add idle fumes, a flame front that travels along the run at about 3 tiles per second, and a burnt trench with ash, embers and cracked glassy residue for a minute.

### 10. Gatehouse

Alone on the stage this is one of the richest models in the set, with real openwork carving and studded leaves. In a wall, which is the only place it is ever used, the walls push into the arch and brick up half the passage.

Scores: silhouette 6, geometry 7, textures 8, materials 7, authenticity 4, consistency 3, performance 7 (average 6).  
Triangles close / mid / far: 21,014 / 13,986 / 6,558 → 21,014 / 8,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.39 MB.

Keep: Carved arabesque spandrels and jambs with true relief on both faces; Leaves, studs, ring handles and arch are well scaled: opening about 1.2 tiles high at the apex against a 0.45-tile human; Shares stone and corbel detailing with the wall kit.

- **P0 · geometry · effort S · gain 5.** Built into a wall line, both neighbouring walls run into the archway: rough block ends stand between the carved jambs, cover the open leaves and narrow the passage to about 0.24 tile, half a man's height. The arch springs from nothing.  
  *Fix:* One condition in putWall (src/render.js): add no extra half segment when the neighbour is a 'gatehouse'. Keep it for the great gate, where the piece ends inside the drum. The arch then regains its full 0.55 tile instead of 0.22.  
  *In this codebase:* src/render.js:771: if (!nb || nb.type === 'wall' || nb.type === 'gatehouse') continue; Keep it for greatgate.  
  *Code:* src/render.js
- **P1 · authenticity · effort M · gain 4.** It reads as a western town gate through the sum of its parts: visible portcullis, box corbels and square teeth. The regional gate is a deep vaulted passage between two half-round towers behind a tall flat frame.  
  *Fix:* Keep the carved frame but raise it as a pishtaq 0.3 tile above the parapet, flank it with half-round towers of 0.3 tile radius, and close the opening with two studded leaves. If the portcullis must stay, hide it in the arch head. References for form: Ata Darvoza and Tash Darvoza in Khiva (19th century as they stand).
- **P1 · readability · effort M · gain 4.** The leaves are frozen half open for friend and foe, although the gate keeps enemies out. Besiegers batter a gate that visibly stands open, and no gate animation exists in the code (unverified beyond a text search).  
  *Fix:* Split the leaves into two hinged parts: open by day, closed when enemies are within about 8 tiles, 0.6 s swing with a dust puff, splintered variant below 40% hit points.  
  *In this codebase:* Cost: 2 more draws per gate and pass, fine for a few gates. One leaf is a separate mesh piece (1,160 triangles); the other is welded to the shell, so it must be cut and the jamb capped. M holds.
- **P2 · materials · effort S · gain 3.** The torches are lumpy solid yellow flames in the mesh and look like bananas or paintbrushes, also in daylight. They are the brightest pixels on the building.  
  *Fix:* Delete the flame geometry, keep the iron holders and attach the game's fire effect with a small light, active from dusk.  
  *In this codebase:* Trim the solid flame at load, flame card at dusk, light-field lamp entry (src/render-light.js:25).
- **P2 · geometry · effort S · gain 3.** The banner hangs from the parapet over the apex of the arch, hiding the best carving and the keystone, and its castle emblem is garbled.  
  *Fix:* Move to two narrow banners (0.18 x 0.6 tile) on the flanks with the correct shared emblem, leaving the arch clear.
- **P2 · geometry · effort S · gain 3.** The merlons run front to back through the full 0.69-tile depth like piano keys, so there is no deck to stand on.  
  *Fix:* Hollow the top: parapets 0.09 tile thick front and back, brick deck between, small stair hatch.
- **P2 · performance · effort M · gain 2.** Far LOD is too heavy: 6,558 triangles below 125-155 px, about 1.5 per covered pixel at 100 px (estimate). Mid holds 13,986.  
  *Fix:* Bake a far proxy offline: 2,500 triangles and one 512 px chart with colour and shade from the close model, in the shared far atlas.
- **P3 · authenticity · effort L · gain 3.** The passage is only as deep as the wall and there is nothing to see inside.  
  *Fix:* Extend the block 0.6 tile towards the town with a brick-vaulted passage, guard niches on both sides and a hanging lantern. Needs a footprint decision because the plot is 1 x 1.

### 11. Spearmaker

Strong timber frame and good front, but it tells the wrong story, a second smithy, and the awning is badly broken from above, which is the angle players use.

Scores: silhouette 6, geometry 6, textures 5, materials 4, authenticity 5, consistency 6, performance 4 (average 5.1).  
Triangles close / mid / far: 44,206 / 31,536 / 21,688 → 44,206 / 10,000 / 2,500. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.74 MB.

Keep: Open frame with rope lashings and mud-brick back wall has excellent depth and warm shadow; Back is properly finished: coursed brick with timber ring beams, the best rear wall of the generated set; Torn canvas over open rafters breaks the box shape.

- **P0 · geometry · effort S · gain 4.** The awning is torn into one white and two blue triangles that end over nothing; stripes don't continue across the tear and one dissolves into a smear. It shows in the default view as a white star on the roof.  
  *Fix:* Cut the canvas along the middle rafter (delete the cloth triangles behind local z = -0.02), add a straight rolled hem and repaint the smeared stripe. No new cloth mesh needed.
- **P1 · materials · effort S · gain 4.** Blue cloth gets a glazed-tile response. The shader treats any pixel bluer than red as ceramic, lowering roughness by up to 0.34 and adding metalness, so the awning flashes pale silver and shows its polygons.  
  *Fix:* Turn the glaze off on tagged cloth (models with userData.cloth, where _sway.x >= 0) and give it roughness 0.9. The same change cures the siege workshop's roof flag and the stables' awning.  
  *In this codebase:* On the mercenary post only the pole banner is tagged, not the canvas, so exclude that building by type.  
  *Code:* src/building-detail.js
- **P1 · readability · effort M · gain 4.** At play distance it is the fletcher's twin: both have a merloned rear wall, a blue-striped awning and a paved front. The spears it makes are four short poles lost against a post.  
  *Fix:* Give it a plain ochre or madder canvas or drop the merlons, and put a tall A-frame of 10-12 full-length spears (0.55-0.6 tile, steel heads catching light) at the open corner, higher than the awning. Shrink the forge to a small brazier.
- **P1 · materials · effort M · gain 3.** Anvil, tongs, spearheads and tub hoops are painted grey-brown with oak grain and no metal response.  
  *Fix:* With per-vertex finish IDs, use hammered metal: metalness 0.9, roughness 0.45, brighter 0.3 on the anvil face and blade edges.
- **P2 · textures · effort S · gain 2.** Water in the tub is a saturated cartoon blue with drawn ripples and pulls the eye before the spears do.  
  *Fix:* Darken to a brown-black disc with roughness 0.08 and a sky reflection; 2-3 floating shavings.
- **P2 · performance · effort M · gain 2.** The third-heaviest 2x2 building after the date grove and the market: 44,206 triangles close and 21,700 far.  
  *Fix:* Most of the budget sits in rope coils and beam cracks that the normal map already carries. Target 44,206 / 10,000 / 2,500.
- **P3 · animation · effort L · gain 3.** No sense of the long shaft being worked.  
  *Fix:* Add a simple pole lathe or a steaming trough: a 0.6 tile shaft that turns while the worker is at his station, with curls of shavings building up on the floor between batches.

### 12. Great Madrasa

The showpiece of the set: superb domes, deep cobalt portal, planted court. As Mir-i-Arab, however, it is an open horseshoe with four Indian-style minarets where the original has a closed court and a street front with a portal between two domes.

Scores: silhouette 8, geometry 8, textures 9, materials 8, authenticity 5, consistency 9, performance 5 (average 7.4).  
Triangles close / mid / far: 74,798 / 29,622 / 10,367 → 74,798 / 14,000 / 4,000. Textures on the GPU: 0.0 → 0.0 MB. Download: 1.37 MB.

Keep: Best surfaces in the game: 839 texels per tile, gilded leaf bands on fluted domes, well-separated glaze and stone; Court with real water, acacia trees, carpets and two-storey cell arcade invites close viewing; Beautiful colour hierarchy: turquoise domes against sand, cobalt only on the portal; far LOD drops to 10,367.

- **P1 · authenticity · effort L · gain 5.** The front is completely open: a U with an iwan at the end of the court. Mir-i-Arab (1530s) has a closed rectangular court with four iwans; its public face is a high entrance portal flanked by double-storey loggias, two large domes behind and round corner towers.  
  *Fix:* Add a front range 1.1 tiles deep: central pishtaq 2.6 wide and 3.6 high, with five double loggias to either side at half height. Move the two smaller domes directly behind this front. Keep the court visible by lowering the front roof to 2.3 tiles, and turn the present big portal into the rear iwan.  
  *Code:* tools/madrasa.mjs
- **P1 · geometry · effort M · gain 5.** The iwan vault is not muqarnas: it is a curtain of thin turquoise and blue triangles hanging like party pennants in front of a flat wall.  
  *Fix:* Build six tiers of real cells (0.09-0.13 tile), each tier 0.05 out and up, over a quarter-dome 0.55 deep; white joints, cobalt niches, gold only on the last tier. Bake the occlusion. Near geometry about 6k triangles, normal map for mid.
- **P1 · authenticity · effort M · gain 4.** Four slim minarets with grilled lanterns stand on the roof corners. At ground level only a sliver of the shaft emerges from the wall. Mir-i-Arab has stout corner towers (guldasta) that rise from the ground and end little above the parapet.  
  *Fix:* Do this only together with the new entrance front, because today the four towers carry the outline at play size. Move their axes about 0.12 tile outwards, widen them to 0.6 tile so they rise from the ground, cut them to 0.35 tile above the parapet and finish with a flat muqarnas cornice.
- **P1 · performance · effort M · gain 3.** The body has 74,798 triangles close, and the four court trees add 13,522 each (54,088) on top: about 129k near, the heaviest building of the monuments. The trees are 0.33-0.4 scale shrubs in pots yet cost 42% of the total.  
  *Fix:* Use the existing middle tree as the nearest level for the four potted trees: they are drawn at a third of full size. For the body, bake a far model. Target 74,798 / 14,000 / 4,000, trees separate.  
  *In this codebase:* src/render-precincts.js:41, see quick win 12.
- **P2 · geometry · effort M · gain 4.** The domes are near-hemispheres (height about 1.08 times the radius) with a flattened crown, and their drums show brick windows and thin ornament bands. The real domes are known for slightly pointed plain turquoise shells on tall tiled drums with large white script; here the great dome reads as a cushion.  
  *Fix:* Raise the dome height to 1.25 r with a four-centred tip, and stretch the drum by 20%. Keep windows in its lower third and lay a 0.25-tile white-on-cobalt inscription above. Limit the gilded leaves to the lowest quarter of the shell.  
  *Code:* tools/madrasa.mjs
- **P2 · geometry · effort S · gain 3.** The entrance steps are three thin brown strips lying on level paving: they look like boards someone left there.  
  *Fix:* Lower the outer 0.55 tile of the platform and build three true risers of 0.05 tile with a 0.12 tread across the entrance, with cheek stones at both sides.
- **P2 · authenticity · effort M · gain 3.** The portal spandrels show two winged spotted beasts with antlers around a sun. They mix several sources: tigers with sun faces belong to Sher-Dor in Samarkand (17th c.), birds to Nadir Divan-begi in Bukhara. Mir-i-Arab has floral and star mosaic with white script. The bodies also look like a children's drawing.  
  *Fix:* Replace with spiral arabesque around a ten-point star, and a white thuluth inscription band 0.24 tile high on lapis round the frame. Offer the animals as a special 'Sher-Dor' skin with properly drawn tigers.
- **P2 · performance · effort S · gain 2.** Far is flatter and paler: the tile on the side walls fades and the domes turn whitish.  
  *Fix:* Keep the blue frieze as one strip quad per wall and merge the 4 trees into the far mesh.
- **P2 · performance · effort M · gain 1.** No own textures, but the workshop set loads with the faience pair: 4096 px RGBA8 (89.5 MB) and a 2048 relief (22.4 MB).  
  *Fix:* KTX2 for both: about 17 MB. Helps bazaar, madrasa, bridge, rugs and lamps at once.  
  *Code:* src/render-workshop.js:50-93, src/render.js:2204-2206
- **P3 · animation · effort L · gain 4.** Learning is this monument's bonus, but the cells and court are empty.  
  *Fix:* Lit cell windows that increase with research progress, students circling the pool, a teacher in the iwan, and turquoise light rings on the domes when a tier III research completes.

### 13. Killing Pit

The idea reads at once, but the 'hidden' trap is a raised orange stone podium with a flagpole, and it has the most toy-like shapes of all 13 pieces.

Scores: silhouette 5, geometry 4, textures 4, materials 4, authenticity 4, consistency 3, performance 5 (average 4.1).  
Triangles close / mid / far: 11,998 / 10,560 / 8,808 → 11,998 / 3,000 / 600. Textures on the GPU: 5.6 → 0.7 MB. Download: 0.38 MB.

Keep: Stakes under a half-drawn reed mat explain the function without text; The mat has pleasant woven depth; The dark interior stands out at play distance.

- **P0 · consistency · effort M · gain 5.** It is a pit that stands above the ground: a kerbed block about 0.12 tile high with vertical sides sits on the sand like a tray, because the floor was lifted to ground level so the stakes show.  
  *Fix:* Quick version: drop the slab at load, keep a 0.03-tile lip and lay a dark disc with painted depth just above the ground. Real version: cut a hole into the terrain. The game has no terrain cut to reuse (canals are only painted onto flat ground), so that is a large job.
- **P1 · textures · effort S · gain 4.** The whole piece is over-saturated orange and clashes with the pale sand and brown walls. It looks lit by a different sun.  
  *Fix:* Regrade albedo to the local sand (roughly 35% less saturation, hue 5 to 8 degrees towards yellow) and blend the outer 0.15 tile into the terrain with an alpha or vertex-colour fade.  
  *In this codebase:* Per-building grade; fade the rim by vertex alpha later.
- **P1 · geometry · effort S · gain 3.** The stakes are fat, faceted teardrops with a collar, about 0.05 tile thick at the bulge. Up close they look like garlic cloves or candle flames.  
  *Fix:* Replace with 14 to 18 slim stakes, 0.02 tile thick and 0.22 long, leaning 5 to 15 degrees inwards, with fire-hardened dark tips and an 8-sided section.
- **P2 · readability · effort M · gain 4.** A trap described as hidden advertises itself with a banner on a pole. Its shadow is the largest thing about it.  
  *Fix:* Owner view: small stakes with a rag strip at two corners instead of a flag. Enemy view: an almost flush mat covered with sand. After triggering: broken mat and exposed stakes. Whether enemies see it today is unverified.
- **P2 · performance · effort S · gain 3.** 11,998 triangles close and 8,808 even at far for a one-tile trap that is usually placed in groups. There is no normal map (0 px).  
  *Fix:* Turn the reed mat into one flat card with a normal map baked from the present mesh. Target 11,998 / 3,000 / 600; 3,000 / 900 / 200 if it is rebuilt.
- **P2 · geometry · effort S · gain 2.** The pole and its knob are crude polygons, the banner is almost edge-on from the front, and 5% of the surface has stretched UVs.  
  *Fix:* Drop the pole altogether (see above). If a team marker is needed, use a small dyed cloth pinned to the mat.
- **P3 · animation · effort M · gain 4.** The moment of springing is not visible in the model.  
  *Fix:* Break the mat into five pieces that fall inwards in 0.3 s with a sand burst, and leave it open afterwards for a few seconds as proof that the trap worked.

### 14. Keep

The building a player looks at most reads as a Crusader or European toy castle: a square ashlar block with four drum turrets and a portcullis. It is readable and warm, but it is neither Persian nor commanding.

Scores: silhouette 6, geometry 5, textures 6, materials 5, authenticity 3, consistency 5, performance 7 (average 5.3).  
Triangles close / mid / far: 25,112 / 19,562 / 16,576 → 25,112 / 10,000 / 2,500. Textures on the GPU: 22.4 → 5.6 MB. Download: 4.29 MB.

Keep: Clear four-turret silhouette that survives to the play and far LODs; Carved arabesque portal frame and the large palm banner give the front a strong focal point; Open roof terrace with awning, flag and barrels gives soldiers a believable place to stand.

- **P1 · authenticity · effort L · gain 5.** The massing is a north-west European or Crusader keep: vertical coursed-ashlar box, four engaged drum turrets that corbel out at the top, small square merlons, portcullis. Nothing on the back or sides says Persia or Central Asia.  
  *Fix:* Rebuild the shell with a battered mud-brick profile (the lower 60% leaning in about 8 degrees), semicircular half-bastions along the faces as well as the corners, a tall flat pishtaq portal that rises 0.4 tile above the parapet, and stepped or round-topped merlons with arrow slots. References: Ark of Bukhara and Itchan Kala (Khiva) for batter and half-bastions, Arg-e Bam for the citadel massing.
- **P1 · materials · effort M · gain 4.** Every wall is tan cut sandstone with dark joints. There is no fired brick, mud plaster or glazed tile, although barracks and hovels beside it use both, and brick, stucco and mosaic layers already exist in the shared set.  
  *Fix:* Three materials instead of one: brick or stone for the lowest 0.35 tile, straw-tempered mud plaster above it, and one 0.12-tile band of cobalt and turquoise glazed brick under the parapet and around the portal. It can be done before any rebuild.  
  *In this codebase:* tools/citadel/keep_dress.py: choose the layer by height and face ('brick', 'stucco' with a mud tint, 'mosaic' or 'trim_band'), then repack. No new textures.
- **P1 · silhouette · effort M · gain 4.** The keep does not dominate its town. It is 3.0 x 2.85 tiles and 3.44 high including the flag, about the same footprint as the barracks (2.94 x 2.88), and the watchtower is 5.86 high. In the street view it is one block among several.  
  *Fix:* Add a rear donjon storey or kushk (roofed upper pavilion) about 1.6 x 1.2 tiles that lifts the solid mass to about 4 tiles, off-centre at the back so the roof terrace stays usable. Keep the footprint and the platform value.
- **P1 · performance · effort M · gain 2.** Far LOD is too heavy: 16,576 triangles below 125-155 px, about 3.7 per covered pixel at 100 px (estimate). Mid holds 19,562.  
  *Fix:* Bake a far proxy offline: 2,500 triangles and one 512 px chart with colour and shade from the close model, in the shared far atlas.  
  *Code:* src/building-worker.js:12
- **P2 · authenticity · effort S · gain 3.** The gate is a dropped iron-barred portcullis. Persian and Central Asian city gates are typically closed with heavy double timber leaves with iron plates and studs, and the Ark upgrade itself uses timber leaves.  
  *Fix:* Model two plank leaves 0.9 tile high with three iron straps, rows of domed studs and a small wicket door, standing half open so a 0.3-tile dark passage shows. Animation is optional.
- **P2 · performance · effort S · gain 3.** The gate banner loses its blue at far size.  
  *Fix:* Pad the banner chart by 16 px or give the cloth its own larger chart in the sheet.
- **P2 · geometry · effort M · gain 3.** The inner face of the rear-left turret carries a smooth, pale vertical smear with no masonry from the parapet down to the terrace floor: a leftover of the image-to-3D bake.  
  *Fix:* Re-project or hand-paint the brick courses over that strip, about 0.25 x 0.7 tile, in the 4096 px atlas and check the other three turrets from the terrace side.  
  *In this codebase:* S assumes a plain paint-over, but only the packed KTX2 is in the repo. Unpack, paint and re-encode is M the first time (tools/unpack-texture.mjs, tools/pack-building.mjs; the encoder is not installed).
- **P2 · geometry · effort M · gain 3.** The four ribbed domes look like sheet-metal or stitched-leather caps on a pronounced round lip. The outline is a hemisphere with a thick button finial, and it is faceted against the sky close up.  
  *Fix:* Replace them with slightly pointed four-centred brick domes, 24 radial segments, on a short drum without the lip. Finish: plain brick with a small turquoise cap, or full turquoise once upgraded. Use the slim gilt finial from the Ark dome.
- **P3 · animation · effort M · gain 3.** The keep never shows its state: the wall torches are painted flames, the flag is part of the mesh and the roof terrace looks the same at peace and under siege.  
  *Fix:* Swap the solid flames for the game's fire effect on two sockets, light window glow at night, and raise a naqqareh-khaneh (drum-house) crew over the gate that plays when the town is attacked.  
  *In this codebase:* Use the cheap flame card for torches and window emissive for the glow; leave the volume to real fires.

### 15. Cathedral

A clean, crisp, well-lit model of the wrong building: a twin-towered Western Gothic front with a rose window, dressed in turquoise tile. It reads well as a trophy, but nothing on it says Eastern church, and up close it is too new, too even and too evenly tiled.

Scores: silhouette 8, geometry 7, textures 8, materials 6, authenticity 4, consistency 5, performance 4 (average 6).  
Triangles close / mid / far: 45,587 / 29,489 / 25,549 → 45,587 / 14,000 / 4,000. Textures on the GPU: 5.6 → 2.8 MB. Download: 2.05 MB.

Keep: Strong hierarchy: large crossing dome, two belfries, transepts and round apse stay readable even at play size; Bells really swing (parts bellL and bellR in render-assets.js); open belfries give depth and light; Shared civic material array keeps stone and tile sharp at close range; the 89 texels per tile in the measurements measures only the baked shade sheet, not the visible paint.

- **P1 · consistency · effort S · gain 4.** The five code-built civic buildings (cathedral, university, barracks, armoury, tannery) are lemon-cream while the rest of the city is warm tan to orange-brown. Next to hovels and sand their stone looks greenish, as if from another game.  
  *Fix:* Regrade only these three of the 59 layers and pack them again; all five buildings change at once and the keep does not. Starting values (sRGB median): blocks 235/190/139, limestone 242/211/165, flags 224/186/139. This also takes the paint out of clipping (red is at 251-253 now). The medians come from the small preview sheet; the full pack civic-colour.bin must get the same grade. Then measure again: goal is hue 31-34 on the stage.
- **P1 · authenticity · effort L · gain 4.** The west front is French or Rhenish: twin square towers, steep gable, traceried rose window, lancet stained glass and flying buttresses. No Christian building of Persia or Central Asia looked like this. There is also no cross anywhere on the visible model: every dome, gable and gate ends in the same plain brass spike.  
  *Fix:* Restyle after Holy Saviour (Vank) in New Julfa, Isfahan, in two steps. First: brass crosses of the flared Armenian type, a flat-topped brick front with three blind pointed arches, no gable and no rose window. Both belfries stay, because they make the building readable at play size. Then judge whether one tower should become a free-standing belfry.  
  *Code:* tools/civic/cathedral.py
- **P1 · silhouette · effort M · gain 4.** All domes share one round profile with a nearly flat crown, so from the side the main dome reads as a ribbed ball with a spike in it and not as a pointed Persian dome.  
  *Fix:* Leave the lower half alone. Change the last five points of ribdome() in tools/civic/kit.py so the shell rises to about 1.45 r and meets the finial at 35-40 degrees. University, barracks and armoury share it, so all four must be rebuilt.  
  *In this codebase:* One shared function, but four models must be rebuilt and packed again (bpy toolchain, not installed here): M, counted once with university 3.  
  *Code:* tools/civic/kit.py
- **P1 · performance · effort M · gain 3.** The LODs hardly reduce: 45,587 close, 29,489 mid, 25,549 far. A cathedral about 60 px wide still draws 56% of the full mesh, whereas bazaar falls to under 10%.  
  *Fix:* Build a separate far model: domes with 12 segments and no ribs, no balusters, lamps, plants or belfry interior. Target 45,587 / 14,000 / 4,000.
- **P2 · authenticity · effort S · gain 3.** The same star field covers the tower mid-storeys, gable and drum at one scale, so no surface leads the eye. The portal has its own vine pattern.  
  *Fix:* Keep the portal as it is. Replace the star field on towers and gable with plain brick plus a 0.12-tile glazed strip pattern (banna'i), and add a white-on-lapis inscription band 0.22 tile high below the main cornice.
- **P2 · materials · effort M · gain 3.** Gold seams, turquoise shingles, brass and pale stone sit in one clean, evenly lit value range, with no rain streaks, dust or grout loss. Next to the worn hovels it looks like a new toy.  
  *Fix:* Use the vertex shade or a mask layer: 0.25-tile sand bleaching at plinth and stair, vertical streaks (10-15% darker) under each tower ledge and window sill, 3-5% missing or mismatched roof tiles, and slightly darker verdigris on the seams of the main dome.
- **P2 · textures · effort M · gain 3.** Nave, transepts and apse carry small fish-scale or slate-like turquoise shingles on steep European pitches. Glazed roofs of this region are domes or low vaults; the shingle pattern is also the noisiest area from above.  
  *Fix:* Turn the nave and transept roofs into low brick barrel vaults (rise about 0.35 tile) with square-paver finish and a single glazed ridge band, or keep the pitch at 25 degrees or less with 0.12-tile plain square tiles. Keep turquoise for the domes so they stand out.
- **P2 · consistency · effort S · gain 2.** Six dark-green cypresses, two lawns and two bright cyan pools fill a one-tile forecourt: the lawn blocks read as green carpet pads with hard edges, and the pools as flat paint.  
  *Fix:* Replace the four rectangular beds by a sunken bed (0.06 tile below paving) with rose bushes and pomegranate trees, and give the two pools the game's real animated water with a 0.05-tile stone lip and an overflow channel.
- **P3 · animation · effort M · gain 3.** At night the cathedral could be the lantern of the city, but the glass is opaque painted tile.  
  *Fix:* Add an emissive mask for the windows and drum arcade (warm 2200 K), a soft coloured light pool on the paving below, and candle flicker during feast days, driven by the same event that adds the +2 popularity.

### 16. Ark Citadel

The most ambitious and most regional fortress in the game, with a real courtyard, palace and loggia. Oversized, repeating stone blocks, plain square ribs and black cut-out windows still make it look like a toy up close.

Scores: silhouette 8, geometry 6, textures 6, materials 6, authenticity 6, consistency 6, performance 4 (average 6).  
Triangles close / mid / far: 55,703 / 26,736 / 21,387 → 55,703 / 14,000 / 4,000. Textures on the GPU: 12.6 → 6.3 MB. Download: 3.08 MB.

Keep: Superb layered massing: battered corner drums, twin gate towers, ramp, courtyard garden, palace and dome all read from the play camera; Correct ideas from the region: the raised timber loggia over the gate, turquoise dome, faience bands, four-part garden with a central basin; Working wall-walk, interior stairs and a gate that also exists on the courtyard side.

- **P1 · textures · effort M · gain 5.** One coarse block pattern covers towers, palace, parapet and minarets. Blocks are about 0.25 tile wide, half the height of a man, so the citadel shrinks to a toy and the same cracks repeat round each drum. The scale was chosen on purpose to match the first keep, but the material called 'brick' is bound to the pale stone layer, so no brick is ever drawn.  
  *Fix:* In tools/citadel/build.py point 'brick' at the existing 'brick' layer and use it for palace and gate towers; lower KEEP from 11.1 to about 5 for the outer walls only. Rebuild and compare the repeat at play distance. A wear mask can follow.
- **P1 · geometry · effort M · gain 4.** Every window and arcade is filled with the same near-black, so openings read as stickers. The palace arcades do have reveals about 0.05 tile deep; the windows on the gate towers and the dome drum are truly flat.  
  *Fix:* In tools/citadel/build.py turn the arch_decal windows (lines 494 and 617) into arch_panel openings. In the palace use the existing 'screen' lattice layer in the upper row and a lighter back wall below, with warm light at night.
- **P1 · materials · effort M · gain 4.** The big tile panels are a small star pattern repeated as wallpaper. On the palace portal the panel is a thin free-standing slab with a hard cut edge; on the gate it runs behind a blank plaster bar without an inscription.  
  *Fix:* Build a true pishtaq: a 0.15-tile deep iwan niche with a pointed half-vault, a rectangular frame with one large-scale star-and-cross field, separate spandrels and a cobalt inscription band 0.08 tile high with white script across the top. Reuse the tile sheet at a scale 2 to 3 times larger.
- **P1 · performance · effort M · gain 3.** The fourth-heaviest model in the game at 55,703 triangles, after the trading domes, madrasa and goat farm, and it barely gets lighter with distance: 26,736 mid and 21,387 far, when it is about 75 px wide.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Merge the palace, courtyard plants and inner stairs into the shell and turn the merlon rings into a low strip. Target 55,703 / 14,000 / 4,000.
- **P2 · authenticity · effort M · gain 3.** The domes on the gate towers are cream cut-stone hoods made of a few giant curved slabs on a ring of classical balusters, which looks Italianate. The merlons are plain square teeth.  
  *Fix:* Use a brick lantern (guldasta) with pointed arches between brick piers and a small ribbed dome, brick courses at most 0.03 tile. Change merlons to stepped or round-headed ones with a slit. The Ark of Bukhara gate has two plain round towers with a gallery between, so keep that relation.
- **P2 · geometry · effort M · gain 3.** The long walls carry only two thin square ribs per side, like planks leaned against them, and are otherwise blank from corner to corner.  
  *Fix:* Replace each rib with a tapering half-round bastion about 0.5 tile wide that dies into the wall under the tile band, and add projecting beam ends (as on mud-brick walls in Bukhara) in two staggered rows.
- **P3 · readability · effort M · gain 3.** The courtyard, the best part of the model, is a static diorama: flat turquoise strips for water, no people and no light.  
  *Fix:* Swap the basin and four channels for the game's water material, add two or three idle courtiers or guards on fixed posts, and light the loggia and iwan at night so the lord's seat becomes the glowing centre of the city.  
  *In this codebase:* Put the planes into the shared water and basin pools of src/render-civic.js:25: no extra draw call. Light through the light field, not a PointLight: only 2 pooled lights exist (src/render-light.js:110-113).

### 17. Great Gatehouse

A lovely, very readable toy version of a castle gate with fine tile bands. It is far too small and low for its name, its colour does not match the walls it joins, and it is a sand castle more than a Khiva gate.

Scores: silhouette 7, geometry 8, textures 7, materials 7, authenticity 5, consistency 5, performance 5 (average 6.3).  
Triangles close / mid / far: 44,998 / 21,588 / 8,100 → 44,998 / 10,000 / 2,500. Textures on the GPU: 44.7 → 8.4 MB. Download: 4.96 MB.

Keep: Twin domed towers and flag give an immediate 'main gate' read at every distance; High-quality detail: faience spandrels, lattice windows, crisp corbels, 2048 px normal map; Both faces are finished and the passage is properly centred in the wall line.

- **P1 · silhouette · effort M · gain 5.** The heights are upside down. Its battlements stand only about 1.5 tiles high (2.2 including domes and finials), lower than the small gatehouse at 2.07 and barely above the 1.18-tile wall. The strongest gate looks like a miniature next to a watchtower.  
  *Fix:* Raise the towers and curtain so battlements reach 2.3 tiles and dome tips 3.3 (SPECS top: 2.2 becomes about 3.3 with the extra height built into the shafts, not stretched).
- **P1 · consistency · effort S · gain 4.** The gate is smooth pale yellow stone with fine courses; the wall that runs into it is coarse red-brown block. In shade the difference is stark, and the gate's own stub walls vanish inside the kit wall.  
  *Fix:* Use the shared fortification material, or as a quick fix grade the gate albedo about 15% darker and warmer. Remove the stub wings and bring the kit wall to the drum.  
  *In this codebase:* Per-building grade: about 15% darker and warmer.
- **P1 · readability · effort M · gain 4.** The passage is tight: about 0.38 tile clear between the half-open leaves and roughly 0.6 tile under the portcullis spikes. A man of 0.45 fits; riders, camels and siege engines pass through wood and iron.  
  *Fix:* Fold the leaves flat against the passage walls and raise the arch to 1.35 tiles clear height and 0.95 tile clear width. Mounted unit height unverified.
- **P1 · authenticity · effort L · gain 4.** The paired round towers are the right regional type. The corbel ring, square teeth and visible portcullis above them are not.  
  *Fix:* Keep both drums and the plan. Replace only the zone above the arch: plain battered tower heads, an arcaded gallery between them, a turquoise tile frieze and small turquoise domes, after the Ark of Bukhara and Khiva.
- **P2 · performance · effort M · gain 2.** 44,998 triangles close and 21,588 mid for a model about 130 px wide at play distance: the same cost as the bastion and twice the small gatehouse.  
  *Fix:* Leave lattices and corbel undersides to the normal map from the middle distance on. Target 44,998 / 10,000 / 2,500, and 25,000 close if it is rebuilt.
- **P3 · geometry · effort S · gain 3.** Close up, the lower edge is a ragged fringe of torn triangles with small crumbs beside the towers. In the game the sand hides it at normal distance.  
  *Fix:* Cut the mesh with a flat plane 0.02 tile above the present base, extend it 0.05 tile below ground and let the terrain shader blend sand over the foot.
- **P3 · animation · effort L · gain 3.** As the city's ceremonial entrance it has no life of its own.  
  *Fix:* Animated leaves and a guard relief, lanterns lit at night, and a carpet of hoof and cart tracks that builds up through the passage with traffic.

### 18. Mill

The most recognisable building at any distance, but it is a European tower mill: a Persian mill would be a vertical-axis asbad. Its turning sails also cut through its own banner.

Scores: silhouette 10, geometry 7, textures 7, materials 5, authenticity 3, consistency 7, performance 5 (average 6.3).  
Triangles close / mid / far: 25,414 / 16,458 / 9,400 → 25,414 / 8,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.35 MB.

Keep: Sails, dome and round body can be told from the bakery at 120 px without doubt; Balcony, awnings and patterned bands reward a close look from all sides; Millstone, flour sacks and wheat cart explain the job.

- **P1 · authenticity · effort L · gain 5.** Four cloth sails on a near-horizontal axis with a domed cap is the Mediterranean or Dutch type. Khorasan and Sistan used vertical-axis mills by about the 10th century at the latest; Nashtifan still has a row of them.  
  *Fix:* Build an asbad: two-storey mud-brick block 1.7 x 1.4 tiles, three tall bays 0.45 tile wide between buttress walls 1 tile high, each with a vertical shaft carrying 6 reed or board panels, and a wind slot on one side. Turning shafts keep the building easy to recognise.
- **P1 · animation · effort S · gain 4.** The turning sails pass through the front banner: 1,144 body vertices, mostly the banner between 0.7 and 1.3 tiles up, lie inside the space the sails sweep.  
  *Fix:* Drop the banner at load by its cloth tag, then hang a banner on the side wall and retest the sail sweep.
- **P1 · textures · effort S · gain 3.** The mark below the palm on the banner has turned into letter-like shapes that could be taken for real writing.  
  *Fix:* Use the one master emblem on a shared cloth banner.
- **P1 · geometry · effort M · gain 3.** No entrance is visible in any of the five views, so carts and flour have nowhere to go.  
  *Fix:* Cut an arched door 0.28 x 0.5 tile into the front base, set 0.05 tile deep, and move the millstone beside it.
- **P2 · materials · effort S · gain 3.** Dark pits and scratches from the limestone finish run over the cloth sails and the timber as well as the walls.  
  *Fix:* Finish per vertex, as for the stockpile. The moving sails are a separate mesh without cloth data, so give that part its own finish.
- **P2 · geometry · effort S · gain 2.** A bunch of ears as tall as a man grows directly from the paving at the right.  
  *Fix:* Delete, or tie into a normal sheaf 0.25 tile high leaning on the wall.
- **P2 · geometry · effort M · gain 2.** The stone steps behind are melted together, wind round the base and end at a blank wall.  
  *Fix:* Remodel as 7 separate steps rising to the balcony, 0.05 tile each, with a real opening at the top; or delete.
- **P2 · performance · effort M · gain 2.** 25,414 triangles close and still 9,400 far, much of it in balcony rails, ropes and lattice that are under a pixel wide by then.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Tower, cap and four flat sail boards; the rails become a painted strip. Target 25,414 / 8,000 / 2,000.
- **P3 · animation · effort M · gain 3.** Milling is invisible: no turning stone, no flour.  
  *Fix:* With the asbad version leave the lower bay open to show a runner stone 0.35 tile wide on the same shaft, a trembling hopper and fine flour dust.

### 19. Paved Road

**Since rebuilt.** The road is now a textured flat tile without kerbs or a separate far version (`docs/asset-fidelity.md`, "The paved road").
The entry below describes the old one. Still open: the bridge's ramp keeps its own stone, and there are no road grades.

A solid, readable stone road with real joints and good colour variety up close. It is laid on the desert like a carpet, though: dead-straight edges, identical tiles and a visible switch to plain brown slabs further off.

Scores: silhouette 6, geometry 5, textures 7, materials 7, authenticity 6, consistency 6, performance 6 (average 6.1).  
Triangles close / mid / far: 632 / 36 / 36 → 500 / 36 / 2. Textures on the GPU: 0.0 → 0.0 MB. Download: 0.0 MB.

Keep: Running-bond slabs with bevelled corners and height differences read well at play zoom; 488 + 72 triangles per tile, no texture of its own, instanced: cheap; Kerb is left out where a road meets another road, a store or a workshop, so runs join up.

- **P0 · geometry · effort S · gain 4.** The far version is one flat brown box without any joints, and it switches in while the road is still large on screen. In one straight run some tiles are paved and the next three are blank, so the road looks unfinished.  
  *Fix:* Today: pass a distance for paving and kerb only, setLod(geo, 60), as the foliage already does with 55; the near tile is only about 490 triangles. Then add the baked slab texture for the far quad and drop the distance again.  
  *In this codebase:* src/render-civic.js:39: set.setLod(surface(make[key](true)), key==='paving'||key==='kerb' ? 60 : null). About 29,000 triangles for 60 tiles, acceptable. Baked slab quad later, then lower the distance again.
- **P1 · silhouette · effort M · gain 4.** Edges are ruler-straight with no contact with the sand. Nothing drifts over the slabs and nothing wears the ground beside them, so the road floats on the desert.  
  *Fix:* Paint a band of trodden earth 0.35 tile wide on both sides through the terrain splat (the game already has a 'road' layer and foot trails). Add an alpha sand-drift decal over 10 to 25% of the outer slab row, chosen by hash, and drop 1 kerb stone in 8.
- **P1 · consistency · effort S · gain 3.** The road stone is orange-brown while bridge and aqueduct are cream-yellow. Where they meet, bridge and road look like two different games.  
  *Fix:* Meet in the middle: make the road less orange but still darker than sand, about #A58A6B, and pave the bridge ramp with the same slabs so the change happens at the bridge posts. A cream road would vanish between the two sand tones.
- **P2 · textures · effort S · gain 3.** Only one slab layout exists, turned by 0 or 180 degrees. The same dark slab returns at a fixed rhythm on long roads.  
  *Fix:* Build 4 layouts (offset joints, one with a broken slab, one with two small stones, one with a drain) and pick by hash. Add per-instance value change of +/-5%.  
  *In this codebase:* Keep one mesh; hash tint and slab height per instance in the shader, use the four rotations and mirroring.
- **P2 · authenticity · effort M · gain 3.** Large dressed slabs suit a palace court. Ordinary streets in Yazd, Bukhara or Khiva were beaten earth or brick.  
  *Fix:* Make three road grades from the same system: beaten earth edged with river stones, brick in herringbone (bricks 0.08 x 0.04 as normal map), and today's slabs near keep and landmarks.
- **P2 · geometry · effort S · gain 2.** The dark inner strip of the kerb is 0.85 long on a 1.0 tile, so along a road it becomes a dashed brown line.  
  *Fix:* Lengthen the strip to 1.0, or better turn it into a sunken gutter (jub) 0.05 wide and 0.02 deep, the usual water channel along Persian streets.
- **P2 · performance · effort S · gain 1.** 488 triangles for a paving tile: 60 tiles are 29,000 triangles for slabs that stand 0.012 tile proud.  
  *Fix:* Below about 200 px a tile use a quad with the ashlar normal.  
  *Code:* src/architecture.js:31-46
- **P3 · readability · effort M · gain 3.** Porters walk 35% faster on a connected road, but a connected and a cut-off road look the same.  
  *Fix:* Show use: polish and lighten a 0.4 tile wide track in the middle as porter traffic grows, add wheel ruts and dung on busy roads, let sand cover roads nobody uses.

### 20. Armoury

The most accomplished silhouette of the code-built set and the wrong building for the job. It is a miniature royal palace, 2.4 tiles tall on a 2x2 plot, for a store that costs 10 wood and 5 stone.

Scores: silhouette 7, geometry 7, textures 6, materials 5, authenticity 3, consistency 3, performance 5 (average 5.1).  
Triangles close / mid / far: 33,839 / 20,426 / 16,659 → 33,839 / 10,000 / 2,500. Textures on the GPU: 5.6 → 2.8 MB. Download: 1.64 MB.

Keep: Clear symmetrical front with corbelled corner turrets; reads well at play size; Weapon props are specific and correct to the goods stored: bows, crossbows, spears, sabres, leather coats; Light: 23k triangles close, 1.3 MB.

- **P1 · consistency · effort S · gain 5.** Same greenish-yellow stone and spotless surface as the barracks; next to the market and hovels it looks like an unpainted plastic kit with decals.  
  *Fix:* Shared civic regrade (see barracks), plus the baked wear mask: dust skirt to 0.2 tile, runs under turret corbels, scuffed plinth where crates are dragged.
- **P1 · authenticity · effort L · gain 4.** Nothing says strongroom. Open arcades at ground level, a gallery of lattice windows, four domes and wall-to-wall star tile are palace language. A weapons store should have thick blind walls, one iron-bound door and high slits.  
  *Fix:* Rebuild the ground floor as a blind battered wall (lean 0.05 tile over 0.65) with two rows of slits, keep one arcade bay as an issuing hatch with a counter, delete the upper gallery and its roof tiles. The Persian term is zarradkhana, an arsenal kept inside the citadel; the arsenal of the Ark of Bukhara is the right reference (check details).
- **P1 · readability · effort M · gain 4.** It is a scaled barracks: same gate, same crest, same flag tower at the back right, same dome design, same cornices. A player looking for where weapons are delivered must read props 10 px high.  
  *Fix:* Give it one unmistakable marker at 60 px: a big open-fronted rack wall 0.9 tile wide with full-size shields and spears (0.45 tile), and replace the central dome with a low vaulted roof of ribbed brick. Keep at most two corner turrets.
- **P2 · materials · effort S · gain 3.** Metal does not look like metal. The shader multiplies the authored metalness by 0.25, so brass finials, lanterns, sabres and helmets are painted yellow and grey.  
  *Fix:* Raise metalness to 0.85-1.0 for steel, iron, brass and gold layers and set roughness 0.35-0.5; check the environment reflection at noon and dusk so it does not go black. Applies to all civic buildings.  
  *In this codebase:* S: .mul(.25) to .mul(.85), and mat.envNode=glossySky() as in src/armour.js:95, otherwise metal goes black. One change for seven buildings.  
  *Code:* src/building-detail.js
- **P2 · performance · effort M · gain 3.** The far mesh keeps 16,659 of 33,839 triangles (49%).  
  *Fix:* Export a separate far part from tools/civic/armoury.py at about 3,000 triangles: props removed, turrets 6-sided, arcades as painted recesses.
- **P2 · geometry · effort S · gain 2.** Turret and minor domes have 10 sides and faceted outlines, and the gold ribs are flat painted lines rather than relief.  
  *Fix:* Use 16 sides and seg 3 on the close LOD for the three turrets (about 600 extra triangles) and swell the panels between ribs by 0.01 tile. Glazed ribs, not gilded: at the Gur-e Amir the ribs themselves are tiled.
- **P2 · authenticity · effort S · gain 2.** Coopered barrels with metal hoops hold the arrows. They are a north-European marker, and the same prop appears at the fletcher, spearmaker and blacksmith.  
  *Fix:* Swap for tall wicker quiver baskets, leather tubes and glazed khum jars; make one shared basket prop in tools/market.mjs style and reuse it.
- **P3 · readability · effort M · gain 4.** The store looks the same with 0 and 200 weapons.  
  *Fix:* Drive visible stock from state: five rack slots (bows, crossbows, spears, swords, coats) that each fill in three steps, using the cargo meshes the game already has. Remove the painted-on props to pay for them.  
  *In this codebase:* Pooled weapon props, updated on change, near only.

### 21. Siege Workshop

Chunky, characterful timber yard with an unmistakable roof flag. It is also the heaviest model of the military group, almost one single colour, and a post stands exactly where the engine has to come out.

Scores: silhouette 8, geometry 7, textures 6, materials 4, authenticity 6, consistency 6, performance 3 (average 5.7).  
Triangles close / mid / far: 47,049 / 33,027 / 22,883 → 47,000 / 10,000 / 2,500. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.52 MB.

Keep: Huge palm flag on the roof makes it the easiest building to identify from above; Oversized beams, pegs and rope lashings express heavy work; Real contents: a half-built engine, spare wheels, iron billets, hoist.

- **P1 · materials · effort S · gain 4.** The roof flag looks like enamelled sheet steel: hard white glints on flat polygons.  
  *Fix:* Cloth out of the glaze term, roughness 0.9, smooth normals on the flag, and 2-3 sag folds between rafters. Turn the palm 90 degrees to stand upright from the default camera.  
  *Code:* src/building-detail.js
- **P1 · geometry · effort M · gain 4.** The central post and its stone foot stand directly in front of the mangonel, between bench and crates. No engine could be rolled out, and the post hides the best prop.  
  *Fix:* Remove that post, carry the roof on a doubled 0.14 tile lintel with knee braces from the two corners, move the bench 0.4 tile left, and leave a clear 1.1 tile lane with wheel ruts running to the plot edge.
- **P1 · textures · effort M · gain 4.** Beams, thatch, crates, bench, floor and paving share one orange-ochre value, and oak grain runs over stone and the hanging front banner, so shapes merge at play distance.  
  *Fix:* Split into four values: roof reed pale straw (luminance up 20%), structural beams dark brown (down 25%), fresh-cut engine timber light yellow, floor grey-beige earth. Per-vertex finish IDs to stop grain on stone and flag.
- **P2 · geometry · effort S · gain 3.** The ground is a wavy cookie-cut slab with a visible dark edge. It overhangs and seems to hover, and its yellow does not match the sand.  
  *Fix:* Bevel the outer 0.15 tile down to ground level and fade it to the terrain colour, or drop the slab and use the footprint dirt mask in src/render-ground.js that already darkens the soil.
- **P2 · materials · effort S · gain 3.** The front hanging banner was never tagged as cloth: it carries oak growth rings and will hang rigid while the roof flag and the rear banner move.  
  *Fix:* Add the banner to _SWAY (kind 1, ramp from the rail). swayRegions only runs when the GLB has no _SWAY, so patch the channel in the GLB or merge the two.
- **P2 · performance · effort M · gain 3.** 47.0k close and still 22.9k in the far LOD, five times the observatory's 4.2k for a smaller building.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Roof as two slabs, no rope or loose tools, wheels as 8-sided discs. Target 47,000 / 10,000 / 2,500.
- **P2 · textures · effort M · gain 3.** Only 301 texels/tile: painted detail blurs once the camera is nearer than about 8 tiles (1080p x1.5).  
  *Fix:* Repack: twice the area for top and front, a quarter for the underside.  
  *Code:* src/render.js:241
- **P2 · materials · effort S · gain 2.** Iron tyres, billets and bench tools are flat grey paint.  
  *Fix:* Hammered metal finish, metalness 0.85, roughness 0.55, rust 15% in the recesses, bright wear on the tread.
- **P3 · readability · effort L · gain 5.** The yard always shows the same small engine whatever is ordered.  
  *Fix:* Build the ordered engine in the lane in 3-4 stages from the existing engine meshes, driven by training progress, then roll it out. It is the single most memorable thing this building could do.  
  *In this codebase:* Reusing the engine pools makes this cheap to draw; stages need cut engine meshes. L holds.

### 22. Tower

Handsome sculpted stonework on a completely European building: a square stone tower with a shingled hip roof belongs in the Alps or in a generic fantasy kit, not on the Silk Road. It has no way in.

Scores: silhouette 6, geometry 6, textures 7, materials 5, authenticity 2, consistency 4, performance 8 (average 5.4).  
Triangles close / mid / far: 15,918 / 8,344 / 4,708 → 15,918 / 8,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.21 MB.

Keep: Strong battered plinth and visible taper give it weight; The shaded fighting platform under a roof is easy to read from the play camera; Sensible budget: 15.9k / 8.3k / 4.7k triangles and a 4096 px atlas with a normal map.

- **P1 · authenticity · effort L · gain 5.** The whole type is wrong for the region: square rubble-ashlar shaft, box corbels, chunky square merlons and a steep split-shingle hip roof on knee-braced posts. Steep timber roofs need rain and forest, and desert towers have flat earth roofs.  
  *Fix:* Rebuild as a tapering half-round or octagonal mud-brick tower: 1.7 tiles at the foot, 1.35 at the deck, mud plaster over a brick plinth, round-topped merlons with slits. Replace the roof by a flat ayvan canopy of four slim poplar columns, a beam grid and reed matting with a 0.05-tile mud layer, keeping the see-through roof split. References: Itchan Kala wall towers, Arg-e Bam gate towers.
- **P1 · geometry · effort M · gain 4.** There is no door at the foot and no opening at wall-walk height. The two arched holes are about 0.25 tile high, half a man. Troops arriving along a wall walk into solid masonry.  
  *Fix:* Add a timber door 0.55 x 0.28 tile at ground level on the town side, and an arched opening with its sill at y = 0.9 to 1.04 on each side where a wall connects (hide unused ones with a brick-blocked variant).
- **P1 · consistency · effort L · gain 4.** Block scale jumps between neighbours. Tower plinth stones are about 0.35 tile wide and pale grey-gold, the wall next to it uses blocks of about 0.1 tile in darker brown, and the bastion is finer again. The three pieces do not look built by one mason.  
  *Fix:* Agree one masonry standard for the whole fortification set: stone plinth course 0.12 tile, brick course 0.03 tile, one shared albedo ramp. Re-texture tower, wall, gatehouse and stairs from the same tiling material.
- **P2 · textures · effort S · gain 3.** On the right-hand face the two loopholes are ghosted: a smeared vertical stain with a half-formed arch instead of an opening, while front and back have real recesses.  
  *Fix:* Cut two real slits of 0.06 x 0.28 tile with a 0.05-tile reveal on both side faces and repaint the brick courses around them.
- **P2 · materials · effort S · gain 3.** The fighting deck is a flat slate-grey plane without planks, brick or wear, and it is the surface archers stand on. It also turns cold blue-grey against the warm stone.  
  *Fix:* Lay square brick paving (0.08 tile units) or beaten earth in the wall's hue, with a hatch and ladder head, two water jars and arrow bundles along the parapet.  
  *In this codebase:* S part: warm the slate with the per-building grade. New paving belongs to the rebuild.
- **P2 · geometry · effort S · gain 3.** The banner is stiff, its castle emblem has melted into something like broken letters, and an ochre sliver sits behind its right edge as if the cloth were doubled.  
  *Fix:* Replace it with the shared cloth banner (master emblem, moves in the wind) and delete the stray backing.
- **P3 · animation · effort M · gain 3.** The roof hides the garrison from the usual high camera and turns transparent only on hover.  
  *Fix:* With a lower canopy covering just the rear half of the deck, archers stay visible at all times. Add a night brazier on the open half that doubles as an 'occupied' sign.  
  *Code:* src/render.js

### 23. Quarry

The strongest storytelling of the group: rock face, crane, treadwheel and cut blocks. The rock mass behind is a boxed-in brick wall and the crane does not work as a machine.

Scores: silhouette 8, geometry 6, textures 6, materials 5, authenticity 6, consistency 7, performance 5 (average 6.1).  
Triangles close / mid / far: 35,084 / 21,661 / 12,755 → 35,084 / 9,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.01 MB.

Keep: Diagonal crane against a stepped rock face gives an unmistakable outline; Clear work flow: face, hoist, dressing bench, tied blocks; Treadwheel already turns when the quarry is staffed.

- **P1 · geometry · effort M · gain 4.** The rear and left sides are sheer and squared off like a wall of loaves, so the 'natural outcrop' ends on a straight cut and does not join the terrain.  
  *Fix:* Break the footprint edge: extend 3-5 irregular ledges by 0.05-0.15 tile, step the height down to 0.2 tile at two corners and skirt with scree. Keep squared cuts only on the worked inner face.
- **P1 · textures · effort M · gain 4.** Brick-like joint lines are painted over boulders and rear rock, so natural stone reads as masonry.  
  *Fix:* Repaint with horizontal sandstone bedding and vertical cracks. Show rows of wedge holes (0.02 tile wide every 0.06) on worked faces, the actual trace of ancient quarrying.
- **P1 · animation · effort M · gain 4.** The wheel turns while the hoist rope, sheave and hanging block stay still, so the crane is visibly disconnected.  
  *Fix:* Split block with sling as a second part moving 0.35 tile up and down in step with the wheel; reverse the wheel at each end and stretch a simple rope mesh between sheave and hook.
- **P2 · materials · effort S · gain 3.** Timber grain runs over the hoisted block and the stone on the dressing table, in a building whose whole subject is stone.  
  *Fix:* Quick step: move the quarry from the wood to the stone set; most of its area is rock. The full fix is a finish per vertex, with oak on crane, wheel and stall.
- **P2 · geometry · effort S · gain 3.** A round bulb-like plant with a hanging root floats beside the top boulder and touches nothing.  
  *Fix:* Delete it, or replace with a camel-thorn tuft (0.12 tile) seated in a crack.
- **P2 · consistency · effort S · gain 3.** The pit's yellow-brown stone differs from the pinkish layered outcrops the quarry must stand on.  
  *Fix:* Sample the terrain rock colour (reuse the 'rock' prop texture) for the uncut mass; keep fresh cut faces 15-20 percent lighter.
- **P2 · performance · effort M · gain 2.** 35,084 triangles close, 12,755 far, most of them in small rubble and block cracks.  
  *Fix:* Move the block cracks into the normal map and draw the rubble as instances. Target 35,084 / 9,000 / 2,000.
- **P3 · readability · effort L · gain 3.** A quarry looks the same on day one and after years of cutting.  
  *Fix:* Three worked-out states: extra terraces cut into the face and a larger block stock as output grows, swapped behind a dust puff.

### 24. Royal Stables

Excellent layout and real architecture, the closest thing here to a bridge between the two families. But it is the darkest building in the set, coarse up close, and its big brown shingled barn roof belongs in Europe.

Scores: silhouette 7, geometry 8, textures 4, materials 4, authenticity 5, consistency 5, performance 5 (average 5.4).  
Triangles close / mid / far: 34,362 / 18,710 / 15,738 → 34,362 / 10,000 / 2,500. Textures on the GPU: 44.7 → 8.4 MB. Download: 4.79 MB.

Keep: Plan is believable: tiled gate, walled court, stalls with half-doors, hay loft, trough, stair, farrier's awning; Stepped merlons are the right regional form and should be the model for barracks and armoury; Almost no texture stretching (0.03%).

- **P1 · textures · effort S · gain 4.** Far too dark. The court is a brown hole and stone is grey-brown, so in the evening-warm game light you cannot see the horses, trough or hay the building is about.  
  *Fix:* Lift the albedo by about 25% in the mid-tones (gamma 0.8), more on the court floor and roof; remove baked shadow under the loft and leave shading to the ambient bake.  
  *In this codebase:* Per-building grade with gamma 0.8. The baked shadow under the loft needs the repaint.
- **P1 · authenticity · effort M · gain 4.** A 2.6 tile long pitched roof of brown wooden shingles dominates the view. Timber is scarce here and shingles are a wet, forested-country roof.  
  *Fix:* Keep the long raised shed outline, because it separates the stables from the barracks at distance. Change it to reed or mud on poplar beams with a shallow pitch and lower it 0.25 tile. A run of five low brick vaults, one per stall, would also work.
- **P1 · textures · effort L · gain 4.** The hero gate is low resolution: dotted, stair-stepped spirals and blurred star bands on a 268 texel per tile sheet, next to neighbours with 450-750 or repeating tiles near 3400 px per tile.  
  *Fix:* Swap the gate, bands and window spandrels to the shared civic layers (vine, chain, field) by tile coordinates; the model is clean hard-surface geometry so this is a UV job. It frees the painted sheet for wood, hay and horses.  
  *In this codebase:* L, not M: civic layers need a _tile UV set, so every wall needs new tile coordinates and a new shade bake, as tools/citadel/keep_dress.py does for the keep.
- **P2 · materials · effort S · gain 3.** The turquoise domes look like crumpled foil: broad facets with a patchy cloud texture, no ribs or tile joints on the four small ones.  
  *Fix:* Use the civic dome() with dome_plain at 16-20 sides and seg 3; roughness 0.24; ribs in relief on the large one as now.
- **P2 · readability · effort M · gain 3.** Only two dark horse busts can be seen and no camel, though half the roster is camel knights.  
  *Fix:* Add a camel kneeling by the trough and one light grey horse. Use the existing mount meshes at low LOD, idle head movement.
- **P2 · performance · effort M · gain 3.** The far mesh keeps 15,738 of 34,362 triangles, much of it in interior props that the dark court hides.  
  *Fix:* Far part at about 4,000 triangles: no hay, saddles, railings or jars; six small domes 8-sided.
- **P2 · materials · effort S · gain 2.** The striped awning flashes white-violet as if glazed, from the same blue-means-ceramic rule.  
  *Fix:* Exclude cloth from the glaze term (one-line change shared with spearmaker and siegeworks).  
  *Code:* src/building-detail.js
- **P2 · geometry · effort S · gain 2.** The kerb projects 0.1-0.15 tile as a thin broken lip only along the front and ends in raw stubs left and right.  
  *Fix:* Continue the kerb round all four sides inside the 2.94 fit, or stop it at the towers with a proper return stone.
- **P3 · animation · effort L · gain 4.** The court could be a living stage.  
  *Fix:* While training, lead the actual unit round the court once before it leaves through the gate; open the gate leaves, kick up dust. Tail flicks and head bobs in the stalls otherwise.

### 25. Woodcutter

A charming and instantly legible workshop from the front; the back is an unfinished pair of blank blocks with a palm growing out of a wall in mid-air.

Scores: silhouette 8, geometry 5, textures 5, materials 6, authenticity 6, consistency 8, performance 4 (average 6).  
Triangles close / mid / far: 38,892 / 26,258 / 16,704 → 38,892 / 9,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.41 MB.

Keep: Saw-horse, stump with axe and log stack explain the trade without a label; Pale plaster front and dark timber give good value contrast in the street view; Palm-frond lean-to breaks the box outline.

- **P1 · geometry · effort S · gain 4.** A palm crown sprouts from the upper rear corner of the house about a tile above the ground, with no trunk, pot or soil.  
  *Fix:* Delete it, or stand it in a glazed pot (0.14 tile wide) on the roof terrace. If a tree is wanted, run a real trunk (0.07 tile thick) down to the paving.  
  *In this codebase:* Trim box at load plus a small cap.
- **P1 · geometry · effort M · gain 4.** The rear of the shed is two plain stepped slabs that support nothing and stop short of the roof, leaving the lean-to open behind.  
  *Fix:* Rebuild as one rubble or mud-brick wall 0.08 tile thick up to the rear beam, with a small vent hole grid and a stack of split palm trunks leaning on it.
- **P1 · textures · effort M · gain 3.** The back wall of the house carries long horizontal smears and one large dark plank-like panel instead of masonry.  
  *Fix:* Do the reprojection after the finish change, or the new plaster will get wood grain again.
- **P2 · textures · effort S · gain 3.** The banner's fortress mark under the palm has broken into jumbled orange and blue fragments.  
  *Fix:* Use one master emblem for the whole city (the tea garden's is the cleanest drawing) as a flat quad on a shared cloth banner.  
  *In this codebase:* One pooled banner mesh for all buildings (InstancedMesh, wind in the shader), or repaint inside the present UVs.
- **P2 · materials · effort S · gain 3.** Wood-grain relief crosses the pale plaster around the door and window.  
  *Fix:* Give every vertex a finish number (first pass by script from colour, surface direction and cloth tag, then corrected by hand), and let surface() in building-detail.js choose wood, stone, clay, cloth or metal from it. Shared job for 36 buildings.
- **P2 · authenticity · effort M · gain 3.** The log on the saw-horse and the stacked rounds look like pale pine with bark flakes, though the worker fells date palms.  
  *Fix:* Model palm trunks: diamond pattern of old leaf bases, fibrous rope-like bark, cut ends with dark vascular dots and no growth rings. docs/asset-fidelity.md describes this end texture for the palisade already, so reuse it.
- **P2 · performance · effort M · gain 3.** 38,892 triangles close and still 16,704 far, for an object about 60 px wide in the far view.  
  *Fix:* Rebuild the frond roof as 6-8 bent cards per layer with the palm grove's leaf material; use closed, opaque roofs from the middle distance on. Target 38,892 / 9,000 / 2,000.
- **P3 · animation · effort S · gain 3.** The saw is stuck still in the log although it is the best place to show the building at work.  
  *Fix:* Split the saw as a sliding part (0.08 tile stroke, about 0.8 strokes a second, only while staffed) with a small sawdust puff.

### 26. Market

Full of life and colour and instantly a market. It is also the most untidy mesh here: torn awnings, broken arches and pieces of beam that end in the air, because one generation pass tried to do too much.

Scores: silhouette 8, geometry 4, textures 6, materials 6, authenticity 6, consistency 6, performance 4 (average 5.7).  
Triangles close / mid / far: 47,537 / 38,741 / 31,471 → 47,537 / 12,000 / 2,500. Textures on the GPU: 39.1 → 7.7 MB. Download: 4.3 MB.

Keep: The red and white awnings are a strong landmark in the street view; Rugs, lanterns, ewers and baskets are varied and the right goods; New rug and jar art is sharp at close range; Lower saturation than most neighbours (S 0.52) lets the goods carry the colour.

- **P1 · geometry · effort M · gain 4.** The front red awning collapses into jagged strips: it folds over a beam stub, tears into points and passes through the arch, with a notch bitten out of the arch stone.  
  *Fix:* Delete both red awnings and rebuild as clean cloth: 0.75 x 0.5 tile, 8 x 5 quads, 0.05 sag, 0.06 scalloped edge, tied to two posts; tag them for sway. Fill the arch notch.
- **P1 · geometry · effort L · gain 4.** The body is not a building: the side wall ends in a wavy ragged edge, roof beams bridge nothing, and from behind the arch is a film set front with a crumpled red cloth.  
  *Fix:* Choose a clear type: a small open bazaar crossing (charsu). Four pointed arches 0.6 wide under one brick dome 1.0 wide, with four stalls leaning on the piers. It ties to the Trading Domes as their little sister.
- **P1 · performance · effort M · gain 4.** 47,537 triangles close and 31,471 far, more than a whole bathhouse at full detail (27,548) while shown under 125 px.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Goods become three painted clumps; the awnings carry the look. Target 47,537 / 12,000 / 2,500.
- **P2 · textures · effort S · gain 3.** Awnings are pure red-white and strong blue-white, cleaner and colder than every other cloth in the city.  
  *Fix:* Grade white to #D9C8A6, red to madder #9A3B2A, blue to indigo #33486E. Fade the top side by 15% and stain the fold lines.
- **P2 · consistency · effort S · gain 2.** The palm crest is painted on in flat mustard with a break in the tile arc and a crack through the leaf. The hovel and well show the same crest embroidered on cloth.  
  *Fix:* Use the one master emblem, here as a cut-tile roundel 0.3 wide from the shared inlay sheet. Repair the blue arch stones as nine even pieces.
- **P2 · geometry · effort S · gain 2.** The plinth is stepped with a floating corner slab at the back and a notch at the front, so it does not fill its plot and leaves odd gaps along a road.  
  *Fix:* Rebuild the base as one paved square 1.96 x 1.96, 0.06 high, with the same kerb stones as hovel and chapel.
- **P3 · readability · effort M · gain 4.** The player trades here, but the stall never shows what is bought or sold.  
  *Fix:* Leave 6 empty anchor points on the counters and fill them with the cargo models of the last goods traded. Add a pair of scales that tips and a haggling merchant during a deal.  
  *Code:* docs/asset-fidelity.md

### 27. Trading Domes

Technically the best-built monument: crisp brick, real cloth, clear trade goods, working four-way passage. But the plan is a single giant dome with four corner turrets, closer to a tomb than to Bukhara's sprawling clusters of market domes.

Scores: silhouette 6, geometry 8, textures 8, materials 7, authenticity 5, consistency 8, performance 5 (average 6.7).  
Triangles close / mid / far: 88,896 / 33,768 / 8,566 → 88,896 / 14,000 / 4,000. Textures on the GPU: 0.0 → 0.0 MB. Download: 1.89 MB.

Keep: Best close-up quality of the group: 839 texels per tile, 2048 normal map, individually modelled dome bricks; Open crossing with lit through-passages reads as a bazaar; awnings, spices, bolts of cloth and jars tell the trade story; Good LOD ladder: 88,896 to 33,768 to 8,566 triangles.

- **P1 · authenticity · effort L · gain 5.** The mass is one hemisphere 3.3 tiles wide over a square block with four equal turret domes. Bukhara's toqis (Zargaron, Telpak Furushon, Sarrofon) are low clusters: a main dome with projecting ribs or a facetted drum, surrounded by many small unequal domes over a street crossing.  
  *Fix:* Reduce the main dome to about 2.5 tiles and raise it on a 16-sided drum with ribs; around it place 12-16 flat small domes in two irregular rings, each with an opening or lantern. Keep the four street mouths. Cheaper version: keep the main dome, add the ribs and replace each corner turret by two or three small domes of different size.  
  *Code:* tools/bazaar.mjs
- **P1 · geometry · effort S · gain 3.** The glazed belts that should mark the building are sunk into the stone. On the main drum irregular scallops of limestone cover half of the tile pattern; round the four turrets only thin blue slivers remain.  
  *Fix:* Move both belts 0.012 tile outside the collar over their whole height (main 1.70 to 1.67, turret .572 to .566), or cut the collar back behind them, and bake again.  
  *Code:* tools/bazaar.mjs
- **P2 · materials · effort S · gain 4.** The mosaic floor patches in the passages flash to near white when the light comes from behind: the back view shows the entire patch burnt out, while the adjoining stone is normal.  
  *Fix:* Raise the roughness of the mosaic floor from glazed to worn (0.55-0.65) for upward-facing surfaces, reduce specular intensity to 0.3, and break it up with a dust mask (roughness 0.8 in the joints and in the walking line). Check with low sun in the game.
- **P2 · consistency · effort S · gain 3.** At play size the monument is one dark brown mass and only the awnings catch the eye. It stands out from the sand by value, but nothing marks its rank.  
  *Fix:* Don't lighten the dome. Free the existing turquoise belt round the drum, now half buried in stone, raise it to 0.18 tile and add glazed bricks along the ribs. Don't cover the dome with blue tile: the real ones are brick.
- **P2 · performance · effort S · gain 3.** At far the striped awning breaks into a checkerboard and the brick dome becomes a smooth orange ball: Lambert material without the finish texture.  
  *Fix:* Average each awning to 4 long stripes along the slope; give the dome 6 tone bands in _paint.  
  *Code:* src/render-workshop.js:76
- **P2 · geometry · effort M · gain 3.** The dome bricks are about 0.166 tile long, or some 60 cm at the scale of the 0.45-tile human. The dome looks smaller than it is, and the courses look like roof slates.  
  *Fix:* Move brick relief to the normal map with 0.075 x 0.022-tile bricks, and keep geometry only for eight ribs and every sixth raised course. This also saves an estimated 15-20k triangles.  
  *Code:* tools/bazaar.mjs
- **P2 · authenticity · effort M · gain 3.** The entrance faces are framed by dense lapis and turquoise mosaic with red tulips. The toqis were working market buildings with bare brick and at most a few glazed accents, so the bazaar competes with the religious monuments.  
  *Fix:* Replace the full mosaic by brick in herringbone and hazarbaf relief, with a thin turquoise outline round the arch and one small sign panel per street mouth naming the trade: jewellers, hatters, money changers.
- **P2 · textures · effort S · gain 2.** The wall blocks of the turrets and lower corners use a coarse quarry-face stone with deep fractures. It looks like natural cliff next to the precise brick domes.  
  *Fix:* Swap to the shared brick finish with 0.022-tile courses, keep the stone for the 0.25-tile plinth only.
- **P2 · textures · effort S · gain 2.** The same dark, flower-shaped stain is stamped again and again on the pale limestone caps and also on single dome bricks. Once seen, the repeat is hard to ignore.  
  *Fix:* Take the single large stain out of the limestone source, keep only fine pores, and add dirt once per building from a low-frequency mask.
- **P2 · performance · effort M · gain 2.** 88,896 triangles close is the highest count of any building, much of it in single dome bricks with four bevels each.  
  *Fix:* Move bricks and joints into the normal map, without touching stalls and goods. Target 88,896 / 14,000 / 4,000, and about 60,000 close after that.
- **P2 · performance · effort M · gain 1.** No own textures, but the workshop set loads with the faience pair: 4096 px RGBA8 (89.5 MB) and a 2048 relief (22.4 MB).  
  *Fix:* KTX2 for both: about 17 MB. Helps bazaar, madrasa, bridge, rugs and lamps at once.  
  *Code:* src/render-workshop.js:50-93, src/render.js:2204-2206
- **P3 · animation · effort L · gain 4.** A trade monument without visible trade: the crossing is empty and dark inside.  
  *Fix:* Add dusty light shafts below the lantern (two or three soft additive cards), a porter with a loaded donkey crossing once a minute, and let the stall goods change with the player's real stockpile. When the seasonal caravan buys, show camels at one arm.

### 28. Fletcher

A lovely front with the warmest storytelling in the set, and a back wall that looks corrupted. Rotate the camera and the spell breaks.

Scores: silhouette 7, geometry 7, textures 5, materials 4, authenticity 6, consistency 7, performance 5 (average 5.9).  
Triangles close / mid / far: 40,341 / 27,543 / 18,269 → 40,300 / 10,000 / 2,500. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.59 MB.

Keep: Bows on the wall, half-made bow on the bench, feather basket and arrow bundles explain the trade at once; Rounded, chipped stone and rope lashings match the hovel and market; hue and saturation (28 deg, 0.60) sit in the town palette; Striped awning and banner give clear colour anchors at play size.

- **P0 · textures · effort M · gain 5.** The rear wall is corrupted across its full width: a net of thin yellow veins over mauve-brown, ending dead at the pale corner stones. It is hidden in the default view and shows as soon as the player turns the camera. It is hidden in the starting view and shows as soon as the camera is turned.  
  *Fix:* Put one flat cover panel with the sandstone finish over the three mauve fields and keep the two legible tile bands (costs one draw). Clean alternative: repaint those charts and rebuild the compressed texture.
- **P2 · materials · effort M · gain 4.** One wood grain covers the whole building. The shader picks a single finish per building type and the fletcher is listed as oak, so stone, rug, baskets and plaster carry growth rings up close. (The awning is tagged as cloth and is right.)  
  *Fix:* Store a finish ID per vertex (sandstone, oak, linen, leather, hammered metal, wicker all exist in the shared library) and select on it like the workshop meshes do. First pass can be automatic from albedo hue and normal, then corrected by hand. Fixes seven other buildings in the same list.  
  *In this codebase:* Per-vertex finish ID, one tool for all painted buildings.  
  *Code:* src/building-detail.js
- **P2 · textures · effort S · gain 3.** The cream stripes of the awning are painted with brown stone-crack lines, so the cloth looks like marble.  
  *Fix:* Repaint pale stripes as flat cream with a soft weave, faded 15% along the ridge, one stitched patch and a dirt gradient at the hem.
- **P2 · geometry · effort M · gain 3.** The bows are thick rustic sticks, five near-identical S-shapes with no string, tips or grip wrapping. This is the building's hero prop.  
  *Fix:* Model one strung and one unstrung composite recurve (0.35 tile, rigid outer tips, waisted grip, horn belly, sinew back) and one crossbow, since the building makes both. Instance them with small rotations. Central Asian composite bows curl right round when unstrung, a striking shape.
- **P2 · authenticity · effort S · gain 2.** Two coopered barrels with riveted iron hoops hold the arrows, a north-European prop.  
  *Fix:* Replace with a tall reed basket and a glazed jar, or upright leather quivers on a stand.
- **P2 · performance · effort M · gain 2.** 40.3k triangles close and still 18.3k in the far LOD, for a building that is then about 60 px wide: roughly 5 triangles for every pixel it covers.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Drop rope wraps, lattice twigs and shaft bundles and let the paint carry them. Target 40,300 / 10,000 / 2,500.
- **P3 · readability · effort M · gain 3.** Bows and crossbows are switchable output, but the shop never shows which.  
  *Fix:* Swap the bench piece and the wall row between bow and crossbow meshes with the chosen product, and let finished ones accumulate up to the batch size.

### 29. Round Bastion

The best-modelled defence piece at close range, with crisp tile bands, a good door and a lovely turret. The machicolated crown and checkerboard deck still turn it into an artillery tower from a western castle set.

Scores: silhouette 7, geometry 8, textures 7, materials 7, authenticity 5, consistency 6, performance 5 (average 6.4).  
Triangles close / mid / far: 44,999 / 21,599 / 8,100 → 44,999 / 10,000 / 2,500. Textures on the GPU: 44.7 → 8.4 MB. Download: 5.14 MB.

Keep: Excellent sculpted relief supported by a 2048 px normal map; measured UV quality is among the best (0.04% stretched); Generous open deck for nine archers and the trebuchet; Navy and gold band, iron-bound leaves and lattice windows tie it to the barracks and the Ark.

- **P1 · textures · effort S · gain 4.** The deck is a random dark and light checkerboard that swims in perspective and is the largest surface visible from the play camera. It pulls the eye away from archers standing on it.  
  *Fix:* Repaint as square baked-brick paving in rings around the trebuchet position, contrast below 12%, dusty sand drifts along the parapet and a worn path from the turret door.
- **P1 · authenticity · effort M · gain 4.** A full ring of deep box machicolations under square merlons is foreign to a Transoxanian or Khorasan tower, which rises as a plain battered drum to a thin parapet with slits. Machicolation as such did exist further west in the Islamic world.  
  *Fix:* Remove the ring. Continue the drum with a 4-degree batter to a parapet 0.28 tile high with round-topped merlons and paired slits, and spend the saved triangles on a recessed-brick band. If one box stays, put it over the door. References: corner towers of the Ark of Bukhara and the Herat citadel.
- **P1 · performance · effort M · gain 3.** 44,999 triangles close and 21,599 at mid, about three times the square tower. A city with six bastions spends 270,000 triangles on them at close range.  
  *Fix:* Thin out the merlon tops, the undersides of the corbels and the lattice; the normal map already carries the block edges. Target 44,999 / 10,000 / 2,500, and 25,000 close if it is rebuilt.
- **P2 · geometry · effort S · gain 3.** A tumbleweed is baked into the mesh and sticks out of the right-hand base. It repeats identically on every bastion, never moves, and widens the bounds to 2.9 against 2.67 deep, so the fit shrinks the drum by several percent.  
  *Fix:* Delete it from the GLB, refit so the drum itself measures 2.85 tiles, and recheck the platform height and wall reach constants in render.js.  
  *In this codebase:* Use a trim box with a small cap, then recheck fit and platform.
- **P2 · geometry · effort M · gain 3.** The doorway is cut straight through the flared base, leaving two knife-edged wedges and a missing bite in the outline from above.  
  *Fix:* Build a shallow projecting porch 0.9 tile wide with vertical cheeks and a pointed arch in a rectangular frame, standing flush with the foot of the flare.
- **P2 · materials · effort S · gain 2.** The damp and dirt gradient at the foot is near-black brown in square patches, block by block, so the base looks burnt or pixelated.  
  *Fix:* Blend a continuous noise-based dirt mask over the lower 0.35 tile, at most 25% darker, with a paler salt line at its top edge as seen on real mud brick.
- **P3 · readability · effort M · gain 3.** A bastion reads the same empty or fully armed, and its wall connection is just a wall poking into the drum.  
  *Fix:* Add an arched passage portal at wall-walk height, attached on connection, and rows of shields and quivers along the parapet that fill up with the garrison.

### 30. Palisade

Clean, cheap and properly modular, but it is a northern log stockade in a land without logs, stands as tall as the stone wall and repeats a rope-bound bundle every tile.

Scores: silhouette 5, geometry 5, textures 6, materials 6, authenticity 2, consistency 4, performance 9 (average 5.3).  
Triangles close / mid / far: 3,222 / 528 / 186 → 3,222 / 528 / 186. Textures on the GPU: 0.0 → 0.0 MB. Download: 0.0 MB.

Keep: Runs, corners and ends join in every direction without gaps; Good LOD chain (3,222 / 528 / 186 triangles for the core part); Highest texel density of the set, with readable bark and cut points.

- **P1 · consistency · effort S · gain 4.** Above ground it stands 1.20 tiles high, level with the 1.18-tile stone wall, although it is the weak and cheap option (220 against 700 hit points).  
  *Fix:* Lower it to 0.85 to 0.95 tile, a little under twice a man's height, and vary post heights by up to 0.1.  
  *In this codebase:* src/render.js:837-838: the y scale of palCore.put and palArm.put from 1 to .74 (1.27 to 0.94 tile).
- **P1 · authenticity · effort M · gain 4.** Thick straight conifer-like trunks sharpened like pencils, stacked shoulder to shoulder, imply forest. Timber was precious in the desert; quick works were brushwood, reed, palm trunks and earth.  
  *Fix:* Build a field work: a 0.35-tile earth and gravel bank, split palm trunks (reuse the palm-bark finish) or poplar poles every 0.25 tile, woven tamarisk or saxaul hurdles between them and thorn brush on the outer face.
- **P1 · silhouette · effort M · gain 4.** Every tile centre carries the same four-post bundle with rope rings, thicker and higher than the run between, so a long fence beats like a picket pattern and shows the build grid.  
  *Fix:* Use the core only at corners, ends and every fourth tile; on straight runs place a plain in-line post. Add three arm variants with different lean (up to 4 degrees) and one missing post.
- **P2 · materials · effort S · gain 3.** The wood is one saturated red-brown at the same value on every post, with a ruler-straight dark band at the foot. Dry desert timber bleaches to silver-grey.  
  *Fix:* Desaturate by about 35%, tint each post between grey-tan and brown by instance colour, and replace the band with a noisy dirt gradient 0.05 to 0.2 tile high.
- **P2 · geometry · effort S · gain 2.** The rope X's are straight sticks laid on the rail, not wrapped around post and rail, and where an arm meets the core the rope ring is cut and leaves loose fragments.  
  *Fix:* Model each lashing as a square lashing with three turns that go behind the post, and hide the core ring when an arm is attached on that side.
- **P3 · readability · effort M · gain 3.** Damage and fire leave no trace that fits the material (current look when damaged is unverified).  
  *Fix:* Add a damaged variant with snapped posts and a charred one with glowing ends, and leave a low row of stumps when it is destroyed.

### 31. Cistern

A smart idea with four wind-catchers round a water tank and good live water. The execution is a box model: razor edges, stone pits on tiles, and a cold palette that stands out from every neighbour.

Scores: silhouette 8, geometry 5, textures 4, materials 4, authenticity 5, consistency 4, performance 8 (average 5.4).  
Triangles close / mid / far: 5,472 / 930 / 930 → 5,472 / 1,800 / 600. Textures on the GPU: 0.0 → 0.0 MB. Download: 0.0 MB.

Keep: Four badgirs round a square of blue are recognised from any height; Water level follows the store and jets change their arc; Entire model is 5,472 triangles with a lighter far version and no download; Eight-point star on the tank floor is a good local motif.

- **P1 · geometry · effort L · gain 4.** It looks unfinished next to generated or hand-dressed neighbours: every element is an unbevelled box, the seven arches are flat boards with a second box in front, and the merlons on the towers are loose cubes.  
  *Fix:* Rebuild with real recessed four-centred arches 0.04 deep, bevels of 0.01, brick courses on the towers, and vents as open slots with a dark core. Target 9,000 close and 2,000 far.
- **P1 · authenticity · effort L · gain 4.** It mixes two buildings. Wind-catchers cool a covered chamber, but here they stand on the solid corners of an open pool and serve nothing. An open pool alone is authentic: Bukhara's hauz, such as Lyab-i Hauz.  
  *Fix:* Choose one. Cheap: a hauz, with the four towers removed and the rim turned into three stone steps 0.08 high, so the water level stays visible. Large: a domed ab-anbar with wind-catchers, after the six-badgir one in Yazd.
- **P2 · materials · effort S · gain 5.** Pits and cracks of limestone run across glazed bands, tank floor and star. The tile looks like dirty paint and has no joints.  
  *Fix:* Same shader edit as for the aqueduct: no limestone layer where the colour is glazed, use the faience finish with joints. Draw band and star with the shared inlay sheet.  
  *Code:* src/building-detail.js
- **P2 · consistency · effort S · gain 4.** White-cream, brick orange, navy, turquoise and gold all meet in hard-edged stripes, with no dust or transition. In the street view it is the only object that looks clean and vector-drawn.  
  *Fix:* Limit to two stone tones within 10% value, one tile colour in the bands, gold only on the spout. Add foot dust and drip stains below the rim through the shelter mask.
- **P2 · readability · effort S · gain 3.** The nearest tower stands in front of the tank at the default camera angle and hides the fountain and part of the water level.  
  *Fix:* Lower the towers on the front side to 0.5 tile above the rim or use two tall towers at the back only (1.6 tiles) and two low piers in front.
- **P2 · authenticity · effort M · gain 3.** Nobody can reach the water: the rim is about 0.79 tile high, nearly twice a person, and there is no stair, tap or trough on any side.  
  *Fix:* Add a tap niche 0.3 wide with a stone trough on the front, and a stair 0.3 wide up to the rim along one side (12 steps of 0.065).
- **P2 · geometry · effort S · gain 2.** At each inner corner a stub of the tower base sticks out below the rim into the basin, with a gap beside it.  
  *Fix:* Lengthen the side walls to 1.55 and set the tower base back by 0.03, or add a clean diagonal corner piece 0.12 wide.
- **P2 · performance · effort S · gain 2.** The jump from 5,472 to about 930 triangles removes the whole blind arcade on the walls.  
  *Fix:* Add a mid with the arches as flat dark quads: 1,800.  
  *Code:* src/architecture.js:140-158
- **P3 · animation · effort M · gain 3.** Drawing water is not shown: the store empties by numbers and a slightly lower surface.  
  *Fix:* Add water marks on the wall at 25, 50 and 75 per cent, carriers who fill jars at the tap, green algae and mud when nearly empty, and swallows over a full tank at dusk.

### 32. University

The most delightful civic model of the group: books, carpet, armillary sphere and a proper tiled portal tell the story at once. It loses authority on the bare back and roof, the box-shaped portal and a telescope that is centuries too early.

Scores: silhouette 8, geometry 7, textures 8, materials 6, authenticity 6, consistency 5, performance 4 (average 6.3).  
Triangles close / mid / far: 33,658 / 23,251 / 18,976 → 33,658 / 10,000 / 3,000. Textures on the GPU: 5.6 → 2.8 MB. Download: 1.74 MB.

Keep: Asymmetric composition of portal, round library tower and roof terrace is recognisable from every angle and at play size; Turning armillary sphere; desks and carpet with books give human scale and purpose; Star domes in lapis separate it instantly from the turquoise civic domes.

- **P1 · geometry · effort M · gain 4.** The portal is a solid box about 1.1 tiles wide and 0.65 deep that rises about one storey above the wings. Its rear and flank are blank block walls and its top a bare paved slab: from the back it looks like a storage crate on the roof.  
  *Fix:* Make it a real pishtaq: a screen 0.35 tile deep with a stepped rear, two buttress ribs of 0.15 tile, and a brick half-dome (the back of the iwan vault) dropping to the roof behind. Finish the top with a 0.2-tile inscription band and a pointed-merlon crest on all four sides.  
  *Code:* tools/civic/university.py
- **P1 · authenticity · effort S · gain 3.** A brass telescope on a tripod stands at the front corner of the roof. The telescope dates from 1608 and is out of place beside an armillary sphere in a medieval Persian city.  
  *Fix:* Replace it with a 0.55-tile mural quadrant or an equatorial ring of brass on a stone base, plus an astrolabe hanging from a wooden stand. The existing table can carry a celestial globe and an open star table (zij).  
  *Code:* tools/civic/university.py
- **P1 · performance · effort M · gain 3.** 33,658 triangles close, 23,251 mid and 18,976 far: far keeps 56% of the mesh. The model covers about 60 px in the far view.  
  *Fix:* Build a separate far model: closed tower with painted bays, 12-segment domes, no balusters, desks, lamps or books. Target 33,658 / 10,000 / 3,000.
- **P2 · silhouette · effort M · gain 3.** Tower and hall domes use the shared round profile with the nearly flat crown. On the narrow lantern storey the top heavy ball exceeds the drum and makes the tower look like a salt cellar.  
  *Fix:* Only take over the new crown from kit.py; leave diameter and drum height alone and look again.  
  *In this codebase:* Part of the shared dome job for the cathedral; do both together.
- **P2 · authenticity · effort M · gain 3.** The library stores its books in open street arches: twelve bays of flat painted shelves face sun and sand, without shutters or glass, and the shelves sit almost flush in the arch.  
  *Fix:* Recess the shelves 0.12 tile behind a turned-wood or plaster lattice (panjara), leave three bays with open shutters where the books can be seen, and darken the reveals. Keep the clear book motif at the carpet and door.
- **P2 · geometry · effort M · gain 3.** The portal vault has alternating turquoise and white cells, but only as a thin fringe of four tiers; behind it the half-dome stays dark and flat, and the outline is a round tunnel arch.  
  *Fix:* Extend the muqarnas to the crown: six tiers, cells 0.10-0.14 tile, each tier corbelled about 0.06 tile, with the last tier ending in a small sun rosette. Bake the shade between tiers.
- **P2 · consistency · effort S · gain 2.** Star-patterned stained glass panels alternate with wooden screens on tower, back and flank. They look like church windows and are the same images as on the cathedral.  
  *Fix:* Swap the pictures for plaster grilles with small round coloured panes (shamsa pattern) in honey, green and cobalt, about 30% glass and 70% plaster. Keep figure-like glass to the cathedral.  
  *In this codebase:* Use a new layer: barracks, armoury and cathedral share the present glass layer.
- **P3 · animation · effort L · gain 3.** The outdoor class is empty: desks, books and carpet are ready, but no one learns.  
  *Fix:* Reuse a villager model for a teacher and four seated students during work hours; add a pointer gesture and turning pages. When a research completes, let the armillary sphere spin faster for 5 seconds with a brass glint.

### 33. Tea Garden

Clean modelling and a crisp banner, but it shows a wine press dripping blue paint, and one flat brown covers stone, mud, baskets and timber.

Scores: silhouette 6, geometry 6, textures 5, materials 4, authenticity 3, consistency 5, performance 6 (average 5).  
Triangles close / mid / far: 39,942 / 21,736 / 11,480 → 39,942 / 9,000 / 2,000. Textures on the GPU: 22.4 → 2.8 MB. Download: 3.36 MB.

Keep: Bright leaf baskets give an instant colour cue in the far view; Banner emblem is the only undamaged one in this group: use it as the master; Calm large shapes, easy to read.

- **P1 · authenticity · effort M · gain 5.** A screw press with a hooped tub and spout is fruit-press gear, never used for leaf tea, and it fills a bowl with saturated blue liquid.  
  *Fix:* Replace with tea work: a clay hearth with a wide shallow roasting pan (0.35 tile), two rolling mats and a stack of pressed cakes. A thin steam wisp above the pan would tell the story.
- **P1 · materials · effort M · gain 4.** Walls, paving, roof floor, jars, baskets and beams share one brown with almost no change in brightness.  
  *Fix:* Whitewash or pale lime-plaster the upper walls (about 25 percent lighter), darken the timber, cool the paving, and keep fired clay redder.
- **P2 · textures · effort S · gain 3.** No normal map ships with this model, the only one of the twelve without it, so its large stone joints are painted only; relief comes just from the generic projected sandstone grain.  
  *Fix:* Do it together with the repaint, and bake at 1024 like the other scanned buildings, not 2048. With no separate source mesh, derive it from the new height detail.  
  *In this codebase:* Derive it from the albedo if wanted, at 1024 px and as KTX2.
- **P2 · materials · effort S · gain 3.** Blue is far more saturated (near ultramarine) than the weathered indigo used by the other buildings.  
  *Fix:* Shift to the shared indigo with slight fading, make the jar opening dark, and limit glaze to dome, vase and bowl through the finish ID, because the shader also makes this blue banner shine like tile.
- **P2 · geometry · effort M · gain 3.** The rear wall sags inwards in a melted hollow with rounded corners, under a brick pattern that bends with it.  
  *Fix:* Flatten to a true plane with a slight batter (2-3 degrees), add a buttress and one lattice window 0.18 tile wide.
- **P2 · silhouette · effort M · gain 3.** A small tiled dome on a box looks like a shrine and suggests worship, not tea.  
  *Fix:* Swap it for a low square wind-catcher or a rack of leaf trays on the roof under a reed screen.
- **P2 · performance · effort M · gain 2.** No normal map and simple forms, yet 39,942 triangles close and 11,480 far.  
  *Fix:* Leaves as cards, flat walls as large faces. Target 39,942 / 9,000 / 2,000.
- **P3 · authenticity · effort S · gain 2.** Tea growing in a medieval Persian desert is a fantasy; Iranian cultivation began around 1900 in humid Lahijan.  
  *Fix:* Keep the mechanic and give it plausible props: Chinese-style ceramic jars, brick-tea bales and a reed shade over the bushes to suggest an experimental Silk Road garden.

### 34. Garden

The strongest concept of the 13: a true charbagh with four channels and an eight-point star pool, readable from any height. The orange stone, plastic leaves and dead water keep it one step below excellent.

Scores: silhouette 9, geometry 7, textures 6, materials 4, authenticity 8, consistency 5, performance 5 (average 6.3).  
Triangles close / mid / far: 25,984 / 25,984 / 18,838 → 25,984 / 9,000 / 2,000. Textures on the GPU: 22.4 → 2.8 MB. Download: 1.22 MB.

Keep: Correct fourfold plan with crossing water channels and a central khatam-star basin; The plan is still clear at 60 px in the far panel; Four cypresses, roses and lattice walls are all right for a Persian garden; Low walls let the player see units behind it.

- **P1 · materials · effort M · gain 5.** Water is painted into the texture: channels, basin, jets and falls are frozen and matt. The cistern next door has animated water, so the garden looks broken beside it.  
  *Fix:* Cut the basin floor and four channels to separate planes at the same height, 0.02 tile below the rims, and use the civic basin and water materials with flow running outward. Delete the modelled jets and place one 'jet' instance scaled to 0.12 tile.  
  *In this codebase:* S-M: register the garden in src/render-civic.js; trim the modelled jets. Repair of the painted jets comes free.
- **P1 · consistency · effort S · gain 4.** The stone is far more orange than its neighbours. Its wall pixels have the highest saturation of any peaceful building.  
  *Fix:* Regrade the stone only (hue 15 to 55 degrees): saturation x0.75 and value x1.05 to start, then adjust until the rendered wall measures hue 30-34 and saturation 0.44-0.52, the city's stone colour. Leave plants and tile alone. Remove the baked brown rim shadows at the same time.  
  *In this codebase:* Per-building grade with ceramic() as the tile mask and a green mask for plants.
- **P2 · textures · effort M · gain 3.** Tile panels and pots are smeared: the corner plinth tiles and the blue mosaic under the pergola are unreadable blots, and there is no normal map.  
  *Fix:* Replace tile areas with the shared faience inlay sheet (as used on bridge and market) on new flat quads: basin sides, 4 plinths, pergola spandrels. Bake a 1024 normal map for the stone.  
  *In this codebase:* Convert the pair to KTX2 first; one pool for all inlay panels.
- **P2 · geometry · effort M · gain 3.** Cypresses are solid cones with large painted scales, like pine cones or artichokes, and the trunk is missing: they balance on a point in the pot.  
  *Fix:* Swap in the game's own foliage system: 0.16 wide x 0.75 high columnar cypress from 40 to 60 alpha cards round a dark core, with 0.05 tile of trunk and light sway. Vary the height by +/-10%.
- **P2 · performance · effort M · gain 3.** The middle mesh is identical to the close one (25,984) and far still has 18,838, so distance saves almost nothing.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Roses become one card cluster per bed and hedge tops flat strips. Target 25,984 / 9,000 / 2,000.
- **P2 · authenticity · effort M · gain 3.** The pergola arch, stone park bench and rose trellis are late European garden furniture.  
  *Fix:* Replace with a small open pavilion (kushk): platform 0.7 x 0.45, four slim wooden columns 0.6 high, flat roof with deep eaves and a carpet; reference Fin garden at Kashan for the layout.
- **P3 · readability · effort L · gain 3.** Up to five gardens count and a dungeon cancels one, but all look alike and none links to its neighbour.  
  *Fix:* Let adjacent gardens merge: drop the wall on the shared side, join the water channels, and vary planting by hash (roses, pomegranate, irises). It makes placing gardens together a pleasure.
- **P3 · geometry · effort S · gain 2.** The channel fills the only gap in the front wall and stops dead behind its kerb. Nobody can walk in there, and the water has no outlet.  
  *Fix:* Let the channel run under a 0.2 tile stone slab as threshold, and end it in a small drain hole or a 0.15 tile basin outside the wall.
- **P3 · geometry · effort S · gain 2.** Rose heads are about 0.1 tile wide, wider than the head of a 0.45 tile person.  
  *Fix:* Halve the heads to 0.045 tile and use three times as many as cards, together with the distance models.

### 35. Irrigation Canal

In the game the canal is good: it is painted into the ground, with wet edges, moving light and soft joins. It lacks everything people would build: banks, sluices and plants. The separate model used for previews is far below standard.

Scores: silhouette 6, geometry 5, textures 7, materials 6, authenticity 5, consistency 7, performance 9 (average 6.4).  
Triangles close / mid / far: 76 / 76 / 76 → 400 / 120 / 20. Textures on the GPU: 0.0 → 0.0 MB. Download: 0.0 MB.

Keep: Uses the lake's own water, so canal and oasis join without a seam; Mud band and dark fringe give a believable wet edge; No mesh per tile: very cheap; Dug state is shown step by step with stakes and deepening mud.

- **P1 · silhouette · effort M · gain 5.** The canal has no depth. The water lies level with the sand and the shore wobbles in and out, so a man-made channel looks like a natural puddle or stream.  
  *Fix:* Keep the water plane where it is and raise instanced mud-brick banks 0.07 tile high beside it, so the water reads as lower. Truly lowered water would vanish under the flat ground; a terrain cut is a large job.
- **P1 · materials · effort S · gain 4.** Bright white smears lie on the water at tile centres, some a full half tile long, like sticking plaster. They have hard edges and do not follow the light pattern beneath.  
  *Fix:* Remove the glint term or cut it to 0.06, break it with the water normal map and scale it by daylight. Show flow with 4 to 6 thin foam lines that move along the channel instead.  
  *In this codebase:* src/render.js:1025: glint.mul(0.25) to glint.mul(0.06).
- **P2 · readability · effort S · gain 4.** Banks stay bare sand and mud even where the canal should turn the desert green, while the lake has reeds a few tiles away.  
  *Fix:* Scatter small reeds, grass tufts and mint along wet canals by month since filling: 0 to 5 per tile, from the existing shore plants. It shows the benefit before the soil changes.
- **P2 · geometry · effort S · gain 3.** The stand-alone model is a cyan slab on two brown boards with flickering, overlapping end faces. If it is shown in build menus or while placing, it sells the canal short.  
  *Fix:* Replace the preview model with one tile of the real thing: sloped mud banks, the game's own water and two reed tufts. Pull the overlapping end faces 0.002 apart. It is also the icon of the whole waterworks group.
- **P2 · textures · effort S · gain 3.** The light net on the canal is brighter and coarser than on the deep lake beside it, and equally strong everywhere. It reads as pool water, not as silty irrigation water.  
  *Fix:* For canal tiles add silt: tint #6F8F7E, depth 0.15, light net x0.4, and slightly murkier with distance from the source.
- **P2 · authenticity · effort M · gain 3.** There is no sluice, dividing weir or stone lining, the elements that make a Persian water network look managed.  
  *Fix:* At each junction place a stone divider with 2 to 3 notches and a wooden sluice board 0.3 wide. Line canals in stone when a road or building touches them.
- **P3 · authenticity · effort L · gain 4.** Digging leads only to open ditches. The best known water work of Iran, the qanat, is missing.  
  *Fix:* Late upgrade: underground canal that costs more gold and labour, shown as a chain of crater-like spoil rings 0.5 wide every second tile, immune to enemies filling it in, opening into a stone-lined pool.
- **P3 · performance · effort S · gain 1.** canal.js (0.51 MB, 4,000 triangles, normal map) ships but is in neither SPECS nor PROP_SPECS.  
  *Fix:* Use it as the close LOD or delete it.  
  *Code:* src/render-assets.js:85-163

### 36. Blacksmith

The best generated 2x2: one idea, clear props, great palm-frond roof. It is let down by the two things a smithy lives on, fire and steel, neither of which works as a material.

Scores: silhouette 8, geometry 8, textures 6, materials 3, authenticity 7, consistency 8, performance 5 (average 6.4).  
Triangles close / mid / far: 37,407 / 24,169 / 13,831 → 37,407 / 10,000 / 2,500. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.39 MB.

Keep: Reads instantly: hearth, anvil on a stump, sword rack, tub, chimney smoke; Palm-frond roof is regional, irregular and lit beautifully from above; Finished on all four sides; colour sits exactly with the hovel and market (hue 27).

- **P1 · materials · effort M · gain 5.** The fire is flat paint on the back of the hearth, dull orange with a green core, and never flickers. The roof also hides the hearth completely from the default view.  
  *Fix:* Paint the hearth soot-black, add 6-8 coal lumps with an emissive map (deep red to orange) and reuse the flame from src/render-fire.js at 0.15 tile, pulsing with the bellows. Trim the front frond row by about 0.3 tile, or send sparks and glow out of the chimney, so it can be seen in play.  
  *In this codebase:* Emissive coal quad plus flame card; the smithy already glows in the light field (src/irradiance.js: glow 59).
- **P1 · materials · effort M · gain 4.** The five blades are matt white with visible wood grain running across them, and the anvil has growth rings. Steel is the product of this building.  
  *Fix:* Per-vertex finish IDs: hammered metal on blades, anvil, tongs, hoops. Blade metalness 0.95, roughness 0.3, base colour about 0.55 grey with a darker fuller line; anvil face polished, body dark and rough 0.6.  
  *Code:* src/building-detail.js
- **P2 · authenticity · effort S · gain 3.** The bellows point the wrong way: their collared, tapering ends and rods stick out into the yard and no pipe enters the fire.  
  *Fix:* Turn both by 180 degrees, sink an iron or clay nozzle (tuyere) 0.05 tile into the hearth side at coal height, and put a lever pole at the yard end that rocks them alternately.
- **P2 · textures · effort S · gain 3.** Floor and stone also carry the oak grain, so the packed-earth floor looks like plywood.  
  *Fix:* Sandstone or soil finish on the floor charts; add black scale and ash in a 0.3 tile ring round the anvil and a soot fan above the hearth arch.
- **P2 · authenticity · effort S · gain 2.** Blades are generic fantasy: three straight swords with ring pommels and two short falchions.  
  *Fix:* Use one long, gently curved sabre with a small cross-guard and one straight double-edged sword, matching the swordsman's weapon in src/forge.js, so the shop visibly makes what soldiers carry.
- **P2 · geometry · effort S · gain 2.** The rear is a plain slab with a loose timber glued on at mid height that ends in nothing, and a half post that turns from wood to stone half-way.  
  *Fix:* Delete the stub timber, run the left post full height in wood, and add a soot-stained flue breast 0.35 tile wide up to the chimney so the rear also says forge.
- **P2 · performance · effort M · gain 2.** 37.4k close, 13.8k far; the frond roof alone gives a jagged, shimmering edge at far zoom.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. One slab roof with six ragged teeth per side and painted fronds. Target 37,407 / 10,000 / 2,500.
- **P3 · animation · effort M · gain 4.** The smith should be the heartbeat of the town at night.  
  *Fix:* Tie glow, flame height, sparks and the anvil sound to the actual hammer blow and to whether he has iron; cold dark hearth when idle. This doubles as a status signal without UI.

### 37. Stairs

Attractive, softly worn stonework in good proportion to the wall, spoiled by a pale yellow colour, giant blocks and a pasted-on ring of sand that say it came from a different kit.

Scores: silhouette 6, geometry 6, textures 7, materials 6, authenticity 6, consistency 3, performance 6 (average 5.7).  
Triangles close / mid / far: 5,256 / 5,256 / 5,256 → 5,256 / 3,300 / 1,100. Textures on the GPU: 28.0 → 4.2 MB. Download: 2.75 MB.

Keep: Worn steps with real thickness and shadow; the direction of climb is clear from every angle; The code stretches the flight so that it always meets the wall; Very high texel density (1,595 per tile) and a normal map.

- **P1 · consistency · effort S · gain 4.** Colour and scale do not match the wall it leans against: yellow-ochre smooth blocks up to 0.25 tile wide against red-brown blocks of about 0.1 tile. It looks like a prop placed in front of the wall.  
  *Fix:* Retexture from the same masonry as the wall (same albedo ramp and course height). As a stop-gap, multiply the albedo by about (0.86, 0.80, 0.78) and add the wall's dark stain mask.  
  *In this codebase:* Do the multiply as a per-building grade; retexture together with the wall.
- **P1 · geometry · effort S · gain 4.** A jagged skirt of sand-coloured flakes is modelled around the foot. In game it stays lighter than the ground and outlines the stairs like a sticker.  
  *Fix:* Delete the skirt and sink the base 0.04 tile. Let the terrain blend handle the drift.
- **P2 · consistency · effort S · gain 3.** A soft dark contact patch lies in front of the lowest step, apart from the object, so the stairs seem to float. placeStairs moves the mesh towards the wall, but the ground paint uses the untouched tile centre.  
  *Fix:* In paint, use mesh.position and mesh.scale rather than b.x + b.w/2 for the base outline.  
  *In this codebase:* For stairs use mesh.position.x*samples and mesh.position.z*samples, and multiply the outline by mesh.scale.x. Check that the paint runs after placeStairs.
- **P2 · geometry · effort S · gain 3.** The landing ends lower than the wall-walk (about 0.87 against 1.035) and stops at the corbels, so soldiers need a last step of a third of their height into the wall face.  
  *Fix:* Add one more step and a 0.2-tile landing slab that bridges over the corbels at y = 1.03, with matching kerb on the wall tile.
- **P2 · authenticity · effort M · gain 3.** A free-standing flight with one sloping balustrade and capped newel posts is a garden or villa stair. Town walls in Khiva and Bam have solid mud-brick ramps or stairs built along the inner face.  
  *Fix:* Add an alternative along-the-wall layout: 0.4 tile wide, solid below, mud-plastered with timber-edged treads and no newels. Use it when the neighbouring tiles beside the stairs are free.
- **P2 · performance · effort S · gain 2.** No mid or far LOD (0 and 0): 5,256 triangles at any distance.  
  *Fix:* Two reductions that keep the step edges. Target 5,256 / 3,300 / 1,100; 1,400 and 300 once the stairs are remodelled.
- **P2 · textures · effort S · gain 1.** 1595 texels/tile on a 1-tile object: a full 4096 sheet and a 2.75 MB download.  
  *Fix:* Re-encode at 2048: still 797 texels/tile for a quarter of the memory.
- **P3 · readability · effort S · gain 2.** Troops use the stairs constantly but nothing around them tells of it.  
  *Fix:* Randomly dress the dead corner beneath or beside the flight: water jar, spear rack, sack or sleeping guard, chosen by a position hash.

### 38. Bastion Trebuchet

Technically the best object in this group: credible joinery, real materials and moving parts at a consistent standard. The weaknesses are its placement among the bastion's fixed flag and turret and a few anachronisms.

Scores: silhouette 8, geometry 8, textures 8, materials 8, authenticity 6, consistency 6, performance 7 (average 7.3).  
Triangles close / mid / far: 14,372 / 3,604 / 1,612 → 14,372 / 3,604 / 1,600. Textures on the GPU: 0.0 → 0.0 MB. Download: 0.0 MB.

Keep: Frame, axle, counterweight box, sling and windlasses all make mechanical sense; Separate finishes for wood, iron, hemp and brass with believable rust and edge wear; Crewed and animated, with ammunition and release in step with the simulation.

- **P1 · geometry · effort M · gain 4.** The engine turns on a deck with a fixed flagpole 0.71 tile from the centre and a turret from about 0.70, while its base corners swing at 0.84. The flag cloth hangs right across the middle, so frame, arm and flag must pass through one another at many aim angles.  
  *Fix:* First hide the bastion's flag when b.treb is set; that removes the most frequent clash. Then move the turret, or scale the engine from 0.95 to 0.78 so its corners stay inside 0.70.  
  *In this codebase:* Add a third index variant there, chosen when b.treb is set. No new geometry, no extra draw. M holds.
- **P1 · readability · effort M · gain 4.** From the play camera the engine sinks into the deck: brown timber on a brown checkerboard, with only the top third above the merlons. The most expensive bastion upgrade changes little in the silhouette.  
  *Fix:* Stand it on a round timber turntable 0.12 tile high and 1.5 tiles wide in pale planks, calm the deck texture, and lengthen the throwing arm by about 25% in the rest pose so that it points above the parapet.
- **P2 · authenticity · effort S · gain 3.** The windlasses are ship's helm wheels with turned handles, which are early modern.  
  *Fix:* Replace with plain spoked drums: four to six crossing hand bars 0.02 tile thick through the axle, as in medieval manuscripts on siege engines.
- **P2 · consistency · effort S · gain 3.** The banner uses a third version of the palm emblem (lotus-like fan with a broken base line) in a lighter blue than the bastion's navy banners directly beneath it.  
  *Fix:* Use the one master emblem and one dye value for every building and engine, with this banner's fine woven border as the template.
- **P2 · authenticity · effort M · gain 3.** The machine is a western counterweight trebuchet, but nothing marks it as a manjaniq, although counterweight engines are described by al-Tarsusi in the late 12th century and Persian engineers built them for the Mongols.  
  *Fix:* Lash the joints with rawhide and rope instead of 20-odd iron straps, use a hide-covered counterweight box, and paint one band of geometric ornament on the uprights.
- **P2 · materials · effort S · gain 2.** Beams alternate abruptly between red-brown and pale tan with coarse streaked grain, and small white sparkles appear on strap edges.  
  *Fix:* Narrow the value range between the two wood finishes by about half, add end-to-end grey weathering and clamp specular on normal-map edges (roughness floor 0.35 for iron).
- **P2 · performance · effort M · gain 1.** The joinery pair is uncompressed, 89.5 MB, and loads when any engine reaches LOD0.  
  *Fix:* KTX2 arrays: about 17 MB.  
  *Code:* src/render-joinery.js:13-20, src/render-engines.js:65
- **P3 · animation · effort M · gain 3.** Ammunition appears from nowhere.  
  *Fix:* Add a stack of nine stones and two naphtha pots at the rim that shrinks and refills with fire rate, plus a small crane or basket hoist on the parapet.
- **P3 · materials · effort S · gain 2.** No contact shade is stamped under the engine on a tower deck (inferred from code, unverified in play).  
  *Fix:* A soft dark disc in the deck shade under the frame.  
  *Code:* src/render-ground.js

### 39. Iron Mine

Excellent colour separation and the cleanest texturing of the set, but the battlement, carpet and palm on top make no sense and rails with a mine tub are out of period.

Scores: silhouette 9, geometry 7, textures 8, materials 6, authenticity 4, consistency 6, performance 6 (average 6.6).  
Triangles close / mid / far: 25,847 / 15,866 / 7,439 → 25,847 / 9,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.17 MB.

Keep: Red rock against yellow sand identifies it at 60 px in the far view; Timber portal, dark tunnel and ore cart read at once; Crisp rock strata with little smearing, even on the back.

- **P1 · authenticity · effort M · gain 4.** A tiny crenellated wall with a carpet and a palm sits on the rock: defences about 0.25 tile high, useless and out of scale.  
  *Fix:* Remove the wall and carpet. Put a hand windlass (two forked posts, 0.35 tile drum, rope, leather bucket) over a ventilation shaft with a small spoil ring: true to pre-modern Iranian mining and qanat shafts.
- **P1 · authenticity · effort M · gain 3.** Flanged-style cart on two parallel rails with sleepers looks like a 19th century mine. Rail guides are known in European mines only from about the 16th century (check), not in medieval Persia.  
  *Fix:* Swap the rails for a worn double plank run without metal and turn the cart into a wooden sledge or a two-wheeled barrow with solid wheels, or use a porter's skid with leather ore baskets. The slide motion can stay.
- **P2 · readability · effort S · gain 3.** The banner hangs in front of the right post and hides about a third of the tunnel mouth.  
  *Fix:* Move it to a pole on the left of the forecourt or halve its width; give the opening back its dark shape.
- **P2 · consistency · effort S · gain 3.** The rich orange-red rock has no match in the grey-brown ore field around it.  
  *Fix:* Tint the ore deposit terrain and its scattered stones towards the same haematite red in a 1.5 tile radius, and take about 15 percent saturation off the mound.
- **P2 · geometry · effort M · gain 3.** The mound rises straight from the paving at the back and right, so it looks like rock standing on a tray.  
  *Fix:* Remove the kerb at the sides and back; run scree and two red ledges 0.1 tile beyond the footprint edge and blend the lowest 0.08 tile with sand by vertex alpha.
- **P2 · materials · effort M · gain 3.** The whole mine uses one limestone finish, so the same dark pits cover red rock, pit timber and the banner, and the ore has no metallic glint.  
  *Fix:* Use the per-vertex finish ID: rock on the mound, oak on timber, linen on cloth, and on the ore a rock finish with roughness about 0.45.
- **P2 · materials · effort S · gain 2.** The palm's fronds are thick yellow-olive slabs that look moulded in plastic.  
  *Fix:* If any plant remains, use the game's own palm frond cards and greens; better a dry camel-thorn shrub.
- **P2 · performance · effort M · gain 2.** Far LOD is too heavy: 7,439 triangles below 125-155 px, about 1.7 per covered pixel at 100 px (estimate). Mid holds 15,866.  
  *Fix:* Bake a far proxy offline: 2,500 triangles and one 512 px chart with colour and shade from the close model, in the shared far atlas.  
  *Code:* src/building-worker.js:12
- **P3 · animation · effort M · gain 3.** Only the cart moves; the tunnel is a black hole at night.  
  *Fix:* Add a flickering oil lamp 0.3 tile inside with a light cone on the rock, and a turning windlass on top while staffed.

### 40. Hovel

The best-textured small building in the set and the right idea for Yazd or Khiva, but a town is made of twenty of these and every one is the same house with the same ladder, rug and pot. The repetition, not the model, is what players will see.

Scores: silhouette 7, geometry 8, textures 8, materials 7, authenticity 7, consistency 8, performance 4 (average 7).  
Triangles close / mid / far: 33,882 / 24,571 / 16,893 → 33,882 / 9,000 / 1,800. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.44 MB.

Keep: Door is about 0.47 tile high against a 0.45 tile person: scale is right; Lime plaster over a mud-brick plinth, with uneven wall edges, reads as hand-built; Lived-in roof terrace with a shade cloth makes it readable from above; Back is finished: windows, tile band, oriel window and bougainvillea.

- **P1 · consistency · effort M · gain 5.** There is one hovel mesh for the whole city. Three neighbours show the same awning, ladder, draped cloth and plant in the same places, so a housing quarter reads as copy and paste.  
  *Fix:* First step: one mesh with a part mask (awning, banner, roof canopy, ladder) switched by position hash, plus a small hashed tint. No new textures, draw calls or LODs. Later, if wanted, real variants that share one atlas; separate ones cost about 28 MB of GPU memory each.  
  *Code:* src/render-assets.js
- **P1 · performance · effort M · gain 3.** The far LOD keeps 16,893 of 33,882 triangles and is used when the house is under 125 px. This is the most repeated building in the game: 30 hovels far away cost about 507,000 triangles per colour pass, before shadows.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Canopy as two quads, ladder and rug painted in; keep the outline of parapet, canopy and awning. This is the most repeated building, so do it first. Target 33,882 / 9,000 / 1,800.
- **P2 · materials · effort S · gain 3.** A mud and plaster house gets the cut-sandstone micro surface over everything, including timber, rug and jars, because the detail layer has one finish per building.  
  *Fix:* In src/building-detail.js move the hovel from the stone set to adobe (one word) and look at it close up before keeping it.  
  *Code:* src/building-detail.js
- **P2 · authenticity · effort S · gain 3.** Glazed blue and gold tile band, gilded royal banner and blue-striped awning sit on the poorest house. Glazed tile was costly and went on mosques, tombs and palaces; here it takes away the visual ladder from hovel to keep.  
  *Fix:* Keep the banner. Turn the glazed band into plain raised brick, and give the glazed one back at high wealth through the existing fittings() dressing.  
  *In this codebase:* Hide the banner by the same part mask; tone the tile band with a grade in the glaze mask.
- **P2 · silhouette · effort M · gain 3.** The roof has a cloth but no roof form that says Persia: no dome, no wind-catcher, no roof bulge. At play size the outline could be a house from any dry country.  
  *Fix:* Add mud-rounded corners on the parapet and one landmark per variant (small dome or badgir), at least 0.3 tile above the parapet so it survives at 60 px.
- **P2 · geometry · effort S · gain 2.** The ladder stands in front of a ground-floor window and cuts the tile band, and it rests against the parapet with no gap to step through.  
  *Fix:* Move the ladder 0.35 tile to the right end or to the side wall and lower the parapet by 0.12 tile for 0.25 tile where it lands. Or replace it with a mud stair 0.22 wide along the side wall.
- **P3 · animation · effort M · gain 3.** Houses do not show who lives there or what hour it is.  
  *Fix:* Link props to state: washing on the roof line by day, a lit lattice window and hearth glow at night, bedding rolled out on the roof in summer (a real habit in Yazd), empty hovel with shut door and no props.

### 41. Bathhouse

Twin plaster domes with star openings make the function clear from the air, exactly how a hammam should read. The ground floor lets it down: an open tunnel with a Moorish arch and barn beams.

Scores: silhouette 8, geometry 7, textures 7, materials 6, authenticity 5, consistency 8, performance 5 (average 6.6).  
Triangles close / mid / far: 27,548 / 18,588 / 12,110 → 27,548 / 8,000 / 1,500. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.25 MB.

Keep: Star-pierced double dome is the right and unique roof signature; Pale plaster over brick with worn patches is very convincing; Steam rises from the domes in the game; Wall colour sits in the middle of the city palette and suits its neighbours.

- **P1 · materials · effort S · gain 4.** The dome lights are black star holes. Real ones hold thick glass bull's-eyes, which would catch sun by day and glow at night. Holes also contradict a steam bath.  
  *Fix:* Fill the stars with convex glass discs (0.07 wide, 12 sides) in pale green, roughness 0.15, warm emissive after dusk. Add 8 smaller ones in a ring round each dome.
- **P1 · authenticity · effort M · gain 3.** The large horseshoe arch is from the Maghreb and Andalusia. In Persia and Transoxiana the arch is four-centred and pointed.  
  *Fix:* Reshape both to a four-centred arch, 0.45 wide and 0.62 high, in a flat frame with a turquoise tile border 0.05 wide. Sink the entrance by two steps: hammams were often dug in to keep heat.
- **P2 · geometry · effort M · gain 4.** Front and back doors line up, so you look straight through the building and see daylight. The inside is a bare passage. A hammam is closed and dark, with a bent entrance to keep heat and privacy.  
  *Fix:* Put one dark cross wall 0.25 tile behind the front arch, with a curtain and a lantern. The back door can then stay as the stoke entrance, with ash and a wood pile.
- **P2 · silhouette · effort S · gain 3.** Roped logs run round the parapet and stop in mid-wall; nothing rests on them. They come from a frontier fort and hide the clean plaster edge.  
  *Fix:* Remove all perimeter logs. Put a sloped plaster coping 0.05 high on the parapet and 4 clay rain spouts 0.12 long.
- **P2 · geometry · effort S · gain 3.** The front edge of the plinth is not parallel to the front wall: the paving is a narrow strip on the left and about twice as deep on the right. On a square grid this leaves a wedge gap to a road or neighbour.  
  *Fix:* Cut the plinth square to the 1.96 plot and keep a constant depth of 0.4 tile in front of the wall.
- **P2 · geometry · effort M · gain 3.** Domes sit low behind the parapet: from the street the smaller one half disappears, and with only two there is no hierarchy.  
  *Fix:* Raise the main dome by 0.15 tile on an octagonal drum and add a third and fourth small dome (0.35 wide) over the corners. Clustered domes are the best known image of the Bukhara and Kashan baths.
- **P2 · performance · effort S · gain 2.** Close-up quality is fine but the far mesh still has 12,110 triangles for two half-spheres and a box.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. The star holes in the domes become paint. Target 27,548 / 8,000 / 1,500.
- **P3 · animation · effort M · gain 3.** The bath costs upkeep every month, but there is no sign of whether it is running or who visits.  
  *Fix:* Drive steam strength and dome glow by time of day, dry red cloths (long) on a roof line that move in the wind, and have bathers leave with a towel. No steam when gold runs out.

### 42. Dungeon

Instantly understood as a prison, and the cage and pit grate tell the story well. But it is a soft, toy-like European keep in strong orange with the weakest texture of the town group.

Scores: silhouette 8, geometry 6, textures 5, materials 5, authenticity 5, consistency 4, performance 6 (average 5.6).  
Triangles close / mid / far: 25,962 / 14,702 / 6,890 → 25,962 / 10,000 / 2,500. Textures on the GPU: 5.6 → 0.7 MB. Download: 0.51 MB.

Keep: Hanging cage, floor grate and battered walls read at once, also at 100 px; Low, heavy mass contrasts well with the garden it opposes; Smallest download of the town models at 496 kB; Chains and cage are real geometry.

- **P1 · consistency · effort S · gain 4.** Wall colour is a strong orange-brown, more saturated than every other town building except the garden, and as dark as the hovel.  
  *Fix:* Grade towards grey fired brick: saturation x0.7 to start, then adjust until the rendered wall measures saturation 0.44-0.50. It then looks colder and grimmer than the houses, which suits the function, without leaving the city palette.  
  *In this codebase:* Per-building grade in the shader, saturation 0.7 as the starting value.
- **P1 · authenticity · effort M · gain 3.** Square block merlons, a round iron-strapped door and a gibbet make it a Western castle. The battered corners are right for Bukhara and should stay. The natural reference is the Zindan of Bukhara: high blank brick walls, one raised portal and a pit cell.  
  *Fix:* Keep the batter. Use the same narrow round-topped merlon as the new city wall, a pointed door arch in a shallow rectangular frame, and lift the entrance onto a 0.3-tile stair. Keep the cage as game shorthand.
- **P2 · textures · effort M · gain 4.** Texture is too soft for its size: 1024 px with no normal map gives 186 texels per tile, a third of its neighbours. The star frieze dissolves into brown blots and the block faces are blurred.  
  *Fix:* Rebuild the star frieze as a flat strip with the shared tile sheet first; it is the only place where the blur destroys a pattern. For the walls, a 2048 px sheet with a normal map, or the repeating brick set used by the barracks.
- **P2 · geometry · effort S · gain 3.** The pit grate has no pit: you look through the bars at whatever lies under the model. In the game that is flat, lit sand.  
  *Fix:* Add an inward-facing box 0.5 x 0.38 x 0.45 deep below the grate. As ground hides anything below 0, fake it: a dark plane at +0.005 with a parallax interior texture, or a gradient from #2A1D14 to black, and one warm glow spot.
- **P2 · geometry · effort S · gain 3.** The brazier flame and the lantern glow are solid painted meshes. They do not flicker and stay bright in daylight and rain.  
  *Fix:* Delete the flame mesh, place the game's small fire effect at the bowl (0.17 wide), and drive lantern emissive by the hour like the street lamps.  
  *In this codebase:* Trim the solid flame, use the flame card and a light-field lamp.
- **P2 · geometry · effort M · gain 2.** Edges are swollen as if made of clay: merlons, bollards and plinth have round 0.03 to 0.04 tile bevels and no crisp corner anywhere.  
  *Fix:* Tighten the bevels to 0.01 tile, and cut 10 to 15 chips and two missing bricks into the corners instead of rounding all of them.
- **P2 · performance · effort M · gain 2.** Far LOD is too heavy: 6,890 triangles below 125-155 px, about 1.5 per covered pixel at 100 px (estimate). Mid holds 14,702.  
  *Fix:* Bake a far proxy offline: 2,500 triangles and one 512 px chart with colour and shade from the close model, in the shared far atlas.  
  *Code:* src/building-worker.js:12
- **P3 · readability · effort M · gain 3.** Fear is a number only; the building never changes.  
  *Fix:* Let the cage sway in the wind as a part, put a guard at the door, and show one ragged prisoner behind the pit bars when popularity is below 40. Crows on the wall when three or more dungeons stand.

### 43. Watchtower

An elegant and instantly recognisable vertical accent with nice balcony carving, let down by a pagoda-like blue pantile hat, a bare pipe of a shaft and window holes that look like missing pixels.

Scores: silhouette 7, geometry 6, textures 6, materials 5, authenticity 5, consistency 6, performance 7 (average 6).  
Triangles close / mid / far: 16,602 / 7,968 / 5,156 → 16,602 / 8,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.45 MB.

Keep: Best landmark silhouette in the defence set at 5.86 tiles; legible even at far LOD; Star-lattice balustrade, turned timber posts and carved corbels are well observed; The door is in scale with people (about 0.54 tile).

- **P1 · authenticity · effort M · gain 4.** The hexagonal, wavy-tiled dark-blue roof with raised hip rolls reads as a Chinese pavilion. Persian and Central Asian brick towers end in a small dome, a cone or an arcaded lantern.  
  *Fix:* Replace with a ribbed turquoise-glazed brick dome (radius about 0.55 tile) on a six-arched brick lantern, or a low tiled cone without wavy eaves. Kalyan minaret in Bukhara is the model for an arcaded lantern on a corbelled cornice.
- **P1 · geometry · effort M · gain 4.** The shaft is a plain cylinder from base to corbel, about 4 tiles without entasis, offset or ornament. The back view has not one feature.  
  *Fix:* Taper it from 1.0 to 0.8 tile diameter, and wrap three relief bands of patterned brickwork (hazarbaf) 0.25 tile high at 35, 60 and 85% of the shaft, one with turquoise glazed headers. References: Kalyan minaret, Jarkurgan minaret (1108-09).
- **P2 · materials · effort S · gain 3.** Windows read as flat black patches that keep the same value in full sun. They are really cut about 0.25 tile deep, but the inside is painted near-black and the head is square.  
  *Fix:* Keep the recess. Repaint the inner faces to about 25% of the stone value so the reveal shows, add a pointed brick head and a wooden lattice 0.05 tile inside, with warm light at night.
- **P2 · geometry · effort S · gain 3.** The banner is a rigid board with a thick wooden rim that stands off the curved wall at an angle and shows a black back.  
  *Fix:* Use a thin cloth strip 0.22 x 0.6 tile hung from an iron bracket, two-sided with a dyed back, driven by the wind shader.
- **P2 · textures · effort S · gain 2.** Joints are thin pure-black lines at one constant width around the shaft and the stones carry a harsh sharpened grain, which shimmers against the softer wall and tower.  
  *Fix:* Lift the joint value to about 45% of the stone value, vary its width, remove the sharpening halo and let the 1024 px normal map carry the relief.  
  *In this codebase:* First :65 .bias(float(-.44)) to .bias(close.mul(-.44)); repaint only if it still shimmers.
- **P3 · readability · effort M · gain 3.** A lookout gives warning, but the model has no way to show it.  
  *Fix:* Add a signal brazier on the balcony that flares when enemies enter sight range, with a smoke column by day, plus a slowly turning sentry silhouette when garrisoned.

### 44. Date Grove

Colourful, tactile and full of true date culture, but the floor plan is cramped, the frond roof is a tangle and the water spout looks like painted metal.

Scores: silhouette 7, geometry 5, textures 6, materials 6, authenticity 8, consistency 7, performance 3 (average 6).  
Triangles close / mid / far: 52,392 / 34,212 / 19,002 → 52,392 / 9,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.77 MB.

Keep: Red dates in baskets and drying trays read even in the far view; Channel, ladder and palm-frond roof suit an oasis farm; Open frame gives depth and separates it from the houses.

- **P1 · geometry · effort M · gain 4.** The roof is a mess of overlapping fronds with holes, a loose crown standing on end and bare patches at the rear.  
  *Fix:* Lay fronds in 3 parallel overlapping rows down each slope, stems up, tied to 5 purlins, with a rolled ridge bundle; keep only 3-4 loose tips breaking the edge.
- **P1 · performance · effort M · gain 3.** 52,392 triangles close, 34,212 mid and 19,002 far: the heaviest 2x2 building, for a shed with twelve palms around it.  
  *Fix:* Replace the sculpted fronds with about 40 bent cards near the camera and a closed slab roof from the middle distance on; date piles become a lid with a normal map plus 8-10 real dates. Target 52,392 / 9,000 / 2,000, and about 35,000 close with the new roof.
- **P2 · readability · effort M · gain 4.** Baskets, crate, sack, ladder, broom and spout block sit packed together, so the front turns to brown noise at play size.  
  *Fix:* Remove the front ladder and sack, make the drying mats the main mark: one 0.7 x 0.45 tile field of dates in three ripening colours.
- **P2 · materials · effort M · gain 3.** The water is an opaque grey strip and the spout a bent grey tube with a white blot under it.  
  *Fix:* Cut the channel 0.04 tile deep and use the game's animated canal water with a small falling ribbon and foam ring.
- **P2 · geometry · effort S · gain 2.** The lattice broom and ladder in front merge into one object with splayed feet.  
  *Fix:* Separate them: a ladder leaning on the beam with 7 clean rungs, a broom hung on the post. Or use the traditional climbing rope belt on a peg.
- **P2 · textures · effort S · gain 2.** The banner's palm has ragged pale cut-outs and the fort mark is broken.  
  *Fix:* Use the one master emblem on a shared cloth banner.
- **P2 · materials · effort M · gain 2.** Limestone scratches cross the cloth sack, the posts and the baskets, so soft goods look like carved stone.  
  *Fix:* Per-vertex finish ID: linen on the sack, oak on posts, wicker on baskets, palm on the roof.
- **P3 · authenticity · effort M · gain 2.** No tall palm is part of the central plot, and the shed says little about the climb-and-harvest story in the description.  
  *Fix:* Add a madbasa-style date press at the side: a sloped plaster floor with parallel ribs and a syrup pit 0.15 tile wide. Such rooms are well attested around the Gulf and southern Iran (check for inland sites).

### 45. Well

Crisp, readable and well-made, but it is a European village well: a clay-tile hip roof on timber posts has no place in Yazd or Khiva, and its bright yellow rope and saturated wood belong to a more cartoon-like game.

Scores: silhouette 7, geometry 8, textures 7, materials 5, authenticity 3, consistency 5, performance 4 (average 5.6).  
Triangles close / mid / far: 21,010 / 13,784 / 8,536 → 21,010 / 3,000 / 600. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.6 MB.

Keep: Clear outline and function at every zoom; Real thickness on stones, tiles and rope; no paper edges; Highest detail of the town group: 1371 texels per tile; Winch, crank and rope hang together and could be animated.

- **P1 · authenticity · effort M · gain 4.** A four-sided roof of red barrel tiles is Mediterranean. Rain-poor Iran and Khwarazm roofed small structures with mud brick domes or left them open. No other building in the group has a red tile roof.  
  *Fix:* Take the roof off. Two tapering mud-brick pillars 0.16 thick and 0.6 high carry a wooden windlass across an open kerb (a common village form in Iran, check). The water is then visible from above, with less geometry. A dome would hide the shaft just as this roof does.
- **P1 · performance · effort M · gain 3.** 21,010 triangles on one tile and still 8,536 in the far mesh. Per tile of ground that is about 2.5 times a hovel (8,470), plus a 4096 px sheet of 4.5 MB for one 1x1 prop.  
  *Fix:* Turn the rope coils into a ridged cylinder with a normal map and halve the paint sheet to 2048 px. Target 21,010 / 3,000 / 600, and 10,000 close after the rebuild.
- **P2 · readability · effort S · gain 4.** There is no water to see. The shaft is a dry brown tube, so the well does not say 'fresh water' and cannot show a dry or cut supply.  
  *Fix:* Add a water disc 0.3 tile below the rim (reuse the basin material from render-civic.js), a wet ring on the kerb, and a small overflow trough 0.35 x 0.12 with water in it.
- **P2 · materials · effort S · gain 3.** Everything on the well, stone and roof tiles included, gets the oak wood grain layer. The ridge tiles look like split logs and the stone ring shows wood-like streaks.  
  *Fix:* Move the well from the wood to the stone set in src/building-detail.js:21-23 today; the per-vertex finish ID is the full fix.  
  *Code:* src/building-detail.js
- **P2 · consistency · effort S · gain 3.** Rope and banner trim are pure light yellow, wood is striped orange-brown with black lines. Next to the hovel's dusty wood this reads as a different art style.  
  *Fix:* Regrade the sheet: rope to #B39763, cut wood contrast by 35%, banner trim to the old gold of the hovel banner. Add the same dust gradient at the foot as on the hovel.
- **P2 · geometry · effort S · gain 2.** Winch supports sit on tiny iron boxes on top of the kerb without a post going into the ground, and the bucket stands full size on the floor while the rope ends in nothing.  
  *Fix:* Hang the bucket on the rope 0.1 tile above the rim and carry the winch posts down the outside of the ring to the floor.
- **P2 · textures · effort S · gain 1.** 1371 texels/tile on a 1-tile object: a full 4096 sheet and a 4.6 MB download.  
  *Fix:* Re-encode at 2048: still 685 texels/tile for a quarter of the memory.
- **P3 · animation · effort M · gain 3.** Fire fighting is the well's special power, but it stays still while buckets are drawn.  
  *Fix:* Split crank, drum and bucket into parts. Turn them while a carrier stands at the well, faster during a fire. Alternative hero variant on oasis maps: an ox-drawn gav-chah ramp well.

### 46. Chaikhana

The scale fault is repaired: carpeted platforms, fountain, carved red columns and plane tree now fit the townsfolk. It is the liveliest place in the city, and the heaviest building beside it.

Scores: silhouette 9, geometry 8, textures 8, materials 7, authenticity 7, consistency 6, performance 3 (average 6.9).  
Triangles close / mid / far: 81,301 / 48,241 / 29,419 → 81,301 / 20,000 / 5,000. Textures on the GPU: 5.6 → 2.8 MB. Download: 3.1 MB.

Keep: A working fountain, rugs with crisp patterns and a stocked tea counter; Red carved columns and carpeted platforms are right for Khiva and Bukhara; Reads as a meeting place at any distance.

- **P1 · performance · effort M · gain 4.** 81,301 triangles close, 48,241 mid and 29,419 far: heavier than before and still the heaviest far mesh of the small buildings.  
  *Fix:* Plant the plane tree as a grove tree with its own distance levels, drop tea sets, cushions and lantern strings from mid on, and bake a far part.
- **P1 · consistency · effort S · gain 4.** Paving, kerbs and parapets are the lemon yellow of the older civic stone beside the warm new plaster.  
  *Fix:* Quick win 4 (tested) turns it to warm sand; it improves this building visibly.
- **P2 · geometry · effort M · gain 3.** The back is one long wall with four identical blind windows.  
  *Fix:* Make it the service side: tannur oven with soot, wood stack, water jars and a door.
- **P2 · textures · effort S · gain 2.** The coloured glass arch is a copy of a European rose window.  
  *Fix:* Draw a local sash (orosi): small stars and hexagons in a wooden lattice.
- **P2 · authenticity · effort S · gain 2.** The big brass samovar and served tea are later than the medieval setting.  
  *Fix:* Keep the tea, which the rules need, but swap the samovar for a tinned copper cauldron on a clay hearth.
- **P3 · animation · effort L · gain 5.** The platforms are empty although the house is full of guests in the rules.  
  *Fix:* Seat 2 to 8 townspeople by guests served, with steam and a keeper carrying a tray.

### 47. Aqueduct

Reads perfectly in the landscape as a row of arches and joins the city cleanly. Up close it is a stack of sharp boxes with stone pits printed on the glazed tiles.

Scores: silhouette 8, geometry 5, textures 4, materials 4, authenticity 5, consistency 4, performance 8 (average 5.4).  
Triangles close / mid / far: 960 / 300 / 300 → 960 / 400 / 150. Textures on the GPU: 0.0 → 0.0 MB. Download: 0.0 MB.

Keep: Row of arches gives a strong line on the map and people can walk under it; Turns, branches, ends and links all handled by five parts; Under about 1,100 triangles per tile with a lighter far version; Water in the channel is a real animated surface when it flows.

- **P1 · readability · effort S · gain 4.** A dry aqueduct still shows bright blue squares, one on each pier, so it looks half full. In the game this is the signal for whether water arrives.  
  *Fix:* Make the pier top the same colour as the channel floor (0x76634e). Show blue only through the water planes. When dry add a cracked silt decal.  
  *In this codebase:* src/architecture.js:60: block(blue, 0, .848, ...) to 0x76634e. The water planes at .913 still cover it when flowing (src/render-civic.js:68).
- **P1 · authenticity · effort M · gain 3.** Round arch, alternating cream and red wedge stones and a hanging blue keystone recall Cordoba or a Roman kit. Persian and Central Asian arches are pointed and built of thin brick.  
  *Fix:* Replace the semicircle by a four-centred curve: springing 0.33, crown 0.70. Use 21 thin brick voussoirs in two close browns, keystone flush. Keep head clearance at 0.68, enough for a 0.45 tile walker.
- **P2 · materials · effort S · gain 5.** Limestone pits and cracks are printed over everything, glazed tile included. Blue tile looks like painted concrete, and the fake block joints in the texture cross the real modelled joints.  
  *Fix:* In masonryMaterial() fade the stone colour, cracks and relief by (1 - glaze) and use the tile finish there, with 0.03-tile joints and roughness 0.25. For the stone parts use a finish without printed joints.  
  *In this codebase:* One shader edit. It also repairs the cistern, the street fittings and three landmarks, so count it once.  
  *Code:* src/building-detail.js
- **P2 · consistency · effort S · gain 3.** Continuous navy band with diamonds along every tile makes a utility line more ornate than the houses it serves, and repeats like wallpaper over ten or more arches.  
  *Fix:* Plain brick parapet with lime-plastered channel as standard. Put the tile only on the ends, on corners and on every fourth pier.
- **P2 · geometry · effort S · gain 3.** Pale see-through triangles lie on the ground between the piers where the line runs beside a dune, like broken glass. Similar pale wedges stand on the dune itself.  
  *Fix:* Find the transparent layer by switching off dune, dust and light shaft passes one by one at this camera; then fade it by depth or end it at the dune foot.
- **P2 · silhouette · effort S · gain 2.** The channel ends as a flat block in mid-air and the link into the cistern is a plain box.  
  *Fix:* Give the end a spout 0.12 long with a small splash basin at the foot, and the link two corbels 0.06 deep under the box.
- **P3 · geometry · effort M · gain 4.** Piers are ruler-straight boxes with razor edges and no visible courses or wear. Next to the hand-shaped hovels it looks like a prototype.  
  *Fix:* Spend it on shapes that show in play: pier faces leaning in by 3 degrees, a wider foot, courses offset by 0.01 and 5% colour variation per pier. Bevel only the coping; a small bevel elsewhere is half a pixel at default zoom.  
  *In this codebase:* P3, near level only, on coping and pier edges; keep the course offsets.
- **P3 · readability · effort L · gain 4.** Pressure falls with distance but the line looks the same all along.  
  *Fix:* Lower the visible water level in the channel with pressure, make leaks drip on damaged spans, with a wet patch and weeds below. Offer an underground qanat with a row of spoil-ring shafts as the desert variant: the region's true answer.

### 48. Bridge

The finest small asset of the group: crisp tile, brick arch and a deck soldiers really walk on. It is overdressed for a two-coin ditch and too narrow for the road that leads to it.

Scores: silhouette 8, geometry 8, textures 8, materials 8, authenticity 6, consistency 6, performance 8 (average 7.4).  
Triangles close / mid / far: 6,344 / 1,192 / 600 → 6,344 / 1,200 / 660. Textures on the GPU: 0.0 → 0.0 MB. Download: 0.0 MB.

Keep: Real faience pattern, sharp at any zoom (1191 texels per tile, normal map); Curved arch with separate brick wedges and correct soffit; Walking height is computed from the same section as the mesh; 6,344 triangles with matched middle and far meshes.

- **P1 · geometry · effort M · gain 5.** The deck is about 0.55 tile wide while the road is 1.0. The paving stops dead on both sides and its corner stones hang over the water's edge.  
  *Fix:* Do not use the ws scale for this: it stretches posts and caps too. Move all vertices outside |z| 0.2 outward by 0.18 and stretch only the deck; update halfW in the same place so people walk on the full width.
- **P2 · consistency · effort M · gain 4.** It costs 10 wood and 4 stone, yet has gilded domes, golden balls, glazed panels and a royal flag. Every ditch crossing outshines chapel and hovel and draws the eye first.  
  *Fix:* Two grades: the standard bridge without the gilded caps, balls and flag, which only means removing parts, and the present one on paved roads.
- **P2 · geometry · effort S · gain 3.** The far mesh loses all blue caps, gold and flag and turns plain cream, so the colour jumps when you zoom.  
  *Fix:* Colour the far caps blue and gold by vertex colour, keep the flag as 1 quad, darken the parapet to the mean colour of the tile band (about #3C7A74).
- **P2 · consistency · effort S · gain 3.** Deck and ramp are pale yellow with large, regular square slabs; the road is orange-brown in long running-bond slabs.  
  *Fix:* Use the road's slab layout and tints on the ramp and blend to the bridge stone towards the crown. Add 5% sand in the joints and at the ramp foot.
- **P2 · authenticity · effort S · gain 3.** Bell-shaped gold caps and ball finials look like hotel bells or European garden ornament. Safavid bridges such as Khaju use brick, pointed arches and niches without gold.  
  *Fix:* Replace caps with low brick pyramids 0.08 high with a turquoise knob, balls with plain stone posts, and turn the flat curve into a slightly pointed arch.
- **P2 · geometry · effort S · gain 3.** Bridges two tiles wide are made by stretching the single one sideways: length scale 1.35, width scale 3.28. Corner posts, gold caps and balls become ovals about 2.4 times wider than long.  
  *Fix:* Use the same vertex shift as for the single bridge: posts and parapets move outward and keep their shape, only deck and arch barrel stretch.
- **P2 · performance · effort S · gain 2.** The flag, the blue finial caps and part of the parapet tile vanish at far.  
  *Fix:* Spend 60 more triangles: a two-sided flag quad and blue cap tops.
- **P2 · geometry · effort S · gain 1.** The flagpole stands on top of the parapet without a socket, and the flag is set at a right angle to the walkway.  
  *Fix:* Fix it with two iron rings to the outside of a corner pier, or remove it on the standard grade.
- **P2 · performance · effort M · gain 1.** It uses the faience pair, 112 MB as RGBA8.  
  *Fix:* KTX2 for the pair: about 17 MB.  
  *Code:* src/render-assets.js:263, src/render-workshop.js:50-93
- **P3 · authenticity · effort L · gain 4.** A bridge three or more tiles long is the same model stretched, one flat arch over wide water.  
  *Fix:* Build a repeatable middle bay 1.0 long with pier and cutwater, so long bridges get a row of arches and a shaded pavilion in the middle, after Khaju and Si-o-se-pol in Isfahan.

### 49. Mercenary Post

A charming, clear pavilion silhouette with weak painting. The tent colours melt into each other, and what stands inside says 'treasure' far more than 'hire swords'.

Scores: silhouette 8, geometry 5, textures 4, materials 5, authenticity 6, consistency 7, performance 8 (average 6.1).  
Triangles close / mid / far: 21,786 / 11,982 / 5,976 → 21,786 / 8,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.02 MB.

Keep: Only round tent in the city, so it is recognisable even at 40 px; Cloth fold sculpting, scalloped valance and guy ropes are convincing; Lightest generated model: 21.8k close, 6.0k far, with the highest density (745 texels per tile).

- **P1 · textures · effort M · gain 4.** Roof stripes bleed. Two front panels change from blue to cream half-way down inside one seam, and the whole rear half is a mauve-brown mud in which blue and cream can no longer be told apart.  
  *Fix:* Mask the 14 gores by their modelled cream seams and flood each with one of two flat colours, then overlay the existing fold shading at 60% and a sun fade of 15% near the crown. Keep it strictly alternating.  
  *In this codebase:* Flooding 14 gores in the atlas is M with the re-encode, not S.
- **P1 · geometry · effort S · gain 3.** The whole model is turned 11 degrees on its plot, so its plinth never lines up with neighbours or roads. The base itself is a clean near-square.  
  *Fix:* Add yaw: -0.192 to SPECS.mercpost (src/render-assets.js:148), then judge the pulled-out corner. The sign was checked by calculation, not yet by a render.
- **P2 · textures · effort S · gain 3.** The carpet at the entrance dissolves: a few centimetres of clear blue key pattern, then brown cobble smear leading into the tent.  
  *Fix:* Replace with a flat 0.5 x 0.9 tile rug mesh using the game's shared rug inlay (tools/bake-faience.mjs), fringe at both ends, one corner turned up.  
  *In this codebase:* Use the inlay pool, after KTX2.
- **P2 · readability · effort M · gain 3.** The message is an open chest of gold. There are no arms on view from play height; the sword stand is hidden in the dark doorway. The shackle rail only makes sense for the slaves the building also sells.  
  *Fix:* Bring the stand outside, add a round shield, two spears and a helmet on a pole at the left post, a recruiter's low table with a ledger and purse in place of the overflowing chest, and a tethered camel saddle.
- **P2 · materials · effort M · gain 3.** Linen weave covers stone, wood, rope and gold alike, and gold coins have no shine.  
  *Fix:* Finish IDs: linen on canvas only, oak on posts, sandstone on kerb, metal (0.9 / roughness 0.35) on coins, finial and shackles.  
  *Code:* src/building-detail.js
- **P2 · authenticity · effort L · gain 3.** It is a European campaign pavilion with a striped conical top. Mercenaries here would be Turkmen or Bedouin riders.  
  *Fix:* Cheap version: recolour the wall band to a Turkmen tent band (red, madder, ivory) and add a felt panel over the crown. Full version: a trellis yurt, about 1.5 tiles across with a low domed felt roof, which keeps the round silhouette and is authentic to the steppe edge of Bukhara.
- **P3 · animation · effort L · gain 3.** A tent should breathe. Only the pole banner has sway data; canvas, valance and door flaps stand still.  
  *Fix:* Let the door flaps and valance ripple in gusts, tighten the guy ropes, and have mercenaries of the types on sale lounge outside when gold is sufficient.

### 50. Wheat Farm

One of the best compositions of the group: the round threshing floor names the building from above. Mud cracks printed over sacks, straw and floor, and fronds growing out of a wall, spoil the close view.

Scores: silhouette 8, geometry 6, textures 6, materials 5, authenticity 7, consistency 8, performance 5 (average 6.4).  
Triangles close / mid / far: 33,246 / 22,282 / 13,794 → 33,246 / 9,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.37 MB.

Keep: Round threshing floor 0.7 tile across is a unique, true and readable roof-view mark; Sheaves, cart, plough and sickle tell the whole harvest; Reed roof is neatly laid with a solid ridge.

- **P1 · geometry · effort S · gain 4.** Palm fronds stick straight out of the outer wall below the parapet, with no stem, root or pot.  
  *Fix:* Remove the five lower fronds. Keep one real potted palm on the roof or plant a full palm (trunk 0.07 tile thick) beside the wall.  
  *In this codebase:* Trim boxes at load, no repack.
- **P2 · materials · effort M · gain 4.** A net of dark mud cracks crosses wheat sheaves, grain basket, sacks, awning and threshing floor as well as the walls, as if everything were dried clay.  
  *Fix:* Give every vertex a finish number, so sacks, straw, floor and plaster stop sharing one surface. There is no good stop-gap here: every ready-made set is wrong for half of the model. Shared job for 36 buildings.  
  *Code:* src/building-detail.js
- **P2 · readability · effort M · gain 4.** The threshing floor is pale tan on pale tan and its straw looks like loose yellow worms, so the best mark of the building loses strength.  
  *Fix:* Darken the beaten earth by about 25 percent, cover 60 percent of it with a golden straw layer 0.03 tile thick (shell or alpha cards) and put one cone of clean grain 0.18 tile wide at the edge.
- **P2 · geometry · effort S · gain 3.** The plough's iron share is a flat grey oval lying on the paving, easily read as a puddle or manhole.  
  *Fix:* Model a wooden ard: curved beam 0.45 tile, sole and a narrow pointed iron tip 0.06 tile long, leaning on the trough.
- **P2 · textures · effort M · gain 3.** The rear is a blank tower wall with one lone beam end and a brown timber screen painted with brick joints.  
  *Fix:* Turn the screen into wattle or mud brick up to 0.4 tile, add an arched fodder hatch, a drying rack with sickles and a stack of dung-and-straw fuel cakes.
- **P2 · performance · effort M · gain 2.** 33,246 triangles close and 13,794 far; the far step is only a 59 percent cut.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Keep the threshing floor, reed roof and tower, drop the rest. Target 33,246 / 9,000 / 2,000.
- **P3 · animation · effort L · gain 4.** Nothing on the farm moves apart from cloth, though threshing is the most visual farm job in the region.  
  *Fix:* Add an ox pulling a wooden threshing sledge round the disc (0.28 tile radius, one turn in 9 s) after a harvest, with chaff puffs while the farmer winnows.

### 51. Chapel

A charming, well-finished model from the wrong country: with a bell, a gabled front and round arches it is a Spanish mission or Greek chapel. It also shares its star-dome idea with nothing around it.

Scores: silhouette 8, geometry 8, textures 8, materials 7, authenticity 3, consistency 6, performance 5 (average 6.4).  
Triangles close / mid / far: 38,768 / 24,942 / 14,604 → 38,768 / 10,000 / 2,000. Textures on the GPU: 28.0 → 4.2 MB. Download: 4.64 MB.

Keep: Strong outline: dome plus bell arch is recognised at 60 px; Finished on all sides, with vine and awning at the back; Bell and both lanterns are separate moving parts; Blue and gold are held to the dome, door and rug, so the focus is clear.

- **P1 · authenticity · effort L · gain 4.** Bell arch, gabled front, round Romanesque arch and twin columns are Latin-Christian. Nothing on the building says Persian or Central Asian faith, while every large landmark in the game does.  
  *Fix:* Rebuild the front third as a neighbourhood shrine or small mosque: a pishtaq 1.0 wide x 1.35 high with a four-centred arch 0.5 wide, a blind arcade beside it, and a stubby brick goldasteh (0.28 wide, 1.9 high, open lantern top) where the bell arch stands. If the bell is a fixed game rule, use an Armenian-Persian reference (New Julfa, Isfahan: brick, pointed arches, domed belfry kiosk; 17th century).
- **P2 · textures · effort S · gain 3.** The dome blue is faded denim with little gloss. Beside the turquoise domes of barracks and landmarks it looks like painted leather, not glaze.  
  *Fix:* Shift the tile areas to cobalt (about #1F4E8C), add square tile joints at 0.035 tile, and mask roughness to 0.25 on tile and 0.4 on gilding with metalness only on the gold.
- **P2 · geometry · effort S · gain 3.** A full well with winch stands in the forecourt. The Well is its own 1x1 building with its own gameplay, so players can misread the chapel as a water source.  
  *Fix:* Replace it with an ablution basin: an octagon 0.4 wide, 0.12 high, with a still water plane and two low stone seats.
- **P2 · silhouette · effort M · gain 3.** The dome is a low faceted umbrella with raised metal ribs and an onion finial. Persian domes of this size are pointed or bulbous and smooth, or at least finely ribbed.  
  *Fix:* Remove the ribs and give the profile a slight point at about 0.55 of the diameter; leave the drum. No rebuild needed.
- **P2 · geometry · effort S · gain 2.** Two tall jars stand outside the plinth and hang over its edge, so in the game they stand on open sand, or in a road or a neighbour's plot.  
  *Fix:* Move both jars 0.12 tile inward onto the paving, or extend the plinth by a 0.2 tile step under them.
- **P2 · performance · effort M · gain 2.** Far mesh keeps 14,604 of 38,768 triangles (38%). The lattice windows, chain links and leaves survive at under 125 px where they only shimmer.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Drop the bell rope and lantern chains and reduce the palms to four cards each. Target 38,768 / 10,000 / 2,000.
- **P3 · animation · effort M · gain 3.** Faith raises popularity but the building gives no sign of its use.  
  *Fix:* At dawn, noon and dusk let 3 to 6 townspeople gather on the rug area, light the niche candles, and send a thin plume of esfand (wild rue) smoke from a brazier.
- **P3 · geometry · effort S · gain 2.** The cornice arcade is not one design: large blue trefoils in the middle of the back wall shrink to a ragged row of brown notches on both sides and on the right flank.  
  *Fix:* Replace the band with one repeating strip: niche 0.09 wide, 0.07 high, pitch 0.11 tile, starting from the corners so each side ends on a full niche.

### 52. Observatory

The best of the code-built family and close to release quality. Warm stone, true relief and wonderful instruments. Its weak points are the raw slit side, giant desk-toy instruments and a missing base.

Scores: silhouette 8, geometry 8, textures 8, materials 7, authenticity 8, consistency 7, performance 8 (average 7.7).  
Triangles close / mid / far: 36,360 / 14,020 / 4,170 → 36,360 / 10,000 / 3,000. Textures on the GPU: 229.3 → 34.9 MB. Download: 21.02 MB.

Keep: Correct idea: a cylindrical three-tier drum with a sunken meridian arc, after Ulugh Beg's observatory at Samarkand (1420s); Arcade has real depth: reveals, voussoirs, lattice and sills. Stone hue is 31 deg, already in tune with the town; Best LOD chain in the set: 36k close, 14k mid, 4k far with the outline intact.

- **P1 · geometry · effort M · gain 4.** The open slit side is unfinished: a bare, dark brick wall about 1.6 tiles high with a much finer brick scale than the outside, a paving disc that juts past the drum, and a plain end pier with no cornice, tile or cap that matches.  
  *Fix:* Line the slit with the same ashlar as the drum at the outer scale, return the three string courses and tile bands around both end piers, trim the disc to the drum outline with a 0.06 tile stone kerb, and put marble steps beside the arc.
- **P2 · consistency · effort S · gain 3.** Only a single-course footing and no worn ground. The drum meets the desert as a cut cylinder while every other building in the set sits on a paved base.  
  *Fix:* Add a 0.05 tile high, 0.12 tile wide stepped octagonal plinth inside the 3.92 fit, a paved apron at the door, and drifts of sand against the windward side.
- **P2 · geometry · effort S · gain 3.** The book and desk are far too big: the book is about 0.6 tile across, wider than a man is tall. The scale breaks when a unit walks past. The instruments are also what says 'observatory' at play size, so they can't shrink much.  
  *Fix:* Scale book and desk to about 65%. Leave the armillary sphere and the large A-frame instrument at their present size.
- **P2 · silhouette · effort M · gain 3.** From most angles it is a flat-topped drum, close to a small amphitheatre. The three identical arcades of near-equal height give no hierarchy.  
  *Fix:* Make the ground tier 20% taller with blind arches, the top tier 15% lower, and add a slim stair turret (0.35 tile wide, 0.5 above the parapet) with a small turquoise cap beside the slit to give an accent on the skyline.
- **P2 · materials · effort S · gain 2.** The banner has a hazy grey-violet surface, unlike the deep blue cloth on every other building, and does not match the crest colour.  
  *Fix:* Use the shared pennant layer and the linen finish with roughness 0.9 and no reflection.
- **P3 · animation · effort M · gain 4.** Instruments do not respond to research.  
  *Fix:* While research runs, turn the armillary rings, move a brass sight along the meridian arc with the sun angle, and at night light two lamps and show a faint beam of the slit on the meridian line.
- **P3 · geometry · effort S · gain 2.** The drum shows its polygon at the ground line in the back view, roughly two dozen flats on the largest round form in the game.  
  *Fix:* Raise the outer wall and footing rings to 48 segments on the close LOD only.

### 53. Fishing Hut

The best model of the twelve: hand-built, rich in true working detail and well married to the shore. It needs quieter roof texture, calmer colours and a lighter far mesh.

Scores: silhouette 9, geometry 9, textures 8, materials 8, authenticity 7, consistency 6, performance 6 (average 7.6).  
Triangles close / mid / far: 27,432 / 21,002 / 13,313 → 27,432 / 9,000 / 2,000. Textures on the GPU: 44.7 → 8.4 MB. Download: 5.03 MB.

Keep: Boat, jetty, nets and drying fish give a silhouette no other building shares; No stretched or reversed faces at all in the audit; separate clean parts; Good back view with real windows, bench and wind tower.

- **P2 · textures · effort S · gain 4.** The palm-leaf roof is a dense high-contrast herringbone that flickers into noise at play size and covers a third of the view.  
  *Fix:* First test a cheaper cause: buildingColor() in building-detail.js always samples the texture 0.44 mip levels too sharp, at every distance. Fade that bias to 0 with the existing close factor and compare in motion. Then reduce the contrast only if needed.  
  *In this codebase:* Change :65 to .bias(close.mul(-.44)) first: free and helps every painted roof. Repaint after that is M.
- **P2 · consistency · effort S · gain 3.** Saturated teal door and boat plus crisp white-and-royal-blue awning stand out against the faded indigo of nearby houses.  
  *Fix:* Shift the awning to the shared indigo and cream with fading at the folds; keep teal on the boat only, as an accent at the water.
- **P2 · readability · effort S · gain 3.** The palm banner is on the side wall and cannot be seen from the usual front view, so ownership is unclear.  
  *Fix:* Fly a small pennant 0.15 tile from the boat mast or the wind tower in the owner's colour.
- **P2 · performance · effort M · gain 3.** 27,432 triangles close but still 13,313 far, plus thin nets and ropes that shimmer.  
  *Fix:* Bake a far model offline instead of relying on the automatic reducer. Drop fish, ropes, ladder and baskets and use one card for the net. Target 27,432 / 9,000 / 2,000.
- **P2 · authenticity · effort S · gain 2.** A stone wind tower almost as tall as the house stands on a humble reed hut; such towers belong to wealthier mud-brick houses of Yazd or the Gulf ports.  
  *Fix:* Shrink it to a one-sided scoop about half the present height, or drop it and raise the smoke jar as the vertical accent.
- **P2 · geometry · effort M · gain 2.** The boat's mast and the eave cover half of the door, and the ladder has three rungs and serves nobody.  
  *Fix:* Shift the boat 0.2 tile to the right, remove the ladder and turn the net rack parallel to the shore.
- **P3 · animation · effort L · gain 4.** Only the boat bobs and the smoke rises; the catch never changes.  
  *Fix:* Let the boat go out 1.5 tiles and return with the worker's cycle, and fill the drying rack from 0 to 12 fish with stored catch.

### 54. Camel Yard

New since the review began, and a good start: a tall guest room over an open stall, a wind tower with a blue cap, and a sand ring where the camels rest. It needs dirt, life at the back and a stronger sign of its trade when the camels are out.

Scores: silhouette 8, geometry 7, textures 7, materials 7, authenticity 8, consistency 8, performance 7 (average 7.4).  
Triangles close / mid / far: 23,043 / 12,580 / 9,964 → 23,043 / 8,000 / 2,000. Textures on the GPU: 5.6 → 2.8 MB. Download: 1.29 MB.

Keep: The step from low shed to tall tower gives a clear outline; Saddle rugs, mangers and water trough tell the story; Real pack camels come and go.

- **P2 · textures · effort M · gain 3.** The clay walls are one flat orange from foot to top, inside and out.  
  *Fix:* Add coursed clay bands, a splash line in the lowest 0.2 tile, rubbed dark patches at camel height, and quick win 4 for the hue.
- **P2 · geometry · effort S · gain 3.** The back is a blank orange box with three square holes and a visible seam between house and shed.  
  *Fix:* Close the seam with a buttress, frame the holes, and lean poles, baskets and a fodder stack against it.
- **P2 · textures · effort S · gain 3.** The resting ring is a hard-edged lemon disc that looks like a rug.  
  *Fix:* Fade its rim into the trodden earth over 0.15 tile, warm the sand and press kneeling hollows into it.
- **P2 · consistency · effort S · gain 2.** Kerbs and gate caps are lemon yellow against warm clay and white lime.  
  *Fix:* Quick win 4, or the new yard sandstone of the stockpile.
- **P2 · geometry · effort S · gain 2.** The wind tower has plain dark slots, so at play distance it reads as a lantern or a shrine.  
  *Fix:* Give it deep vertical fins with projecting poles, and leave off the glazed dome.
- **P2 · animation · effort S · gain 2.** Saddle cloths and rugs do not move.  
  *Fix:* Add a CLOTH entry for the hanging rugs.  
  *Code:* src/render-assets.js
- **P2 · performance · effort S · gain 2.** The far mesh keeps 9,964 of 23,043 triangles.  
  *Fix:* Export a far part of about 2,000 triangles.

### 55. Tannery

Rebuilt in working clothes: six dye vats in a clay deck, hides on frames and under a wide awning, lamellar coats on stands. The bath-house tile is gone apart from a few bands.

Scores: silhouette 8, geometry 8, textures 8, materials 7, authenticity 8, consistency 8, performance 6 (average 7.6).  
Triangles close / mid / far: 22,144 / 12,510 / 9,487 → 22,144 / 8,000 / 2,000. Textures on the GPU: 5.6 → 2.8 MB. Download: 1.28 MB.

Keep: The six coloured vats are a landmark from above; Every step from raw hide to finished coat can be seen; Clay, lime wash and timber match the other new yards.

- **P2 · textures · effort S · gain 3.** The trade is still clean: no splashes round the vats, no drips under the hides, no dark trampled path.  
  *Fix:* Paint stains into the baked shade sheet: dye rings 0.1 tile round each vat, drip lines below the rails, a dark path to the door.
- **P2 · geometry · effort S · gain 3.** The hides are stiff cut-outs with similar outlines, hanging in one flat row.  
  *Fix:* Fold them over the rail, use three outlines without the stubby legs, and vary size by 15 percent.
- **P2 · animation · effort S · gain 3.** The wide awning and the hides do not move, while awnings on older workshops do.  
  *Fix:* Add CLOTH.tannery for the awning and the hides.  
  *Code:* src/render-assets.js
- **P2 · materials · effort S · gain 2.** The liquids are opaque painted discs.  
  *Fix:* Reuse the water surface of the troughs with a strong tint and low roughness, one colour a vat.
- **P2 · performance · effort S · gain 2.** The far mesh keeps 9,487 of 22,144 triangles.  
  *Fix:* Export a far part of about 2,000 triangles without hides, frames and coats.
- **P3 · textures · effort S · gain 1.** Tile bands on the vat deck and the cornice are neater than the trade deserves.  
  *Fix:* Break them: lose every fifth tile and let clay show.

### 56. Granary

Rebuilt, and now it says 'food store' at a glance: a beehive clay silo beside a whitewashed house, with bread, dates, cheese and fish laid out in the yard.

Scores: silhouette 9, geometry 8, textures 7, materials 7, authenticity 8, consistency 8, performance 9 (average 8).  
Triangles close / mid / far: 9,522 / 6,321 / 4,782 → 9,522 / 4,500 / 1,500. Textures on the GPU: 5.6 → 2.8 MB. Download: 0.83 MB.

Keep: The clay silo gives it a silhouette no other building has; Food in the yard is the real stock of that very granary; Light: 9,522 triangles close.

- **P2 · geometry · effort M · gain 3.** The back is one blank white wall without window, spout or repair patch.  
  *Fix:* Add two high vents, a wooden spout with a stain below it and a leaning ladder or stacked baskets.
- **P2 · textures · effort S · gain 3.** The clay silo and the yard walls are one even orange, more saturated than every wall around them.  
  *Fix:* Use the grade of quick win 4 for the clay layer, darken the lowest 0.2 tile, and streak the plaster under each peg.
- **P2 · textures · effort S · gain 2.** Plank mats cover almost the whole yard, all with the same grain and colour, so an empty granary looks like a wooden deck.  
  *Fix:* Vary tint per mat by 8 percent, drop every fourth mat and let trodden earth show.
- **P2 · materials · effort M · gain 2.** The food pieces still have one roughness each, unlike the goods of the stockpile.  
  *Fix:* Give bread, dates, cheese, fish and basket the same full material sets (tools/civic/gen_stock.py).

### 57. Goat Farm

Rebuilt as a proper smallholding: a thatched open shed with mangers, a whitewashed dairy with cheese and drying fruit on its roof, and living goats in the yard. The modern hay bales are gone.

Scores: silhouette 8, geometry 8, textures 8, materials 7, authenticity 7, consistency 8, performance 6 (average 7.4).  
Triangles close / mid / far: 34,910 / 20,703 / 18,899 → 34,910 / 10,000 / 2,500. Textures on the GPU: 5.6 → 2.8 MB. Download: 1.77 MB.

Keep: Thatch in overlapping courses reads well at every distance; Cheese moulds, churn and drying trays explain what it makes; Living goats use the yard.

- **P2 · performance · effort M · gain 3.** The far mesh keeps 18,899 of 34,910 triangles, mostly thatch and fence.  
  *Fix:* Bake a far part with one slab per thatch course and a flat fence strip.
- **P2 · authenticity · effort M · gain 3.** A ranch-style rail fence uses a lot of timber for a desert farm.  
  *Fix:* Replace two sides by a rounded mud wall 0.22 tile high with thorn branches on top; keep one short hurdle as the gate.
- **P2 · authenticity · effort S · gain 2.** A goat trough with a glazed star-tile front is too rich for a farm.  
  *Fix:* Use the plain sandstone or plastered brick material, with a wet dark rim.
- **P2 · geometry · effort S · gain 2.** The back shows two flat, blank walls that meet in a hard colour change from white to orange.  
  *Fix:* Continue the lime wash raggedly over the join and add a dung heap, a small door or fodder stack.
- **P3 · animation · effort M · gain 3.** Thatch, awning and cloth are still: the farm has no cloth regions.  
  *Fix:* Add a CLOTH entry for the awning and hanging cloths.  
  *Code:* src/render-assets.js

### 58. Stockpile

Rebuilt twice since the review began. It now has brick walls on a stone footing, goods in real materials, and each yard shows only what lies in it. It is one of the best buildings at play distance.

Scores: silhouette 8, geometry 8, textures 9, materials 9, authenticity 8, consistency 8, performance 7 (average 8.1).  
Triangles close / mid / far: 8,075 / 4,159 / 3,829 → 8,075 / 3,500 / 1,200. Textures on the GPU: 5.6 → 2.8 MB. Download: 0.97 MB.

Keep: Goods are readable from play distance and match what is stored; Brick, bark, stone, iron and sacking each react to light in their own way; Sits firmly on the ground.

- **P2 · performance · effort S · gain 1.** The far mesh keeps 3,829 of 8,075 triangles.  
  *Fix:* Export a far part of about 1,200 triangles without weeds, footing joints, ropes and scales.
- **P2 · geometry · effort S · gain 2.** The stack of hides has a polygonal outline, and the hides lie like stiff boards.  
  *Fix:* Give each hide 20 or more outline points, let the edges sag 0.02 tile over the one below, and turn one corner up.
- **P3 · readability · effort L · gain 4.** Yards built side by side keep four full walls, so a depot reads as separate boxes.  
  *Fix:* Drop the shared wall and join the corner pier where two stockpiles touch.
- **P3 · animation · effort M · gain 3.** The hoist never moves.  
  *Fix:* Swing the arm and lower the hook when a delivery event arrives at this yard.

## How it was checked

- Every building was pictured from seven sides on a neutral stage and in the running game, and measured for triangles, texture size and stretching.
- Six specialists wrote the findings. Each list was then challenged by the others.
- A separate checker compared 126 of the findings for the first 57 buildings with the pictures and the code: 117 were true, 7 partly true and 2 false. The false ones were removed and the partly true ones corrected. The other findings were not checked a second time.
- The 14 quick wins were built and pictured in a copy of the game.

**What is not certain.** Apart from the quick wins and the stockpile, no fix was tried. Historical remarks rest partly on general
knowledge, not on sources looked up. Colours are relative, from rendered pictures. No frame rates were measured. The town-wide figures are
calculated, and were made before the latest rebuilds. The smaller colour format was not tested for banding.
