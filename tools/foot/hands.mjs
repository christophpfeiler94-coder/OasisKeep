// The hands of the foot soldiers (tools/foot/build.py) into assets/models/hands.js: node tools/foot/hands.mjs <unit>-hands.json ...
import fs from 'node:fs';
const file=new URL('../../assets/models/hands.js',import.meta.url),text=fs.readFileSync(file,'utf8'),{HANDS}=await import(file);
for(const src of process.argv.slice(2))Object.assign(HANDS,JSON.parse(fs.readFileSync(src,'utf8')));
fs.writeFileSync(file,text.slice(0,text.indexOf('export const HANDS'))+'export const HANDS = '+JSON.stringify(HANDS)+';\n');
