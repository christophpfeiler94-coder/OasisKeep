// Saved games: the whole game state, written to the browser (IndexedDB, or localStorage where that is all there is).
import { readZip } from './zip.js';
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
  function dec(v) {
    if (Array.isArray(v)) return v.map(dec);
    if (!isObj(v)) return v;
    if ('$r' in v) return ids[v.$r];
    if ('$u' in v) return undefined;
    if ('$n' in v) return Number(v.$n);
    let out;
    if ('$t' in v) { const C = TYPED[v.$t] || Uint8Array, u8 = unb64(v.d); out = new C(u8.buffer, 0, u8.byteLength / (C.BYTES_PER_ELEMENT || 1)); }
    else if ('$m' in v) { out = new Map(); if ('$i' in v) ids[v.$i] = out; for (const [k, x] of v.$m) out.set(dec(k), dec(x)); return out; }
    else if ('$s' in v) { out = new Set(); if ('$i' in v) ids[v.$i] = out; for (const x of v.$s) out.add(dec(x)); return out; }
    else if ('$a' in v) { out = []; if ('$i' in v) ids[v.$i] = out; for (const x of v.$a) out.push(dec(x)); return out; }
    else {
      const src = '$o' in v ? v.$o : v; out = {}; if ('$i' in v) ids[v.$i] = out;
      for (const k of Object.keys(src)) { if (src === v && k === '$i') continue; const x = dec(src[k]); if (x !== undefined) out[k] = x; }
      return out;
    }
    if ('$i' in v) ids[v.$i] = out;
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
  if (u8[0] !== 0x1f || u8[1] !== 0x8b) return new TextDecoder().decode(u8);   // stored plain (no CompressionStream)
  const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(s).text();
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
export async function saveGame(slot, state, meta) {
  const text = JSON.stringify({ v: SAVE_VERSION, s: encode(state) });
  const data = await gzip(text);
  const m = { ...meta, v: SAVE_VERSION, slot, at: Date.now(), bytes: data.byteLength, time: state.time, month: state.month };
  await put(slot, { meta: m, data });
  return m;
}
export async function loadGame(slot) {
  const rec = await get(slot); if (!rec) return null;
  return unpack(rec.data, rec.meta);
}
async function unpack(data, meta) {
  const o = JSON.parse(await gunzip(data instanceof Uint8Array ? data : new Uint8Array(data)));
  if (!o || !o.s) throw new Error('Not an Oasis Keep save');
  if (o.v > SAVE_VERSION) throw new Error('This save comes from a newer version of the game');
  const state = decode(o.s);
  state.events = [];
  // caches keyed by these counters (terrain paint, routes, canals) must not mistake this state for the one before it
  const bump = 1e6 + ((Math.random() * 1e6) | 0);
  state.mapVersion = (state.mapVersion || 0) + bump; state.navVersion = (state.navVersion || 0) + bump; state.irrVersion = (state.irrVersion || 0) + bump;
  return { state, meta: meta || o.meta || {} };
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
export async function exportSave(slot) {
  const rec = await get(slot); if (!rec) return null;
  const head = new TextEncoder().encode(MAGIC + JSON.stringify(rec.meta) + '\n');
  return new Blob([head, rec.data], { type: 'application/octet-stream' });
}
export async function importSave(file) {
  let u8 = new Uint8Array(await file.arrayBuffer());
  if (u8[0] === 0x50 && u8[1] === 0x4b) { const e = readZip(u8).find((f) => f.name.endsWith('.oksave')); if (!e) throw new Error('No Oasis Keep save in this zip'); u8 = e.data; } // downloaded saves come zipped
  const magic = new TextEncoder().encode(MAGIC);
  if (!magic.every((c, i) => u8[i] === c)) throw new Error('Not an Oasis Keep save file');
  let i = magic.length; while (i < u8.length && u8[i] !== 10) i++;
  const meta = JSON.parse(new TextDecoder().decode(u8.subarray(magic.length, i)));
  return unpack(u8.subarray(i + 1), meta);
}
