// Running water (state.roster 23): what an oasis, a river or an own canal sends down an aqueduct or into a cistern. A well gives water enough
// to drink, and enough for a simple house. A merchant's house, a garden and a bathhouse want water that runs. A line that has been cut leaves
// what is in the cistern: until that is used up the water goes on running (water.js keeps the books).
//  - merchants' houses and gardens: within reach of such an aqueduct or cistern (WATER.aqueduct and WATER.cistern tiles), at STREAM.least % or more
//  - bathhouses: one of the two has to stand against the building, on any side; the channel goes in over the roof (render-civic.js)
// Battles recorded before play on without it, a save learns it when it is opened, and missions never do.
import { pushMsg } from './core.js';
export const STREAM = { least: 25, bath: 15 };
export const streamed = (state) => state.roster >= 23 || !!state.streams;
export function openStreams(state) {
  if (state.streams) return; state.streams = true;
  pushMsg(state, 'New: gardens, bathhouses and merchants’ houses now need running water from an oasis. Bring it by aqueduct or cistern.', 'warn');
}
export const pipes = (b) => b?.type === 'aqueduct' || b?.type === 'reservoir'; // what carries it
export const WANTS_STREAM = new Set(['bathhouse', 'garden']);
/** Has a bathhouse the water it needs to open its doors? */
export const bathOpen = (state, b) => (streamed(state) ? !!b.running : b.pressure >= STREAM.bath);
/** Is a garden green? A dry one pleases nobody. */
export const inBloom = (state, b) => !streamed(state) || !!b.running;
/** A bathhouse or a garden that does its neighbourhood good. */
export const delights = (state, b) => b.type === 'garden' && inBloom(state, b) || b.type === 'bathhouse' && bathOpen(state, b);
