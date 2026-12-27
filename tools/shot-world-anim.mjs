// Contact sheets of everything that moves in a working town except soldiers and siege engines: moving building parts,
// people at work and in the streets, animals, cloth, smoke, fire, construction and collapse.
//   SHOTS=dir node tools/shot-world-anim.mjs [subject ...]        (needs Chrome; no arguments = all; LIST=1 names them)
// FRAMES=12, SIZE=440x330, PROFILE=High, PREFIX=before- are optional; BENCH=70 also times the
// synchronization (JavaScript) part of that many frames with the whole town in view. One browser session draws every sheet. The town is
// stepped by the real simulation in fixed ticks, so the same subject shows the same moment before and after a change.
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// A small working town next to the player's keep on open sand. Runs in Node (tests) and, serialized, in the page.
export function buildTown(s, { placeBuilding, TERRAIN, MAP_W }) {
  s.units.clear(); s.events.length = 0;
  s.map.terrain.fill(TERRAIN.SAND); s.map.trees.fill(0); s.map.ore.fill(0); delete s.map.rise; delete s.map.dune;
  const paint = (x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) s.map.terrain[j * MAP_W + i] = t; };
  paint(33, 100, 11, 8, TERRAIN.WATER); paint(46, 95, 15, 6, TERRAIN.FERTILE);
  for (const [x, y] of [[69, 95], [70, 97], [69, 99], [71, 96], [66, 101], [45, 103], [33, 99]]) { const i = y * MAP_W + x; s.map.terrain[i] = TERRAIN.PALM; s.map.trees[i] = 30; }
  paint(47, 92, 2, 2, TERRAIN.ROCK); paint(50, 92, 2, 2, TERRAIN.ROCK); for (const [x, y] of [[50, 92], [51, 92], [50, 93], [51, 93]]) s.map.ore[y * MAP_W + x] = 1;
  const town = {}, put = (type, x, y, rot = 0, key = type) => (town[key] = placeBuilding(s, type, x, y, 0, { free: true, rot }));
  for (let x = 36; x <= 68; x++) for (const y of [90, 94]) put('road', x, y);
  for (const y of [91, 92, 93]) { put('road', 46, y); put('road', 68, y); }
  ['mill', 'bakery', 'blacksmith', 'fletcher', 'spearmaker', 'hovel', 'market'].forEach((t, i) => put(t, 47 + 3 * i, 88));
  ['quarry', 'ironmine', 'chapel', 'bathhouse', 'garden'].forEach((t, i) => put(t, 47 + 3 * i, 92));
  put('hovel', 62, 92, 0, 'hovel2'); put('hovel', 65, 92, 0, 'hovel3');
  put('datefarm', 47, 96); put('wheatfarm', 52, 96); put('teafarm', 57, 96); put('goatfarm', 62, 96); put('woodcutter', 66, 96);
  put('chaikhana', 40, 95); put('fishinghut', 36, 99); put('armoury', 53, 84); put('barracks', 57, 83);
  put('stables', 71, 90); put('greatgate', 63, 83); for (const x of [61, 62, 66, 67]) put('wall', x, 84); put('gatehouse', 68, 84); put('wall', 69, 84);
  s.navVersion++; s.mapVersion++;
  Object.assign(s.res, { wood: 90, stone: 20, iron: 40, wheat: 40, flour: 40, tea: 40, bread: 60, dates: 40, gold: 2000 });
  s.pop.idle = 34; s.pop.popularity = 80;
  return town;
}

