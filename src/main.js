import { interfaceScale } from './ui-scale.js';
import { interfaceStyle } from './ui-style.js';
import { photoMode } from './ui-photo.js';
import { woodcutterMode } from './ui-woodcutter.js';
// Bootstrap + game loop. Render agent.
import { isKey, norm, paintKeys, fillKeys } from './keys.js';
import { PLAYER, MAP_W, MAP_H } from './defs.js';
import { canPlace } from './core.js';
import { placeBuilding, recruit, orderMove, orderAttack } from './orders.js';
import { newGame } from './game.js';
import { recordBattle, logOrder, STEP } from './journal.js';
import { layRelics } from './relics.js';
import { openMoats } from './moats.js';
import { openPosts } from './towers.js';
import { openTrenches } from './trenches.js';
import { tick } from './battle.js';
import { createPlanner } from './planner.js';
import { replayControls } from './ui-replay.js';
import { createRenderer } from './render.js';
import { savedFidelity } from './fidelity.js';
import { graphicsChoice, webGLFirst, roomyLimits, graphicsRecovery } from './graphics-api.js';
import { createUI } from './ui.js';
import { attachInput } from './ui-input.js';
import { createAudio } from './audio.js';
import { createLord } from './lord.js';
import { DIFFICULTIES, DEFAULT_DIFFICULTY } from './enemy-ai.js';
import { skirmishMaps } from './maps.js';
import { setupOf, gameOptions } from './skirmish.js';
import { createMissionGame, missionById, missionIndex, unlockAll, registerAI, battleName, fullBattleName, applyNames, selectCampaign, campaignOf } from './campaign.js';
import { saveGame, loadGame, importSave } from './save.js';
import { createMenu } from './menu.js';
import { createNet } from './net.js';
import { loading } from './loading.js';
import { arrivals } from './render-assets.js';

const MAX_STEPS = 12;
const canvas = document.getElementById('view');

function fatal(msg) {
  const d = document.createElement('div'); d.id = 'fatal'; d.textContent = msg; document.body.appendChild(d);
}

