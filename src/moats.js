// Water nobody crosses (state.roster 19). A canal that slaves have dug out keeps everyone off it, friend and foe: people walk round
// it or over a bridge. Weapons and engines cannot close it any more. Only slaves can, with earth, from the bank: a rival's when
// they are sent against it (military.js fillIn), their own lord's when he has marked it (irrigation.js razeCanal).
// What keeps a moat from being too strong:
//  - slaves are cheap (6 gold); three can work on a tile at once, and what they have thrown in stays in
//  - slaves carrying earth are hard to hit (FILL.duck), like those with a torch
//  - it stops its own lord's men as well, his bridges serve everyone, and a bridge can be broken down
//  - it stops no arrow and no stone, and a stretch two or three tiles wide takes two or three times the work
//  - its lord cannot open and close it at will: his slaves have to fill it in, too
//  - rival lords bring slaves when a canal lies in their way, and send for more when these have fallen (enemy-ai.js)
// Recordings from before play on without it; a save learns it when it is opened (save.js).
export const FILL = {
  time: 15,     // seconds one slave takes to fill in a tile (three together: 5; digging it takes two of them 6)
  most: 3,      // slaves whose work counts on one tile
  reach: 0.9,   // how near the edge of the canal he has to stand
  duck: 0.5,    // share of the damage he takes while he runs up and throws the earth in
  cost: 60,     // what crossing one is worth to an army looking for its way in (a wall counts 25): it would rather go for a gate
};
export const moated = (state) => state.roster >= 19 || !!state.moats;
export const openMoats = (state) => { state.moats = true; };
export const isMoat = (state, b) => !!b && b.type === 'canal' && b.dug >= 1 && !b.bridge && moated(state);
