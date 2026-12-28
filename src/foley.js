// Three compact recordings, one decode each after the audio gesture. Slice
// in the device sample rate: offsets also work at 44.1 kHz and on mobile.
import { FOLEY } from '../assets/audio/foley.js';
import { battering, contactMaterial } from './effects.js';
import { fetchAgain } from './fetch-again.js';

const strikes = {
  steel: 'parry', shield: 'shield', mail: 'mail', wood: 'shield',
  stone: 'chink', cloth: 'strike', hide: 'strike', ground: 'stomp',
};
export function contactSound(e, unit) {
  const surface = contactMaterial(e, unit);
  if (battering(e)) return surface === 'wood' ? 'timber' : 'ram';
  if (e.arrow && (surface === 'cloth' || surface === 'hide' || surface === 'wood')) return 'shaft';
  return strikes[surface];
}

export function impactSound(surface, burning) {
  if (surface === 'water') return 'splash';
  if (burning) return 'shatter';
  if (surface === 'wood') return 'timber';
  return surface === 'stone' ? 'breach' : 'impact';
}

export function wheelSound(heavy,ground) {
  const paved=ground==='stone'||ground==='wood';
  return heavy ? (paved?'engineRoad':'engineEarth') : (paved?'cartRoad':'cartEarth');
}

export async function loadFoley(ctx, takes) {
  await Promise.all(Object.entries(FOLEY).map(async ([bank, cues]) => {
    try {
      const url = new URL(`../assets/audio/${bank}.mp3`, import.meta.url);
      const res = await fetchAgain(url);
      if (!res.ok) return;
      const recording = await ctx.decodeAudioData(await res.arrayBuffer());
      const pcm = recording.getChannelData(0), sr = recording.sampleRate;
      for (const [name, cuts] of Object.entries(cues)) {
        // Some decoders return a playable prefix for truncated downloads.
        // Keep the fallback for any cue whose last take is incomplete.
        if (cuts.some(([ms, length]) => (ms + length) * sr / 1000 > pcm.length)) continue;
        takes[name] = cuts.map(([ms, length]) => {
          const first = Math.round(ms * sr / 1000), count = Math.round(length * sr / 1000);
          const b = ctx.createBuffer(1, count, sr);
          b.copyToChannel(pcm.subarray(first, first + count), 0);
          return b;
        });
      }
    } catch { /* Missing or undecodable bank. The original recipes stay live. */ }
  }));
}

// Minimum gap (seconds), then a procedural stand-in during loading. Foot,
// fly-by and landscape recordings layer into the existing spatial effects.
export const CUES = {
  parry: [.13, 'clash'], mail: [.096, 'clash'], shield: [.105, 'chop'],
  strike: [.09, 'thud'], shaft: [.085, 'thud'], bolt: [.072, 'bow'],
  chink: [.12, 'pick'], breach: [.23, 'impact'], timber: [.23, 'impact'],
  ram: [.19, 'impact'], windlass: [.19, 'chop'], sling: [.19, 'throw'], shatter: [.28, 'whoosh'],
  stomp: [.18, 'thud'], splash: [.27, 'hiss'], plip: [.12, 'drop'],
  pour: [.6, 'whoosh'], whirl: [1.35, 'scythe'],
  masonry: [.12, 'place'], pegs: [.15, 'place'], finish: [.6, 'coin'],
  joint: [.18, 'chop'], lathe: [.56, 'saw'], pulley: [1.1, 'saw'],
  ripsaw: [.88, 'saw'], drawSaw: [.88, 'saw'], decant: [.95, 'drop'], sledge: [1.5, 'chop'],
  cartRoad: [.32, 'chop'], cartEarth: [.32, 'thud'],
  engineRoad: [.36, 'chop'], engineEarth: [.36, 'thud'],
  scoop: [.29, 'drop'], castWater: [.15, 'bucket'], quench: [.18, 'hiss'],
  order: [.095, 'click'], attackOrder: [.095, 'click'], equip: [.2, 'click'],
  honour: [.8, 'coin'],
  warcry: [1.1, 'horn'], shieldwall: [.8, 'thud'], salvo: [.5, 'bow'], cheer: [2, 'whoosh'],
};

// Leave space for the important transients, even in a dense marching column.
const detail = new Set(['step', 'hoof', 'stomp', 'bird', 'cricket', 'chop', 'pick', 'anvil',
  'scythe', 'saw', 'goat', 'drop', 'fire', 'flyby', 'plip', 'joint', 'lathe', 'pulley',
  'ripsaw', 'drawSaw', 'decant', 'sledge', 'cartRoad', 'cartEarth', 'engineRoad', 'engineEarth', 'scoop']);
const foreground = new Set(['breach', 'timber', 'shatter', 'impact', 'collapse', 'splash', 'ram', 'drum',
  'warcry', 'shieldwall', 'salvo', 'cheer']);
const signals = new Set(['order', 'attackOrder', 'equip', 'click', 'horn', 'chime']);
export const voiceLimit = name => detail.has(name) ? 12 : signals.has(name) ? 22 : foreground.has(name) ? 20 : 16;
