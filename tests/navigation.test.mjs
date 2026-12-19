import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { newGame } from '../src/game.js';
import { findPath } from '../src/core.js';

test('320 recorded routes keep the same tiles, order and tie breaks with the pooled A* heap',()=>{
  const s=newGame(323,'normal');
  const paths=Array.from({length:320},(_,i)=>findPath(s,(i*37)%120+4,(i*113)%119+4,
    (i*41)%126+1,(i*19)%120+3,{owner:i%2,climb:i%5>1,adjacent:i%4===0,breach:i%3===0,
      building:i%7?null:s.buildings.get(s.keepId[i%2?0:1])}));
  assert.equal(paths.filter(Boolean).length,290);
  assert.equal(createHash('sha256').update(JSON.stringify(paths)).digest('hex'),
    'd8e697d3061116426d42a002e19af9b517239781b164b4d34c7fba2272c586ed');
});
