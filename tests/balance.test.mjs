import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, BUILDINGS, PRICES } from '../src/defs.js';
import { WAR } from '../src/warfare.js';
import { ECO } from '../src/economy.js';
import { useRules, LATEST } from '../src/balance.js';
import { newGame, step } from '../src/game.js';

const tables = () => JSON.stringify({ UNITS, BUILDINGS, PRICES, WAR, ECO });

test('older battles are fought with their own numbers, and the tables come back', () => {
  const now = tables();
  useRules(15); const then = tables(); useRules(LATEST);
  assert.equal(tables(), now);
  const old = newGame(3, ['normal'], { balance: false }); assert.equal(old.roster, 15); assert.equal(tables(), then);
  const s = newGame(3, ['normal']); assert.equal(s.roster, LATEST); assert.equal(tables(), now);
  step(old, .05); assert.equal(tables(), then);
  step(s, .05); assert.equal(tables(), now);
});
