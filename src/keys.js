// Key bindings: which key does what, changed in Options > Keys and kept in this browser.
// A key is stored as KeyboardEvent.key (letters in lower case), so a binding follows the letter printed on the player's
// own keyboard layout. Fixed, not listed here: Esc, Enter, the arrow keys, 1-9 (build menu, groups) and the mouse.
const LS = 'oasiskeep.keys';
// id, label, default key, group
export const ACTIONS = [
  ['up', 'Move up', 'w', 'Camera'], ['down', 'Move down', 's', 'Camera'], ['left', 'Move left', 'a', 'Camera'], ['right', 'Move right', 'd', 'Camera'],
  ['rotL', 'Rotate left', 'q', 'Camera'], ['rotR', 'Rotate right', 'e', 'Camera'],
  ['photo', 'Photo mode', 'p', 'Camera'],
  ['map', 'Expand tactical map', 'v', 'Camera'], ['layer', 'Next tactical layer', 'o', 'Camera'],
  ['unqueue','Clear queued orders','Backspace','Soldiers'],
  ['amove', 'Attack-move', 'g', 'Soldiers'], ['stop', 'Stop', 't', 'Soldiers'], ['hold', 'Hold ground', 'h', 'Soldiers'], ['follow', 'Follow another unit (with Shift: camera follows)', 'c', 'Soldiers'], ['army', 'Select all soldiers', 'z', 'Soldiers'],
  ['charge', 'Charge!', 'r', 'Soldiers'], ['volley', 'Volley!', 'n', 'Soldiers'], ['brace', 'Hold the line!', 'b', 'Soldiers'], ['rally', 'Rally (war horn)', 'u', 'Soldiers'],
  ['turn', 'Turn the building', 'e', 'Building'], ['demolish', 'Demolish tool', 'x', 'Building'], ['tab', 'Next build tab', 'Tab', 'Building'],
  ['act', 'Take a ladder, pick up or put down logs', 't', 'Woodcutter'],
  ['pause', 'Pause', ' ', 'Game'], ['speed1', 'Speed 1×', 'F1', 'Game'], ['speed2', 'Speed 2×', 'F2', 'Game'], ['speed4', 'Speed 4×', 'F3', 'Game'],
  ['faster', 'Faster', '+', 'Game'], ['slower', 'Slower', '-', 'Game'], ['mute', 'Sound on / off', 'm', 'Game'], ['full', 'Fullscreen', 'f', 'Game'], ['help', 'How to play', 'h', 'Game'],
].map(([id, label, def, group]) => ({ id, label, def, group }));
const BY = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
// pairs that may share a key because they never apply at the same moment: turning a building while one is being placed,
// and orders while soldiers are selected (help opens only without them)
const SHARE = new Set(['turn rotL', 'turn rotR', 'amove help', 'stop help', 'hold help']);
// the woodcutter's own key counts only in his boots, where nothing but walking, turning and fullscreen is listened to
const BOOTS = new Set(['up', 'down', 'left', 'right', 'rotL', 'rotR', 'full']);
// what is fixed there: jump, chop, the two masteries, and the ways out (ui-woodcutter.js)
const FIXED = new Set([' ', 'c', 'n', 'm', 'Tab', 'Backspace']);
const mayShare = (a, b) => SHARE.has(a + ' ' + b) || SHARE.has(b + ' ' + a) || (a === 'act' && !BOOTS.has(b)) || (b === 'act' && !BOOTS.has(a));

let bound = {}; // id -> key, only where it differs from the default; '' = no key
try { const v = JSON.parse(localStorage.getItem(LS) || '{}'); for (const id in v) if (BY[id] && typeof v[id] === 'string') bound[id] = v[id]; } catch (e) { /* storage blocked */ }
const save = () => { try { localStorage.setItem(LS, JSON.stringify(bound)); } catch (e) { /* lasts this visit */ } };
const put = (id, k) => { if (k === BY[id].def) delete bound[id]; else bound[id] = k; };

export const norm = (e) => (e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key || '');
export const keyOf = (id) => (id in bound ? bound[id] : BY[id].def);
export const isKey = (k, id) => !!k && (keyOf(id) === k || (id === 'faster' && k === '=' && keyOf(id) === '+' && !ACTIONS.some((a) => keyOf(a.id) === '='))); // + without Shift on a US keyboard
export const anyKey = (k) => ACTIONS.some((a) => isKey(k, a.id));
export const keysChanged = () => Object.keys(bound).length > 0;
const NAMES = { ' ': 'Space', Tab: 'Tab', CapsLock: 'Caps', '-': '−', Backspace: '⌫', Delete: 'Del', PageUp: 'PgUp', PageDown: 'PgDn', '': '–' };
export const nameOf = (k) => NAMES[k] ?? (k.length === 1 ? (k === 'ß' ? 'ß' : k.toUpperCase()) : k);
export const keyName = (id) => nameOf(keyOf(id));

// why a key cannot be used, or '' if it can
export function refuse(e, id = '') {
  const k = e.key || '';
  if (id === 'act' && FIXED.has(norm(e))) return `${nameOf(norm(e))} already has a use in the woodcutter's boots.`;
  if (e.ctrlKey || e.metaKey || (e.altKey && k.length !== 1)) return 'Use a single key, without Ctrl, Alt or Cmd.';
  if (/^Arrow/.test(k)) return 'The arrow keys always move the camera.';
  if (k === 'Enter') return 'Enter is needed for the menus.';
  if (/^(Digit|Numpad)\d$/.test(e.code) || /^\d$/.test(k)) return 'The number keys pick buildings and groups.';
  if (['F5', 'F11', 'F12'].includes(k)) return `${k} belongs to your browser.`;
  if (!k || k === 'Dead' || k === 'Process' || k === 'Unidentified' || (k.length > 1 && !/^F\d+$/.test(k) && !['Tab', 'CapsLock', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown'].includes(k))) return 'That key cannot be used.';
  return '';
}
// give a key to an action. Whoever had it takes this action's old key, or none if that one would clash again.
// Returns the actions that changed hands: [{ label, key }]
export function bind(id, k) {
  const old = keyOf(id), out = [];
  if (old === k) return out;
  put(id, k);
  for (const a of ACTIONS) {
    if (a.id === id || keyOf(a.id) !== k || mayShare(a.id, id)) continue;
    const free = old && !out.length && !(a.id === 'act' && FIXED.has(old)) && !ACTIONS.some((o) => o.id !== a.id && keyOf(o.id) === old && !mayShare(o.id, a.id));
    put(a.id, free ? old : ''); out.push({ label: a.label, key: free ? old : '' });
  }
  save(); paintKeys(); return out;
}
export function unbind(id) { put(id, ''); save(); paintKeys(); }
export function resetKeys() { bound = {}; save(); paintKeys(); }

// keys shown in the page: <kbd data-key="stop"> and data-ktitle="Halt ({stop})"
export function paintKeys(root = document) {
  for (const n of root.querySelectorAll('[data-key]')) n.textContent = keyName(n.dataset.key);
  for (const n of root.querySelectorAll('[data-ktitle]')) n.title = fillKeys(n.dataset.ktitle);
}
export const fillKeys = (s) => s.replace(/ ?\(\{(\w+)\}\)/g, (m, id) => (keyOf(id) ? ` (${keyName(id)})` : ''));
