// Draws the dunes of dunes.js. Each crest line gets its own strip of mesh, so the crest is a real edge: the vertices sit on
// it, with one normal for the windward slope and another for the slip face. The sand is the ground's own (render-terrain.js).
// The same height function fills a fine grid that the units' feet, the cursor and the dust stand on.
import * as THREE from 'three/webgpu';
import { attribute, uniform, vec2, vec3, vec4, float, sin, smoothstep, mix, positionGeometry, texture } from 'three/tsl';
import { MAP_W as W, MAP_H as H } from './defs.js';
import { mapDef } from './maps.js';
import { layDunes, duneTables, siteAt, siteHeight, siteBox, windwardShape, leeShape, along, across, world, clearing,
  openness, closedTile } from './dunes.js';
import { duneHeight } from './grounding.js';
import { windForce, daylight } from './light-field.js';

const RES=6, STEP=.25, SINK=.012, CELLS=3;          // height samples a tile · column width · foot tucked under the ground
const UP=[0,.1,.2,.31,.42,.53,.64,.75,.86,.94,1], DOWN=[0,.2,.42,.62,.8,.92,1.06,1.25];
const at={h:0,s:0,w:0,lee:0};

function strip(site,wind,clear,out){
  const n=Math.max(2,Math.round((site.s.length-1)*.5/STEP)),rows=UP.length+DOWN.length,first=out.pos.length/3;
  // a point of the sheet: j picks the row (up the windward slope, then down the slip face)
  const p=[0,0,0],q=[0,0,0],r=[0,0,0];
  const put=(to,row,t)=>{
    siteAt(site,Math.min(site.t0+(site.s.length-1)*.5-1e-6,Math.max(site.t0,t)),at);
    let s,y;
    if(row<=1){s=at.s-at.w*(1-row);y=at.h*windwardShape(row);}
    else{const run=(row-1)*at.h/at.lee;s=at.s+run;y=at.h?leeShape(at.h,run,at.lee):0;}
    const [x,z]=world(wind,s,t);
    to[0]=x;to[1]=y*openness(clear,x,z);to[2]=z;
    return s;
  };
  for(let i=0;i<=n;i++){
    const t=site.t0+i*STEP;
    for(let j=0;j<rows;j++){
      const lee=j>=UP.length,row=lee?1+DOWN[j-UP.length]:UP[j],e=.02;
      put(p,row,t);
      const h=at.h;
      // tangents on this side of the crest only
      const lo=lee?Math.max(1.0001,row-e):Math.max(0,row-e),hi=lee?row+e:Math.min(1,row+e);
      put(q,hi,t);put(r,lo,t);
      const ax=q[0]-r[0],ay=q[1]-r[1],az=q[2]-r[2];
      put(q,row,t+.1);put(r,row,t-.1);
      const bx=q[0]-r[0],by=q[1]-r[1],bz=q[2]-r[2];
      let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
      const k=(ny<0?-1:1)/(Math.hypot(nx,ny,nz)||1);nx*=k;ny*=k;nz*=k;
      if(!(ny>.05)){nx=0;ny=1;nz=0;}
      out.pos.push(p[0],p[1]-SINK,p[2]);out.nor.push(nx,ny,nz);
      out.dune.push(p[1],lee?1:0,lee?Math.min(1,row-1):0,h);
    }
  }
  for(let i=0;i<n;i++)for(let j=0;j<rows-1;j++){
    if(j===UP.length-1)continue;                                     // the two sides of the crest share a place, not a face
    const a=first+i*rows+j,b=a+rows;
    out.idx.push(a,b,a+1,b,b+1,a+1);
  }
}

