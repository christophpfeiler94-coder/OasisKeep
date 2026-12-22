// The shipping bakes, measured: planted feet hold the ground, bodies keep their girth, and the drawn soldier follows the
// simulation without trembling, sliding or snapping between acts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { unitBakes } from '../tools/unit-bakes.mjs';
import { UNITS } from '../src/defs.js';
import { heldGear, UNIT_SCALE } from '../src/gait.js';
import { fadeKeys, fadeLead, follow, stepAside, leadWalk, samplePose, swingTo, strikePose, through, visibleAct } from '../src/motion.js';

const units = await unitBakes();
const foot = ['peasant', 'slave', 'engineer', 'archer', 'spearman', 'swordsman', 'halberdier', 'hakim', 'dervish', 'immortal', 'drummer'];
const beasts = ['horsearcher', 'camelknight', 'warelephant'];
const body = u => { const w = u.frames.idle.attributes._wcol; return i => !(w && w.getW(i) > .5); };

// Share of the ground covered that the touching foot slips, over the whole cycle, and the lowest point reached.
// A foot counts as touching while its sole is down at both ends of a key interval; a passing foot must clear the ground.
function slip(u, keys = u.walk, gait = u.gait) {
  const I = u.frames.idle.attributes.position, quarter = i => (I.getZ(i) > 0 ? 1 : 0) + (u.mount && I.getX(i) > -.05 ? 2 : 0);
  const n = keys.length, gear = u.mount ? [] : heldGear(keys.map(k => u.frames[k]), u.frames.idle, u.height), own = body(u), isBody = i => own(i) && !gear[i], H = u.height, step = gait / UNIT_SCALE / n; let sum = 0, count = 0, low = 0, air = 0;
  for (let k = 0; k < n; k++) {
    const a = u.frames[keys[k]].attributes.position, b = u.frames[keys[(k + 1) % n]].attributes.position; const touching = [0, 0, 0, 0], slid = [0, 0, 0, 0]; let any = false;
    for (let i = 0; i < a.count; i++) if (isBody(i)) {
      low = Math.min(low, a.getY(i));
      if (a.getY(i) > .012 * H || b.getY(i) > .012 * H) continue;
      const q = quarter(i); touching[q]++; slid[q] += Math.abs(a.getX(i) - b.getX(i) - step);
    }
    for (let q = 0; q < 4; q++) if (touching[q] > 5) { sum += slid[q] / touching[q] / step; count++; any = true; }
    if (!any) air++;
  }
  return { slip: sum / count, low, air };
}

test('the planted foot of every man holds the ground as he marches', () => {
  for (const kind of foot) {
    const u = units[kind], s = slip(u); 
    assert.ok(u.gait > .7 && u.gait < 1.25, kind + ' gait ' + u.gait);
    assert.ok(UNITS[kind].speed / u.gait < 2.6, kind + ' patters at ' + UNITS[kind].speed / u.gait);
    assert.ok(s.slip < .2, `${kind} slips ${(s.slip * 100).toFixed(0)}%`);
    assert.ok(s.low > -.008, kind + ' sinks ' + s.low);
  }
  const p = units.peasant; assert.ok(slip(p, p.sets.carry, p.gaits.carry).slip < .2);
});

test('hooves stand still under the horse, the camel and the elephant', () => {
  for (const kind of beasts) {
    const u = units[kind], s = slip(u); 
    assert.ok(s.slip < .2, `${kind} slips ${(s.slip * 100).toFixed(0)}%`);
    assert.ok(s.low > -.012, kind + ' sinks ' + s.low);
    if (kind === 'warelephant') assert.equal(s.air, 0, 'an elephant never leaves the ground');
  }
});

