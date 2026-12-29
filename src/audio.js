// Sound: advisor voice lines, soldier acknowledgements and (when present) music.
// Everything is lazy: nothing decodes until the first user gesture unlocks audio.
import { weatherFx, skyAt } from './fxprefs.js';
import { MIXES, soundPath, surface, surroundings, localPoint, doppler, approach } from './acoustics.js';
import { PLAYER, BUILDINGS, UNITS } from './defs.js';
import { createSfx } from './sfx.js';
import { uproar } from './fray.js';
import { loadFoley, contactSound, impactSound, wheelSound } from './foley.js';

const LS = 'oasiskeep.audio';
const prefs = (() => { try { return { voice: 0.9, music: 0.45, sfx: 0.6, muted: false, ...JSON.parse(localStorage.getItem(LS) || '{}') }; } catch (e) { return { voice: 0.9, music: 0.45, sfx: 0.6, muted: false }; } })();
// the sound effects and voices in groups, each with its own volume (prefs.mix) and switch (prefs.off) in Options > Sound
export const CHANNELS = {
  steps:['Footsteps','Boots and hooves on sand, grass, snow, mud, wood and stone','sfx','step'],
  landscape:['Oasis','Moving water, palm leaves, birds and crickets','sfx','bird'],
  work: ['Workers', 'Chopping, mining, workshops, cranes, carts, goats and deliveries', 'sfx', 'chop'],
  build: ['Building', 'Masonry, woodwork, repairs and demolition', 'sfx', 'masonry'],
  battle: ['Battle', 'Blades, shields, arrows, war cries, war drums and siege engines', 'sfx', 'parry'],
  nature: ['Fire and weather', 'Flames, firefighting, wind, rain and locusts', 'sfx', 'fire'],
  notice: ['Signals', 'War horn, coins, letters, finished research', 'sfx', 'chime'],
  click: ['Clicks and orders', 'Buttons, unit selection and commands', 'sfx', 'order'],
  advisor: ['Advisor', 'Warnings and news', 'voice', 'a-welcome'],
  soldiers: ['Soldiers\' replies', '“Ready!” when you select or order them', 'voice', 's-sel-ready'],
  lord: ['Lords\' video scenes', 'Off: no scenes, the advisor speaks instead', 'voice', null],
};
const CH = { chop: 'work', pick: 'work', anvil: 'work', saw: 'work', scythe: 'work', goat: 'work', drop: 'work', place: 'build', tear: 'build', fire: 'nature', whoosh: 'nature', hiss: 'nature', swarm: 'nature', rain: 'nature', coin: 'notice', horn: 'notice', letter: 'notice', chime: 'notice', click: 'click' }; // everything else: battle
const TOOL_GAIN={anvil:.48,lathe:.38,pulley:.48,ripsaw:.38,drawSaw:.34,decant:.42,sledge:.46,spade:.3,spill:.26};
Object.assign(CH,{
  step:'steps',hoof:'steps',bird:'landscape',cricket:'landscape',
  scoop:'nature',castWater:'nature',quench:'nature',
  joint:'work',spade:'work',spill:'work',cartRoad:'work',cartEarth:'work',
  masonry:'build',pegs:'build',finish:'build',honour:'notice',
  equip:'click',order:'click',attackOrder:'click',
});
if(!MIXES.includes(prefs.spatial))prefs.spatial=MIXES[0];
for (const k of ['mix', 'off']) if (!prefs[k] || typeof prefs[k] !== 'object') prefs[k] = {};
const level = (c) => (prefs.off[c] ? 0 : prefs.mix[c] ?? 1);
const savePrefs = () => { try { localStorage.setItem(LS, JSON.stringify(prefs)); } catch (e) {} };

