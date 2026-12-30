// Saved games: the whole game state, written to the browser (IndexedDB, or localStorage where that is all there is).
import { useRules } from './balance.js';
import { readZip } from './zip.js';
import { MAP_W, MAP_H, BUILDINGS, UNITS } from './defs.js';
import { readRules } from './mods.js';
import { validQueue } from './waypoints.js';
import { validDunes } from './dunes.js';
import { marbled, layMarble, validMarble, faced, openFacing } from './marble.js';
import { retireBeasts } from './military.js';
import { openBeasts, validBeasts, leftBeasts } from './beasts.js';
import { settleDunes } from './core.js';
import { keepStores } from './stores.js';
import { roomy, openKeeps } from './keep-plot.js';
import { drilled, openCries } from './cries.js';
import { layRelics, validRelics } from './relics.js';
import { moated, openMoats } from './moats.js';
import { posted, openPosts } from './towers.js';
import { trenched, openTrenches } from './trenches.js';
import { streamed, openStreams } from './running-water.js';
import { forged, fletched, openFletchers, speared, openSpears } from './research.js';
import { bucketed, openBuckets } from './realm.js';
import { logOrder } from './journal.js';
// The state is plain data (objects, arrays, Maps, Sets and typed arrays), so it is encoded generically: an object
// met twice (state.ai is also state.ais[1]) is written once and referenced, typed arrays go as base64, and the whole
// thing is gzipped. Slots: 'auto' (written by the game every few minutes and when the tab is hidden) and three of the
// player's own. A save can also be downloaded as a file and loaded back from one.
export const SAVE_VERSION = 1;
export const SLOTS = ['auto', 'slot1', 'slot2', 'slot3'];
export const SLOT_LABEL = { auto: 'Autosave', slot1: 'Slot 1', slot2: 'Slot 2', slot3: 'Slot 3' };
const DB = 'oasiskeep', STORE = 'saves', LS = 'oasiskeep.save.';
const TYPED = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, Uint8ClampedArray };
const SKIP = new Set(['events']);   // per-frame events for the renderer and audio: never worth keeping
const FILE_LIMIT=16*1024*1024,EXPANDED_LIMIT=64*1024*1024;
function invalid(){throw Error('This game save is damaged or incomplete.');}
function tooBig(){throw Error('This file exceeds the game save size limit.');}

// ---------- encoding ----------
const isObj = (v) => v !== null && typeof v === 'object';
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function unb64(s) { const bin = atob(s), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; }
const num = (v) => (Number.isFinite(v) ? v : { $n: String(v) });