test('extra keys keep a turning swordsman as broad as he is', () => {
  const u = units.swordsman, isBody = body(u), I = u.frames.idle.attributes.position, H = u.height, ids = [];
  assert.ok(u.between.attack5.keys.length >= 2);
  for (let i = 0; i < I.count; i++) if (isBody(i) && I.getY(i) > .62 * H && I.getY(i) < .78 * H && Math.abs(I.getZ(i)) < .15 * H) ids.push(i);
  const breadth = key => { // spread of the chest in its widest direction
    const a = u.frames[key.from].attributes.position, b = u.frames[key.to].attributes.position, m = key.mix; let sx = 0, sz = 0, xx = 0, zz = 0, xz = 0;
    for (const i of ids) { const x = a.getX(i) * (1 - m) + b.getX(i) * m, z = a.getZ(i) * (1 - m) + b.getZ(i) * m; sx += x; sz += z; xx += x * x; zz += z * z; xz += x * z; }
    const n = ids.length, A = xx / n - (sx / n) ** 2, C = zz / n - (sz / n) ** 2, B = xz / n - sx * sz / n / n;
    return Math.sqrt((A + C) / 2 + Math.hypot((A - C) / 2, B));
  };
  const full = breadth({ from: 'idle', to: 'idle', mix: 0 });
  for (let i = 0; i <= 60; i++) {
    const key = through(samplePose({}, u.attack, i / 10), u.between);
    assert.ok(breadth(key) > .72 * full, `${key.from}>${key.to} ${key.mix.toFixed(2)} ${(breadth(key) / full).toFixed(2)}`);
  }
  for (const name of [...u.between.attack5.keys, ...u.between.attack1.keys]) for (const v of ['', '~1', '~2']) {
    assert.ok(u.frames[name + v], name + v);
    assert.equal(u.frames[name + v].attributes.uv, u.frames['attack' + name[6] + v].attributes.uv);
  }
});

test('the halberdier thrusts from feet which stay where they are', () => {
  const u = units.halberdier, isBody = body(u), I = u.frames.idle.attributes.position, side = [[], []];
  for (let i = 0; i < I.count; i++) if (isBody(i) && I.getY(i) < .03) side[I.getZ(i) > 0 ? 1 : 0].push(i);
  const at = (key, ids) => { const p = u.frames[key].attributes.position; let x = 0, lo = 1; for (const i of ids) { x += p.getX(i); lo = Math.min(lo, p.getY(i)); } return [x / ids.length, lo]; };
  for (const ids of side) for (const key of u.attack) {
    const [x, lo] = at(key, ids);
    assert.ok(Math.abs(x - at('attack0', ids)[0]) < .01 && lo < .012, key);
  }
  assert.ok(at('attack0', side[0])[0] - at('attack0', side[1])[0] > .15, 'a stance, not at attention');
});

test('arrows start at the head of the drawn arrow', () => {
  for (const kind of ['archer', 'horsearcher']) {
    const [x, y, z] = units[kind].muzzle;
    assert.ok(x > .25 && y > .4 && Math.abs(z) < .14, kind + [x, y, z]);
  }
});

test('a marching man moves evenly between 20 Hz steps and stops on his mark', () => {
  const r = {}, moved = []; let x = 0, now = 10, acc = 0; const v = 2.2, dt = 1 / 60;
  for (let i = 0; i < 90; i++) {
    acc += dt; while (acc >= .05 - 1e-9) { acc -= .05; now += .05; x += v * .05; }
    const d = follow(r, x, 0, now, Math.min(.0499, acc), dt); if (i > 40) moved.push(d / dt);
  }
  assert.ok(Math.max(...moved) / Math.min(...moved) < 1.12, Math.min(...moved) + '..' + Math.max(...moved));
  for (let i = 0; i < 60; i++) { now += dt; follow(r, x, 0, now, 0, dt); }
  assert.ok(Math.abs(r.x - x) < 1e-3);
  follow(r, x + 20, 5, now + .05, 0, dt); assert.equal(r.x, x + 20, 'a jump across the map is not a run');
});

