// Online battles: lobbies opened and joined with a code, and the battle itself (lockstep.js) over the page's live room.
// Nothing is stored anywhere: a lobby exists while people have it open.
import { createLockstep, TURN } from './lockstep.js';
import { runOrder, setLink } from './orders.js';
import { step } from './game.js';
import { houseId, HOUSES } from './civilizations.js';
import { transport, transportHint, socketChannel, cloudChannel, tabsChannel } from './rooms.js';
import { CODE as ABC, codeOf, point } from './wire.js';
import { alive, removeBuilding, pushMsg } from './core.js';
import { setPlayer, BUILDINGS, UNITS, RENEW, DRUM, RESEARCH, START_RES } from './defs.js';
import { cleanName, match, slots, lobbyRules as sane } from './matches.js';
import { tick, checksum } from './battle.js';
import { logOrder, recordBattle } from './journal.js';
export { LORDS, cleanName } from './matches.js';
import { WAR, EFFECT } from './warfare.js'; import * as M8 from './warfare.js'; import * as M1 from './military.js'; import * as M2 from './economy.js'; import * as M3 from './realm.js'; import * as M4 from './core.js'; import * as M5 from './enemy-ai.js'; import * as M6 from './orders.js'; import * as M7 from './dunes.js'; import * as M9 from './stores.js';

const TICKS=TURN/50;
export const cleanCode=codeOf;
// players must run the same version of the game: a fingerprint of its rules and code
const VERSION = (() => { let h = 5381; const add = (s) => { for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) | 0; }; add(JSON.stringify([BUILDINGS, UNITS, RENEW, DRUM, RESEARCH, START_RES, HOUSES, checksum.toString(), WAR, EFFECT, 3])); for (const m of [M1, M2, M3, M4, M5, M6, M7, M8, M9]) for (const k of Object.keys(m).sort()) if (typeof m[k] === 'function') add(m[k].toString()); add(step.toString()); return (h >>> 0).toString(36); })();

