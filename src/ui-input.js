import { neighbours } from './yards.js';
import { routeDisplay } from './ui-waypoints.js';
import { sitePreview } from './ui-town.js';
import { pursuit } from './feedback.js';
import { touchOrders } from './ui-touch.js';
// Mouse / keyboard: camera, selection, orders, placement, demolish. Render agent.
import { keyOf, isKey, anyKey, norm } from './keys.js';
import { COMMANDS } from './ui-fray.js';
import { BUILDINGS, UNITS, PLAYER, STORES, TOWERS, GARRISON } from './defs.js';
import { freePlaces } from './towers.js';
import { fillsIn, FILL_HINT } from './irrigation.js';
import { canPlace, findPath, stockpileLoss } from './core.js';
import { queueOrder, cancelQueue, placeBuilding, removeBuilding, removeBridge, orderMove, orderAttack, setRally, stopUnits, setStance, orderAttackMove, orderBoard, setTrebTarget, orderFollow, orderBurrow, orderDig, orderCrawl } from './orders.js';
import { digPlan, searched } from './marble.js';
import { bestDigger, tunnelAt, canCrawl, TUNNEL } from './beasts.js';
import { previewFormation, RALLY_BUILDINGS } from './military.js';
import { FLAMMABLE } from './realm.js';
import { canDevelop } from './town.js';
import { isHome } from './homes.js';
import { footprintOrigin, wallLineTiles, planSingle, planDrag, createGlide, isSoldier, canDemolish, costText } from './ui-logic.js';

