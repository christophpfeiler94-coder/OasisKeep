import { createMaterials } from './terrain-stream.js';
import { terrainPattern } from './terrain-relief.js';
import { normalWorldGeometry } from 'three/tsl';
import { snowTint, drift as snowDrift } from './render-snow.js';
import { TERRAIN_LAYERS } from './render-quality.js';
import { rainAmount, groundWetness } from './building-detail.js';
import { lamplight, daylight, localLight, impressions } from './light-field.js';
import { createWater } from './render-water.js';
import { createFootprint } from './render-ground.js';
// Tileable terrain materials blended by two control maps, one texel per tile.
// Sand is the base; grass, rock, shoreline mud, water bed, road and wadi are painted over it with
// noise-broken soft edges so the tile grid never reads as a chessboard.
import * as THREE from 'three';
import { attribute, Fn, If, int, dFdx, dFdy, normalize, cameraViewMatrix, uniform, texture, positionWorld, normalWorld, cameraPosition, vec2, vec3, vec4, float, mat2, mix, smoothstep, dot, length, max, sin, cos } from 'three/tsl';
import { MAP_W, MAP_H, TERRAIN } from './defs.js';
import { mapDef } from './maps.js';
import { reader } from './planting.js';
import { landCover, wear, wearsGround, tread, N as COVER, REACH } from './land-cover.js';

function noiseTexture() { // value noise: random texels + linear filtering + repeat
  const N = 128, d = new Uint8Array(N * N * 4); let s = 9781;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < d.length; i++) d[i] = (r() * 255) | 0;
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}

// Tileable height fields made at start-up (no download): R = height, G/B = its slope along x/y (0.5 = flat), A = mask.
// The slope is baked in so the shader can light the relief with one texture read.
function blurWrap(h, N, r) { // box blur with wrap-around, separable
  const t = new Float32Array(N * N), w = 2 * r + 1;
  for (let y = 0; y < N; y++) { let s = 0; for (let k = -r; k <= r; k++) s += h[y * N + ((k + N) % N)]; for (let x = 0; x < N; x++) { t[y * N + x] = s / w; s += h[y * N + ((x + r + 1) % N)] - h[y * N + ((x - r + N) % N)]; } }
  for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[((k + N) % N) * N + x]; for (let y = 0; y < N; y++) { h[y * N + x] = s / w; s += t[((y + r + 1) % N) * N + x] - t[((y - r + N) % N) * N + x]; } }
}
function reliefTexture(N, seed, build) {
  let s = seed; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const h = new Float32Array(N * N), mask = new Float32Array(N * N);
  build(h, mask, rnd);
  // scaled on percentiles, not extremes, so a few tall pebbles don't flatten the grain; the rest clamps
  const pct = (arr, q) => { const b = Float32Array.from(arr).sort(); return b[Math.min(b.length - 1, Math.floor(q * b.length))]; };
  const lo = pct(h, 0.01), hi = pct(h, 0.99);
  const d = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  const gx = new Float32Array(N * N), gy = new Float32Array(N * N), ga = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; gx[i] = at(x + 1, y) - at(x - 1, y); gy[i] = at(x, y + 1) - at(x, y - 1); ga[i] = Math.max(Math.abs(gx[i]), Math.abs(gy[i])); }
  const gm = pct(ga, 0.97) || 1e-6, cl = (v) => Math.max(0, Math.min(255, v));
  for (let i = 0; i < N * N; i++) {
    d[i * 4] = cl(((h[i] - lo) / (hi - lo || 1)) * 255); d[i * 4 + 1] = cl(127.5 + (gx[i] / gm) * 127); d[i * 4 + 2] = cl(127.5 + (gy[i] / gm) * 127); d[i * 4 + 3] = Math.min(1, mask[i]) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// sand grain, small ripples and scattered pebbles at close range (one repeat ~ 2-3 tiles)
const detailTexture = () => reliefTexture(256, 4711, (h, mask, rnd) => {
  const N = 256, a = new Float32Array(N * N), b = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { a[i] = rnd(); b[i] = rnd(); }
  blurWrap(b, N, 5); blurWrap(b, N, 5);
  blurWrap(a, N, 1);
  for (let i = 0; i < N * N; i++) h[i] = a[i] * 0.5 + b[i] * 5;
  for (let k = 0; k < 70; k++) { // pebbles: small rounded bumps
    const cx = rnd() * N, cy = rnd() * N, r = 1.6 + rnd() * rnd() * 4.5, top = 0.5 + rnd() * 0.8;
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const q = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (r * r); if (q <= 0) continue;
      const i = ((y + N) % N) * N + ((x + N) % N); h[i] += Math.sqrt(q) * top; mask[i] = Math.max(mask[i], Math.min(1, q * 3));
    }
  }
});
// broad dune swells for the open desert (one repeat ~ 40 tiles, sampled stretched so they run as long ridges)
const duneTexture = () => reliefTexture(128, 1337, (h, mask, rnd) => {
  const N = 128; for (let i = 0; i < N * N; i++) h[i] = rnd();
  blurWrap(h, N, 6); blurWrap(h, N, 6); blurWrap(h, N, 4);
  let lo = 1e9, hi = -1e9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < N * N; i++) { const v = (h[i] - lo) / (hi - lo); h[i] = 1 - Math.abs(2 * v - 1) ** 1.6; } // soft crests
  blurWrap(h, N, 2);
});

// distance from point p to a quadratic bezier (sampled)
function bezierDist(px, py, a, c, b) {
  let best = 1e9;
  for (let i = 0; i <= 64; i++) {
    const t = i / 64, u = 1 - t;
    const x = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1];
    best = Math.min(best, Math.hypot(px - x, py - y));
  }
  return best;
}