// name: [building key or [x, z], distance, yaw, pitch, seconds per frame, options]
// options: work = wait until its worker is at work; up = look-at height offset; run(s, town, tools) prepares the scene;
// fly = keep the first bird of that kind in view, at the distance given;
// tick(s, town, i) runs before every frame; follow(s, town) returns the point to look at.
const near = 3.1;
export const SUBJECTS = {
  mill: ['mill', near, .3, .45, .25, { work: 1 }], quarry: ['quarry', near, .3, .6, .16, { work: 1 }], ironmine: ['ironmine', near, .3, .6, .25, { work: 1 }],
  bakery: ['bakery', near, .3, .5, .25, { work: 1 }], blacksmith: ['blacksmith', near, .3, .5, .1, { work: 1 }], fletcher: ['fletcher', near, .3, .5, .2, { work: 1 }],
  spearmaker: ['spearmaker', near, .3, .5, .13, { work: 1 }], fishinghut: ['fishinghut', near, .5, .6, .55, { work: 1 }], woodcutter: ['woodcutter', 2.6, .5, .5, .12, { work: 1, worker: 1 }],
  datefarm: ['datefarm', 2.6, .5, .5, .22, { work: 1, worker: 1 }], wheatfarm: ['wheatfarm', 2.6, .5, .5, .16, { work: 1, worker: 1 }], teafarm: ['teafarm', 2.6, .5, .5, .2, { work: 1, worker: 1 }],
  goatfarm: ['goatfarm', 4, .3, .6, .3, { work: 1 }], chaikhana: ['chaikhana', 5, .3, .7, .25, { work: 1 }], chapel: ['chapel', near, .3, .45, .2, {}],
  sawyers: ['woodcutter', 2.8, .3, .45, .2, {}], well: ['datefarm', 3.4, .3, .5, .7, {}], home: ['hovel', 3.2, .3, .7, 2.5, {}],
  granary: [[49, 86], near, .3, .45, .35, {}], carrying: ['bakery', 2.4, .5, .5, .08, { carry: 1, worker: 1 }],
  campfire: [[43.5, 87.5], 4, .3, .6, .3, {}], street: [[56, 91], 7, .3, .6, .1, {}],
  play: [[63, 90.5], 3.4, .3, .6, .14, { play: 1 }], hens: [[49.6, 88.3], 2.2, .3, .7, .1, { hens: 1 }], birds: [[48, 86], 3.4, .3, .5, .1, { fly: 'dove' }], dove: [[48, 86], 1.3, .3, .5, .05, { fly: 'dove' }],
  eagles: [[43.5, 83.5], 8, .3, .7, .5, { fly: 'eagle' }], eagle: [[43.5, 83.5], 2.6, .3, .6, .05, { fly: 'eagle' }],
  keepflag: [[43.5, 83.5], 5, .3, .35, .12, { up: 2.6 }], gate: [[64.5, 84.5], 6, .3, .5, .3, {}],
  build: ['barracks', 5, .3, .6, .55, { raise: 'barracks' }], buildmill: ['mill', near, .3, .6, .45, { raise: 'mill' }], buildfar: ['barracks', 12, .3, .8, .55, { raise: 'barracks' }],
  works: [[76, 96], 11, .3, .6, 0, { monument: 'ulughbeg' }], burn: ['fletcher', 4, .3, .5, .35, { fire: 1 }], damaged: ['bakery', 4, .3, .5, .35, { hurt: .2 }],
  collapse: ['barracks', 6, .3, .5, .12, { fell: 'barracks' }], towerfall: [[73, 86], 6, .3, .5, .12, { fell: 'tower' }],
  stables: ['stables', 6.5, -.5, .5, .3, {}], hutcloth: ['fishinghut', 4, -.9, .5, .3, {}],
  night: [[56, 91], 9, .3, .7, .4, { night: 1 }], storm: [[50, 95], 8, .3, .6, .2, { storm: 1 }], rally: ['barracks', 5, .3, .6, .2, { rally: 1 }],
  stations: [[0, 0], 2.7, 0, 1.15, 0, { worker: 1, stations: (globalThis.process?.env.STATIONS || 'quarry,fletcher,spearmaker,chaikhana').split(',') }],
};

