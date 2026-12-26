// The scanned materials: their table, their sheets, where every picture came from, and the names the buildings use for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { readPack } from '../src/civic-materials.js';
import { SCANS } from '../src/scan-table.js';
import { civicNames } from '../src/civic-names.js';

const read = name => readFile(new URL('../' + name, import.meta.url)), json = async name => JSON.parse(await read(name));
const library = await json('tools/scans/library.json'), names = Object.keys(library), rules = (await read('src/scan-buildings.js')).toString();

test('every scan of the library has its layer, its size and its tone', async () => {
  assert.deepEqual(Object.keys(SCANS), names);
  for (const [name, s] of Object.entries(SCANS)) {
    assert.ok(s.metres > .1 && s.metres < 4, name);
    assert.equal(s.metres, library[name].metres); assert.equal(s.relief, library[name].relief);
    assert.ok([...s.tint, ...s.tone].every(v => v > 0 && v < 6), name);
  }
  for (const [file, size] of [['colour', 1024], ['surface', 512]]) {
    const b = await read(`assets/materials/scan-${file}.bin`), pack = readPack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    assert.equal(pack.layers, names.length); assert.equal(pack.size, size);
  }
});
test('every picture is pinned to a library of free scans', async () => {
  const pins = { ...await json('tools/scans/sources.json'), ...await json('tools/scans/stone-sources.json') }, from = new Set(Object.keys(pins).map(k => k.split('/')[0]));
  for (const { url, sha256 } of Object.values(pins)) { assert.match(url, /^https:\/\/(dl\.polyhaven\.org|ambientcg\.com)\//); assert.match(sha256, /^[0-9a-f]{64}$/); }
  for (const s of Object.values(library)) assert.ok(from.has(s.poly || s.acg), s.poly || s.acg);
  const doc = (await read('docs/materials.md')).toString();
  for (const n of from) assert.ok(doc.includes('`' + n + '`'), n + ' is not in docs/materials.md');
});
test('the layers of the great buildings keep their numbers', async () => {
  assert.deepEqual(civicNames, Object.keys(await json('tools/civic/layers.json')));
});
test('buildings and props only ask for scans that exist', () => {
  for (const table of ['CIVIC', 'FINISH']) {
    const rows = [...rules.match(new RegExp(`const ${table}=\\{([\\s\\S]*?)\\};`))[1].matchAll(/(\w+):\['(\w+)'/g)];
    assert.ok(rows.length > 9);
    for (const [, own, scan] of rows) { assert.ok(names.includes(scan), scan); if (table === 'CIVIC') assert.ok(civicNames.includes(own), own); }
  }
});
test('a guide sheet names only layers there are', async () => {
  const types = [...rules.match(/export const SCANNED=\{([\s\S]*?)\n\};/)[1].matchAll(/(\w+):\{/g)].map(m => m[1]).filter(t => !t.startsWith('hovel'));
  assert.ok(types.length > 12);
  for (const type of types) {
    const { data, info } = await sharp(await read(`assets/materials/guide-${type}.png`)).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 1024); const seen = new Set();
    for (let i = 0; i < data.length; i += info.channels) seen.add(data[i] & 63);
    assert.ok(seen.size > 4, type); assert.ok(Math.max(...seen) <= names.length);
  }
});