export function encode(root) {
  const refs = new Map(); // objects met more than once get an id
  (function count(v) {
    if (!isObj(v)) return;
    if (refs.has(v)) { refs.set(v, 2); return; } refs.set(v, 1);
    if (ArrayBuffer.isView(v)) return;
    if (v instanceof Map) { for (const [k, x] of v) { count(k); count(x); } return; }
    if (v instanceof Set) { for (const x of v) count(x); return; }
    for (const k of Object.keys(v)) if (v !== root || !SKIP.has(k)) count(v[k]);
  })(root);
  const ids = new Map(); let next = 0;
  function enc(v, top) {
    if (typeof v === 'number') return num(v);
    if (typeof v === 'undefined') return { $u: 1 };
    if (typeof v === 'function' || typeof v === 'symbol') return { $u: 1 };
    if (!isObj(v)) return v;
    if (ids.has(v)) return { $r: ids.get(v) };
    let id; if (refs.get(v) === 2) { id = next++; ids.set(v, id); }
    let out;
    if (ArrayBuffer.isView(v)) out = { $t: v.constructor.name, d: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    else if (v instanceof Map) out = { $m: [...v].map(([k, x]) => [enc(k), enc(x)]) };
    else if (v instanceof Set) out = { $s: [...v].map((x) => enc(x)) };
    else if (Array.isArray(v)) out = id === undefined ? v.map((x) => enc(x)) : { $a: v.map((x) => enc(x)) };
    else {
      const o = {}; for (const k of Object.keys(v)) { if (top && SKIP.has(k)) continue; const x = v[k]; if (x !== undefined && typeof x !== 'function') o[k] = enc(x); }
      out = Object.keys(o).some((k) => k[0] === '$') ? { $o: o } : o;
    }
    if (id !== undefined) { if (!Array.isArray(out)) out.$i = id; }
    return out;
  }
  return enc(root, true);
}

export function decode(data) {
  const ids = [];
  function remember(v,out){
    if(Object.hasOwn(v,'$i')){
      if(v.$i!==ids.length)invalid();
      ids.push(out);
    }
    return out;
  }
  function dec(v,depth=0) {
    if(depth>128)invalid();
    const child=x=>dec(x,depth+1);
    if (Array.isArray(v)) return v.map(child);
    if (!isObj(v)) return v;
    if ('$r' in v) {
      if(!Number.isInteger(v.$r)||v.$r<0||v.$r>=ids.length)invalid();
      return ids[v.$r];
    }
    if ('$u' in v) return undefined;
    if ('$n' in v) {
      if(!['Infinity','-Infinity','NaN'].includes(v.$n))invalid();
      return Number(v.$n);
    }
    if ('$t' in v) {
      if(typeof v.$t!=='string'||!Object.hasOwn(TYPED,v.$t)||typeof v.d!=='string')invalid();
      const C=TYPED[v.$t],u8=unb64(v.d);
      if(u8.byteLength%C.BYTES_PER_ELEMENT)invalid();
      return remember(v,new C(u8.buffer));
    }
    if ('$m' in v) {
      if(!Array.isArray(v.$m))invalid();
      const out=remember(v,new Map());
      for(const row of v.$m){
        if(!Array.isArray(row)||row.length!==2)invalid();
        out.set(child(row[0]),child(row[1]));
      }
      return out;
    }
    if ('$s' in v||'$a' in v) {
      const set='$s' in v,list=set?v.$s:v.$a;
      if(!Array.isArray(list))invalid();
      const out=remember(v,set?new Set():[]);
      for(const x of list)set?out.add(child(x)):out.push(child(x));
      return out;
    }
    const src='$o' in v?v.$o:v,out=remember(v,{});
    if(!isObj(src)||Array.isArray(src))invalid();
    for (const k of Object.keys(src)){
      if(src===v&&k==='$i')continue;
      if(k==='__proto__'||k==='constructor'||k==='prototype')invalid();
      const x=child(src[k]);if(x!==undefined)out[k]=x;
    }
    return out;
  }
  return dec(data);
}

// ---------- gzip ----------
async function gzip(text) {
  if (typeof CompressionStream === 'undefined') return new TextEncoder().encode(text);
  const s = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function gunzip(u8) {
  if(u8.length>FILE_LIMIT)tooBig();
  if (u8[0] !== 0x1f || u8[1] !== 0x8b) return new TextDecoder().decode(u8);   // stored plain (no CompressionStream)
  const reader=new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder=new TextDecoder(),chunks=[];
  let total=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    if((total+=value.length)>EXPANDED_LIMIT){await reader.cancel();tooBig();}
    chunks.push(decoder.decode(value,{stream:true}));
  }
  chunks.push(decoder.decode());
  return chunks.join('');
}

// ---------- storage: IndexedDB, else localStorage ----------
let dbP = null;
function db() {
  if (dbP) return dbP;
  dbP = new Promise((res) => {
    try {
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
      rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
      setTimeout(() => res(null), 4000); // a browser whose IndexedDB does not answer: localStorage for this session
    } catch (e) { res(null); }
  });
  return dbP;
}
function tx(d, mode, fn) {
  return new Promise((res, rej) => { try { const t = d.transaction(STORE, mode), st = t.objectStore(STORE), r = fn(st); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); } catch (e) { rej(e); } });
}
async function put(key, rec) {
  const d = await db();
  if (d) { try { await tx(d, 'readwrite', (st) => st.put(rec, key)); return; } catch (e) { console.warn('save: IndexedDB write failed, trying localStorage', e); } }
  localStorage.setItem(LS + key, JSON.stringify({ meta: rec.meta, data: b64(rec.data) }));
}
async function get(key) {
  const d = await db();
  if (d) { try { const r = await tx(d, 'readonly', (st) => st.get(key)); if (r) return r; } catch (e) { /* fall through */ } }
  try { const s = localStorage.getItem(LS + key); if (s) { const o = JSON.parse(s); return { meta: o.meta, data: unb64(o.data) }; } } catch (e) { /* none */ }
  return null;
}
async function del(key) {
  const d = await db(); if (d) { try { await tx(d, 'readwrite', (st) => st.delete(key)); } catch (e) { /* ignore */ } }
  try { localStorage.removeItem(LS + key); } catch (e) { /* ignore */ }
}