async function main() {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SUBJECTS);
  if (process.env.LIST) return console.log(Object.keys(SUBJECTS).join(' '));
  const { hostGame } = await import('./serve.mjs'), { browser, testPage } = await import('./browser.mjs');
  const dir = process.env.SHOTS || '.', [w, h] = (process.env.SIZE || '440x330').split('x').map(Number), frames = +(process.env.FRAMES || 12);
  await mkdir(dir, { recursive: true });
  const game = await hostGame({ port: 0 }), b = await browser(), ctx = await b.newContext();
  try {
    const { page, errors } = await testPage(ctx, game.url, { fast: false, viewport: { width: w, height: h } });
    page.setDefaultTimeout(400000);
    page.on('console', e => { if (e.type() === 'warning') console.log('warn:', e.text().slice(0, 200)); });
    await page.evaluate(async ({ source, w, h, frames: count, profile }) => {
      const [core, { newGame, step }, { TERRAIN, MAP_W }, assets, life] = await Promise.all(['core', 'game', 'defs', 'render-assets', 'street-life'].map(n => import(`./src/${n}.js`)));
      const s = newGame(42), R = window.app.R, town = (0, eval)('(' + source + ')')(s, { ...core, TERRAIN, MAP_W });
      s.ais.forEach(a => { if (a) a.dead = true; });
      window.T = { s, R, town, core, assets, life, MAP_W }; window.app.start(); window.app.state = s;
      R.setProfile(profile); R.setResolution('native'); R.setAO?.('Off'); R.setShadows('on');
      const c = R._dbg.renderer.domElement; document.body.replaceChildren(c); Object.assign(c.style, { position: 'fixed', inset: '0' });
      const tick = (t) => { for (let i = 0; i < Math.round(t / .05); i++) { step(s, .05); } };
      const draw = (dt) => { if (s.events.length) R.handleEvents(s); s.events.length = 0; R.frame(s, dt, dt || 1 / 60, 0); };
      T.tick = tick; T.draw = draw;
      for (const b of s.buildings.values()) assets.wantModel(b.type);
      for (const k of ['ulughbeg', 'tower', 'stables']) assets.wantModel(k);
      for (let i = 0; i < 1400; i++) step(s, .05); // 70 s: everyone has found work
      s.events.length = 0;
      T.sheet = async ([key, dist, yaw, pitch, dt, o]) => {
        let frames = count;
        let b = typeof key === 'string' ? town[key] : null; const u = () => b && s.units.get(b.worker);
        s.storm = 0; s.time = (o.night ? 330 : 90) + s.time % .05;
        if (o.work) for (let i = 0; i < 2400 && !(u()?.anim === 'work' && u().t > .3); i++) step(s, .05);
        if (o.carry) for (let i = 0; i < 2400 && !(u()?.anim === 'walk' && u().carrying && !u().inside && !u().entering); i++) step(s, .05);
        s.events.length = 0;
        if (o.fire) b.fire = { left: 20 }; if (o.hurt) b.hp = b.maxHp * o.hurt; if (o.storm) { s.storm = s.time + 60; }
        if (o.rally) { b.rally = [b.x + 1.5, b.y + 4.6]; R.setSelection?.(new Set(), b.id); }
        let mon = null; if (o.monument) { mon = core.placeBuilding(s, o.monument, 73, 93, 0, { free: true }); mon.raisedAt = 0; mon.works = .02; }
        let fell = o.fell === 'tower' ? core.placeBuilding(s, 'tower', 72, 85, 0, { free: true }) : o.fell && b;
        if (fell) fell.raisedAt = 0;
        if (o.raise) { b.raisedAt = 0; draw(.05); b.raisedAt = s.time - .3; for (const r of R._dbg.bRecs?.values?.() || []) if (r.b === b) r.complete = false; }
        const aim = () => { let x, z;
          if (o.fly) { const p = R._dbg.life.lead[o.fly]; return Object.assign(R.cam, { x: p.x - p.y / Math.tan(pitch) * Math.sin(yaw), y: p.z - p.y / Math.tan(pitch) * Math.cos(yaw), dist: dist + p.y / Math.sin(pitch), yaw, pitch }); } if (o.worker && u()) { x = u().x; z = u().y; } else if (b) { x = b.x + b.w / 2; z = b.y + b.h / 2; } else [x, z] = key;
          const k = (o.up || .45) / Math.max(.3, Math.tan(pitch)); Object.assign(R.cam, { x: x - k * Math.sin(yaw), y: z - k * Math.cos(yaw), dist, yaw, pitch }); };
        if (o.stations) frames = o.stations.length * 2;
        // the scene pass renders once per animation frame of the browser: give it one before every picture
        const beat = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const cols = 4, rows = Math.ceil(frames / cols), sheet = document.createElement('canvas'); sheet.width = cols * w; sheet.height = rows * h; const g = sheet.getContext('2d');
        if (o.fly) { for (let i = 0; i < 100 && !assets.getUnitModel(o.fly); i++) { assets.wantUnit(o.fly); await new Promise(r => setTimeout(r, 200)); } draw(.05); }
        aim(); for (let i = 0; i < 4; i++) { if (o.fly) aim(); draw(.05); await new Promise(r => setTimeout(r, i ? 60 : 350)); } // models, LODs, shaders settle
        if (o.raise) b.raisedAt = s.time - .3;
        for (let i = 0; i < frames; i++) {
          if (o.stations) { // each workplace twice: from above, then from the front
            b = town[o.stations[i >> 1]]; pitch = i % 2 ? .5 : 1.2; if (!(i % 2)) for (let k = 0; k < 1200 && !(u()?.anim === 'work' && u().t > .5); k++) step(s, .05);
            s.events.length = 0; s.time = 90; aim(); for (let k = 0; k < 5; k++) { await beat(); draw(.05); }
          } else if (mon) { mon.works = (i + .5) / frames; } else if (i || !fell) { const n = Math.max(1, Math.round(dt / .1)); for (let k = 0; k < n; k++) { tick(dt / n < .05 ? .05 : dt / n); if (k < n - 1) R._dbg.skip?.(); } }
          if (fell && i === 1) core.removeBuilding(s, fell.id, true);
          aim(); await beat(); draw(dt || .05);
          g.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h, w, h);
          g.fillStyle = '#000a'; g.fillRect((i % cols) * w, Math.floor(i / cols) * h, 74, 18); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(o.stations ? b.type : mon ? 'works ' + mon.works.toFixed(2) : (i * dt).toFixed(2) + ' s', (i % cols) * w + 5, Math.floor(i / cols) * h + 13);
        }
        if (o.fire) { b.fire = null; } if (o.hurt) b.hp = b.maxHp; if (mon) core.removeBuilding(s, mon.id); if (o.rally) { b.rally = null; }
        if (fell && b) { town[key] = core.placeBuilding(s, b.type, b.x, b.y, 0, { free: true }); town[key].raisedAt = 0; }
        return sheet.toDataURL('image/jpeg', .86);
      };
    }, { source: buildTown.toString(), w, h, frames, profile: process.env.PROFILE || 'High' });
    await page.waitForFunction(() => T.assets.modelsReady() && [...T.s.buildings.values()].every(b => ['road', 'wall'].includes(b.type) || T.assets.getModel(b.type)), null, { timeout: 400000 });
    for (const name of names) {
      const t = Date.now(), url = await page.evaluate(a => T.sheet(a), SUBJECTS[name]);
      await writeFile(`${dir}/${process.env.PREFIX || ''}${name}.jpg`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
      console.log(name, ((Date.now() - t) / 1000).toFixed(1) + ' s');
    }
    if (process.env.BENCH) console.log('frame cost', await page.evaluate(n => { // the whole town in view, with two sites going up
      const { s, R, town } = T, ms = []; for (const k of ['mill', 'barracks']) { town[k].raisedAt = s.time - 1; const r = R._dbg.bRecs.get(town[k].id); if (r) r.complete = false; }
      Object.assign(R.cam, { x: 54, y: 92, dist: 24, yaw: .3, pitch: .8 });
      for (let i = 0; i < n; i++) { T.tick(.05); T.draw(.05); if (i > 9) ms.push(R.stats.syncMs); }
      ms.sort((a, b) => a - b); return { median: +ms[ms.length >> 1].toFixed(2), p90: +ms[Math.floor(ms.length * .9)].toFixed(2), calls: R.stats.calls, tris: R.stats.tris };
    }, +process.env.BENCH || 70));
    if (errors.length) console.log('errors', errors.slice(0, 8));
  } finally { await b.close(); await game.close(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