// ---------- the channel ----------
// open(code) -> { me, put(patch), peers() -> [{ id, p }], alive(), leave() }. Everyone's object p reaches everyone, latest wins.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function claudeChannel(code) {
  const c = window.claude; if (!c || !c.use) throw new Error('offline');
  const room = await Promise.race([c.use('room'), wait(12000).then(() => null)]); if (!room) throw new Error('offline');
  if (!room.connected()) await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('offline')), 10000); const off = room.onConnection((on) => { if (on) { clearTimeout(t); queueMicrotask(() => off()); ok(); } }, () => { clearTimeout(t); no(new Error('offline')); }); });
  let r = room, own = false;
  try { r = await room.join('ok-' + code.toLowerCase()); own = true; } catch (e) { if (e && e.code !== 'not_permitted') throw new Error(e && e.code === 'not_granted' ? 'offline' : 'busy'); } // no rooms of our own here: everybody's room, sorted by code
  const keys = new Set();
  return {
    put(patch) { for (const k in patch) keys.add(k); r.presence(own ? patch : { ...patch, c: code }).catch((e) => console.warn('room', e && e.code)); },
    peers: () => r.peers().filter((x) => x.kind !== 'agent' && (own || x.presence.c === code)).map((x) => ({ id: x.peer, p: x.presence, me: x.sameTab })),
    alive: () => r.connected(),
    leave() { if (own) r.leave().catch(() => {}); else r.presence({ c: null, ...Object.fromEntries([...keys].map((k) => [k, null])) }).catch(() => {}); },
  };
}
export function createNet(app) {
  let ch = null, code = '', host = false, name = 'Lord', since = 0, cfg = null, order = [], timer = 0, seenHost = 0, G = null;
  const ui = () => app.menu && app.menu.renderLobby && app.menu.renderLobby();
  const say = (m) => { self.error = m; ui(); };
  const path=transport(),diagnosis={
    offline:'Connection lost. Open the same game address as your friend and try again.',
    missing:'There is no open lobby with that code. Check the five letters and the address.',
    full:'That room is full or the battle has started.',
    busy:'This code is already in use. Open another room.',
    changed:'The players changed as the match started. Open a new room.',
    closed:'The host has closed the lobby.',
    invalid:'The game received unreadable lobby data. Reload the page and try again.'
  };
  let attempt=0,house='oasis';
  const fresh=()=>({map:'four-wells',mode:'coop',lords:['normal'],speed:1,wonder:true,desert:true});
  async function enter(c,asHost,nick,dynasty) {
    leave();
    const my=++attempt;
    self.error='';self.busy=true;name=cleanName(nick);house=houseId(dynasty);
    code=c;host=asHost;since=Date.now();ui();
    try {
      if(path==='offline')throw Error('offline');
      const got=path==='tabs'?tabsChannel(c):path==='hosted'?await claudeChannel(c):path==='cloud'?await cloudChannel(c,host):await socketChannel(c,host);
      if (attempt !== my) { got.leave(); return; }
      ch = got; cfg = asHost ? fresh() : null; order = []; seenHost = 0;
      ch.put({ v: VERSION, n: name, house, t: since, host: asHost ? 1 : 0, g: null, lob: null });
      self.busy = false; timer = setInterval(poll, 250); poll();
    }catch(e){if(my===attempt)leave(diagnosis[e.message]||diagnosis.offline);}
  }
  function leave(why) {
    attempt++;since=0;clearInterval(timer);ch?.leave();ch=null;
    code='';cfg=null;order=[];host=false;self.busy=false;self.error=why||'';ui();
  }
  function poll() {
    if(!ch||G)return;
    if(!ch.alive())return leave(diagnosis[ch.reason?.()]||diagnosis.offline);
    const ps = ch.peers().filter((x) => x.p && x.p.n);
    if (host) {
      if (Date.now() - since < 3000 && ps.some((x) => !x.me && x.p.host && x.p.t < since)) { const n = name; enter(newCode(), true, n, house); return; } // that code is taken
      const here = new Set(ps.map((x) => x.id)), meId = (ps.find((x) => x.me) || {}).id; if (!meId) return;
      const next = [meId, ...order.filter((id) => id !== meId && here.has(id))];
      for (const x of ps.slice().sort((a, b) => a.p.t - b.p.t)) if (!next.includes(x.id) && x.p.v === VERSION && !x.p.host) next.push(x.id);
      order = next.slice(0, slots(cfg.map)); cfg.lords = cfg.lords.slice(0, slots(cfg.map) - order.length);
      ch.put({ lob: { ...cfg, order } });
    } else {
      const h = ps.filter((x) => x.p.host && x.p.lob).sort((a, b) => a.p.t - b.p.t)[0];
      if (!h) { if (seenHost && Date.now() - seenHost > 6000) leave('The host has closed the lobby.'); else if (!seenHost && Date.now() - since > 9000) leave(`No lobby with the code ${code}. Check the letters, and that the host still has it open.`); else ui(); return; }
      seenHost = Date.now();
      if (h.p.v !== VERSION) { leave('You and the host have different versions of the game. Both of you reload the page, then try again.'); return; }
      cfg=sane(h.p.lob);
      order=(Array.isArray(h.p.lob.order)?h.p.lob.order:[]).slice(0,4);
      if(!cfg||order.length>slots(cfg.map)||new Set(order).size!==order.length)return leave(diagnosis.invalid);
      const go = h.p.lob.go, meId = (ps.find((x) => x.me) || {}).id;
      if (go && cfg && Array.isArray(go.order)) { if (go.order.includes(meId)) begin(go, cfg, meId); else leave('The battle has started without you: the lobby was full.'); return; }
    }
    ui();
  }
  const newCode = () => { const r = crypto.getRandomValues(new Uint32Array(5)); return [...r].map((v) => ABC[v % ABC.length]).join(''); };
  function start() {
    if (!host || !self.canStart()) return;
    const ps=ch.peers(),members=order.map(id=>ps.find(x=>x.id===id)?.p);
    if(members.some(p=>!p?.n||p.v!==VERSION)){poll();return;}
    const go={seed:crypto.getRandomValues(new Uint32Array(1))[0]>>>2,order:order.slice(),
      names:members.map(p=>cleanName(p.n)),houses:members.map(p=>houseId(p.house))};
    ch.put({ lob: { ...cfg, order, go } }); begin(go, sane(cfg), order[0]);
  }

  // ---------- the battle ----------
  function begin(go, c, meId) {
    const ids=go.order.slice(0,4),seat=ids.indexOf(meId);
    if(!Number.isInteger(go.seed)||seat<0||ids.length<2||new Set(ids).size!==ids.length||
      ids.length>slots(c.map))return leave('Invalid lobby configuration.');
    const origin={mode:'online',seed:go.seed>>>0,rules:c,me:seat,
      names:ids.map((_,i)=>cleanName(go.names?.[i])),houses:go.houses};
    const {names,humans,coop,create}=match(origin);
    clearInterval(timer);
    const s=recordBattle(create(),origin);
    G = { ids, seat, names, speed: c.speed, paused: false, acc: 0, sub: 0, stallT: 0, over: false, gone: new Set(), map: c.map, coop };
    G.signals=[];G.lastPacket=[];G.silence=0;G.waiting=[];
    G.ls = createLockstep({ seat, seats: humans, now: () => performance.now(), put: (g) => ch.put({ g }), run, hash: () => checksum(s),
      onDesync: (k, t) => { G.dead = t < 0 ? 'The others have gone on without you: your connection was away too long.' : 'The simulations diverged. Save a replay before leaving to inspect the last orders.'; } });
    setLink((o) => { if (G && !G.over) G.ls.push(o); });
    app.startOnline(s); ui();
  }
  function run(turn, list) {
    const s = app.state;
    for (const [k, o] of list) {
      if (!Array.isArray(o)) continue;
      if(o[0]==='signal'){
        if(G.coop&&point(o[1],o[2])){
          const [,x,y,type]=o,sector=String.fromCharCode(65+Math.floor(x/16))+(1+Math.floor(y/16));
          const word=type==='defend'?'Defend':type==='attack'?'Attack':'Gather at';
          G.signals=G.signals.filter(p=>p.k!==k);
          G.signals.push({k,x,y,type,at:performance.now()});
          app.R.marker(x,y,type==='attack'?1:0);
          app.ui.toast((k===G.seat?'You':G.names[k])+' · '+word+' '+sector);
        }
        continue;
      }
      if (o[0] === 'pause') { G.paused = !!o[1]; pushMsg(s, `${k === G.seat ? 'You' : G.names[k]} ${G.paused ? 'paused the battle.' : 'let the battle go on.'}`, 'info'); app.ui.update(); continue; }
      if (o[0] === 'speed') { if (k === G.seat || !G.gone.has(k)) { G.speed = o[1] === 2 ? 2 : 1; G.paused = false; app.ui.update(); } continue; }
      if (o[0] === 'bye') { logOrder(s,k,['bye']); G.gone.add(k); if (alive(s, k)) { if (k !== G.seat) pushMsg(s, `${G.names[k]} has left the battle.`, 'warn'); removeBuilding(s, s.keepId[k], true); } continue; }
      const r = runOrder(s, k, o); if (k === G.seat && r && r.ok === false && r.reason) app.ui.toast(r.reason);
    }
  }
  // real: seconds since the last call. A tick is 50 ms of the battle's clock; a player who has fallen behind runs a little faster
  function frame(real) {
    if(!G||G.off||G.over)return;
    if(!ch.alive()){
      G.silence+=real;
      if(ch.reason?.()||G.silence>1.5)G.dead=diagnosis[ch.reason?.()]||diagnosis.offline;
    }else G.silence=0;
    if(G.dead){banner();return;}
    const ls=G.ls,here=new Set();
    for (const x of ch.peers()) {
      const k=G.ids.indexOf(x.id);
      if(k<0)continue;
      here.add(k);
      if(k!==G.seat&&x.p.g&&G.lastPacket[k]!==x.p.g){
        G.lastPacket[k]=x.p.g;ls.recv(k,x.p.g);
      }
    }
    const b = ls.behind(); G.acc = Math.min(0.5 + Math.max(0, b) * 0.2, G.acc + real * (b > 8 ? 4 : b > 2 ? 1.6 : 1 + Math.max(0, b) * 0.1));
    const t0 = performance.now();
    while (G.acc >= 0.05 && performance.now() - t0 < 45) {
      if (G.sub === 0) { if (!ls.ready()) { G.acc = Math.min(G.acc, 0.05); break; } ls.exec(); G.stallT = 0; }
      if (!G.paused) for (let i = 0; i < G.speed; i++) tick(app.state);
      G.acc -= 0.05; if (++G.sub >= TICKS) { G.sub = 0; ls.next(); }
    }
    G.over = !!app.state.over;
    if (G.sub === 0 && !ls.ready()) G.stallT += real;
    // players who are gone or silent
    const wf = ls.waitingFor(); G.waiting = G.stallT > 1.2 && !G.over ? wf : [];
    for (const k of wf) if (ls.silent(k) > (here.has(k) ? 20000 : 3000)) ls.lost(k);
    G.canDrop = G.waiting.length > 0 && G.waiting.every((k) => ls.silent(k) > (here.has(k) ? 25000 : 10000)) && G.seat === Math.min(...G.ids.map((_, k) => k).filter((k) => ls.active(k) && !G.waiting.includes(k)));
    if (G.dropping) { const present = G.ids.map((_, k) => k).filter((k) => here.has(k) && !wf.includes(k)); if (!wf.length) G.dropping = false; else for (const k of wf) ls.drop(k, present); }
    banner();
  }
  const bar = document.getElementById('netBar'); let barKey = '';
  function banner() {
    const w = G && !G.over ? (G.dead ? 'dead' : G.waiting.length ? G.waiting.join() + (G.canDrop ? (G.dropping ? 'D' : 'd') : '') : G.paused ? 'p' : '') : ''; if (w === barKey) return; barKey = w;
    bar.classList.toggle('hidden', !w); bar.textContent = ''; if (!w) return;
    const t = document.createElement('span'), btn = (label, f) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.onclick = f; bar.append(b); };
    t.textContent = G.dead || (G.waiting.length ? `Waiting for ${G.waiting.map((k) => G.names[k]).join(' and ')}…` : 'Paused'); bar.append(t);
    if (G.dead) btn('Leave', () => app.quitOnline()); else if (!G.waiting.length) btn('Continue', () => setSpeed(G.speed)); else if (G.canDrop && !G.dropping) btn(`Go on without ${G.waiting.length > 1 ? 'them' : G.names[G.waiting[0]]}`, () => { G.dropping = true; });
  }
  function setSpeed(n) { if (!G) return; if (n === 0) G.ls.push(['pause', G.paused ? 0 : 1]); else if (G.paused && (n === G.speed || n === 1 || n === 4)) G.ls.push(['pause', 0]); else if (n !== G.speed) G.ls.push(['speed', n >= 2 ? 2 : 1]); }
  function quit() { // out of the battle: my lands fall, the others play on
    if (!G) return; const g = G, c = ch; if (!g.over && !g.dead) { try { g.ls.bye(); } catch (e) { /* gone anyway */ } }
    g.off = true; G = null; setLink(null); setPlayer(0); ch = null; clearInterval(timer); setTimeout(() => c && c.leave(), 4000); code = ''; cfg = null; order = []; host = false; since = 0; barKey = 'x'; banner();
  }
  // a tab in the background gets no animation frames: a worker keeps the battle going for the others
  let w = null, lastT = performance.now(); try { w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }))); w.onmessage = () => { const t = performance.now(); if (document.hidden && G) frame(Math.min(2, (t - lastT) / 1000)); lastT = t; }; } catch (e) { /* no workers here */ }

  const self = {
    error: '', busy: false, frame, setSpeed, quit, start, leave: () => leave(),
    transport:path,hint:transportHint[path],
    signal(x,y,type='gather'){
      if(!G?.coop||G.over||!point(x,y)||!['gather','attack','defend'].includes(type))return;
      const now=performance.now();
      if(G.lastSignal!=null&&now-G.lastSignal<500)return;
      G.lastSignal=now;G.ls.push(['signal',x,y,type]);
    },
    create: (nick,dynasty) => enter(newCode(), true, nick,dynasty), join: (c, nick,dynasty) => { c = cleanCode(c); if (c.length !== 5) { say('A code has five letters.'); return; } return enter(c,false,nick,dynasty); },
    set(patch) { if (!host || !cfg) return; cfg = sane({ ...cfg, ...patch }) || cfg; if (cfg.mode === 'coop' && !cfg.lords.length && slots(cfg.map) > order.length) cfg.lords = ['normal']; poll(); },
    canStart: () => host && !!cfg && (order.length > 1) && !(cfg.mode === 'coop' && !cfg.lords.length),
    get playing() { return !!G; }, get battle() { return G; }, get speed() { return G ? (G.paused ? 0 : G.speed) : 1; },
    get lobby() { if (!code) return null; const ps = ch ? ch.peers() : []; return { code, host, cfg, slots: cfg ? slots(cfg.map) : 2, players: order.map((id) => { const x = ps.find((q) => q.id === id); return { name: cleanName(x && x.p.n), house: houseId(x?.p?.house), me: !!(x && x.me), host: !!(x && x.p.host) }; }) }; },
  };
  return self;
}