// ---------- API ----------
// meta: what the load screen shows and what main.js needs to rebuild around the state (mission, skirmish, camera)
async function snapshot(slot,state,meta){
  const {time,month}=state;
  const text = JSON.stringify({ v: SAVE_VERSION, s: encode(state) });
  if(text.length>EXPANDED_LIMIT)tooBig();
  const data = await gzip(text);
  if(data.length>FILE_LIMIT)tooBig();
  return {meta:{...meta,v:SAVE_VERSION,slot,at:Date.now(),bytes:data.byteLength,time,month},data};
}
export async function saveGame(slot, state, meta) {
  const rec=await snapshot(slot,state,meta);
  await put(slot,rec);
  return rec.meta;
}
export async function loadGame(slot) {
  const rec = await get(slot); if (!rec) return null;
  return unpack(rec.data, rec.meta);
}
async function unpack(data, meta) {
  const o = JSON.parse(await gunzip(data instanceof Uint8Array ? data : new Uint8Array(data)));
  if (!o || !o.s) throw new Error('Not an Oasis Keep save');
  if (o.v > SAVE_VERSION) throw new Error('This save comes from a newer version of the game');
  const state=decode(o.s);
  if(!state||!Number.isFinite(state.time)||state.time<0||!state.res||!state.pop||
    !Array.isArray(state.lords)||state.lords.length<2||state.lords.length>4||
    !(state.units instanceof Map)||!(state.buildings instanceof Map)||
    state.map?.w!==MAP_W||state.map?.h!==MAP_H)invalid();
  for(const key of ['terrain','trees','ore','occ']){
    const array=state.map[key];
    if(!(array instanceof (key==='occ'?Int32Array:Uint8Array))||array.length!==MAP_W*MAP_H)invalid();
  }
  for(const [items,catalog,key] of [[state.units,UNITS,'kind'],[state.buildings,BUILDINGS,'type']]){
    for(const [id,item] of items){
      if(item?.id!==id||!Number.isInteger(id)||!Number.isFinite(item.x)||!Number.isFinite(item.y)||
        typeof item[key]!=='string'||!Object.hasOwn(catalog,item[key]))invalid();
    }
  }
  if(!validQueue(state)||!validDunes(state.map)||!validMarble(state)||!validBeasts(state)||!validRelics(state))invalid();
  useRules(state.roster); // an older battle keeps its numbers
  if(state.mod)state.mod=readRules(state.mod);
  state.events = [];
  // A battle from before the dunes: the wind raises them now, round every building that stands. The journal notes when.
  if(!state.map.dune&&!state.over){logOrder(state,0,['dunes']);settleDunes(state);}
  if(!roomy(state)&&!state.over){logOrder(state,0,['keeps']);openKeeps(state);} // from before the second keep had a plot of its own
  if(forged(state)&&!fletched(state)&&!state.over){logOrder(state,0,['fletchers']);openFletchers(state);} // from before the fletcher made the upgrades for bowmen
  if(forged(state)&&!speared(state)&&!state.over){logOrder(state,0,['spears']);openSpears(state);} // from before the spearmaker made upgrades
  if(!bucketed(state)&&!state.over){logOrder(state,0,['buckets']);openBuckets(state);} // from before the people fought fires with buckets
  if(!marbled(state)&&!state.over){logOrder(state,0,['marble']);layMarble(state);} // from before there was marble under the dunes
  if(!state.beasts&&!state.over){logOrder(state,0,['beasts']);openBeasts(state);} // from before the Animal Trainer, its Ramlaks and their spice
  if(!state.over&&leftBeasts(state)){logOrder(state,0,['retire']);retireBeasts(state);} // the Ramlak and its spice are switched off (config.js)
  if(!faced(state)&&!state.over){logOrder(state,0,['facing']);openFacing(state);} // from before the third level asked for marble
  if(!drilled(state)&&!state.over){logOrder(state,0,['cries']);openCries(state);} // from before the battle commands
  if(!moated(state)&&!state.over){logOrder(state,0,['moats']);openMoats(state);} // from before only slaves could fill in a canal
  if(!state.relics&&!state.over){logOrder(state,0,['relics']);layRelics(state);} // from before there were artifacts in the dunes
  if(!posted(state)&&!state.over){logOrder(state,0,['posts']);openPosts(state);} // from before the three towers differed
  if(!trenched(state)&&!state.over){logOrder(state,0,['trenches']);openTrenches(state);} // from before slanting pitch trenches closed their gaps
  if(!streamed(state)&&!state.mission&&!state.over){logOrder(state,0,['streams']);openStreams(state);} // from before fine homes, baths and gardens wanted running water
  keepStores(state); // a battle from before every store had its own goods: they are laid out now
  // Preserve navVersion. A synthetic change here makes troops retry blocked
  // routes, changing outcomes after a load. Renderer.reset invalidates caches.
  const info={...(meta||o.meta||{})};
  if(info.cam)info.cam=Object.fromEntries(['x','y','yaw','pitch','dist']
    .filter(k=>Number.isFinite(info.cam[k])&&Math.abs(info.cam[k])<1e6).map(k=>[k,info.cam[k]]));
  if(info.groups)info.groups=Object.fromEntries(Object.entries(info.groups)
    .filter(([k,a])=>/^[0-9]$/.test(k)&&Array.isArray(a)&&a.every(Number.isSafeInteger)));
  return {state,meta:info};
}
export async function listSaves() {
  const out = [];
  for (const slot of SLOTS) { try { const r = await get(slot); if (r && r.meta) out.push(r.meta); } catch (e) { /* skip */ } }
  return out;
}
export const deleteSave = (slot) => del(slot);
export async function latestSave() { const all = await listSaves(); all.sort((a, b) => b.at - a.at); return all[0] || null; }