export function attachInput(app, canvas) {
  const chase=pursuit();
  // the camera keeps the selection in view
  function follow(){
    if(!app.sel.units.size){app.ui.toast('Select a unit to follow.','info');return;}
    const active=chase.toggle();
    app.ui.toast(active?'Following selection · Pan to release':'Camera released','info');
  }
  const R = app.R, S = () => app.state, keys = new Map(), // physical key held down -> what it types (a key let go with Shift down still clears)
    held = (id) => { const k = keyOf(id); if (k) for (const v of keys.values()) if (v === k) return true; return false; }, arrow = (n) => keys.has('Arrow' + n), selbox = document.getElementById('selbox');
  const mouse = { x: 0, y: 0, inside: false };
  let left = null;   // {x,y,moved,tile?} while the left button is down on the canvas
  let pan = null;    // {x,y,moved,button} middle/right drag
  const glide = createGlide(); let ghostKey = '', ghost = null, lastClick = { t: 0, id: 0 };
  let touch,rot = 0; // E while placing a building: quarter turns
  function rotate(){
    if(app.mode.kind!=='build'||BUILDINGS[app.mode.type].drag)return;
    rot=(rot+1)%4;refreshGhost(true);
  }

  const soldiers = () => { const out = []; for (const id of app.sel.units) { const u = S().units.get(id); if (u && isSoldier(u)) out.push(id); } return out; };

  function refreshGhost(force) {
    const m = app.mode;
    if (m.kind !== 'build' || !mouse.inside && !left) { if (ghost) { ghost = null; ghostKey = ''; R.setGhost(null); if (m.kind !== 'demolish') app.ui.setHint('', false); } return; }
    const g = R.pickGround(mouse.x, mouse.y); if (!g) return;
    const def = BUILDINGS[m.type], o = footprintOrigin(def, g.x, g.y), s = S();
    const key = `${m.type}|${o.x}|${o.y}|${left && left.tile ? left.tile.x + ',' + left.tile.y : ''}`;
    if (!force && key === ghostKey) return; ghostKey = key;
    if (def.drag) {
      const a = left && left.tile ? left.tile : o;
      ghost = planDrag(s, m.type, wallLineTiles(a.x, a.y, o.x, o.y, ['road', 'canal', 'aqueduct'].includes(m.type)));
      app.ui.setHint(ghost.count ? `${def.label} × ${ghost.count} — ${costText(ghost.total)}${ghost.count < ghost.tiles.length ? ` (${ghost.tiles.length - ghost.count} blocked: ${ghost.reason})` : ''}` : `${def.label}: ${ghost.reason}`, !ghost.count);
    } else {
      ghost = planSingle(s, m.type, o.x, o.y); ghost.rot = ghost.autoRot !== undefined ? ghost.autoRot : rot;
      const help=touch?.active?'':'E rotate · Esc stop';
      app.ui.setHint(ghost.ok ? `${def.label} — ${costText(def.cost)} · ${sitePreview(s, m.type, o.x, o.y)}${help}`.replace(/ · $/,'') : `${def.label}: ${ghost.reason}`, !ghost.ok);
    }
    R.setGhost(ghost);
  }
  // Once a frame, just before it is drawn: the preview goes where the pointer is now, also while the camera moves under it.
  function moveGhost(dt) {
    refreshGhost(false);
    const def = ghost && BUILDINGS[ghost.type], g = def && !(left && left.tile) && R.pickGround(mouse.x, mouse.y);
    // what sits on a tower or a canal, and a line being drawn, stays on its tiles
    const o = g && def.needs !== 'onTower' && def.needs !== 'onCanal' ? glide.frame(dt, g, ghost.x + def.w / 2, ghost.y + def.h / 2) : glide.reset();
    R.offsetGhost(o.x, o.y);
  }

  function commitBuild() {
    const m = app.mode, s = S(); if (m.kind !== 'build' || !ghost) return;
    if (ghost.drag) {
      let n = 0; for (const t of ghost.tiles) if (t.ok && placeBuilding(s, m.type, t.x, t.y, PLAYER)) n++;
      if (!n) { app.ui.toast(ghost.reason || 'Cannot build there'); app.audio.advisor('cantbuild'); }
    } else {
      const chk = canPlace(s, m.type, ghost.x, ghost.y, PLAYER);
      if (!chk.ok || !placeBuilding(s, m.type, ghost.x, ghost.y, PLAYER, { rot })) { app.ui.toast(chk.reason || 'Cannot build there'); app.audio.advisor('cantbuild'); }
    }
    refreshGhost(true); app.ui.update();
  }
  function demolishAt(x, y, wallsOnly) {
    const b = R.pickBuilding(S(), x, y); if (!b) return;
    demolish(b,wallsOnly);
  }
  function demolish(b,wallsOnly=false){
    if (wallsOnly && b.type !== 'wall' && b.type !== 'palisade') return;
    if (!canDemolish(b)) { if (!wallsOnly) app.ui.toast(b.owner !== PLAYER ? 'That is not yours to demolish' : `The ${BUILDINGS[b.type].label.toLowerCase()} cannot be demolished`); return; }
    if (!confirmLoss(b)) return;
    if (b.type === 'canal' && b.bridge && !wallsOnly) { removeBridge(S(), b); return; } // the bridge comes off first; the canal stays
    if (fillsIn(S(), b)) { app.ui.toast(b.refill ? 'The canal stays open' : FILL_HINT, 'info'); removeBuilding(S(), b.id); return; } // work for slaves
    removeBuilding(S(), b.id); if (app.sel.building === b.id) app.select(null, 0);
  }
  // a stockpile whose goods would not fit the others: the first click warns, a second one within 4 s demolishes
  let lossAsk = { id: 0, t: 0 };
  function confirmLoss(b) {
    const lose = stockpileLoss(S(), b); if (lose <= 0) return true;
    const now = performance.now(); if (lossAsk.id === b.id && now - lossAsk.t < 4000) { lossAsk = { id: 0, t: 0 }; return true; }
    lossAsk = { id: b.id, t: now }; app.ui.toast(`${lose} goods would no longer fit and be lost. Click again to demolish.`); return false;
  }
  app.confirmDemolish = confirmLoss;
  const isYard = (b) => !!b && b.type === 'stockpile' && b.owner === PLAYER;
  const groupable = (b) => !!b && b.owner === PLAYER && canDevelop(b); // what can be selected together, to upgrade it
  const chosen = () => app.sel.group || (groupable(S().buildings.get(app.sel.building)) ? [app.sel.building] : []);
  function clickSelect(e) {
    const s = S(), u = R.pickUnit(s, e.clientX, e.clientY);
    if (u) {
      const now = performance.now();
      if (isSoldier(u) && now - lastClick.t < 350 && lastClick.id === u.id) { // double-click: all of that kind on screen
        const r = canvas.getBoundingClientRect(); app.select(R.unitsInRect(s, r.left, r.top, r.right, r.bottom, (x) => isSoldier(x) && x.kind === u.kind).map((x) => x.id), 0);
      } else if (e.shiftKey && isSoldier(u) && soldiers().length) {
        const ids = new Set(soldiers()); if (ids.has(u.id)) ids.delete(u.id); else ids.add(u.id); app.select([...ids], 0);
      } else app.select([u.id], 0);
      lastClick = { t: now, id: u.id }; return;
    }
    const b = R.pickBuilding(s, e.clientX, e.clientY), now = performance.now();
    if (groupable(b)) { // several buildings: Shift+click adds one or takes it out, a double-click on a stockpile takes all that would make one yard with it
      const old = chosen();
      const near = isYard(b) && now - lastClick.t < 350 && lastClick.id === b.id && !e.shiftKey ? neighbours(s, b) : null;
      lastClick = { t: now, id: b.id };
      if (near) { app.select(null, near[0], false, near); return; }
      if (e.shiftKey && old.length) { const ids = old.includes(b.id) ? old.filter((id) => id !== b.id) : [...old, b.id]; app.select(null, ids[0] || 0, false, ids); return; }
    }
    app.select(null, b ? b.id : 0);
  }
  // world-edge rule: a click out in the void past the edge of the map snaps to the nearest point on the map
  const onMap = (s, g) => (g ? { x: Math.max(0.5, Math.min(s.map.w - 0.5, g.x)), y: Math.max(0.5, Math.min(s.map.h - 0.5, g.y)) } : g);
  function enqueue(s,ids,cmd) {
    const result=queueOrder(s,ids,cmd);
    if(result.reason)app.ui.toast(result.reason,'info');
    if(result.sent)app.ui.selectionChanged();
    return result;
  }
  function attackTarget(s,ids,foe,queued) {
    const r = (queued?enqueue(s,ids,['attack',foe.id]):orderAttack(s, ids, foe.id)) || { sent: 0, cannot: [] };
    if (r.reason && !queued) app.ui.toast(r.reason, 'info');
    if (r.cannot.length) app.ui.toast(r.cannot.every((k) => UNITS[k].siege) ? 'Rams and siege towers cannot fight soldiers: point them at a wall or a building' : 'Some of them cannot fight', 'info');
    if (r.sent) { R.marker(foe.x+(foe.w||0)/2, foe.y+(foe.h||0)/2, 1); app.audio.ack('attack'); }
  }
  const torchHint = (s, ids, b) => { if (b.type !== 'canal' && !FLAMMABLE.has(b.type) && ids.every((id) => UNITS[(s.units.get(id) || {}).kind]?.torch)) app.ui.toast('Stone does not burn: send your torches against wooden buildings (houses, workshops, farms, stores)', 'info'); };
  function rightClick(e) {
    if (app.mode.kind !== 'select') { app.setMode({ kind: 'select' }); return; }
    const ids = soldiers(), s = S();
    const queued=e.shiftKey||touch.queueing;
    const sb = app.sel.building && !app.sel.group && s.buildings.get(app.sel.building); // several buildings take no rally point or target
    if (!ids.length && sb && sb.owner === PLAYER && sb.treb) { // a tower trebuchet: right-click an enemy, a building or the ground to aim it
      const fu = R.pickUnit(s, e.clientX, e.clientY, (u) => s.team[u.owner] !== s.team[PLAYER]);
      const fb = !fu && R.pickBuilding(s, e.clientX, e.clientY);
      const g = !fu && !(fb && s.team[fb.owner] !== s.team[PLAYER]) && onMap(s, R.pickGround(e.clientX, e.clientY));
      const tgt = fu ? { unit: fu.id } : fb && s.team[fb.owner] !== s.team[PLAYER] ? { b: fb.id } : g ? { x: g.x, y: g.y } : null; if (!tgt) return;
      const r = setTrebTarget(s, sb, tgt); if (!r.ok) { if (r.reason) app.ui.toast(r.reason); return; }
      const mx = fu ? fu.x : tgt.b ? fb.x + fb.w / 2 : g.x, my = fu ? fu.y : tgt.b ? fb.y + fb.h / 2 : g.y; R.marker(mx, my, 1); app.audio.ack('attack');
      app.ui.toast(r.far ? 'Out of range for now: the trebuchet will fire on it once it comes within 13 tiles' : fu ? 'The trebuchet takes aim at that soldier' : tgt.b ? 'The trebuchet bombards that building' : 'The trebuchet bombards that spot', 'info');
      app.ui.selectionChanged(); return;
    }
    if (!ids.length && sb && sb.owner === PLAYER && RALLY_BUILDINGS[sb.type]) { // assembly point for new units
      const at = R.pickBuilding(s, e.clientX, e.clientY), door = at && at.owner === PLAYER && at.id !== sb.id && (GARRISON[at.type] || at.type === 'wall') ? at : null; // his walls hide the ground behind them
      const g = door ? { x: door.x + door.w / 2, y: door.y + door.h / 2 } : onMap(s, R.pickGround(e.clientX, e.clientY)); if (!g) return;
      const from = BUILDINGS[sb.type].label.toLowerCase(), into = door && (door.ark ? 'Ark Citadel' : BUILDINGS[door.type].label.toLowerCase());
      setRally(s, sb.id, g.x, g.y); R.marker(g.x, g.y, 0); app.ui.toast(door ? `Rally point set: new units from this ${from} go up into the ${into}${sb.type === 'siegeworks' || sb.type === 'stables' ? ' (riders and engines wait in front of it)' : ''}` : `Rally point set: new units from this ${from} march there`, 'info'); app.ui.selectionChanged(); return;
    }
    if (!ids.length) { if (app.sel.units.size || app.sel.building) app.select(null, 0); return; }
    const foe = R.pickUnit(s, e.clientX, e.clientY, (u) => s.team[u.owner] !== s.team[PLAYER]);
    if (foe) { attackTarget(s,ids,foe,queued); return; }
    // archers + one of your war elephants: up to 3 climb into its howdah; the rest of the selection follows it
    const mount = ids.some((id) => (s.units.get(id) || {}).kind === 'archer') && R.pickUnit(s, e.clientX, e.clientY, (u) => u.owner === PLAYER && u.kind === 'warelephant' && !ids.includes(u.id));
    if (mount) {
      const r = orderBoard(s, ids, mount.id); if (!r.ok) { app.ui.toast(r.reason); return; }
      if(!r.ids){app.audio.ack('move');return;} // a network order awaits the next turn
      const rest = ids.filter((id) => !r.ids.includes(id)); if (rest.length) orderMove(s, rest, mount.x, mount.y);
      R.marker(mount.x, mount.y, 0); app.audio.ack('move');
      app.ui.toast(`${r.n} archer${r.n === 1 ? '' : 's'} climb${r.n === 1 ? 's' : ''} into the howdah${r.left ? ` (it holds 3; ${r.left} follow on foot)` : ''}`, 'info'); return;
    }
    const b = R.pickBuilding(s, e.clientX, e.clientY);
    if (b && s.team[b.owner] !== s.team[PLAYER]) { torchHint(s, ids, b); attackTarget(s,ids,b,queued); return; }
    const g = onMap(s, R.pickGround(e.clientX, e.clientY)); if (!g) return;
    const hole = tunnelAt(s, g.x, g.y); // the open mouth of one of your tunnels: men on foot go through, the rest gather beside it
    if (hole && hole.t.owner === PLAYER && ids.some((id) => canCrawl(s.units.get(id) || { kind: 'peasant' }))) {
      const r = orderCrawl(s, ids, hole.t.id, hole.end); if (!r?.ok) { app.ui.toast(r?.reason || 'No way in', 'info'); return; }
      if (r.ids) { const rest = ids.filter((id) => !r.ids.includes(id)); if (rest.length) orderMove(s, rest, g.x, g.y); app.ui.toast(`${r.n} ${r.n === 1 ? 'man goes' : 'men go'} through the tunnel${r.left ? '. Riders and engines do not fit' : ''}.`, 'info'); }
      R.marker(g.x, g.y, 0); app.audio.ack('move'); return;
    }
    const tw = b && b.owner === PLAYER && GARRISON[b.type], wl = b && b.type === 'wall';
    const x = tw ? b.x + b.w / 2 : wl ? b.x + 0.5 : g.x, y = tw ? b.y + b.h / 2 : wl ? b.y + 0.5 : g.y;
    if (x < 0 || y < 0 || x >= s.map.w || y >= s.map.h) return;
    if ((tw || wl) && b.type !== 'keep') { // up on the wall-walk (the keep has its own inner stair: military.js climbs them up): only by stairs (or a gatehouse / another tower on the same wall)
      const u = s.units.get(ids[0]);
      if (u && !findPath(s, u.x, u.y, x, y, { owner: PLAYER, climb: true, adjacent: false })) { app.ui.toast('No way up — build stairs against this wall, or reach it from a tower or gatehouse'); return; }
    }
    if(queued){if(!enqueue(s,ids,['move',x,y]).sent)return;}
    else {
      const room = tw ? freePlaces(s, b, new Set(ids)).length : 1e9;
      orderMove(s,ids,x,y);
      if (room < ids.length) app.ui.toast(room ? `There is room for ${room} up there. The others wait at the foot.` : 'Every place up there is taken.', 'info');
    }
    R.marker(x, y, 0); app.audio.ack(tw || wl ? 'walls' : 'move');
  }

  // attack-move (G, then right-click): march there, fighting every enemy met on the way; clicking an enemy attacks it
  function attackMoveAt(cx, cy, shift=false) {
    const queued=shift||app.mode.queue||touch.queueing;
    const s = S(), ids = soldiers(); app.setMode({ kind: 'select' });
    if (!ids.length) return;
    const foe = R.pickUnit(s, cx, cy, (u) => s.team[u.owner] !== s.team[PLAYER]);
    if (foe) { attackTarget(s,ids,foe,queued); return; }
    const b = R.pickBuilding(s, cx, cy);
    if (b && s.team[b.owner] !== s.team[PLAYER]) { attackTarget(s,ids,b,queued); return; }
    const g = onMap(s, R.pickGround(cx, cy)); if (!g) return;
    if(queued){if(!enqueue(s,ids,['amove',g.x,g.y]).sent)return;}
    else orderAttackMove(s,ids,g.x,g.y);
    R.marker(g.x, g.y, 1); app.audio.ack('attack');
  }
  // Follow (C), then right-click a friend: the selected soldiers march behind him until they get another order
  function aimFollow(){
    if(!soldiers().length){follow();return;}
    app.setMode({kind:app.mode.kind==='follow'?'select':'follow'});
  }
  function followAt(cx,cy){
    const s=S(),ids=soldiers();
    if(!ids.length){app.setMode({kind:'select'});return;}
    const lead=R.pickUnit(s,cx,cy,u=>u.hp>0&&s.team[u.owner]===s.team[PLAYER]&&!(ids.length===1&&ids[0]===u.id));
    if(!lead){ // the aim stays up: he may just have walked on
      app.ui.toast(R.pickUnit(s,cx,cy,u=>s.team[u.owner]!==s.team[PLAYER])?'They can only follow a friend. Cancel, then right-click an enemy to attack.':'Choose one of your units, or an ally\'s, to follow.','info');return;
    }
    app.setMode({kind:'select'});
    const r=orderFollow(s,ids,lead.id);
    if(!r?.ok){if(r?.reason)app.ui.toast(r.reason,'info');return;}
    R.marker(lead.x,lead.y,0);app.audio.ack('move');app.ui.selectionChanged();
    app.ui.toast(`Following the ${UNITS[lead.kind].label.toLowerCase()}. Any other order ends it.`,'info');
  }
  // Tunnel, then right-click: the Ramlak that is nearest and has a way goes down and comes up there
  function aimBore(){app.setMode({kind:app.mode.kind==='bore'?'select':'bore'});}
  function boreAt(cx,cy){
    const s=S(),g=onMap(s,R.pickGround(cx,cy)); if(!g)return;
    const i=bestDigger(s,soldiers(),g.x,g.y); if(!i.worm){app.ui.toast(i.reason,'info');return;} // the aim stays up
    app.setMode({kind:'select'});
    const r=orderBurrow(s,soldiers(),g.x,g.y); if(!r?.ok){if(r?.reason)app.ui.toast(r.reason,'info');return;}
    R.marker(i.x,i.y,1);app.audio.ack('move');app.ui.selectionChanged();
    app.ui.toast(`The Ramlak goes down. It comes up there in about ${Math.round(i.len/TUNNEL.speed)} seconds.`,'info');
  }
  // while aiming: the line it would take, or nothing where it cannot go
  function showBore(cx,cy){
    const s=S(),g=onMap(s,R.pickGround(cx,cy)),i=g&&bestDigger(s,soldiers(),g.x,g.y);
    if(!i?.worm){R.setPreview(null);return;}
    const n=Math.max(2,Math.round(i.len*1.4)),u=i.worm; R.setPreview(Array.from({length:n},(_,k)=>[u.x+(i.x-u.x)*(k+1)/n,u.y+(i.y-u.y)*(k+1)/n]),Math.atan2(i.y-u.y,i.x-u.x));
  }
  // Dig, then right-click: the prospectors go to that dune and dig there
  function aimDig(){app.setMode({kind:app.mode.kind==='dig'?'select':'dig'});}
  function digAt(cx,cy){
    const s=S(),g=onMap(s,R.pickGround(cx,cy)); if(!g)return;
    const p=digPlan(s,PLAYER,g.x,g.y),r=p.ok?orderDig(s,soldiers(),g.x,g.y):p;
    if(!r?.ok){if(r?.reason)app.ui.toast(r.reason,'info');return;} // the aim stays up
    app.setMode({kind:'select'});
    R.marker(p.x,p.y,0);app.audio.ack('move');app.ui.selectionChanged();
    app.ui.toast(p.site?'They dig this marble free.':'They will search this sand for marble.','info');
  }
  // while aiming: the sand they would dig in, green, or red where there is nothing to dig; small red marks on what they have searched
  let digKey='';
  function showDig(cx,cy,force){
    const s=S(),g=mouse.inside?onMap(s,R.pickGround(cx,cy)):null,key=g?Math.floor(g.x)+','+Math.floor(g.y):'';
    if(!force&&key===digKey&&key)return; digKey=key;
    if(!g){R.setGhost(null);return;}
    const p=digPlan(s,PLAYER,g.x,g.y);
    R.setGhost({tiles:p.tiles.map(([x,y])=>({x,y,ok:p.ok})),marks:searched(s,PLAYER,g.x,g.y)});
    app.ui.setHint(p.ok?(p.site?'Dig this marble free':'Search this sand for marble')+': right-click. Left-click or Esc to cancel.':p.reason+'. Left-click or Esc to cancel.',!p.ok);
  }
  // Rome: Total War style: right-drag with soldiers selected draws the front line; they face away from the camera side
  let fdrag = null; // {a:{x,y}, b, face, width}
  function camForward() { const r = canvas.getBoundingClientRect(), a = R.pickGround(r.left + r.width / 2, r.top + r.height * 0.75), b = R.pickGround(r.left + r.width / 2, r.top + r.height * 0.3); return a && b ? [b.x - a.x, b.y - a.y] : [0, -1]; }
  function updateFormationDrag(cx, cy) {
    const g = R.pickGround(cx, cy); if (!g || !fdrag) return;
    fdrag.b = g; const dx = g.x - fdrag.a.x, dy = g.y - fdrag.a.y, L = Math.hypot(dx, dy);
    if (L < 0.6) { fdrag.width=0;R.setPreview(null); return; }
    let nx = -dy / L, ny = dx / L; const f = camForward(); if (nx * f[0] + ny * f[1] < 0) { nx = -nx; ny = -ny; }
    fdrag.face = Math.atan2(ny, nx); fdrag.width = L;
    const mx = (fdrag.a.x + g.x) / 2, my = (fdrag.a.y + g.y) / 2;
    R.setPreview(previewFormation(S(), soldiers(), mx, my, { face: fdrag.face, width: L }), fdrag.face);
  }
  function sendFormation(click){
    const f=fdrag;fdrag=null;R.setPreview(null);
    if(!f?.moved||!f.width){if(click)rightClick(click);return;}
    const ids=soldiers(),mx=(f.a.x+f.b.x)/2,my=(f.a.y+f.b.y)/2;
    if(!ids.length)return;
    const options={face:f.face,width:f.width};
    if(click?.shiftKey||touch.queueing){if(!enqueue(S(),ids,['move',mx,my,options]).sent)return;}
    else orderMove(S(),ids,mx,my,options);
    R.marker(mx,my,0);app.audio.ack('move');
  }
  function drawBox(a,b){
    const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
    Object.assign(selbox.style,{left:x+'px',top:y+'px',width:Math.abs(b.x-a.x)+'px',height:Math.abs(b.y-a.y)+'px'});
    selbox.classList.remove('hidden');
  }
  function finishBox(a,b,append=false){
    selbox.classList.add('hidden');
    const ids=R.unitsInRect(S(),a.x,a.y,b.x,b.y,isSoldier).map(u=>u.id);
    if(append)for(const id of soldiers())if(!ids.includes(id))ids.push(id);
    if(!ids.length){ // no soldiers in the box: the buildings in it that can be upgraded
      const found=R.buildingsInRect(S(),a.x,a.y,b.x,b.y,groupable).map(b=>b.id),fresh=found.length;
      if(append)for(const id of chosen())if(!found.includes(id))found.push(id);
      if(!fresh&&R.buildingsInRect(S(),a.x,a.y,b.x,b.y,b=>b.owner===PLAYER&&isHome(b)).length)app.ui.toast('Homes rise by themselves once their needs are met','info');
      if(found.length){app.select(null,found[0],false,found);return;}
    }
    if(ids.length||!append)app.select(ids,0);
  }
  function clearTouchPreview(){
    mouse.inside=mouse.inWin=false;
    pan=left=fdrag=ghost=null;ghostKey='';
    R.setGhost(null);R.setPreview(null);
    selbox.classList.add('hidden');
    if(app.mode.kind==='build')app.ui.setHint('',false);
  }
  touch=touchOrders(app,canvas,{
    soldiers,follow,aimFollow,aimBore,aimDig,followAt,boreAt,digAt,rotate,following:()=>chase.active,stop:chase.stop,
    select:clickSelect,order:rightClick,attack:attackMoveAt,remove:demolish,plan:()=>ghost,
    box:drawBox,commitBox:finishBox,commitLine:()=>sendFormation(null),
    begin(){
      clearTouchPreview();
      R.setHoverStore(0);app.ui.storeTip(null,0,0);
    },
    line(first,p){
      if(!fdrag){
        const a=R.pickGround(first.x,first.y);
        if(!a)return;
        fdrag={a,moved:true};
      }
      updateFormationDrag(p.x,p.y);
    },
    site(first,p){
      if(app.mode.kind!=='build')return;
      const def=BUILDINGS[app.mode.type];
      if(!left&&def.drag){
        const start=R.pickGround(first.x,first.y);
        if(!start)return;
        left={...first,tile:footprintOrigin(def,start.x,start.y)};
      }
      mouse.x=p.x;mouse.y=p.y;mouse.inside=true;
      refreshGhost(true);
    },
    cancel:clearTouchPreview,
    place(){commitBuild();clearTouchPreview();}
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if(app.away)return;
    canvas.focus(); mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true; app.ui.hideTip();
    if(app.replay?.active){
      pan={x:e.clientX,y:e.clientY,moved:false,button:e.button};
      e.preventDefault();return;
    }
    if(app.net.battle?.coop&&e.altKey&&e.button===0){
      const g=R.pickGround(e.clientX,e.clientY);
      if(g)app.net.signal(g.x,g.y,e.shiftKey?'attack':e.ctrlKey?'defend':'gather');
      e.preventDefault();return;
    }
    if (e.button === 0) {
      left = { x: e.clientX, y: e.clientY, moved: false, tile: null };
      const m = app.mode;
      if (m.kind === 'build') {
        const g = R.pickGround(e.clientX, e.clientY), def = BUILDINGS[m.type];
        if (g && def.drag) { left.tile = footprintOrigin(def, g.x, g.y); refreshGhost(true); } else { refreshGhost(true); commitBuild(); left = null; }
      } else if (m.kind === 'demolish') demolishAt(e.clientX, e.clientY, false);
      else if (m.kind === 'amove' || m.kind === 'follow' || m.kind === 'bore' || m.kind === 'dig') { app.setMode({ kind: 'select' }); left = null; } // the left button never gives an order: it puts the aim down and keeps the army
    } else if (e.button === 2 && app.mode.kind === 'amove') attackMoveAt(e.clientX, e.clientY, e.shiftKey);
    else if (e.button === 2 && app.mode.kind === 'bore') boreAt(e.clientX, e.clientY);
    else if (e.button === 2 && app.mode.kind === 'dig') digAt(e.clientX, e.clientY);
    else if (e.button === 2 && app.mode.kind === 'follow') followAt(e.clientX, e.clientY);
    else if (e.button === 2 && app.mode.kind === 'select' && soldiers().length) { const g = R.pickGround(e.clientX, e.clientY); fdrag = g ? { a: g, sx: e.clientX, sy: e.clientY, moved: false } : null; if (!g) pan = { x: e.clientX, y: e.clientY, moved: false, button: 2 }; }
    else if (e.button === 1 || e.button === 2) { pan = { x: e.clientX, y: e.clientY, moved: false, button: e.button }; }
    e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if(app.away||touch.active||e.sourceCapabilities?.firesTouchEvents)return;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = e.target === canvas; mouse.inWin = true;
    if (app.mode.kind === 'bore') showBore(e.clientX, e.clientY);
    if (app.mode.kind === 'dig') showDig(e.clientX, e.clientY);
    if (fdrag) { if (!fdrag.moved && Math.hypot(e.clientX - fdrag.sx, e.clientY - fdrag.sy) > 8) fdrag.moved = true; if (fdrag.moved) updateFormationDrag(e.clientX, e.clientY); }
    if (pan) {
      const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
      if (!pan.moved && Math.hypot(dx, dy) > 5) pan.moved = true;
      if (pan.moved) { chase.stop();const k = R.cam.dist * 0.0016; R.pan(-dx * k, dy * k * 1.35); pan.x = e.clientX; pan.y = e.clientY; }
    }
    if (left) {
      if (!left.moved && Math.hypot(e.clientX - left.x, e.clientY - left.y) > 5) left.moved = true;
      const m = app.mode;
      if (m.kind === 'select' && left.moved) {
        drawBox(left,{x:e.clientX,y:e.clientY});
      } else if (m.kind === 'demolish') demolishAt(e.clientX, e.clientY, true);
    }
    hoverStore(e);
  });
  // Stronghold: hovering a granary or stockpile lists what is in it, an armoury turns see-through as well; hovering a tower lifts its roof
  let hoverT = 0;
  function hoverStore(e) {
    const now = performance.now(); if (now - hoverT < 60) return; hoverT = now;
    const s = S(); let b = null;
    if (app.mode.kind === 'select' && !left && !pan && !fdrag && e.target === canvas) { b = R.pickBuilding(s, e.clientX, e.clientY); if (b && !TOWERS[b.type] && (b.owner !== PLAYER || !STORES[b.type])) b = null; }
    R.setHoverStore(b ? b.id : 0); app.ui.storeTip(b && STORES[b.type] ? b : null, e.clientX, e.clientY); // towers: see-through roof, no tooltip
  }
  window.addEventListener('mouseup', (e) => {
    if(app.away)return;
    if (e.button === 0 && left) {
      const l = left; left = null; selbox.classList.add('hidden');
      const m = app.mode;
      if (m.kind === 'build') { commitBuild(); ghostKey = ''; refreshGhost(true); }
      else if (m.kind === 'select') {
        if (l.moved) {
          finishBox(l,{x:e.clientX,y:e.clientY},e.shiftKey);
        } else if (e.target === canvas) clickSelect(e);
      }
    }
    if (fdrag && e.button === 2) sendFormation(e);
    if (pan && e.button === pan.button) { const p = pan; pan = null; if (!app.replay?.active && !p.moved && p.button === 2) rightClick(e); }
  });
  canvas.addEventListener('mouseleave', () => { if(touch.active)return;mouse.inside = false; if (!left) refreshGhost(false); });
  canvas.addEventListener('wheel', (e) => {
    if(app.away||app.overlayOpen())return;
    e.preventDefault();
    const steps=e.deltaMode?Math.sign(e.deltaY):Math.max(-2,Math.min(2,e.deltaY/100));
    chase.zoom(R.cam,steps,R.pickGround(e.clientX,e.clientY));
  }, { passive: false });
  window.addEventListener('blur', () => { keys.clear(); left = null; pan = null; fdrag = null; R.setPreview(null); selbox.classList.add('hidden'); mouse.inWin = false; });
  document.addEventListener('mouseleave', () => { mouse.inWin = false; });
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) mouse.inWin = false; });

  let lastGroup = { n: 0, t: 0 };
  function groupKey(e) {
    // N: pick the n-th building of the open build tab (as clicking it; again puts it away) · Shift+N: open build tab N
    // Ctrl+N: make group N from the selected soldiers or the selected building · Ctrl+Shift+N: add to group N
    // Alt/Option+N: select group N (twice: look at it). Unit and building ids share one counter, so a group can mix
    // both; soldiers win when both are alive (the selection holds units or one building, not both).
    const m = /^Digit([1-9])$/.exec(e.code); if (!m) return false;
    const n = +m[1], s = S(), alive = (id) => s.units.has(id) || s.buildings.has(id);
    if (!e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); if (!e.repeat) { if (e.shiftKey) app.ui.selectTab(n); else app.ui.buildHotkey(n); } return true; }
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      e.preventDefault();
      const ids = soldiers(), bsel = !ids.length && app.sel.building && s.buildings.get(app.sel.building);
      const own = bsel && bsel.owner === PLAYER ? [bsel.id] : ids;
      if (!own.length) { app.ui.toast('Select soldiers or one of your buildings first, then press Ctrl + ' + n, 'info'); return true; }
      const add = e.shiftKey;
      for (const g in app.groups) if (+g !== n && !add) app.groups[g] = app.groups[g].filter((id) => !own.includes(id)); // each soldier / building sits in one group
      app.groups[n] = add ? [...new Set([...(app.groups[n] || []).filter(alive), ...own])] : own.slice();
      const nu = app.groups[n].filter((id) => s.units.has(id)).length, nb = app.groups[n].length - nu;
      const parts = []; if (nu) parts.push(`${nu} soldier${nu === 1 ? '' : 's'}`); if (nb) parts.push(nb === 1 ? (BUILDINGS[s.buildings.get(app.groups[n].find((id) => s.buildings.has(id))).type] || {}).label || 'building' : `${nb} buildings`);
      app.ui.toast(`Group ${n}: ${parts.join(' + ')}`, 'info'); app.ui.selectionChanged(); return true;
    }
    if (!e.altKey) return false;
    e.preventDefault();
    const all = (app.groups[n] || []).filter(alive); app.groups[n] = all;
    if (!all.length) { app.ui.toast(`Group ${n} is empty — select soldiers or a building and press Ctrl + ${n}`, 'info'); return true; }
    const units = all.filter((id) => s.units.has(id)), bld = units.length ? 0 : all.find((id) => s.buildings.has(id));
    const now = performance.now();
    if (lastGroup.n === n && now - lastGroup.t < 400) {
      if (units.length) { let x = 0, y = 0; for (const id of units) { const u = s.units.get(id); x += u.x; y += u.y; } R.lookAt(x / units.length, y / units.length); }
      else { const B = s.buildings.get(bld); R.lookAt(B.x + B.w / 2, B.y + B.h / 2); }
    }
    lastGroup = { n, t: now }; app.setMode({ kind: 'select' }); app.select(units.length ? units : null, bld || 0); return true;
  }
  function toggleFullscreen() {
    const d = document, el = d.documentElement;
    const on = d.fullscreenElement || d.webkitFullscreenElement;
    try {
      if (on) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req || d.fullscreenEnabled === false) { app.ui.toast('Fullscreen is blocked here — open the game in its own tab', 'info'); return; }
      const p = req.call(el, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(() => app.ui.toast('Fullscreen is blocked here — open the game in its own tab', 'info'));
    } catch (_) { app.ui.toast('Fullscreen is not available', 'info'); }
  }
  app.toggleFullscreen = toggleFullscreen;
  window.addEventListener('keydown', (e) => {
    if(app.away)return;
    if (!app.replay?.active && !app.overlayOpen() && groupKey(e)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = norm(e), is = (id) => isKey(k, id);
    if (k === 'F1' || k === 'F2' || k === 'F3') e.preventDefault();
    if (is('full') && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) { toggleFullscreen(); return; }
    if(app.replay?.active){
      if(!e.target?.closest?.('#replayBar'))keys.set(e.code||k,k);
      app.replay.keyboard(e,is,k);return;
    }
    if (app.overlayOpen()) { if (k === 'Escape' || k === 'Enter' || is('help')) app.dismissOverlay(k === 'Escape' || k === 'Enter' ? k : 'h'); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(k) || anyKey(k)) e.preventDefault(); // only in the game: menus keep Tab, Space and the arrows
    // soldiers selected: attack-move, stop, hold ground (keys.js; the defaults are G, T and H)
    const cmd = ['select', 'amove', 'follow', 'bore', 'dig'].includes(app.mode.kind) ? soldiers() : [];
    if (cmd.length && is('unqueue')&&!e.target?.closest?.('input,textarea,select,[contenteditable]')) {
      e.preventDefault();
      if(!e.repeat){cancelQueue(S(),cmd);app.ui.selectionChanged();app.ui.toast('Route cleared. Current order retained.','info');}
      return;
    }
    if (['select', 'amove', 'follow', 'bore', 'dig'].includes(app.mode.kind)) { // battle commands: to the chosen soldiers, or without any to the men in the fight on show
      const cry = COMMANDS.find(c => is(c.key));
      if (cry && (cmd.length || app.ui.fray.fighting)) { e.preventDefault(); if (!e.repeat) app.ui.fray.give(cry.id); return; }
    }
    if (cmd.length && (is('amove') || is('stop') || is('hold'))) {
      e.preventDefault(); if (e.repeat) return;
      if (is('amove')) { app.setMode({ kind: 'amove',queue:e.shiftKey }); return; }
      if (is('stop')) { app.setMode({ kind: 'select' }); stopUnits(S(), cmd); app.audio.ack('move'); app.ui.toast('Stop: they hold where they stand', 'info'); app.ui.selectionChanged(); return; }
      setStance(S(), cmd, 'hold'); stopUnits(S(), cmd); app.audio.ack('move'); app.ui.toast('Hold ground: they will not leave their spot', 'info'); app.ui.selectionChanged(); return;
    }
    keys.set(e.code || k, k); if (e.repeat) return;
    if (is('photo')) { app.photo.open(); return; }
    if (is('follow')) { if (e.shiftKey) follow(); else aimFollow(); return; }
    if (is('map') || (k==='Escape' && app.ui.atlas.expanded)) { app.ui.atlas.toggle(); return; }
    if (is('layer')) { app.ui.atlas.cycle(e.shiftKey?-1:1); return; }
    if (k === 'Escape') { if (app.mode.kind !== 'select') app.setMode({ kind: 'select' }); else if (app.sel.units.size || app.sel.building || app.realmOpen) { app.realmOpen = false; app.select(null, 0); } else app.openPause(); } // nothing to cancel: game menu
    else if (is('pause')) app.setSpeed(app.speed ? 0 : app.lastSpeed || 1);
    else if (is('speed1')) app.setSpeed(1); else if (is('speed2')) app.setSpeed(2); else if (is('speed4')) app.setSpeed(4);
    else if (is('faster')) app.setSpeed(Math.min(4, (app.speed || 0.5) * 2)); else if (is('slower')) app.setSpeed(app.speed > 1 ? app.speed / 2 : 1);
    else if (is('demolish')) app.setMode(app.mode.kind === 'demolish' ? { kind: 'select' } : { kind: 'demolish' });
    else if (is('turn') && app.mode.kind === 'build') rotate();
    else if (is('help')) app.showHelp();
    else if (is('tab')) app.ui.cycleTab(e.shiftKey ? -1 : 1);
    else if (is('army')) { const ids = []; for (const u of S().units.values()) if (isSoldier(u)) ids.push(u.id); app.setMode({ kind: 'select' }); app.select(ids, 0); if (!ids.length) app.ui.toast('You have no soldiers yet', 'info'); }
  });
  // A Mac reports Caps Lock as pressed when it goes on and as released when it goes off, one event for each press.
  const mac = /Mac/.test(navigator.platform || navigator.userAgent); let capsAt = -1e9;
  window.addEventListener('keydown', (e) => { if (e.key === 'CapsLock') capsAt = e.timeStamp; }, true);
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code || norm(e));
    if (e.key === 'CapsLock' && mac && e.timeStamp - capsAt > 40) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'CapsLock', code: 'CapsLock', shiftKey: e.shiftKey, bubbles: true, cancelable: true }));
  });

  let ghostT = 0;
  return {
    drawRoutes:routeDisplay(app,canvas),
    get touch(){return touch.active;},
    follow,aimFollow,aimBore,aimDig,stopFollowing:chase.stop,get following(){return chase.active;},
    frame(dt) { // real-time dt
      touch.redraw();
      if(!app.replay?.active&&app.overlayOpen()){keys.clear();return;}
      chase.update(R.cam,S(),app.sel.units,dt);
      const sp = R.cam.dist * 0.9 * dt; let r = 0, f = 0;
      if (held('left') || arrow('Left')) r -= 1; if (held('right') || arrow('Right')) r += 1;
      if (held('up') || arrow('Up')) f += 1; if (held('down') || arrow('Down')) f -= 1;
      // edge scrolling: push the mouse against the window edge
      if (mouse.inWin && !app.ui.atlas.expanded && !left && !pan && !fdrag && document.hasFocus() && !app.overlayOpen()) {
        const E = 14, W = innerWidth, H = innerHeight;
        if (mouse.x <= E) r -= 1; else if (mouse.x >= W - 1 - E) r += 1;
        if (mouse.y <= E) f += 1; else if (mouse.y >= H - 1 - E) f -= 1;
      }
      if (r || f) { chase.stop();R.pan(r * sp, f * sp); }
      const turning = (id) => keyOf(id) === keyOf('turn') && app.mode.kind === 'build' && !BUILDINGS[app.mode.type].drag; // a key shared with 'turn' turns the building while placing one
      if (held('rotL') && !turning('rotL')) R.cam.yaw += dt * 1.6; if (held('rotR') && !turning('rotR')) R.cam.yaw -= dt * 1.6;
      ghostT += dt; if (ghostT > 0.25) { ghostT = 0; if (app.mode.kind === 'build') refreshGhost(true); else if (app.mode.kind === 'dig' && !touch.active) showDig(mouse.x, mouse.y, true); }
      if (touch.active) R.offsetGhost(0, 0); else if (app.mode.kind === 'build') moveGhost(dt);
      canvas.style.cursor = app.mode.kind === 'build' ? 'copy' : app.mode.kind === 'amove' || app.mode.kind === 'follow' || app.mode.kind === 'bore' || app.mode.kind === 'dig' ? 'crosshair' : app.mode.kind === 'demolish' ? 'not-allowed' : pan && pan.moved ? 'grabbing' : 'default';
      const aim = app.mode.kind === 'amove' ? 'attack' : ''; if ((canvas.dataset.aim || '') !== aim) canvas.dataset.aim = aim; // the drawn sabre: theme.css
    },
    release() {
      touch.reset();
      chase.stop();
      left=null;pan=null;fdrag=null;keys.clear();mouse.inWin=false;mouse.inside=false;
      R.setHoverStore(0);R.setPreview(null);R.setGhost(null);
      ghostKey='';ghost=null;selbox.classList.add('hidden');
    },
    modeChanged() { R.setPreview(null); if(touch.active)touch.reset();if(app.mode.kind==='build'||app.mode.kind==='demolish')chase.stop();left = null; ghostKey = ''; if (app.mode.kind !== 'build') { ghost = null; R.setGhost(null); if (app.mode.kind === 'dig' && !touch.active) showDig(mouse.x, mouse.y); } else refreshGhost(true); },
  };
}
