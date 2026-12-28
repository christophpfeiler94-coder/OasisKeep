// Gathers what the crowns take away from the buildings under them (cuts/<name>.json, written by crown.py) into src/crown-cuts.js.
import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
const dir = new URL('./cuts/', import.meta.url), out = new URL('../../src/crown-cuts.js', import.meta.url).pathname;
const rows = readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => `  'crown-${f.slice(0, -5)}': ${readFileSync(new URL(f, dir), 'utf8').trim()},`);
writeFileSync(out + process.pid, `// Written by tools/crowns/cuts.mjs: the boxes [x0,x1, z0,z1, y0,y1] in tiles in which a crown replaces the old building (crowns.js).
export const CUTS = {
${rows.join('\n')}
};
`);
renameSync(out + process.pid, out);