// Sand smoking off the crests: a ribbon behind every tall one, all in one mesh.
function plumeGeometry(sites,wind,clear){
  const pos=[],info=[],idx=[],ROWS=[0,.35,.7,1];
  for(const site of sites){
    const n=site.s.length;let last=-1;
    for(let i=0;i<n;i++){
      const t=site.t0+i*.5;
      const ok=site.h[i]>150&&siteAt(site,Math.min(t,site.t0+(n-1)*.5-1e-6),at);
      if(!ok){last=-1;continue;}
      const base=pos.length/3;
      for(const v of ROWS){
        const [x,z]=world(wind,at.s-.05+v*(1+at.h*.75),t);
        pos.push(x,(at.h+.01+v*(.34-.3*v))*openness(clear,x,z),z);info.push(v,t,Math.min(1,(at.h-.55)*.9));
      }
      if(last>=0)for(let k=0;k<ROWS.length-1;k++)idx.push(last+k,last+k+1,base+k,base+k,last+k+1,base+k+1);
      last=base;
    }
  }
  if(!idx.length)return null;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('plume',new THREE.Float32BufferAttribute(info,3));
  g.setIndex(idx);g.computeBoundingSphere();
  return g;
}

export function createDunes(scene,terrain){
  const grid=new Float32Array(W*RES*H*RES),meshes=[],cells=new Map(),piles=[],strength=uniform(0);
  let dune=null,mapSeen=null,nav=-1,version=-1,signs=[],plume=null,cosmetic=null,top=0;
  // spindrift
  const smoke=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide});
  {
    const f=attribute('plume','vec3'),time=terrain.time;
    const gust=terrain.noise(vec2(f.y.mul(.011).sub(time.mul(.006)),time.mul(.004))).r;
    const wisp=terrain.noise(vec2(f.y.mul(.043).add(f.x.mul(.006)),f.x.mul(.021).sub(time.mul(.035)))).g;
    const fade=smoothstep(0,.12,f.x).mul(f.x.oneMinus().pow(1.6));
    smoke.colorNode=vec4(vec3(.93,.76,.54).mul(daylight.mul(.86).add(.14)),1);
    smoke.opacityNode=smoothstep(.42,.86,wisp.mul(.62).add(gust.mul(.5))).mul(fade).mul(f.z).mul(strength);
  }
  function view(state){                                   // a recording from before the dunes shows them, but they are only scenery
    if(state.map.dune)return state.map.dune;
    if(cosmetic?.map!==state.map)cosmetic={map:state.map,dune:duneTables(state.map,layDunes(state,null,mapDef(state.mapId).roads))};
    return cosmetic.dune;
  }
  const closed=map=>{const c=closedTile(map);return i=>!!map.occ[i]||c(i);};
  // One dune: its sheet of mesh, and how high it stands on each spot of the grid.
  function pile(site,wind,clear){
    const [x0,y0,x1,y1]=siteBox(site,wind),at=[],h=[];
    const d={cell:Math.floor((x0+x1)/2/W*CELLS)*CELLS+Math.floor((y0+y1)/2/H*CELLS),pos:[],nor:[],dune:[],idx:[]};
    strip(site,wind,clear,d);
    for(let v=Math.max(0,Math.floor(y0*RES));v<=Math.min(H*RES-1,y1*RES);v++)for(let u=Math.max(0,Math.floor(x0*RES));u<=Math.min(W*RES-1,x1*RES);u++){
      const x=(u+.5)/RES,y=(v+.5)/RES,high=siteHeight(site,along(wind,x,y),across(wind,x,y));
      if(high<=SINK)continue;
      const g=high*openness(clear,x,y)-SINK;if(g>0){at.push(v*W*RES+u);h.push(g);}
    }
    d.at=Uint32Array.from(at);d.h=Float32Array.from(h);
    return d;
  }
  // Only the dunes that something was built on or cleared from are laid again, and only their cells get a new mesh.
  function build(state,stale){
    const clear=clearing(closed(state.map)),{sites,wind}=dune,again=new Set();
    sites.forEach((site,i)=>{if(stale(i)){piles[i]=pile(site,wind,clear);again.add(piles[i].cell);}});
    piles.length=sites.length;
    grid.fill(0);top=0;
    for(const d of piles)for(let i=0;i<d.at.length;i++){const g=d.h[i],k=d.at[i];if(g>grid[k])grid[k]=g;if(g>top)top=g;}
    for(const [cell,m] of cells)if(!piles.some(d=>d.cell===cell)){scene.remove(m);m.geometry.dispose();cells.delete(cell);}
    for(const cell of again){
      const own=piles.filter(d=>d.cell===cell),g=new THREE.BufferGeometry();
      const joined=key=>{const out=new Float32Array(own.reduce((n,d)=>n+d[key].length,0));let n=0;for(const d of own){out.set(d[key],n);n+=d[key].length;}return out;};
      g.setAttribute('position',new THREE.BufferAttribute(joined('pos'),3));
      g.setAttribute('normal',new THREE.BufferAttribute(joined('nor'),3));
      g.setAttribute('dune',new THREE.BufferAttribute(joined('dune'),4));
      const idx=new Uint32Array(own.reduce((n,d)=>n+d.idx.length,0));let n=0,first=0;
      for(const d of own){for(const i of d.idx)idx[n++]=first+i;first+=d.pos.length/3;}
      g.setIndex(new THREE.BufferAttribute(idx,1));g.computeBoundingSphere();
      let m=cells.get(cell);
      if(m){m.geometry.dispose();m.geometry=g;}
      else{cells.set(cell,m=new THREE.Mesh(g,terrain.duneMat));m.receiveShadow=m.castShadow=true;scene.add(m);}
    }
    meshes.length=0;meshes.push(...cells.values());
    if(plume){scene.remove(plume);plume.geometry.dispose();plume=null;}
    const g=plumeGeometry(sites,wind,clear);
    if(g){plume=new THREE.Mesh(g,smoke);plume.renderOrder=4;plume.userData.noMirror=true;plume.visible=false;scene.add(plume);}
    terrain.setWind(...wind);
  }
  // Which tiles in and right beside a dune's box are closed (built on, felled or grown over): rebuild only when that changes.
  function survey(state){
    const shut=closed(state.map);
    return dune.sites.map(site=>{
      const [x0,y0,x1,y1]=siteBox(site,dune.wind);let h=0;
      for(let y=Math.max(0,(y0|0)-1);y<=Math.min(H-1,y1+1);y++)for(let x=Math.max(0,(x0|0)-1);x<=Math.min(W-1,x1+1);x++)
        if(shut(y*W+x))h=Math.imul(h^(y*W+x),16777619)+1|0;
      return h;
    });
  }
  const height=(x,y)=>duneHeight(grid,W,H,x,y,RES);
  return {
    height,meshes,get plume(){return plume;},get top(){return top;},get data(){return dune;},
    shape(state){ // what has changed: nothing (''), the 'sand' round something built, or the whole 'map'
      const d=view(state);
      if(d===dune&&state.map===mapSeen&&nav===state.navVersion&&version===state.mapVersion)return '';
      const fresh=d!==dune||state.map!==mapSeen;
      dune=d;mapSeen=state.map;nav=state.navVersion;version=state.mapVersion;
      const now=survey(state);
      if(!fresh&&now.every((h,i)=>h===signs[i]))return '';
      const old=signs;signs=now;build(state,i=>fresh||now[i]!==old[i]);return fresh?'map':'sand';
    },
    frame(cam,{weather,low,wet,photo}){
      for(const m of meshes)if(m.material!==terrain.duneMat)m.material=terrain.duneMat;
      if(!plume)return;
      const k=weather&&!low?Math.max(0,Math.min(1,(46-cam.dist)/14))*(1-wet):0;
      plume.visible=k>.01||!!photo&&weather&&!low&&wet<1;
      strength.value=plume.visible?Math.max(k,photo?.6:0)*(.3+.32*(windForce.value-1)):0;
    },
  };
}
