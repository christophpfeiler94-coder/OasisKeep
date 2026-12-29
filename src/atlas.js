import { isRoad } from './paving.js';
import { BUILDINGS, MAP_W, MAP_H, PLAYER, TERRAIN, UNITS, TREBUCHET } from './defs.js';
import { ally, foe, inBounds, idx } from './core.js';
import { IRR } from './irrigation.js';
import { duneBody } from './dunes.js';
import { WATER_NEED, DEPOTS, housing } from './water.js';
import { keepRange, unitRange } from './military.js';

export const LAYERS={
  terrain:{ label:'Landscape', legend:[] },
  pressure:{ label:'Water', legend:[['#25c8d9','Strong flow'],['#edb746','Low pressure'],['#dc523d','Dry site']] },
  farm:{ label:'Irrigation', legend:[['#4ca950','Fertile'],['#e1bd42','Reclaimable'],['#12c5bf','Wet canal']] },
  roads:{ label:'Roads', legend:[['#38c8b7','Connected'],['#e18f43','No link'],['#f5e4ad','Depot']] },
  homes:{ label:'Housing', legend:[['#5dc487','Flourishing'],['#edb746','Modest'],['#dc523d','Poor']] },
  war:{ label:'Forces', legend:[['#52a9ea','Friendly force'],['#d34c37','Hostile force'],['#e1b654','Contested']] },
};
export const terrainColors=['#d9b77f','#869f55','#398d9b','#8f7253','#38754b'];
export const oreColor='#7d3524',marbleColor='#f4f3f0';
// A tile on the small maps. Dunes are hill-shaded, lit from the upper left: a pale windward slope and a dark slip face.
const sandRGB=[217,183,127];
export function tileColor(map,i) {
  if(map.ore?.[i])return oreColor;
  if(map.marble?.[i])return marbleColor;
  const d=map.dune;
  if(!d||d.h[i]<6||map.terrain[i]!==TERRAIN.SAND)return terrainColors[map.terrain[i]]||terrainColors[0];
  const light=Math.max(.52,Math.min(1.16,.93+(d.gx[i]+d.gy[i])/64*.75));
  return `rgb(${sandRGB.map(c=>Math.round(Math.min(255,c*light))).join()})`;
}
export function tacticalField(s,key,owner=PLAYER) {
  const N=MAP_W*MAP_H, field=new Uint8Array(N);
  const layer=LAYERS[key];
  if (!layer?.legend?.length) return null;
  function site(b,value,edge=0) {
    for(let y=b.y-edge;y<b.y+b.h+edge;y++) for(let x=b.x-edge;x<b.x+b.w+edge;x++) {
      if (inBounds(x,y)) field[idx(x,y)]=value;
    }
  }
  if (key==='war') {
    // Influence, not a ballistic range promise. Troops, defended keeps and
    // emplaced trebuchets contribute only while hostile or allied.
    function influence(o,x,y,r) {
      const value=ally(s,o,owner)?1:foe(s,o,owner)?2:0;
      if (!value) return;
      for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(MAP_H-1,Math.floor(y+r));j++)
        for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(MAP_W-1,Math.floor(x+r));i++)
          if ((i+.5-x)**2+(j+.5-y)**2<=r*r) field[idx(i,j)]|=value;
    }
    for (const u of s.units.values()) if (u.hp>0 && u.kind!=='peasant' && !u.routUntil) {
      const k=UNITS[u.kind];
      if (k.dmg || k.siege) influence(u.owner,u.x,u.y,k.ranged?Math.max(3,unitRange(s,u,k)):3);
    }
    for (const b of s.buildings.values()) if (b.type==='keep'||b.treb) influence(b.owner,b.x+b.w*.5,b.y+b.h*.5,b.treb?TREBUCHET.range:keepRange(s,b));
    return field;
  }
  if (key==='farm') {
    for(let i=0;i<N;i++) if (s.map.terrain[i]===TERRAIN.FERTILE) field[i]=1;
    const r=IRR.greenR;
    for (const b of s.buildings.values()) if (b.type==='canal' && b.wet) {
      for(let y=b.y-r;y<=b.y+r;y++) for(let x=b.x-r;x<=b.x+r;x++) {
        const i=idx(x,y);
        if (!inBounds(x,y) || s.map.terrain[i]!==TERRAIN.SAND || duneBody(s.map,i)) continue;
        const site=s.buildings.get(s.map.occ[i]);
        if (!site || site.type==='canal' || BUILDINGS[site.type].passable) field[i]=2;
      }
    }
    // A neighbouring canal's area must never overwrite a wet canal.
    for (const b of s.buildings.values()) if (b.type==='canal' && b.wet) site(b,3);
    return field;
  }
  if (key==='pressure') {
    const p=s.water?.[owner]?.field;
    if (p) for(let i=0;i<N;i++) field[i]=p[i]>=55?1:p[i]?2:0;
  }
  for(const b of s.buildings.values()) if (b.owner===owner) {
    if (key==='pressure' && (WATER_NEED[b.type]||housing(b))) site(b,b.pressure>=55?1:b.pressure?2:3);
    if (key==='homes' && housing(b) && b.quality!=null) site(b,b.quality>=65?1:b.quality>=40?2:3);
    if (key==='roads') {
      if (DEPOTS.has(b.type)) site(b,3);
      else if (isRoad(b) || ['hovel','gatehouse','greatgate'].includes(b.type) || b.bridge || BUILDINGS[b.type].workers) site(b,b.road?1:2);
    }
  }
  return field;
}

// Map rows run from north to south. Both the miniature and the 3D plane
// consume these same bytes, with no second simulation or colour scale.
export function paintField(data,key,field) {
  const palette=LAYERS[key].legend.map(([hex])=>parseInt(hex.slice(1),16));
  for(let i=0;i<field.length;i++) {
    const value=field[i],c=palette[value-1]||0,o=i*4;
    data[o]=c>>16; data[o+1]=(c>>8)&255; data[o+2]=c&255; data[o+3]=value?255:0;
  }
}
export function mapPoint(clientX,clientY,rect) {
  const clamp=v=>Math.max(0,Math.min(.999999,v));
  return {x:clamp((clientX-rect.left)/rect.width)*MAP_W, y:clamp((clientY-rect.top)/rect.height)*MAP_H};
}