// ---------- files ----------
const MAGIC = 'OASISKEEP1\n';
function asFile(rec){
  const head = new TextEncoder().encode(MAGIC + JSON.stringify(rec.meta) + '\n');
  if(head.length+rec.data.length>FILE_LIMIT)tooBig();
  return new Blob([head, rec.data], { type: 'application/octet-stream' });
}
export async function exportSave(slot) {
  const rec=await get(slot);return rec?asFile(rec):null;
}
export async function saveFile(state,meta={}){
  return asFile(await snapshot('file',state,meta));
}
export async function importSave(file) {
  if(file.size>FILE_LIMIT)tooBig();
  let u8 = new Uint8Array(await file.arrayBuffer());
  if(u8.length>FILE_LIMIT)tooBig();
  if (u8[0] === 0x50 && u8[1] === 0x4b) { const e = readZip(u8).find((f) => f.name.endsWith('.oksave')); if (!e) throw new Error('No Oasis Keep save in this zip'); u8 = e.data; } // downloaded saves come zipped
  const magic = new TextEncoder().encode(MAGIC);
  if (!magic.every((c, i) => u8[i] === c)) throw new Error('Not an Oasis Keep save file');
  let i = magic.length; while (i < u8.length && u8[i] !== 10) i++;
  const meta = JSON.parse(new TextDecoder().decode(u8.subarray(magic.length, i)));
  return unpack(u8.subarray(i + 1), meta);
}
