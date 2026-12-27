import { newGame } from '../src/game.js';
import { stepMilitary } from '../src/military.js';
import { TERRAIN } from '../src/defs.js';

// Open sand between distant keeps. Preserve the real owners, tech and resources.
export function arena() {
  const s = newGame(42);
  s.units.clear();
  s.map.terrain.fill(TERRAIN.SAND);
  s.map.trees.fill(0);
  s.map.ore.fill(0);
  delete s.map.dune;
  s.navVersion++;
  s.events.length = 0;
  return s;
}
export function march(s, count = 1) {
  for (let i = 0; i < count; i++) {
    stepMilitary(s, 0.05);
    s.time += 0.05;
  }
}