async function boot() {
  let R, ultra;
  loading.started();
  try {
    const webgl=await webGLFirst(navigator.gpu,graphicsChoice());
    R = createRenderer(canvas,webgl,webgl?{}:await roomyLimits(navigator.gpu));
    await R.ready;
    if(savedFidelity()==='ultra')ultra=R.setFidelity('ultra');      // High stands in until it has arrived
    loading.expect([...R.opening,ultra]);
  } catch (e) { fatal('Oasis Keep could not start graphics. Check that WebGPU or WebGL 2 is enabled.'); throw e; }
  const firstSeed = 1234;
  let savedDiff = DEFAULT_DIFFICULTY; try { const d = localStorage.getItem('oasiskeep.diff'); if (DIFFICULTIES[d]) savedDiff = d; } catch (e) { /* storage blocked */ }
  // skirmish setup: map, one difficulty per rival lord, and whether the rivals stand together or fight each other too
  let sk=setupOf(null,savedDiff);
  try {sk=setupOf(JSON.parse(localStorage.getItem('oasiskeep.skirmish')),savedDiff);}catch{/* invalid or unavailable local storage */}
  const skGame=seed=>recordBattle(newGame(seed,sk.rivals,gameOptions(sk)),{mode:'skirmish',seed,setup:sk});
  const app = {
    planner:createPlanner(),
    diff: savedDiff, skirmish: sk, state: skGame(firstSeed), seed: firstSeed, R, ui: null, input: null, audio: createAudio(),
    speed: 1, lastSpeed: 1, started: false, helpOpen: false, helpFrom: null, realmOpen: false, ended: false, screen: null, mission: null, menu: null,
    mode: { kind: 'select' }, sel: { units: new Set(), building: 0, group: null }, // group: ids when several buildings are selected at once
    setSpeed(n) { if (app.net.playing) { app.net.setSpeed(+n); return; } n = [0, 1, 2, 4].includes(+n) ? +n : 1; if (n) app.lastSpeed = n; app.speed = n; app.ui && app.ui.update(); },
    setMode(m) {
      if(app.replay?.active && m.kind!=='select')return;
      if (m.kind === 'build') { R.wantModel(m.type); app.select(null, 0, true); }
      app.mode = m; app.input.modeChanged(); app.ui.modeChanged();
    },
    select(unitIds, buildingId, quiet, group = null) {
      const before = app.sel.units, next = new Set(unitIds || []);
      if(!next.size||[...next].some(id=>!before.has(id)))app.input?.stopFollowing();
      if ([...next].some((id) => { if (before.has(id)) return false; const u = app.state.units.get(id); return u && u.owner === PLAYER && u.kind !== 'peasant'; })) {
        if (!quiet) app.audio.ui('equip', .52);
        app.audio.ack('select');
      }
      app.sel.units = next; app.sel.building = app.sel.units.size ? 0 : buildingId || 0; app.sel.group = app.sel.building && group?.length > 1 ? [...group] : null;
      R.setSelection(app.sel.units, app.sel.building, app.sel.group); if (app.ui) app.ui.selectionChanged();
    },
    get away() { return !!(app.photo?.active || app.woodcutter?.active); }, // the camera and the keys belong to another view
    overlayOpen() { return app.photo?.active || !app.started || app.helpOpen || app.ended || !!app.screen; },
    dismissOverlay(k) {
      if (app.screen) { app.menu.escape(k); return; }
      if (app.ended) return;
      if (app.helpOpen) { app.closeHelp(); return; }
      if (k === 'Escape') { app.ui.showStart(false); app.menu.show('menu'); return; } // skirmish setup: back to the main menu
      // the setup screen starts with its button only (Enter counts when no other button has the focus)
      if (k === 'Enter' && !/BUTTON|INPUT|SELECT/.test((document.activeElement && document.activeElement.tagName) || '')) app.start();
    },
    start() {
      if (app.helpOpen) { app.closeHelp(); return; }
      if (!app.welcomed) { app.welcomed = true; app.audio.unlock(); app.audio.advisor('welcome'); }
      app.started = true; app.helpOpen = false; app.ui.showStart(false); app.menu && app.menu.hide(); canvas.focus();
    },
    resume() { app.screen = null; app.helpOpen = false; canvas.focus(); },
    showHelp(from = 'game') {
      if (app.ended && from === 'game') return;
      app.helpOpen = true; app.helpFrom = from; app.ui.showStart(true, true);
      document.getElementById('startBtn').textContent = from === 'game' ? 'Resume' : 'Back';
    },
    closeHelp() {
      app.helpOpen = false; app.ui.showStart(false);
      if (app.helpFrom === 'menu') app.menu.show('menu'); else if (app.helpFrom === 'pause') app.menu.show('pause'); else app.resume();
    },
    openPause() { if(app.replay?.active){app.replay.close();return;} if (!app.started || app.ended || app.screen) return; app.menu.show('pause'); },
    // ---------- online battles (net.js) ----------
    startOnline(state) {
      applyNames(null); app.mission = null; app.ended = false; acc = 0; app.audio.reset(); app.lord.reset();
      app.state = state; resetView(); app.started = false; app.start(); app.ui.update(); app.ui.banner('The battle begins');
    },
    quitOnline() { app.net.quit(); app.started = false; app.restart(1234, true); app.ui.showStart(false); app.menu.show('menu'); },
    newSkirmish() { // fresh map, rival picked on the setup card
      app.started = false; app.restart((Math.random() * 1e9) | 0, true); app.ui.showStart(true, false);
    },
    startMission(id) {
      const m = missionById(id); if (!m) return;
      app.mission = { id }; app.ended = false; acc = 0; app.audio.reset(); app.lord.reset();
      app.state = recordBattle(createMissionGame(m),{mode:'campaign',id,all:unlockAll()}); logOrder(app.state,0,['moats']); openMoats(app.state); logOrder(app.state,0,['relics']); layRelics(app.state); logOrder(app.state,0,['posts']); openPosts(app.state); logOrder(app.state,0,['trenches']); openTrenches(app.state); resetView(); app.started = false; app.start(); app.setSpeed(1);
      app.ui.banner(battleName(id));
    },
    retry() { if (app.mission) app.startMission(app.mission.id); else app.restart(app.seed); },
    setDifficulty(d) { // only before the first move: the rival lord and the starting stock are set when the game is made
      if (!DIFFICULTIES[d]) return; app.diff = d; try { localStorage.setItem('oasiskeep.diff', d); } catch (e) { /* storage blocked */ }
      app.setSkirmish({ rivals: sk.rivals.map((r, i) => (i ? r : d)) });
    },
    setSkirmish(patch,seed=app.seed) {
      Object.assign(sk,setupOf({...sk,...patch},app.diff));
      app.diff = sk.rivals[0];
      try { localStorage.setItem('oasiskeep.skirmish', JSON.stringify(sk)); } catch (e) { /* storage blocked */ }
      app.restart(seed, true);
    },
    // ---------- saved games (save.js) ----------
    canSave() { return !app.replay?.active && !app.net.playing && app.started && !app.ended && !app.state.over; },
    saveTitle() {
      const m = app.mission && missionById(app.mission.id);
      if (m) return fullBattleName(m.id);
      return `Skirmish · ${app.state.mapName || skirmishMaps(sk.chart)[sk.map].name} · ${sk.rivals.map((d) => (DIFFICULTIES[d] || {}).label || d).join(', ')}${sk.ffa ? ' · free for all' : ''}`;
    },
    async save(slot = 'auto') {
      if (!app.canSave()) return null;
      const cam = app.woodcutter?.cam || R.cam, meta = { title: app.saveTitle(), mission: app.mission ? app.mission.id : null, seed: app.seed, skirmish: JSON.parse(JSON.stringify(sk)), diff: app.diff,
        cam: { x: cam.x, y: cam.y, yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist }, groups: app.groups };
      return saveGame(slot, app.state, meta);
    },
    async load(slotOrFile) {
      const got = typeof slotOrFile === 'string' ? await loadGame(slotOrFile) : await importSave(slotOrFile);
      if (!got) throw new Error('That save is empty');
      const { state, meta } = got;
      if (meta.mission) { const m = missionById(meta.mission); if (!m) throw new Error('This save is from a battle this version does not have'); m.lords.forEach((_, i) => registerAI(m, i)); }
      applyNames(meta.mission ? missionById(meta.mission) : null); if (meta.mission) selectCampaign(campaignOf(missionById(meta.mission)).id);
      if (!meta.mission && meta.skirmish) { Object.assign(sk,setupOf(meta.skirmish,app.diff));app.diff=sk.rivals[0]; }
      app.mission = meta.mission ? { id: meta.mission } : null; app.seed = meta.seed ?? app.seed;
      app.state = state; app.ended = false; acc = 0; app.audio.reset(); app.lord.reset();
      resetView();
      if (meta.cam) Object.assign(R.cam, meta.cam);
      if (meta.groups) app.groups = meta.groups;
      app.started = false; app.start(); app.setSpeed(1);
      app.ui.banner(`Loaded: ${meta.title || 'saved game'}`);
      return meta;
    },
    restart(seed, keepStartScreen) {
      app.seed = seed == null ? (Math.random() * 1e9) | 0 : seed;
      applyNames(null); app.mission = null; app.state = skGame(app.seed); app.ended = false; acc = 0; app.audio.reset(); app.lord.reset();
      resetView();
      if (!keepStartScreen) { app.start(); if (!app.speed) app.setSpeed(1); }
      return app.state;
    },
  };
  function resetView() { // after app.state is replaced: renderer, camera, selection and HUD start over
    app.photo?.close(); app.woodcutter?.close();
    app.mode = { kind: 'select' }; app.sel = { units: new Set(), building: 0 }; app.groups = {};
    R.reset(app.state); R.setSelection(app.sel.units, 0);
    const P0 = app.state.lords[PLAYER]; Object.assign(R.cam, { yaw: 0.6, pitch: 0.93, dist: 30 }); R.lookAt(P0.x + 4, P0.y + 1); cinema = false;
    app.input.modeChanged(); app.ui.reset(); app.ui.modeChanged();
  }
  let cinema = false; // the main menu slowly circles the oasis while no battle is in progress
  // autosave: every two minutes of a running battle, and whenever the tab is hidden (closing it, switching away)
  const autosave = () => { if (app.canSave()) app.save('auto').catch((e) => console.warn('autosave failed', e)); };
  setInterval(() => { if (app.speed > 0 && !document.hidden && !app.screen) autosave(); }, 120000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });
  // control groups (Ctrl+1..9) — lists of unit ids
  app.groups = {};
  app.groupOf = (ids) => { if (!ids.length) return 0; const k = ids.slice().sort((a, b) => a - b).join(','); for (const n in app.groups) { const g = app.groups[n].filter((id) => app.state.units.has(id)); if (g.length && g.sort((a, b) => a - b).join(',') === k) return +n; } return 0; };
  app.reform = (form) => { // re-dress the selected soldiers in a new formation where they stand
    const ids = []; for (const id of app.sel.units) { const u = app.state.units.get(id); if (u && u.owner === PLAYER && u.kind !== 'peasant') ids.push(u); }
    if (ids.length < 2) return; let gx = 0, gy = 0; for (const u of ids) { gx += u.dx ?? u.x; gy += u.dy ?? u.y; } gx /= ids.length; gy /= ids.length;
    orderMove(app.state, ids.map((u) => u.id), gx, gy, { formation: form, face: ids[0].face ?? ids[0].dir });
  };
  let acc = 0;
  app.net = createNet(app);
  interfaceScale();
  interfaceStyle();
  R.setSound(app.audio);
  app.ui = createUI(app);
  app.input = attachInput(app, canvas);
  app.photo = photoMode(app,canvas);
  app.woodcutter = woodcutterMode(app,canvas);
  const muteBtn = document.getElementById('muteBtn');
  const mmSound = document.getElementById('mmSound');
  const syncMute = () => {
    const off = app.audio.muted;
    if (muteBtn) { muteBtn.textContent = off ? '🔇' : '🔊'; muteBtn.dataset.ktitle = off ? 'Sound off: click to switch on ({mute})' : 'Sound on: click to switch off ({mute})'; muteBtn.title = fillKeys(muteBtn.dataset.ktitle); }
    if (mmSound) { mmSound.classList.toggle('off', off); mmSound.setAttribute('aria-pressed', String(!off)); mmSound.querySelector('b').textContent = off ? 'Sound off' : 'Sound on'; }
    const v = document.getElementById('lordVid'); if (v) v.muted = off; if (app.menu) app.menu.syncSound();
  };
  if (muteBtn) muteBtn.onclick = () => { app.audio.unlock(); app.audio.toggleMute(); syncMute(); };
  if (mmSound) mmSound.onclick = () => { app.audio.unlock(); app.audio.toggleMute(); syncMute(); };
  app.syncMute = syncMute;
  addEventListener('keydown', (e) => { if (!e.repeat && isKey(norm(e), 'mute') && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName)) { app.audio.toggleMute(); syncMute(); } });
  syncMute(); paintKeys();
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button')) app.audio.ui('click', 0.6); }, true);
  R.lookAt(app.state.lords[PLAYER].x + 4, app.state.lords[PLAYER].y + 1);
  app.ui.reset(); app.ui.showStart(false);
  app.lord = createLord(app);
  app.replay=replayControls(app,canvas,()=>{acc=0;resetView();});
  app.menu = createMenu(app); app.menu.show('menu');
  // browsers only allow sound after a click: a title card waits for it, then the lord's welcome plays in the menu
  const gate = document.getElementById('gate');
  const enter = (e) => {
    if (app.audioReady || !loading.over) return; // the bar is still running (loading.js)
    arrivals.calm = true;
    removeEventListener('keydown', enter);
    if (e && e.target && e.target.id === 'gateQuiet' && !app.audio.muted) { app.audio.toggleMute(); syncMute(); } app.audioReady = true; app.audio.unlock();
    gate.classList.add('gone'); setTimeout(() => gate.remove(), 700);
    if (app.screen === 'menu') app.lord.playIntro();
  };
  gate.addEventListener('pointerdown', enter); addEventListener('keydown', enter);
  const menuBtn = document.getElementById('menuBtn'); if (menuBtn) menuBtn.onclick = () => app.openPause();
  await graphicsRecovery(app);

  // automation / play-testing hook. API functions accept the state as an optional first argument.
  const noState = (fn) => (...a) => fn(app.state, ...(a[0] === app.state ? a.slice(1) : a));
  window.__game = {
    get state() { return app.state; },
    get app() { return app; },
    api: {
      placeBuilding: noState((s, type, x, y, owner = PLAYER, opts) => placeBuilding(s, type, x, y, owner, opts)),
      canPlace: noState((s, type, x, y, owner = PLAYER) => canPlace(s, type, x, y, owner)),
      recruit: noState((s, kind, source, from) => recruit(s, kind, source, from)),
      orderMove: noState((s, ids, x, y, opts) => orderMove(s, ids, x, y, opts)),
      orderAttack: noState((s, ids, target) => orderAttack(s, ids, target)),
      setSpeed: (n) => { if (!app.started || app.helpOpen) app.start(); app.setSpeed(n); },
      newGame: (seed, diff) => { if (diff && DIFFICULTIES[diff]) { app.diff = diff; sk.rivals = sk.rivals.map((r, i) => (i ? r : diff)); } return app.restart(seed); },
      setDifficulty: (d) => app.setDifficulty(d),
      start: () => app.start(),
      select: (ids, buildingId) => app.select(ids, buildingId),
      setMode: (m) => app.setMode(typeof m === 'string' ? (m === 'select' || m === 'demolish' ? { kind: m } : { kind: 'build', type: m }) : m),
      lookAt: (x, y) => R.lookAt(x, y),
      step: (n = 1) => { for (let i = 0; i < n; i++) app.replay.active?app.replay.advance():tick(app.state); },
    },
  };

  window.addEventListener('resize', () => R.resize());
  let last = performance.now(), uiT = 1, fpsT = 0, frames = 0, simMs = 0;
  // one part of the frame throwing must never stall the rest: each part is guarded, the error logged and shown once
  const seenErr = new Set();
  function guard(tag, fn) {
    try { fn(); } catch (e) {
      const key = tag + ': ' + (e && e.message);
      if (seenErr.has(key)) return; seenErr.add(key); console.error('[Oasis Keep] ' + tag, e);
      try { app.ui.toast(`Something went wrong (${key.slice(0, 120)}). The game carries on. Please include this message in a bug report.`, 'bad', 15000); } catch (e2) { /* the toast itself failed */ }
    }
  }
  function loop(now) {
    requestAnimationFrame(loop);
    if (app.measuring) { last = now; return; } // the settings finder draws its own town meanwhile (best-settings.js)
    const elapsed = Math.max(0, (now - last) / 1000);
    // Bound simulation catch-up independently from the presented frame
    // counter. Otherwise the HUD shows a minimum of 10 FPS on slow devices.
    const real = Math.min(0.1, elapsed); last = now;
    const s = app.state;
    const online = app.net.playing, pace = online ? app.net.speed : app.overlayOpen() ? 0 : app.speed; // an online battle does not stop for a menu
    if(app.replay.active){
      guard('playback',()=>app.replay.frame(real));
      if(s!==app.state||app.replay.seeking)return;
    }else if (online) { const t0 = performance.now(); guard('online', () => app.net.frame(real)); simMs += performance.now() - t0; if (app.state !== s) return; }
    else if (!app.overlayOpen() && app.speed > 0 && !s.over) {
      acc += real * app.speed; let n = 0; const t0 = performance.now();
      guard('sim', () => { while (acc >= STEP && n < MAX_STEPS) { tick(s); acc -= STEP; n++; if (s.over || performance.now() - t0 > 40) break; } });
      if (acc > STEP * 2) acc = 0; // could not keep up: drop the backlog rather than spiral
      if (acc >= STEP && n === 0) acc = 0; // a step that throws must not pile up a backlog
      simMs += performance.now() - t0;
    }
    if (s.simErrors && s.simErrors.length > (s.simErrShown || 0)) { const k = s.simErrors[s.simErrors.length - 1]; s.simErrShown = s.simErrors.length; guard('ui', () => app.ui.toast(`Something went wrong (${k.slice(0, 120)}). The game carries on. Please include this message in a bug report.`, 'bad', 15000)); }
    if (s.events.length) { guard('fx', () => R.handleEvents(s)); guard('ui events', () => app.ui.handleEvents(s.events)); guard('audio events', () => app.audio.handleEvents(s, s.events)); s.events.length = 0; }
    guard('select', () => {
      // prune dead selection
      if (app.sel.units.size) { let ch = false; for (const id of app.sel.units) if (!s.units.has(id)) { app.sel.units.delete(id); ch = true; } if (ch) app.ui.selectionChanged(); }
      else if (app.sel.group?.some((id) => !s.buildings.has(id))) { const left = app.sel.group.filter((id) => s.buildings.has(id)); app.select(null, left[0] || 0, false, left); }
      else if (app.sel.building && !s.buildings.has(app.sel.building)) app.select(null, 0);
      if (s.over && !app.ended && !app.replay.active) { app.photo.close(); app.woodcutter.close(); app.ended = true; app.setMode({ kind: 'select' }); app.ui.update(); app.replay.availability(); if (s.mission) app.menu.missionEnd(s.over); else app.ui.showEnd(s.over); }
    });
    if ((app.screen === 'menu' || app.screen === 'camp' || app.screen === 'opts') && !(app.started && !app.ended)) { // menu backdrop: a slow circle over the oasis
      if (!cinema) { cinema = true; Object.assign(R.cam, { pitch: 0.6, dist: 60 }); R.lookAt(MAP_W / 2, MAP_H / 2 + 1); }
      R.cam.yaw += real * 0.035;
    }
    if(pace || s.over)app.planner.frame(s);
    guard('input', () => app.photo.active ? app.photo.frame(real) : app.woodcutter.active ? app.woodcutter.frame(real) : app.input.frame(real));
    guard('render', () => R.frame(s, !pace || s.over ? 0 : real * Math.min(2, pace), real, app.replay.active ? app.replay.fraction : online ? app.net.battle.acc : acc));
    guard('routes',app.input.drawRoutes);
    uiT += real; if (uiT > 0.15) { uiT = 0; guard('ui', () => { app.ui.update(); app.menu.updateHUD(); app.audio.frame(s, R.cam, s.over ? 0 : pace); app.lord.tick(s); }); }
    frames++; fpsT += elapsed;
    if (fpsT >= 1) { app.fps = frames / fpsT; app.ui.setFps(`${Math.round(app.fps)} fps · ${+R.pixelRatio.toFixed(3)}× · sim ${(simMs / frames).toFixed(1)} ms${R.lowQuality ? ' · low quality' : ''}`); frames = 0; fpsT = 0; simMs = 0; }
  }
  requestAnimationFrame(loop);
}
boot();