test('he keeps walking until his drawn body has arrived, and stands when he is held up', () => {
  const r = {}, dt = 1 / 60;
  for (let i = 0; i < 30; i++) assert.equal(visibleAct(r, 'walk', 2.2 * dt, dt, 2.2, false), 'walk');
  assert.equal(visibleAct(r, 'idle', 2.2 * dt, dt, 2.2, false), 'walk');
  for (let i = 0; i < 20; i++) visibleAct(r, 'idle', 0, dt, 2.2, false);
  assert.equal(r.act, 'idle');
  for (let i = 0; i < 30; i++) visibleAct(r, 'walk', 0, dt, 2.2, false);
  assert.equal(r.act, 'idle');
  visibleAct(r, 'attack', 2.2 * dt, dt, 2.2, true); assert.equal(r.act, 'attack', 'never while the blow is on its way');
});

test('one act melts into the next: no frame moves a soldier further than a fast swing would', () => {
  for (const kind of ['spearman', 'swordsman', 'archer', 'hakim', 'horsearcher']) {
    const u = units[kind], def = UNITS[kind], r = {}, isBody = body(u), dt = 1 / 60, n = u.frames.idle.attributes.position.count;
    let clock = 0, stride = .13, last = null, worst = 0;
    const show = (act, remaining) => {
      const key = { from: 'idle', to: 'idle', mix: 0 }, lead = fadeLead(r, act, clock, act === 'attack' ? .12 : .15);
      if (act === 'walk') { if (lead) leadWalk(r, key, u.walk, stride, def.speed / u.gait * 8); else samplePose(key, u.walk, stride * 8); }
      if (act === 'attack') { strikePose(key, kind, u.attack, Math.max(0, remaining - lead), def.cd); through(key, u.between); }
      return fadeKeys(r, key, clock);
    };
    const place = key => { const a = u.frames[key.from].attributes.position.array, b = u.frames[key.to].attributes.position.array, m = key.mix, out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = isBody(i) ? a[i * 3] * (1 - m) + b[i * 3] * m : 0; return out; };
    const script = [['idle', 20], ['walk', 40], ['attack', 60], ['idle', 25], ['walk', 17], ['idle', 20], ['attack', 30], ['walk', 20]];
    let before = '';
    for (const [act, frames] of script) for (let i = 0; i < frames; i++) {
      clock += dt; if (act === 'walk') stride = (stride + def.speed * dt / u.gait) % 1;
      const p = place(show(act, Math.max(0, .3 - i * dt) || def.cd - ((i * dt - .3) % def.cd)));
      if (last) { let d = 0; for (let j = 0; j < n; j++) d = Math.max(d, Math.abs(p[j] - last[j])); if (act !== before || i < 16) { if (process.env.GAIT && d > .1) console.log(kind, before, act, i, d.toFixed(3), JSON.stringify(r.shown)); worst = Math.max(worst, d); } }
      last = p; before = act;
    }
    assert.ok(worst < (kind === 'horsearcher' ? .2 : .125), kind + ' ' + worst.toFixed(3));
  }
});

test('turns ease in and out, take the short way round and never overshoot', () => {
  const r = { dir: 3 }; let fastest = 0, prev = 3; const dt = 1 / 60;
  const first = swingTo(r, -3, dt, 13, 14) - 3; assert.ok(first > 0 && first < .02, 'starts gently ' + first);
  for (let i = 0; i < 60; i++) { const d = swingTo(r, -3, dt, 13, 14); fastest = Math.max(fastest, d - prev); prev = d; assert.ok(d <= 2 * Math.PI - 3 + 1e-6); }
  assert.ok(Math.abs(r.dir - (2 * Math.PI - 3)) < 1e-3 && fastest > first);
  const s = { dir: 0 }; for (let i = 0; i < 5; i++) swingTo(s, 3, .05, 4, 3.5); assert.ok(s.dir < 3.5 * .25 + 1e-9);
});

test('a worker eases to his bench and back instead of jumping there', () => {
  const r = {}; stepAside(r, 0, 0, 1 / 60, 6); let most = 0, was = 0;
  for (let i = 0; i < 60; i++) { stepAside(r, .4, 0, 1 / 60, 6); most = Math.max(most, r.ox - was); was = r.ox; }
  assert.ok(most < .05 && Math.abs(r.ox - .4) < .01);
  for (let i = 0; i < 60; i++) stepAside(r, 0, 0, 1 / 60, 6);
  assert.ok(Math.abs(r.ox) < .01);
});
