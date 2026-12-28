# Sound and visual effects

## What to try

Start a skirmish and zoom in. In Options → Sound, choose Headphones for
directional listening or Speakers for stereo panning. In both modes the
water and palm canopy stay in place as you turn the camera. Simple uses
direct panning and skips room reflections and the ambient sound field.

* Send cavalry across sand and onto a paved road. Horse hooves strike in
  pairs, camels land with a softer thump and elephants shake the ground.
  A blacksmith's hammer and sparks share an animation cue.
* Follow a loaded wagon off the paving. The sharp rattle gives way to a
  softer grind. A heavy siege engine creaks twice per wheel turn. Look
  for boot prints beside twin ruts that match each axle's width. Along a
  road edge, only the wheel on soft ground cuts into it.
* Visit a working Spearmaker to hear the rasp and see fresh shavings as
  the bow reverses. At the Siege Workshop, listen for a creak under load
  and the knocks as the crew seats the timbers of a new engine.
* Follow the pit saw through a cut. The teeth rasp on the downstroke and
  brush the wood on the return. The ore sledge rattles as it starts to
  move. At the date farm the water skin empties into the trough. These
  sounds follow the tools and fade out as you pull back over the city.
* Watch villagers fight a fire near a well. Water gurgles at the shaft,
  the bucket snaps forward in the villager's hands and the spray hisses
  against the building. Pause in mid-throw to see the droplets in flight.
* Shoot into a shield line from the front and from behind. A successful
  block produces a single wooden knock with brass sparks. A blade parry
  has a brighter metal ring and throws sparks back along the attack.
* Watch the counterweight and listen for the sling snapping free. A
  passing stone pushes a low rush of air across the stereo field.
  Timber breaks into splinters, stone kicks back chunks and water sends
  up spray around a ring of foam. A naphtha jar trails a burning fuse.
* Place a dervish near wounded soldiers. A jade eight-pointed seal
  expands across the healing radius. Promotions use a smaller gold seal.

The Workers slider controls carts and the Battle slider controls siege
engines. The engineers pushing them use Footsteps. Fire and weather
controls the bucket brigade. Battle controls siege shots hitting water.
Reduced motion thins the water arc and skips wheel spray, extra flashes,
spark fans, jets and expanding seals. Particle quality still limits the
number of sprites and trails. The new sprites share the existing draw call.

## Editing the effects

The new source sounds were generated for this game with OpenAI Sound.
The takes were trimmed, layered, equalized and levelled before encoding.
Three mono MP3 files in `assets/audio/` contain the finished effects.
`foley.js` in that directory indexes each take by start and duration in
milliseconds, with quiet space between cuts.

| Bank | Contents |
| --- | --- |
| `arsenal.mp3` | Weapon and projectile contacts, engines, pottery, oil, water and the dervish whirl |
| `battle.mp3` | War cries, shields set down, a volley, cheers and the roar of a melee (a loop), made with ElevenLabs sound effects |
| `town.mp3` | Boots, hooves, camel steps, wheels and axles, construction, workshops, mines, wells, firefighting, orders, promotions and birds |
| `oasis.mp3` | Running water, palm leaves and rain loops |

`src/foley.js` decodes each bank once after the first audio gesture and
slices at the device sample rate. Each cue has a synthesized fallback.
If a storm starts during loading, the wind and rain crossfade into their
recordings. Pausing, muting or resetting fades out and stops both loops.
`src/sfx.js` varies the take and playback rate and reserves the last two
voices for signals and orders. A volley shares one cooldown per cue.
`src/audio.js` picks the loudest source after distance and obstruction.

The simulation supplies the actual guard result, target material and
direction as transient events. `src/effects.js` interprets the same contact
for sound and picture. Strides, tool strokes and tumbling debris take
their timing from the renderer. `src/wheels.js` uses each model's wheel
radius and distance travelled to time the axle sounds. Only the nearest
cart and siege engine sound when a column starts moving in sync.
Variations in the mix and particle system do not use the simulation's
random stream.

## Checking a change

Run `npm test` and `npm run test:audio`. The latter decodes every cut at
44.1 and 48 kHz in Chromium, renders the mix offline and checks that the
cart, siege and firefighting controls work independently. `npm run test:touch` checks
selection and command cues on the touch interface. For visual review, use
the game's staged scenes and the 200-unit stress check.

```bash
SHOTS=artifacts/effects node tools/shot-vfx.mjs brigade convoy arrowswall boulderwall naphtha water heal
PERF=1 node tools/shot-vfx.mjs
```
