// The numbers of the game change; recordings and saves must not. The tables (defs.js, warfare.js, economy.js) always hold today's
// numbers. BEFORE lists, for each state.roster that changed some of them, what they were until then. useRules() puts the tables
// right for the battle that is about to be stepped, so a recording from before a change plays on with the numbers it was fought with.
// To change a number: change it in its table, and write the old one down here under the coming roster.

import { UNITS, PRICES, TRAMPLE, SIEGE_COST, MERC_COST } from './defs.js';
import { WAR, EFFECT, SKILLS } from './warfare.js';
import { ECO } from './economy.js';
import { DIFFICULTIES } from './enemy-ai.js';

export const LATEST = 17;
// roster: [[table, { key: old value }], ...]. The old value replaces the whole entry, so write a cost out in full;
// undefined takes the key away again.
const BEFORE = () => ({ // read at the first battle: by then every table is there, whichever module was loaded first
  16: [
    // ---- units: stats, prices, armour and damage ----
    [UNITS, {
      archer: { ...UNITS.archer, cost: { gold: 12, bows: 1 } },
      crossbowman: { ...UNITS.crossbowman, hp: 75, range: 6.5, cd: 3.2, cost: { gold: 18, crossbows: 1, armour: 1 } },
      swordsman: { ...UNITS.swordsman, cost: { gold: 25, swords: 1 } }, // his sword sells for 5 more now: he is worth what he was
      halberdier: { ...UNITS.halberdier, hp: 150 },
      warelephant: { ...UNITS.warelephant, hp: 1400 },
      ram: { ...UNITS.ram, hp: 450 },
      trebuchet: { ...UNITS.trebuchet, bdmg: 140 },
    }],
    [WAR, {
      crossbowman: { ...WAR.crossbowman, base: 30, points: 1 },
      halberdier: { ...WAR.halberdier, base: 14 },
      warelephant: { ...WAR.warelephant, base: 40 },
    }],
    [EFFECT, { bolt: { ...EFFECT.bolt, heavy: 2 } }],
    [SKILLS, { spearman: SKILLS.spearman.map((s) => ({ ...s, k: s.vs === 'riders' ? 2.5 : 3 })) }],
    [TRAMPLE, { radius: 1.1, splash: 0.6 }],
    [SIEGE_COST, { siegetower: { wood: 90, gold: 110 } }],
    [MERC_COST, { archer: { gold: 40 }, spearman: { gold: 30 } }],

    // ---- buildings, goods and work ----
    [PRICES, { dates: [20, 10], cheese: [20, 10], fish: [20, 10], swords: [80, 40] }], // fresh food sold for cash paid seven times a workshop's work; a smith earned a third of a fletcher
    [ECO, { chapelServes: 16, // a full set of chapels cost twice what gardens do
      taxGold: { '-2': -0.8, '-1': -0.4, 0: 0, 1: 1.2, 2: 2.0, 3: 2.8 } }], // a newcomer's town sat on hundreds of wood and stone without the gold to arm anybody
    [DIFFICULTIES.easy, { grace: 600 }], // twenty men and more waited ten minutes for the first seven raiders

  ],
});

let swaps = null;
const read = () => Object.entries(BEFORE()).map(([roster, list]) => ({
  roster: +roster, old: false,
  all: list.flatMap(([table, was]) => Object.keys(was).map((key) => ({ table, key, now: table[key], was: was[key] }))),
}));
const put = (table, key, v) => { if (v === undefined) delete table[key]; else table[key] = v; };
export let ruleSet = 0; // counts the changes of rules: whoever keeps copies of table entries (enemy-ai.js withTrait) makes them anew
export function useRules(roster = 0) {
  for (const s of swaps ||= read()) {
    const old = roster < s.roster; if (old === s.old) continue;
    ruleSet++; s.old = old; for (const c of s.all) put(c.table, c.key, old ? c.was : c.now);
  }
}
// battles from state.roster 16 on: rival lords who bring a war to its end, and the numbers above
export const balanced = (state) => state.roster >= 16;