// advisor line per game situation, with its own cooldown in real seconds
const ADVISOR = {
  welcome: ['a-welcome', 0], wave: ['a-raiders-gather', 20], attack: ['a-under-attack', 60], repelled: ['a-raid-repelled', 30],
  foodlow: ['a-food-low', 90], starve: ['a-food-low', 60], unpop: ['a-pop-low', 90], pophigh: ['a-pop-high', 400], housing: ['a-housing-full', 120],
  gold: ['a-gold-empty', 120], breach: ['a-wall-breached', 45], keep: ['a-keep-attacked', 40], win: ['a-victory', 0], lose: ['a-defeat', 0], cantbuild: ['a-cant-build', 8],
};
const ACK = {
  select: ['s-sel-ready', 's-sel-orders', 's-sel-command'],
  move: ['s-mov-out', 's-mov-way', 's-mov-wish'],
  walls: ['s-mov-walls'],
  attack: ['s-atk-oasis', 's-atk-charge', 's-atk-into'],
};
const FORT = { wall: 1, palisade: 1, gatehouse: 1, greatgate: 1, tower: 1, watchtower: 1, bastion: 1 };

export function createAudio() {
  let sfxGain = null, sfx = null, advGain = null, ackGain = null;
  let ctx = null, voiceGain = null, musicGain = null, clips = null, music = null;
  const buffers = new Map(), last = {}, queue = [];
  let speaking = false, lastAck = -9, ackI = 0, held = false, ducked = false;
  const now = () => performance.now() / 1000;

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    voiceGain = ctx.createGain(); voiceGain.connect(ctx.destination); advGain = ctx.createGain(); advGain.connect(voiceGain); ackGain = ctx.createGain(); ackGain.connect(voiceGain);
    musicGain = ctx.createGain(); musicGain.connect(ctx.destination);
    sfxGain = ctx.createGain(); { const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 6; sfxGain.connect(c); c.connect(ctx.destination); } // a big battle must not clip
    sfx = createSfx(ctx, sfxGain);
    loadFoley(ctx, sfx.takes);
    import('../assets/audio/sfx.js').then((m) => sfx.load(m.SFX, m.LEVEL)).catch(() => {}); // recorded takes; the made-up ones stand in until then
    applyVol();
    import('../assets/audio/music.js').then((m) => { music = { tracks: m.MUSIC, cur: null, src: null, want: 'peace' }; playMusic(); }).catch(() => {}); // optional
  }
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, unlock, { capture: true, passive: true });
  import('../assets/audio/voices.js').then((m) => { clips = m.VOICES; pump(); }).catch(() => {}); // fetch early, decode on demand

  function applyVol() {
    if (!ctx) return;
    voiceGain.gain.value = prefs.muted ? 0 : prefs.voice; advGain.gain.value = level('advisor'); ackGain.gain.value = level('soldiers');
    // Keep alerts intelligible in a busy melee, then fade the town back in.
    const ramp=prefs.muted?.006:ducked||speaking?.043:.18;
    musicGain.gain.setTargetAtTime(prefs.muted ? 0 : prefs.music*(ducked?.3:speaking?.52:1),ctx.currentTime,ramp);
    if(sfxGain)sfxGain.gain.setTargetAtTime(prefs.muted ? 0 : prefs.sfx*(ducked?.45:speaking?.68:1),ctx.currentTime,ramp);
  }
  async function buffer(key) {
    if (buffers.has(key)) return buffers.get(key);
    const src = (clips && clips[key]) || (music && music.tracks[key]); if (!src) return null;
    const p = Promise.resolve(typeof src === 'function' ? src() : src)
      .then((b64) => ctx.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer)).catch(() => null);
    buffers.set(key, p); return p;
  }
  async function playClip(key, gain, onEnd) {
    const b = await buffer(key); if (!b) { onEnd && onEnd(); return; }
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(gain); s.onended = () => onEnd && onEnd(); s.start();
  }
  // advisor lines never overlap: queue, newest-important first, drop stale ones
  function pump() {
    if (speaking || held || !ctx || !clips || prefs.muted) return;
    const t = now(); while (queue.length && t - queue[0].t > queue[0].age) queue.shift();
    const it = queue.shift(); if (!it) return;
    speaking=true;applyVol();
    playClip(it.key,advGain,()=>{speaking=false;applyVol();setTimeout(pump,250);});
  }
  function advisor(what, urgent) {
    const a = ADVISOR[what]; if (!a) return;
    if (self.onLine && self.onLine(what)) { last[what] = now(); return; } // the lord says it himself, on video
    if (prefs.muted || !level('advisor')) return;
    const t = now(); if (last[what] !== undefined && t - last[what] < a[1]) return; last[what] = t;
    const it = { key: a[0], t, age: what === 'welcome' || what === 'win' || what === 'lose' ? 40 : 10 }; if (urgent) queue.unshift(it); else queue.push(it); if (queue.length > 3) queue.length = 3; pump();
  }
  function ack(kind) {
    if (!ctx || !clips || prefs.muted || speaking || held || !level('soldiers')) return;
    const t = now(); if (t - lastAck < 1.2) return; lastAck = t;
    const list = ACK[kind]; if (!list) return; playClip(list[ackI++ % list.length], ackGain);
  }

  // music: calm and battle pools; tracks play through and crossfade into the next one of the same mood
  const FADE = 4;
  function playMusic(force) {
    if (!music || !ctx) return;
    const want = music.want === 'battle' ? 'battle' : 'peace';
    const pool = Object.keys(music.tracks).filter((k) => k.startsWith(want));
    if (!pool.length || (!force && music.cur && music.cur.startsWith(want))) return;
    const others = pool.filter((k) => k !== music.cur), key = (others.length ? others : pool)[(Math.random() * (others.length || pool.length)) | 0];
    const old = music.src; music.cur = key; clearTimeout(music.next);
    buffer(key).then((b) => {
      if (!b || music.cur !== key) return;
      const t = ctx.currentTime, g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + FADE); g.connect(musicGain);
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start(t);
      if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + FADE); try { old.s.stop(t + FADE + 0.1); } catch (e) {} }
      music.src = { s, g };
      music.next = setTimeout(() => { if (music.cur === key) playMusic(true); }, Math.max(1, b.duration - FADE - 0.5) * 1000);
      // warm the other track of this mood so the next crossfade has no gap
      const nxt = pool.find((k) => k !== key); if (nxt) setTimeout(() => buffer(nxt), 5000);
    });
  }
  function mood(m) { if (!music) return; if (music.want !== m) { music.want = m; playMusic(); } }

  // ---- watching the game ----
  let keepHp = -1, threat = false, calmT = 0, monthGold = null, brawl = 0, lull = 9;
  const BATTLE = 12; // men in the player's fight before the music turns to it
  function nearKeep(state, r) {
    const k = state.buildings.get(state.keepId[PLAYER]); if (!k) return 0;
    const cx = k.x + k.w / 2, cy = k.y + k.h / 2; let n = 0;
    for (const u of state.units.values()) if (u.owner !== PLAYER && state.team[u.owner] !== state.team[PLAYER] && Math.abs(u.x - cx) < r && Math.abs(u.y - cy) < r) n++;
    return n;
  }
  // ---- sound effects: louder the nearer the camera looks at the spot, panned left or right of it ----
  let cam=null,world=null,room=0,birdTime=0,nextBed=0,nextStep=0,nextFly=0;
  // Synchronous volleys share a cooldown. Keep the loudest source of each
  // sound after distance, walls and channel settings, regardless of unit order.
  const volley=new Map();
  function positioned(batch, name, x, y, k = 1, h=.44, options) {
    if (!sfx || prefs.muted || !prefs.sfx || !cam || !world) return;
    k *= level(options?.channel || CH[name] || 'battle'); if (!k) return;
    const path=soundPath(world,cam,x,y,h,prefs.spatial,room);
    if(!path)return;
    const gain=k*path.gain;
    if(options)Object.assign(path,options);
    if(!batch)sfx.play(name,gain,path.pan,path);
    else if(gain>(batch.get(name)?.gain??0))batch.set(name,{gain,path});
  }
  const at=positioned.bind(null,null);
  const inVolley=positioned.bind(null,volley);
  // All drums keep the same time, so one stroke is heard for all of them: the nearest to the camera.
  function nearestDrum(events){
    let best=null,bd=Infinity;
    for(const e of events)if(e.type==='drum'){const d=cam?(e.x-cam.x)**2+(e.y-cam.y)**2:0;if(d<bd||best&&e.stroke!==best.stroke){bd=d;best=e;}}
    return best;
  }
  // Called on the rendered stride boundary. No timer guessing a walk rate
  // and no new events or random numbers in the deterministic simulation.
  function footstep(s,x,h,y,mount,strength=1){
    if(!sfx||!cam||cam.dist>31||prefs.muted||!prefs.sfx||!level('steps')||ctx.currentTime<nextStep)return;
    const radius=mount?9:6.5;
    if((x-cam.x)**2+(y-cam.y)**2>radius*radius)return;
    const path=soundPath(s,cam,x,y,h+.09,prefs.spatial,room,.78);
    if(!path)return;
    path.ground=surface(s,x,y,weatherFx());path.mount=mount;
    const fade=Math.min(1,(31-cam.dist)/18);
    const sound=mount==='warelephant'?'stomp':mount?'hoof':'step';
    const weight=mount==='warelephant' ? .56 : mount ? .5 : .35;
    if(sfx.play(sound,path.gain*level('steps')*fade*weight*strength,path.pan,path))
      nextStep=ctx.currentTime+.041;
  }
  function flyby(s,x,h,y,vx,vh,vy,heavy){
    if(!cam||!sfx||prefs.muted||!prefs.sfx||cam.dist>22||ctx.currentTime<nextFly||!level('battle'))return;
    const range=Math.hypot(x-cam.x,h-.66,y-cam.y);
    if(range>5.6)return;
    const path=soundPath(s,cam,x,y,h,prefs.spatial,room);
    if(!path)return;
    const duration=heavy?.32:.19;
    const rate=approach(cam,x,h,y,vx,vh,vy);
    const tx=x+duration*vx,tz=y+duration*vy,th=h+duration*vh;
    const after=approach(cam,tx,th,tz,vx,vh,vy);
    if(rate<0||after>0)return;
    const to=localPoint(cam,tx,tz,th);
    path.flight={to,pan:Math.max(-.9,Math.min(.9,to[0]/4)),fromRate:doppler(rate),toRate:doppler(after),duration,heavy};
    if(!sfx.play('flyby',path.gain*level('battle')*(heavy?.58:.35),path.pan,path))return;
    nextFly=ctx.currentTime+.18;
    return true;
  }
  const ui = (name, k = 0.7) => { if (sfx && !prefs.muted && prefs.sfx) sfx.play(name, k * level(CH[name] || 'battle')); };
  // The smith and turner follow the visible hammer and bow strokes.
  const JOB = { woodcutter: 'chop', quarry: 'pick', marblequarry: 'pick', ironmine: 'pick', fletcher: 'saw', tannery: 'saw', wheatfarm: 'scythe', datefarm: 'scythe', teafarm: 'scythe', goatfarm: 'goat' };
  let workT = 0, fireT = 0;
  function sounds(state, e, at) {
    switch (e.type) {
      case 'hit': case 'block': case 'parry': {
        const u=state.units.get(e.target||e.id),sound=contactSound(e,u);
        const force=(sound==='ram'||sound==='timber') ? .79 : e.arrow ? .43 : e.type==='hit' ? .51 : .63;
        at(sound,e.x,e.y,force,(u?.floorH||0)+.46);
        break;
      }
      case 'drum': at('drum', e.x, e.y, [1, .62, .84, .62][e.stroke], .55, {stroke:e.stroke}); break;
      case 'arrow': at(state.units.get(e.source)?.kind==='crossbowman'?'bolt':'bow', e.from[0], e.from[1], .45); break;
      case 'boulder': at('windlass',e.from[0],e.from[1],.58);break;
      case 'death': if (e.kind !== 'peasant' && UNITS[e.kind] && UNITS[e.kind].siege) at('collapse', e.x, e.y, 0.5); else at('death', e.x, e.y, 0.5); break;
      case 'build': {
        const type=e.mount||state.buildings.get(e.id)?.type;
        const stone=BUILDINGS[type]?.cost?.stone||FORT[type];
        if(state.time>.5)at(type==='palisade'?'pegs':stone?'masonry':'place',e.x,e.y,.69);
        break;
      }
      case 'developed': at('finish',e.x,e.y,.65);break;
      case 'destroyed': at('collapse', e.x, e.y, .8); break;
      case 'demolish': at('tear', e.x, e.y, 0.6); break;
      case 'deliver': at(e.res==='gold'?'coin':'drop',e.x,e.y,.35,.44,{channel:'work'});break;
      case 'charge': at('gallop', e.x, e.y, 0.8); break;
      case 'brace': at('ram',e.x,e.y,.66,.5,{rate:1.18});break;
      case 'cry': at(e.cry==='hold'?'shieldwall':'warcry',e.x,e.y,Math.min(.95,(e.cry==='volley'?.42:.6)+.02*e.n),.6,e.cry==='volley'?{rate:1.12}:{});break;
      case 'salvo': at('salvo',e.x,e.y,.8,.6);break;
      case 'whirl': at('whirl',e.x,e.y,.67);break;
      case 'promoted': at('honour',e.x,e.y,.49,.68);break;
      case 'horn': at('horn',e.x,e.y,.72,.72);break;
      case 'heal': at('heal', e.at[0], e.at[1], 0.4); break;
      case 'ignite': at('whoosh', e.x, e.y, 1); break;
      case 'scoop': at('scoop', e.x, e.y, .56, .3); break;
      case 'splash': at('castWater', e.x, e.y, .6, .55); break;
      case 'doused': if (!e.bucket) at('hiss', e.x, e.y, .8); break; // a thrown bucket hisses on landing
      case 'repair': at('pegs', e.x, e.y, .71); break;
      case 'dug': at('plip',e.x+.5,e.y+.5,.6,.1,{channel:'build'});break;
      case 'burrow': at('collapse',e.x,e.y,.6,.2,{rate:.7});break;
      case 'erupt': at('breach',e.x,e.y,.95,.1,{rate:.6});break;
      case 'cavein': at('collapse',e.x,e.y,.7,.2,{rate:.85});break;
      case 'rumble': at('breach',e.x,e.y,.8,.3,{rate:.45});break;
      case 'crawl': at('scoop',e.x,e.y,.4,.4);break;
      case 'spice': at('scoop',e.x,e.y,.6,.3,{channel:'work'});break;
      case 'marble': at(e.open?'masonry':'pick',e.x,e.y,.7,.2,{channel:'work'});break;
      case 'relic': if((e.open||e.taken)&&e.owner===PLAYER)ui('chime',.7);else at('pick',e.x,e.y,.7,.2,{channel:'work'});break;
      case 'dock': at('timber',e.x,e.y,.58,1.1);break;
      case 'ladder': at('windlass',e.x,e.y,.46,.88);break;
      case 'resupply': at('masonry',e.x,e.y,.42,.4,{channel:'battle'});break;
      case 'sapping': at('pick',e.x,e.y,.51,.1,{channel:'battle'});break;
      case 'mine': at('breach',e.x,e.y,.84,.16,{rate:.78});break;
      case 'oil': at('pour',e.x,e.y,.74);break;
      case 'pack': { const u = state.units.get(e.id); if (u) at('windlass', u.x, u.y, 0.57); break; }
      case 'caravan': ui('coin', 0.8); break;
      case 'wave': ui('horn', 0.8); break;
      case 'letter': ui('letter'); break;
      case 'research': case 'upgrade': if (e.type === 'research' || e.owner === PLAYER) ui('chime', 0.6); break;
      case 'story': ui('chime', 0.5); break;
      case 'locusts': ui('swarm'); break;
      case 'month': if (state.eco.lastMonth && state.eco.lastMonth.gold > 0) ui('coin', 0.25); break;
    }
  }
  // the town at work: every now and then one of the workers near the camera is heard, and fires crackle
  function ambience(state) {
    if (!sfx || !cam) return;
    sfx.setWind(prefs.muted||!prefs.sfx ? 0 : level('nature') * (state.storm > state.time && weatherFx() ? 0.55 : 0.035));
    const rain=weatherFx()&&state.rainUntil>state.time?Math.min(1,(state.rainUntil-state.time)/4):0;
    sfx.setRain(prefs.muted||!prefs.sfx?0:rain*level('nature'));
    const t = now();
    if(prefs.muted||!prefs.sfx){sfx.field(cam,null);return;}
    if(t>=nextBed){
      nextBed=t+.22;
      const land=surroundings(state,cam),day=skyAt(state.time).day;
      const nature=level('landscape'),street=level('work')*(.22+.78*day);
      room=land.room;
      const active=cam.dist<58&&prefs.spatial!=='Simple';
      const audible=nature*(land.water[0]+land.leaves[0])+street*land.street[0];
      sfx.field(cam,active&&audible?land:null,{street,water:nature,leaves:nature});
      if(active&&nature&&land.leaves[0]>.065&&t>birdTime&&!(weatherFx()&&state.storm>state.time)){
        birdTime=t+3+Math.random()*7;
        const [w,left,,forward]=land.leaves;
        at(day>.47?'bird':'cricket',cam.x-left*4/w,cam.y-forward*4/w,.48*w+.22,day>.47?1.95:.15);
      }
    }
    if (t > workT && level('work')) {
      workT = t + 0.25 + Math.random() * 0.35; let pick = null, n = 0;
      if (cam.dist < 60) for (const u of state.units.values()) { if (u.kind !== 'peasant' || u.anim !== 'work' || Math.abs(u.x - cam.x) > 16 || Math.abs(u.y - cam.y) > 16) continue; if (Math.random() < 1 / ++n) pick = u; }
      const b = pick && state.buildings.get(pick.job); if (b && JOB[b.type]) at(JOB[b.type], pick.x, pick.y, 0.55);
    }
    if (t > fireT && (state.burning || state.buildings.size)) { fireT = t + 0.5; for (const b of state.buildings.values()) if ((b.fire || (b.lit && b.lit <= state.time)) && Math.abs(b.x - cam.x) < 20 && Math.abs(b.y - cam.y) < 20) { at('fire', b.x, b.y, 0.8); break; } }
  }
  function handleEvents(state, events) {
    world=state;
    volley.clear();
    const drum=nearestDrum(events);
    for (const e of events) if (e.type !== 'drum' || e === drum) sounds(state, e, inVolley);
    for (const [name,{gain,path}] of volley) sfx.play(name,gain,path.pan,path);
    for (const e of events) {
      if (e.type === 'build') { const b = state.buildings.get(e.id); if (b && b.owner === PLAYER && state.time > 2 && self.onBuild) self.onBuild(b.type); }
      else if (e.type === 'wave') advisor('wave', true);
      else if (e.type === 'advise') { if (ADVISOR[e.key]) advisor(e.key); }
      else if (e.type === 'destroyed' && e.owner === PLAYER && FORT[e.btype]) advisor('breach', true);
      else if (e.type === 'month') {
        if ((state.res.gold || 0) < 5 && state.time > 120) advisor('gold');
        if (state.pop.popularity >= 80) advisor('pophigh');
      }
    }
  }
  function frame(state, camera, speed) { // ~6 times a second from the UI tick; speed 0: paused
    world=state;cam = camera || cam; self.speed = speed;
    if (sfx) sfx.setRoar(!speed || !cam || prefs.muted || !prefs.sfx ? 0 : .5 * level('battle') * uproar(state, cam));
    if (speed) ambience(state); else if (sfx){sfx.setWind(0);sfx.setRain(0);sfx.field(cam,null);}
    if (state.over) { if (!last.end) { last.end = 1; advisor(state.over === 'win' ? 'win' : 'lose', true); mood('peace'); } return; }
    last.end = 0;
    const k = state.buildings.get(state.keepId[PLAYER]);
    if (k) { if (keepHp >= 0 && k.hp < keepHp - 1) advisor('keep', true); keepHp = k.hp; }
    const n = nearKeep(state, 22);
    if (n > 0) { calmT = 0; if (!threat) { threat = true; advisor('attack', true); } }
    else if (threat) { calmT += 0.15; if (calmT > 8) { threat = false; advisor('repelled'); } }
    lull = brawl >= BATTLE || threat ? 0 : lull + .15; // the music follows the army, and stays a while after the last blow
    mood(lull < (music?.want === 'battle' ? 9 : .1) ? 'battle' : 'peace');
  }
  function reset() {
    world=cam=null;room=nextBed=0;sfx?.field(null,null);sfx?.setRain(0);sfx?.setWind(0);sfx?.setRoar(0);brawl=0;lull=9;
    keepHp = -1; threat = false; calmT = 0; queue.length = 0; for (const k in last) delete last[k]; mood('peace');
  }

  // a spoken video scene holds the advisor queue and ducks the music
  function hold(on) {
    held = !!on; ducked = !!on; applyVol();
    if (!on) setTimeout(pump, 300);
  }
  const self = {
    onLine: null, onBuild: null, // set by the lord's video scenes (lord.js)
    advisor, ack, hold, ui, handleEvents, frame, reset, unlock,
    footstep,flyby,
    fight(men){brawl=men;}, // how many men stand in the player's fight (ui-fray.js)
    cheer(x,y){at('cheer',x,y,.85,.7);},
    wheel({x,y,z,ground,load},heavy){
      if(!cam||cam.dist>=30)return;
      const fade=Math.min(1,(30-cam.dist)/17);
      const soft=ground==='snow'||ground==='mud';
      const gain=(heavy?.54:.32+.036*load)*fade*(soft?.68:1);
      const rate=(heavy?1:1.08-load*.047)*(soft?.92:1);
      at(wheelSound(heavy,ground),x,z,gain,y,{rate});
    },
    release(x,y,h,weight){at('sling',x,y,.63,h,{rate:weight>1?.83:1});},
    quench(x,y,h){at('quench',x,y,.63,h);},
    impact(x,y,h,material,weight,burning){
      at(impactSound(material,burning),x,y,weight>1?.96:.81,h,{rate:weight>1?.84:1});
    },
    arrowLand(x,y,h,material){
      at(material==='water'?'plip':material==='stone'?'chink':'shaft',x,y,.46,h);
    },
    tool(name,x,y,h,rate=1){
      // Fade the small, repeated details as the camera pulls out over the city.
      if(!cam||cam.dist>=36)return;
      at(name,x,y,TOOL_GAIN[name]*Math.min(1,(36-cam.dist)/15),h,{channel:'work',rate});
    },
    setDown(x,y,h,stone=false){at(stone?'chink':'joint',x,y,.49,h,{channel:'work',rate:stone?.76:1});},
    complete(x,y,h){at('finish',x,y,.55,h);},
    debris(x,y,h,timber){at(timber?'shield':'chink',x,y,.21,h,{rate:.81});},
    get spatial(){return prefs.spatial;},
    setSpatial(mode){
      if(!MIXES.includes(mode))return;
      prefs.spatial=mode;nextBed=0;savePrefs();
      if(mode==='Simple')sfx?.field(null,null);
    },
    testSpatial(){
      if(!sfx||prefs.muted||!level('steps'))return;
      for(const sign of [-1,1])setTimeout(()=>{
        if(prefs.muted||!level('steps'))return;
        const pan=sign*.76;
        sfx.play('step',.74*level('steps'),pan,{ground:'stone',mode:prefs.spatial,room:.74,
          loss:0,cutoff:15600,position:[sign*3,.1,-1.7],pan});
      },sign<0?15:390);
    },
    get muted() { return prefs.muted; },
    get volumes() { return { music: prefs.music, voice: prefs.voice, sfx: prefs.sfx }; },
    toggleMute() { prefs.muted = !prefs.muted; savePrefs(); applyVol(); if (prefs.muted) queue.length = 0; return prefs.muted; },
    // one group of sounds: { on, v }. setChannel(c, { v }) or ({ on }); sample(c) lets the player hear it
    channel: (c) => ({ on: !prefs.off[c], v: prefs.mix[c] ?? 1 }), level,
    setChannel(c, { on, v }) {
      if (v !== undefined) { prefs.mix[c] = Math.max(0, Math.min(1, v)); on = v > 0; if (!v) prefs.mix[c] = 1; } // pulled to 0: off; switched on again it is back at full
      if (on !== undefined) { if (on) delete prefs.off[c]; else prefs.off[c] = 1; }
      if (c === 'advisor' && !on) queue.length = 0; savePrefs(); applyVol();
    },
    resetChannels() { prefs.mix = {}; prefs.off = {}; Object.assign(prefs, { voice: 0.9, music: 0.45, sfx: 0.6, spatial:MIXES[0] }); savePrefs(); applyVol(); },
    sample(c) {
      const [, , kind, key] = CHANNELS[c]; if (!key || !ctx || prefs.muted || !level(c)) return;
      if (kind === 'sfx') self.ui(key, 0.7); else if (clips && !speaking && !held) { const t = now(); if (t - lastAck < 1.5) return; lastAck = t; playClip(c === 'advisor' ? 'a-cant-build' : key, c === 'advisor' ? advGain : ackGain); }
    },
    setVolume(kind, v) { prefs[kind] = Math.max(0, Math.min(1, v)); savePrefs(); applyVol(); },
  };
  return self;
}