// Three independent relief fields share an array binding. Repeat 128px
// sources twice and halve their UVs so the footprint and every mip match.
// The two free bindings fit an additional pair of shadow cascades.
// Two more layers of the same size hold the land cover (land-cover.js), so it is filtered at a distance and costs no binding.
function reliefBank(){
  const N=COVER,bank=new Uint8Array(N*N*4*5);
  const sources=[noiseTexture(),detailTexture(),duneTexture()];
  for(let i=0;i<3;i++){
    const {width:n,data}=sources[i].image;
    for(let y=0;y<N;y++)for(let x=0;x<N;x+=n){
      const start=(y%n)*n*4;
      bank.set(data.subarray(start,start+n*4),4*((i*N+y)*N+x));
    }
    sources[i].dispose();
  }
  const tx=new THREE.DataArrayTexture(bank,N,N,5);
  tx.wrapS=tx.wrapT=THREE.RepeatWrapping;
  tx.magFilter=THREE.LinearFilter;tx.minFilter=THREE.LinearMipmapLinearFilter;
  tx.anisotropy=4;tx.generateMipmaps=true;tx.needsUpdate=true;
  const sampler=texture(tx);
  return {fields:sources.map((a,i)=>({sample:uv=>sampler.sample(uv.mul(a.image.width/N)).depth(int(i))})),
    cover:bank.subarray(N*N*4*3),coverAt:(uv,i)=>sampler.sample(uv).depth(int(3+i)),upload:()=>{tx.needsUpdate=true;}};
}
export function createTerrain(scene) {
  const stride=MAP_W*MAP_H*4, raster=new Uint8Array(2*stride);
  const splatA=raster.subarray(0,stride); // grass, rock, mud, water
  const splatB=raster.subarray(stride); // road, wadi, farm, signed bank distance
  const splats=new THREE.DataArrayTexture(raster,MAP_W,MAP_H,2);
  splats.magFilter=splats.minFilter=THREE.LinearFilter;splats.needsUpdate=true;
  // The ground's colour, as a TSL node graph (WebGPU / WebGL 2 through three.js WebGPURenderer): the splat maps blend the
  // layer textures, noise breaks their edges, dune swells and close-up grain give relief, the lake has a separate refracting surface.
  const uTime = uniform(0), uDetail = uniform(1),uRelief=uniform(1);
  const footprint = createFootprint();
  const materials=createMaterials(), T=materials.textures;
  const control=texture(splats);
  const banks={raster:splatB,sample:uv=>control.sample(uv).depth(int(1)),upload:()=>{splats.needsUpdate=true;}};
  const land=reliefBank(),[tNoise,tDetail,tDune]=land.fields;
  const water=createWater(scene,uTime,banks,T.water,T.sand);
  const W=float(MAP_W), H=float(MAP_H);
  const p=positionWorld.xz, suv=p.div(vec2(W,H));
  const A=control.sample(suv).depth(int(0)), B=banks.sample(suv);
  const n1=tNoise.sample(p.mul(.093)).r,n2=tNoise.sample(p.mul(.392)).g;
  const n=mix(n1,n2,.29),nm=tNoise.sample(p.mul(.009)).b;
  const damp=smoothstep(-.46,.01,B.a.sub(.5).mul(8).add(n.sub(.5).mul(.17)));
  const landW=smoothstep(.33,.69,A.a).oneMinus();
  const edge=w=>smoothstep(.31,.69,w.add(n.sub(.5).mul(.46)));
  // The land cover (land-cover.js): how far it is to the green, the rock and the iron, and what lies on the ground there.
  // Two sizes of unevenness carry the borders: bays and tongues about a tile wide, and a ragged rim within them.
  const lump=tNoise.sample(p.mul(.0067)),rim=lump.r.sub(.5).mul(1.5).add(n.sub(.5).mul(.85));
  const near=land.coverAt(suv,0),lie=land.coverAt(suv,1),tiles=v=>v.sub(128/255).mul(REACH);
  const green=tiles(near.r).add(rim),stony=tiles(near.g).add(rim.mul(.6)),rusty=tiles(near.b).add(rim.mul(.8));
  const trodden=smoothstep(.12,.62,lie.b.add(n.sub(.5).mul(.3)));
  const lush=smoothstep(-.42,.34,green).mul(trodden.mul(.86).oneMinus());                // meadow
  const dry=smoothstep(-2.5,-.1,green).mul(lush.oneMinus());                              // its yellowed skirt on the sand
  const vast=tNoise.sample(p.mul(.0017));                                                 // regions of paler and redder sand
  const uvScale={sand:2.7,wadi:2.1,road:2.1,grass:1.9,mud:1.7,rock:2.6,farm:2};                // tiles a photograph covers; life size would be about .8
  const shoreline=smoothstep(-1.3,-.3,tiles(near.a).add(rim.mul(.62)));                   // silt: here a wide flat, there grass down to the water
  // A dry stream is a chain of clay pans in its own shingle; a road frays into the ground beside it.
  const coats=[['wadi',smoothstep(.5,.74,B.g.mul(.66).add(lump.b.mul(.44)).add(n.sub(.5).mul(.36)))],
    ['road',smoothstep(.24,.86,B.r.add(rim.mul(.16)).add(n.sub(.5).mul(.3)))],['grass',lush],
    ['mud',edge(A.b).max(shoreline)],['rock',smoothstep(-.25,.3,stony)]];
  const sandW=coats.reduce((k,[,e])=>k.mul(e.oneMinus()),float(1)).mul(landW);
  // One prevailing wind per map (dunes.js) lays the swells, the ripples and the dunes alike.
  const wind=uniform(new THREE.Vector2(.84,-.54));
  const downwind=dot(p,wind),crosswind=p.y.mul(wind.x).sub(p.x.mul(wind.y));
  const ridge=tDune.sample(vec2(crosswind.mul(.022),downwind.mul(.046)));
  const ripplePhase=downwind.mul(24.6).add(sin(crosswind.mul(4.5)).mul(.73))
    .add(sin(crosswind.mul(1.2).add(downwind.mul(.4))).mul(2.4)).add(ridge.r.mul(4.1));
  const fine=smoothstep(.016,.073,max(length(dFdx(p)),length(dFdy(p)))).oneMinus().mul(uDetail);
  // Wind ripples need loose sand: none where grass holds it, stones armour it or feet have packed it.
  const windward=smoothstep(.25,.78,ridge.r).mul(fine).mul(trodden.mul(.9).oneMinus()).mul(dry.mul(.6).oneMinus()).mul(smoothstep(.2,.8,lie.g).mul(.7).oneMinus());
  const ripple=sin(ripplePhase).mul(.73).add(sin(ripplePhase.mul(2)).mul(.27)).mul(windward);
  const pattern=terrainPattern(p);
  const layer=Fn(()=>{
    const id=float(0).toVar(),scale=float(uvScale.sand).toVar();
    for(const [key,e] of coats)If(e.greaterThan(.5),()=>{
      id.assign(float(TERRAIN_LAYERS.indexOf(key)));scale.assign(uvScale[key]);
    });
    return vec2(id,scale);
  })();
  const blend=coats.reduce((k,[,e])=>k.mul(e.mul(e.oneMinus()).mul(2).oneMinus()),float(1));
  // Keep the taller relief for gravel and ridges. An equally deep trace
  // on the thin grass canopy shears flower petals at shallow camera angles.
  const clover=layer.x.equal(TERRAIN_LAYERS.indexOf('grass'));
  const relief=pattern.relief(materials,layer.x,layer.y,uRelief.mul(fine).mul(blend).mul(clover.select(.25,1)));
  const mixed=(key,shift)=>pattern.paint(uv=>T[key].sample(uv),uvScale[key],shift,key==='grass').rgb;
  const shingle=T.water.sample(p.mul(.62)).rgb,scree=T.rock.sample(p.mul(.36)).rgb,packed=T.road.sample(p.mul(.29)).rgb;
  const desert=mixed('sand',relief).mul(vec3(1.025,1,.97));
  const detail=tDetail.sample(p.mul(.41));
  const powder=snowDrift(n,ridge.r,detail.r,B.r.max(B.b.mul(.49)),damp.max(landW.oneMinus()));
  const region=mix(vec3(1.05,1.03,1.0),vec3(.97,.89,.80),smoothstep(.25,.75,vast.r.mul(.6).add(lump.g.mul(.4))));
  const sandColour=desert.mul(region).mul(ridge.r.mul(.19).add(.915)).mul(ripple.mul(.059).add(1))
    .mul(detail.r.sub(.5).mul(.215).sub(detail.a.mul(.17)).mul(fine).add(1));
  const bedrock=mix(vec3(1.08,.93,.76),vec3(.66,.31,.21),smoothstep(-.9,.35,rusty).mul(n2.mul(.4).add(.62)));   // warm like its boulders, red over iron
  // Collect water first in shallow, compacted hollows. Sloping ground
  // drains, unpaved dunes absorb more and the river already has its surface.
  // Dry grass on the margins, litter under palms, scree and shingle, iron stains, trodden ways. The same on every quality.
  function dressed(ground,scree,packed){
    const c=ground.toVar();
    const tuft=smoothstep(.46,.72,n2.mul(.62).add(n1.mul(.38)).add(dry.mul(.34)).sub(.17)).mul(dry);
    c.assign(mix(c,c.mul(vec3(.86,.82,.68)),dry.mul(.8)));                                // soil shows, held by roots
    c.assign(mix(c,vec3(.31,.235,.082).mul(n2.mul(.5).add(.75)),tuft.mul(.62)));          // straw
    c.mulAssign(mix(vec3(1),vec3(.74,.63,.49),smoothstep(.1,.8,lie.r.add(n.sub(.5).mul(.5))).mul(.75)));
    const bed=smoothstep(.2,.8,lie.g.add(n.sub(.5).mul(.55)));
    const chip=dot(scree,vec3(.34,.5,.16));
    const loose=smoothstep(.38,.8,bed.add(chip.sub(.33).mul(.55)));
    c.assign(mix(c,c.mul(vec3(.90,.85,.82)),bed.mul(.8)));
    c.assign(mix(c,scree.mul(bedrock),loose.mul(.85)));
    const stain=smoothstep(-1.7,.5,rusty);
    c.assign(mix(c,vec3(.235,.082,.043).mul(chip.mul(1.4).add(.62)),stain.mul(n2.mul(.5).add(.42)).mul(.86)));
    c.assign(mix(c,packed.mul(vec3(.76,.70,.64)),trodden.mul(.7)));
    return c;
  }
  // The meadow: deep green by the water, yellowing toward the sand, with patches of its own.
  const meadowTone=mix(vec3(1.36,1.10,.86),vec3(.80,.94,.78),smoothstep(.12,.92,lie.a.mul(.8).add(smoothstep(-.2,3.4,green).mul(.42)).add(n.sub(.5).mul(.3))));
  const pan=mix(n1,n2,.29).mul(.65).add(nm.mul(.18)).add(detail.r.mul(.17));
  const pooling=groundWetness.mul(.46).add(.17).add(A.b.max(B.r).mul(.12))
    .sub(ridge.r.mul(sandW).mul(.26)).sub(pan);
  const pool=smoothstep(.04,.165,pooling).mul(smoothstep(.978,.999,normalWorldGeometry.y))
    .mul(landW).mul(damp.oneMinus()).mul(groundWetness);
  const rings=Fn(()=>{
    const tip=vec2(0).toVar();
    If(rainAmount.mul(pool).mul(fine).greaterThan(.02),()=>{
      const tile=p.mul(3.41);
      const key=dot(tile.floor(),vec2(.27461,.82659));
      const age=uTime.mul(1.94).add(key).fract();
      const v=tile.fract().sub(.5).add(vec2(sin(key.mul(16)),cos(key.mul(12))).mul(.114));
      const d=length(v),r=d.sub(age.mul(.34)),width=smoothstep(0,.068,r.abs()).oneMinus();
      const pulse=sin(r.mul(180)).mul(width).mul(age.oneMinus()).mul(rainAmount).mul(.072);
      tip.assign(v.div(d.max(.018)).mul(pulse));
    });
    return tip;
  })();
  const trace=impressions(p,fine.mul(landW).mul(pool.oneMinus()));
  const groundColor=Fn(()=>{
    const c=sandColour.toVar();
    c.assign(dressed(c,scree,packed));
    for(const [key,e] of coats)If(e.greaterThan(.001),()=>{
      const coat=mixed(key,relief);
      c.assign(mix(c,key==='grass'?coat.mul(meadowTone):key==='rock'?coat.mul(bedrock):coat,e));
    });
    c.assign(snowTint(c,powder,detail.r));
    c.mulAssign(float(1).sub(trace.x.mul(powder.mul(.108).add(.18))).add(trace.y.mul(.087)));
    c.assign(footprint.shade(c,suv,n,landW));
    c.assign(mix(c,mix(c.mul(.64),shingle.mul(.79),smoothstep(-.21,.06,B.a.sub(.5).mul(8))),damp));
    const shade=nm.mul(.24).add(.88).mul(groundWetness.mul(.22).oneMinus()).mul(pool.mul(.44).oneMinus());
    c.mulAssign(mix(float(1),shade,landW));
    const inset=p.x.min(W.sub(p.x)).min(p.y.min(H.sub(p.y)));
    return vec4(c.mul(mix(.62,1,smoothstep(0,.6,inset))),1);
  });

  // One array binding contains tangent XY, perceptual roughness and AO.
  // Choose the dominant layer, fading the normal slope at blend boundaries.
  // This keeps the shadowed shader within WebGL 2's 16-sampler minimum.
  const surface=pattern.paint(uv=>materials.props(int(layer.x),uv),layer.y,relief,clover);
  const mapN=surface.rg.sub(128/255).mul(.94);
  const lean=ridge.gb.sub(.5).mul(vec2(-.21,-.37));
  const swells=wind.mul(lean.y).add(vec2(wind.y.negate(),wind.x).mul(lean.x));
  const engraving=detail.gb.sub(.5).mul(fine).mul(-.14);
  const crest=wind.mul(cos(ripplePhase).mul(windward).mul(-.064));
  const slope=mix(mapN.mul(blend).add(swells.add(engraving).add(crest).mul(sandW)).mul(uDetail),rings,pool);
  const mat=new THREE.MeshStandardNodeMaterial({roughness:.89});
  const {sky,bounce}=localLight();
  const facing=normalize(cameraPosition.sub(positionWorld)).y.clamp(0,1).oneMinus();
  const reflection=mix(vec3(.26,.39,.61),vec3(.75,.74,.67),facing)
    .mul(daylight.mul(.91).add(.09)).mul(pool).mul(sky).mul(facing.pow(5).mul(.98).add(.02));
  mat.emissiveNode=lamplight().mul(.68).add(bounce.mul(vec3(.31,.22,.13))).add(reflection);
  mat.colorNode=groundColor();
  const covered=slope.mul(powder.mul(.6).oneMinus()).add(trace.zw.mul(.235));
  mat.normalNode=normalize(cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(covered.x,0,covered.y)),0)).xyz);
  mat.roughnessNode=mix(mix(surface.b.mul(.48).add(.49),float(.33),damp.max(groundWetness.mul(.79))),
    rainAmount.mul(.08).add(.132),pool);
  mat.aoNode=surface.a.mul(.65).add(.35).mul(sky).mul(trace.x.mul(.12).oneMinus());

  // Ultra Fidelity: the same ground with the relief of its grains, stones and wind marks brought out, and tone in the hollows.
  // Made the first time it is asked for, so High neither compiles nor pays for it.
  // Its grains, chips and cracks are scans (src/ultra/materials.js), picked by what lies there: laid at about life size, and once
  // more much wider, so that the ground is not one even tone from far off.
  let rich=null,scan=null;
  const scanned=(pixel)=>{
    const id=smoothstep(.45,.55,coats[0][1]).max(smoothstep(.5,.6,coats[3][1])).greaterThan(.5).select(3,
      lie.g.add(n.sub(.5).mul(.5)).max(coats[4][1]).greaterThan(.5).select(2,trodden.max(coats[1][1]).greaterThan(.5).select(1,0)));
    const spin=mat2(.8,-.6,.6,.8),q=spin.mul(p).add(vast.rg.mul(.9)),near=scan(id,q.mul(.62)),wide=scan(id.equal(3).select(1,id),q.yx.mul(.087));
    const back=v=>mat2(.8,.6,-.6,.8).mul(vec2(v.x,v.y.negate()));               // the slope of a turned picture, turned back; its rows run down
    return {tone:near.tone,rough:near.rough,wide:wide.tone,slope:back(near.xy).mul(smoothstep(.014,.05,pixel).oneMinus())};
  };
  function richGround(){
    if(rich)return rich;
    rich=new THREE.MeshStandardNodeMaterial({roughness:.89});
    const spin=mat2(.8,-.6,.6,.8),grit=scanned(max(length(dFdx(p)),length(dFdy(p))));
    const coarse=tDetail.sample(spin.mul(p).mul(.137)),bed=smoothstep(.2,.8,lie.g);
    const loose=landW.mul(pool.oneMinus()).mul(powder.mul(.7).oneMinus()),bare=lush.mul(.7).oneMinus();
    const scour=sin(ripplePhase.mul(.37).add(n1.mul(5))).mul(windward);
    const hollow=grit.tone.mul(bed.mul(.16).add(.27)).add(grit.wide.mul(.36)).add(coarse.r.sub(.5).mul(.17)).add(ripple.mul(sandW).mul(.075)).add(scour.mul(sandW).mul(.03));
    const paint=groundColor(),grey=dot(paint.rgb,vec3(.3,.59,.11));
    const sun=mix(paint.rgb,vec3(grey).mul(vec3(1.09,1,.86)),sandW.mul(.2));                // blown sand is paler than its photograph
    // Blown sand banked up against whatever stands in the wind: pale, smooth, with a ragged rim, thinner on the lee side.
    const foot=texture(footprint.atlas,p.add(wind.mul(.34)).div(vec2(W,H))).g,bank=smoothstep(.16,.62,foot.add(n.sub(.5).mul(.5)).add(grit.wide.mul(.3)))
      .mul(smoothstep(.02,.2,foot)).mul(loose).mul(bare).mul(trodden.mul(.35).oneMinus()).mul(rainAmount.oneMinus()).mul(.72);
    const blown=mix(sandColour,vec3(dot(sandColour,vec3(.3,.59,.11))).mul(vec3(1.12,1,.82)),.45).mul(mix(.86,1.08,smoothstep(.2,.8,foot))).mul(grit.tone.mul(.12).add(1));
    rich.colorNode=vec4(mix(sun.mul(hollow.mul(loose).mul(bare).add(1)),blown,bank),1);
    const push=coarse.gb.sub(.5).mul(.2)
      .add(engraving.mul(1.6)).add(crest.mul(sandW).mul(1.5)).add(mapN.mul(.35)).mul(loose).mul(bare);
    const face=covered.sub(push).add(grit.slope.mul(bed.mul(.35).add(.36)).mul(loose).mul(bare).mul(bank.mul(.7).oneMinus()));
    rich.normalNode=normalize(cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(face.x,0,face.y)),0)).xyz);
    rich.roughnessNode=mat.roughnessNode.add(grit.rough.mul(.16).mul(loose)).clamp(.1,1);rich.emissiveNode=mat.emissiveNode;
    rich.aoNode=mat.aoNode.mul(hollow.mul(loose).add(1).clamp(.6,1));
    footprint.pierce([rich,suv]);
    return rich;
  }
  let lavish=false;

  // Low uses a separate shader. Setting relief strength to zero on the
  // full material still fetches three colour and three surface samples
  // per patch, and leaves the view-dependent puddle graph in the program.
  // Keep the banks, footprints, moving light and every painted material.
  const plain=new THREE.MeshLambertNodeMaterial();
  plain.colorNode=Fn(()=>{
    const grain=n1.mul(.18).add(nm.mul(.18)).add(.82);
    const drift=n2.sub(.5).mul(.028);
    const tap=key=>T[key].sample(p.div(uvScale[key]).add(drift)).rgb;
    const c=dressed(tap('sand').mul(region).mul(ridge.r.mul(.19).add(.92)),scree,packed);
    for(const [key,e] of coats)c.assign(mix(c,key==='grass'?tap(key).mul(meadowTone):key==='rock'?tap(key).mul(bedrock):tap(key),e));
    const mud=mix(c.mul(.64),shingle.mul(.79),smoothstep(-.21,.06,B.a.sub(.5).mul(8)));
    c.assign(mix(c,mud,damp));
    const frost=snowDrift(n,ridge.r,n2,B.r,damp.max(landW.oneMinus()));
    return vec4(footprint.shade(snowTint(c,frost,n2),suv,n,landW).mul(grain).mul(groundWetness.mul(.25).oneMinus()),1);
  })();
  plain.emissiveNode=lamplight().mul(.68);

  // Dunes (render-dunes.js): the same sand in the same places, so the foot runs into the ground without a seam. On top of
  // it: large wind ripples up the windward slope, a smooth slip face with tongues where the sand has slid, coarser and
  // darker sand in the hollows. dune = height, 1 on the slip face, how far down that face, height of the crest above.
  const dune=attribute('dune','vec4');
  const deep=smoothstep(.02,.34,dune.x),slip=dune.y.mul(smoothstep(.12,.5,dune.w)).mul(smoothstep(.01,.09,dune.x));
  const pixel=max(length(dFdx(p)),length(dFdy(p)));
  const swellFade=smoothstep(.02,.062,pixel).oneMinus().mul(uDetail);
  const swellPhase=downwind.mul(16.4).add(sin(crosswind.mul(1.93).add(downwind.mul(.9))).mul(1.15))
    .add(sin(crosswind.mul(.61).sub(downwind.mul(.34))).mul(2.6)).add(n2.mul(3.4)).add(n1.mul(4));
  const rippled=deep.mul(dune.y.oneMinus()).mul(smoothstep(.22,.66,n1.mul(.55).add(nm.mul(.55))).mul(.8).add(.25)); // in patches, as real ripples are
  const swellSlope=cos(swellPhase).add(cos(swellPhase.mul(2).add(.8)).mul(.34)).mul(rippled).mul(swellFade);
  const swellTone=sin(swellPhase).mul(rippled).mul(swellFade);
  // tongues: each runs down from the crest and stops where the noise along the crest says
  const lane=tNoise.sample(vec2(crosswind.mul(.021),.37)),reach=lane.r.mul(.9).add(tNoise.sample(vec2(crosswind.mul(.083),.71)).g.mul(.35)).sub(.12);
  const lip=reach.sub(dune.z);
  const tongue=smoothstep(-.05,.22,lip).mul(slip).mul(swellFade);
  const rill=tNoise.sample(vec2(crosswind.mul(.31),downwind.mul(.024))).b.sub(.5).mul(slip).mul(swellFade);
  const duneSand=Fn(()=>{
    const c=sandColour.mul(ripple.mul(deep).mul(.05).add(1)).toVar();
    c.mulAssign(swellTone.mul(.052).sub(ripple.mul(slip).mul(.056)).add(1));                // no ripples on the slip face
    c.mulAssign(deep.mul(smoothstep(.1,1.5,dune.x)).mul(.075).add(1));                 // clean blown sand up high
    c.mulAssign(slip.mul(dune.z).mul(.1).oneMinus());                                   // coarse grains gather at the foot
    c.mulAssign(tongue.mul(.07).add(rill.mul(.15)).add(1));
    c.assign(snowTint(c,powder,detail.r));
    c.mulAssign(float(1).sub(trace.x.mul(powder.mul(.108).add(.18))).add(trace.y.mul(.087)));
    c.assign(footprint.shade(c,suv,n,float(1)));
    return vec4(c.mul(nm.mul(.24).add(.88)).mul(groundWetness.mul(.22).oneMinus()),1);
  });
  const duneFull=new THREE.MeshStandardNodeMaterial({roughness:.89});
  duneFull.colorNode=duneSand();
  duneFull.emissiveNode=lamplight().mul(.68).add(bounce.mul(vec3(.31,.22,.13)))
    .add(duneSand().rgb.mul(normalWorldGeometry.y.oneMinus()).mul(vec3(.62,.44,.31)).mul(daylight.mul(.85).add(.15)));
  const face=mapN.mul(slip.mul(.6).oneMinus()).add(swells.mul(deep.mul(.6).oneMinus())).add(engraving).add(crest.mul(slip.oneMinus())
    .mul(deep.mul(.9).add(1))).mul(uDetail)
    .add(wind.mul(swellSlope.mul(-.14))).add(vec2(wind.y.negate(),wind.x).mul(rill.mul(.62)))
    .mul(powder.mul(.6).oneMinus()).add(trace.zw.mul(.235));
  duneFull.normalNode=normalize(cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(face.x,0,face.y)),0)).xyz);
  duneFull.roughnessNode=mix(surface.b.mul(.48).add(.49),float(.45),groundWetness.mul(.6));
  duneFull.aoNode=surface.a.mul(.65).add(.35).mul(sky).mul(slip.mul(dune.z).mul(.22).oneMinus());
  let duneRich=null;
  function richDune(){                                       // the same for the dunes: sharper crests between the ripples, grit where sand has settled
    if(duneRich)return duneRich;
    duneRich=new THREE.MeshStandardNodeMaterial({roughness:.89});
    const grit=scanned(pixel);
    const paint=duneSand(),grey=dot(paint.rgb,vec3(.3,.59,.11)),still=powder.mul(.7).oneMinus();
    const hollow=grit.tone.mul(slip.mul(-.6).add(1)).mul(.32).add(grit.wide.mul(.22)).add(swellTone.mul(.10)).add(ripple.mul(slip.oneMinus()).mul(.06)).sub(tongue.mul(.05)).mul(still);
    duneRich.colorNode=vec4(mix(paint.rgb,vec3(grey).mul(vec3(1.09,1,.86)),.2).mul(hollow.add(1)),1);
    const push=wind.mul(swellSlope.mul(-.12)).add(grit.slope.mul(.4)).add(engraving.mul(1.3)).add(crest.mul(slip.oneMinus())).mul(still);
    duneRich.normalNode=normalize(cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(face.x.add(push.x),0,face.y.add(push.y))),0)).xyz);
    duneRich.roughnessNode=duneFull.roughnessNode;duneRich.emissiveNode=duneFull.emissiveNode;duneRich.aoNode=duneFull.aoNode;
    footprint.pierce([duneRich,suv]);
    return duneRich;
  }
  const dunePlain=new THREE.MeshLambertNodeMaterial();
  dunePlain.colorNode=Fn(()=>{
    const c=T.sand.sample(p.div(uvScale.sand).add(n2.sub(.5).mul(.028))).rgb.mul(region).mul(ridge.r.mul(.19).add(.92)).toVar();
    c.mulAssign(slip.mul(dune.z).mul(.1).oneMinus());
    const frost=snowDrift(n,ridge.r,n2,B.r,float(0));
    return vec4(footprint.shade(snowTint(c,frost,n2),suv,n,float(1)).mul(n1.mul(.18).add(nm.mul(.18)).add(.82)).mul(groundWetness.mul(.25).oneMinus()),1);
  })();
  dunePlain.emissiveNode=lamplight().mul(.68);
  const soilMat=new THREE.MeshStandardNodeMaterial();
  const soil=pattern.paint(uv=>materials.props('farm',uv),uvScale.farm);
  const furrow=p.y.mul(Math.PI*16).add(detail.r.mul(.9));
  const coarse=soil.rg.sub(.5).mul(.88);
  soilMat.colorNode=snowTint(mixed('farm'),powder.mul(.78),detail.r).mul(sin(furrow).mul(.13).mul(fine).add(1)).mul(groundWetness.mul(.26).oneMinus());
  soilMat.normalNode=normalize(cameraViewMatrix.mul(vec4(coarse.x,1,coarse.y.sub(cos(furrow).mul(.19).mul(fine)),0)).xyz);
  soilMat.roughnessNode=soil.b.mul(.6).add(.22);
  soilMat.aoNode=soil.a;

  footprint.pierce([mat,suv],[plain,suv],[duneFull,suv],[dunePlain,suv]); // the foot of a dune runs on just below what is built there
  const geo = new THREE.PlaneGeometry(MAP_W, MAP_H, 16, 16); geo.rotateX(-Math.PI / 2); geo.translate(MAP_W / 2, 0, MAP_H / 2);
  const ground = new THREE.Mesh(geo, mat); ground.receiveShadow = true; scene.add(ground);

  // ---------- the diorama around the map ----------
  // world-edge rule (all maps): the playable land is a plateau. At its border it breaks off in sandstone cliffs that
  // drop to a painted landscape far below (canyons, mesas, oases and ruins, painted by ChatGPT), like the scenery that
  // surrounds a MOBA map: you can see the world goes on, and also that you can't build out there.
  const DROP = 8; // how far the landscape lies below the plateau
  const dioMat = new THREE.MeshLambertNodeMaterial({ color: 0xffffff });
  dioMat.colorNode = vec4(vec3(0.62, 0.45, 0.27), 1.0);
  const dio = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2), dioMat);
  dio.position.set(MAP_W / 2, -DROP, MAP_H / 2); dio.scale.set(MAP_W * 3, 1, MAP_H * 3); scene.add(dio);
  // far past the painting: plain dusky sand that the fog swallows
  const S = 400, skirtGeo = new THREE.PlaneGeometry(MAP_W + 2 * S, MAP_H + 2 * S, 1, 1); skirtGeo.rotateX(-Math.PI / 2); skirtGeo.translate(MAP_W / 2, -DROP - 0.3, MAP_H / 2);
  const skirt = new THREE.Mesh(skirtGeo, new THREE.MeshLambertMaterial({ color: 0x9c7346 }));
  scene.add(skirt);
  // the cliff ring: from the plateau's edge down to the landscape, steep at the top and spreading into an uneven apron at the foot
  const cliffMat = new THREE.MeshLambertNodeMaterial({ color: 0xb07a4a });
  const cliff = new THREE.Mesh(cliffGeometry(DROP), cliffMat); cliff.receiveShadow = true; scene.add(cliff);
  function cliffGeometry(drop) {
    const step = 0.5, R = 7, pts = [];
    const edges = [[0, 0, 1, 0, 0, -1, MAP_W], [MAP_W, 0, 0, 1, 1, 0, MAP_H], [MAP_W, MAP_H, -1, 0, 0, 1, MAP_W], [0, MAP_H, 0, -1, -1, 0, MAP_H]];
    edges.forEach(([x0, z0, dx, dz, nx, nz, len], e) => {
      const [, , , , px, pz] = edges[(e + 3) % 4];
      for (let i = 0; i < len / step; i++) { const corner = i === 0; pts.push({ x: x0 + dx * i * step, z: z0 + dz * i * step, nx: corner ? nx + px : nx, nz: corner ? nz + pz : nz }); }
    });
    pts.push({ ...pts[0] }); // close the ring (its own vertex, so the texture runs on without a seam)
    const total = pts.length - 1, reps = Math.round(total * step / (drop * 1.4)); // texture repeats along the ring: one repeat about 1.4x the drop wide
    const nz = (s, k) => Math.sin(s * 0.37 + k) * 0.5 + Math.sin(s * 0.13 + k * 2.1) * 0.35 + Math.sin(s * 1.1 + k * 0.7) * 0.15; // smooth noise along the ring
    // the plateau's lip: broken ledges of bare rock, so the land ends as a crag and not as a ruled line
    const lip = (s) => { const a = nz(s * 2.7, 2.2), b = nz(s * 7.9, 5.1); return .06 + .34 * Math.max(0, .45 + a) + .2 * Math.max(0, b); };
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= total; j++) {
      const p = pts[j], s = (j % total) * step;
      for (let k = 0; k <= R + 1; k++) {
        const t = k < 2 ? k * .012 : Math.min((k - 1) / (R - 1), 1), sink = k > R ? 0.6 : 0; // one extra row sinks under the landscape so no gap shows
        const out = t === 0 ? 0 : k === 1 ? lip(s) : lip(s) + (0.15 + 4.2 * Math.pow(t, 2.2)) * (1 + 0.4 * nz(s, 1.3)) + 0.3 * nz(s * 3.1, 4.2) * Math.sin(t * Math.PI); // steep at the top, a scree apron at the foot
        pos.push(p.x + p.nx * out, -drop * t - sink + (t > 0 && t < 1 ? 0.12 * nz(s * 2.3, 7.7) : 0), p.z + p.nz * out);
        uv.push((j / total) * reps, 1 - t);
      }
    }
    const C = R + 2;
    for (let j = 0; j < total; j++) for (let k = 0; k < C - 1; k++) { const a = j * C + k, b = (j + 1) * C + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // the painting and the cliff face arrive as one module (assets/terrain/diorama.js): { ground, cliff, frac, cx, cy }, where
  // frac is the share of the painting the plain central square takes and cx/cy its centre (0..1), measured on the image
  function loadDiorama(baseUrl) {
    return import(baseUrl + 'diorama.js').then((mod) => {
      const D = mod.default, L = new THREE.TextureLoader();
      const tex = (url) => new Promise((res) => L.load(url, res, undefined, () => res(null)));
      return Promise.all([tex(D.ground), tex(D.cliff)]).then(([gt, ct]) => {
        if (gt) {
          gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 8;
          const span = MAP_W / D.frac; dio.scale.set(span, 1, span);
          dio.position.set(MAP_W / 2 + (0.5 - D.cx) * span, -DROP, MAP_H / 2 + (0.5 - D.cy) * span);
          // the painting is low-resolution up close: the sand grain and dune swells of the plateau run over it, so the
          // land just past the cliffs isn't a smear
          dioMat.colorNode = Fn(() => {
            const p = positionWorld.xz, painting = texture(gt), away = length(positionWorld.sub(cameraPosition));
            // Close by, a painting is a smear with giant palms in it. Keep only its broad colours there and lay real sand, scree
            // and gullies over them; the drawn canyons and oases come out with distance, where they hold up.
            const broad = painting.bias(4.6).rgb, stoneShare = smoothstep(.36, .62, tNoise.sample(p.mul(.0031)).r.mul(.6).add(broad.r.sub(broad.g).mul(1.6)));
            const grainOf = (key, k) => { const t = T[key].sample(p.mul(k)), m = T[key].sample(p.mul(k)).level(8); return dot(t.rgb, vec3(.33)).div(dot(m.rgb, vec3(.33)).max(.02)); };
            const grit = mix(grainOf('sand', .131), grainOf('rock', .17), stoneShare).mul(tNoise.sample(p.mul(.0083)).g.mul(.34).add(.83));
            const c = mix(mix(broad, vec3(.60, .375, .185), .35).mul(grit), painting.rgb, smoothstep(34, 95, away)).toVar();
            const R = mat2(0.8, -0.6, 0.6, 0.8), SUN = vec2(26.0 / 44.0, -16.0 / 44.0);
            const du = tDune.sample(vec2(p.x.mul(0.022).add(p.y.mul(0.004)), p.y.mul(0.046).sub(p.x.mul(0.003))));
            c.mulAssign(du.r.mul(0.12).add(0.94).mul(dot(du.gb.sub(0.5).mul(vec2(1.0, 2.1)), SUN).mul(0.16).add(1)));
            const d1 = tDetail.sample(p.mul(0.31)), d2 = tDetail.sample(R.mul(p).mul(0.47).add(0.5));
            const near = float(1).sub(smoothstep(30.0, 90.0, length(positionWorld.sub(cameraPosition))));
            c.mulAssign(mix(float(1), d1.r.add(d2.r).mul(0.5).mul(0.24).add(0.88).mul(dot(d1.gb.sub(0.5).add(R.mul(d2.gb.sub(0.5))), SUN).mul(0.25).add(1)), near));
            // the foot of the cliffs lies in the plateau's shade
            const ox = max(float(0).sub(p.x), p.x.sub(W)).max(0.0), oz = max(float(0).sub(p.y), p.y.sub(H)).max(0.0);
            c.mulAssign(mix(0.55, 1.0, smoothstep(0.0, 14.0, length(vec2(ox, oz)))));
            return vec4(mix(c.mul(0.9), vec3(0.88, 0.72, 0.42), 0.22), 1.0); // a little haze: it lies deep below the plateau
          })();
          dioMat.needsUpdate = true;
        }
        if (ct) { ct.colorSpace = THREE.SRGBColorSpace; ct.wrapS = THREE.RepeatWrapping; ct.anisotropy = 8; cliffMat.colorNode = Fn(() => { const c = texture(ct).rgb; return vec4(mix(vec3(dot(c, vec3(.35, .5, .15))), c, .62).mul(vec3(.93, .84, .74)), 1); })(); cliffMat.color.set(0xffffff); cliffMat.needsUpdate = true; }
      });
    }).catch((e) => console.warn('diorama failed', e));
  }

  // How far each tile is from the map's old roads and dry river beds. They never move, so it is measured once a map.
  let lanes=null;
  function lanesOf(M){
    if(lanes?.map===M)return lanes;
    const roads=M.roads||[],wadis=M.wadis||[],near=list=>Float64Array.from({length:MAP_W*MAP_H},(_,i)=>{
      let d=99;for(const r of list)d=Math.min(d,bezierDist(i%MAP_W+.5,(i/MAP_W|0)+.5,...r));return d;});
    return lanes={map:M,roads,wadis,road:near(roads),wadi:near(wadis)};
  }
  function paint(state) {
    const t = state.map.terrain, a = splatA, b = splatB;
    const at = (x, y) => (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? TERRAIN.SAND : t[y * MAP_W + x]);
    const {roads,wadis,road,wadi} = lanesOf(mapDef(state.mapId));
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const i = (y * MAP_W + x) * 4, k = at(x, y);
      let nearWater = false, nearFertile = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const q = at(x + dx, y + dy); if (q === TERRAIN.WATER) nearWater = true; if (q === TERRAIN.FERTILE) nearFertile = true;
      }
      const grass = k === TERRAIN.FERTILE ? 1 : k === TERRAIN.PALM ? (nearFertile ? 1 : 0.55) : 0;
      a[i] = grass * 255;
      a[i + 1] = k === TERRAIN.ROCK ? 255 : 0;
      a[i + 2] = k !== TERRAIN.WATER && nearWater ? 30 : 0; // a hint for the texture streaming; the silt follows the land cover
      a[i + 3] = k === TERRAIN.WATER ? 255 : 0;
      const open = k === TERRAIN.SAND || k === TERRAIN.FERTILE;
      const rd = open ? 1 - THREE.MathUtils.smoothstep(road[y * MAP_W + x], 0.5, 1.5) : 0;
      const wd = k === TERRAIN.SAND ? 1 - THREE.MathUtils.smoothstep(wadi[y * MAP_W + x], 0.8, 2.2) : 0;
      b[i] = rd * 255; b[i + 1] = wd * 255; b[i + 2] = 0; b[i + 3] = 255;
    }
    baseA = new Uint8Array(a); // the canals are painted over a copy of this (paintCanals)
    splats.needsUpdate=true;
    land.cover.set(landCover(state.map,{roads,wadis}));trails(state,true);
    paintCanals(state);
  }
  // Beaten earth round the houses and along the ways to the keep: follows the buildings, not the map.
  // A lord's ways are laid out again only when he has built or lost a house.
  const ways=new Map();
  function trails(state,fresh=false){
    const now=new Map();
    for(const b of state.buildings.values())if(wearsGround(b))now.set(b.owner,(now.get(b.owner)||'')+b.id+',');
    if(fresh)ways.clear();
    for(const owner of ways.keys())if(!now.has(owner)){ways.delete(owner);fresh=true;}
    for(const [owner,key] of now)if(ways.get(owner)?.key!==key){ways.set(owner,{key,field:wear(state,owner)});fresh=true;}
    if(!fresh)return false;
    tread(land.cover,[...ways.values()].map(w=>w.field));land.upload();return true;
  }
  // irrigation canals in the ground's own textures: a dug trench is shoreline mud (deeper as it is dug), a watered canal
  // the water surface, with a muddy bank along it like the oasis shore. Cheap: only the canal tiles
  // and their neighbours are touched, over the copy of the full paint.
  let baseA = null;
  function paintCanals(state) {
    if (!baseA) return;
    const a = splatA; a.set(baseA);
    const put = (x, y, ch, v) => { if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return; const i = (y * MAP_W + x) * 4 + ch; a[i] = Math.max(a[i], v); };
    for (const b of state.buildings.values()) {
      if (b.type !== 'canal') continue;
      const dug = Math.min(1, b.dug || 0) * (1 - .7 * Math.min(1, b.fill || 0)), wet = b.wet && !(b.fill > .5); // earth thrown in closes it again
      if (dug > 0) put(b.x, b.y, 2, 90 + 165 * dug);
      if (wet) { put(b.x, b.y, 3, 255); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) put(b.x + dx, b.y + dy, 2, 115); }
    }
    splats.needsUpdate=true; water.track(a);
  }

  function shape() {
    water.reset();fieldKey='';
  }

  async function load(baseUrl='../assets/terrain/') {
    loadDiorama(baseUrl);
    await materials.load(baseUrl);
  }
  let fieldKey='';
  function stream(state,cam,height,low,ultra,now) {
    const key=state.navVersion+'-'+state.mapVersion;
    if(fieldKey!==key) {
      fieldKey=key;
      const b=splatB;
      for(let j=2;j<b.length;j+=4)b[j]=0;
      for(const field of state.buildings.values())if(field.fields)
        for(const t of field.fields)b[4*(t.y*MAP_W+t.x)+2]=255;
    }
    materials.stream(cam,height,low,ultra,splatA,splatB,now);
  }
  return { water, materials, trails, cover:land.cover, reader:reader(land.cover), soilMat, stream, footprint, ground, skirt, dio, cliff, paint, paintCanals, shape, load,
    get duneMat(){return ground.material===plain?dunePlain:lavish?richDune():duneFull;},
    setWind(x,y){wind.value.set(x,y);},noise:uv=>tNoise.sample(uv),time:uTime,
    setTime(t){uTime.value=t;},setUltra(on,read=null){
      lavish=on;scan||=read;if(ground.material!==plain)ground.material=on?richGround():mat;
      if(!on){rich?.dispose();duneRich?.dispose();}                               // the graph is kept for the next time, what the graphics card holds is not
    },setDetail(on,parallax=on){
      ground.material=on?lavish?richGround():mat:plain;
      water.setDetail(on);
      materials.setDetail(on);
      uDetail.value=on?1:0;uRelief.value=on&&parallax?1:0;
    } };
}
