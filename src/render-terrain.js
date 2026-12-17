import { lamplight, daylight } from './light-field.js';
import { createWater } from './render-water.js';
import { createFootprint } from './render-ground.js';
// Painted ground: tileable textures (ChatGPT terrain sheets W2/W3) blended per tile by a splat map.
// Sand is the base; grass, rock, shoreline mud, water bed, road and wadi are painted over it with
// noise-broken soft edges so the 64x64 grid never reads as a chessboard.
import * as THREE from 'three';
import { Fn, If, uniform, texture, positionWorld, normalWorld, cameraPosition, vec2, vec3, vec4, float, mat2, mix, smoothstep, dot, length, max, sin, cos } from 'three/tsl';
import { MAP_W, MAP_H, TERRAIN } from './defs.js';
import { mapDef } from './maps.js';

const LAYERS = ['sand', 'grass', 'rock', 'mud', 'water', 'road', 'wadi', 'farm'];
const FALLBACK = { sand: [226, 164, 92], grass: [104, 120, 40], rock: [196, 134, 76], mud: [150, 104, 60], water: [80, 160, 140], road: [204, 140, 80], wadi: [214, 160, 108], farm: [130, 82, 36] };

function solid(rgb) { const t = new THREE.DataTexture(new Uint8Array([rgb[0], rgb[1], rgb[2], 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }

function noiseTexture() { // value noise: random texels + linear filtering + repeat
  const N = 128, d = new Uint8Array(N * N * 4); let s = 9781;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < d.length; i++) d[i] = (r() * 255) | 0;
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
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

export function createTerrain(scene) {
  const splatA = new THREE.DataTexture(new Uint8Array(MAP_W * MAP_H * 4), MAP_W, MAP_H); // grass rock mud water
  const splatB = new THREE.DataTexture(new Uint8Array(MAP_W * MAP_H * 4), MAP_W, MAP_H); // road wadi farm -
  for (const t of [splatA, splatB]) { t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
  // The ground's colour, as a TSL node graph (WebGPU / WebGL 2 through three.js WebGPURenderer): the splat maps blend the
  // layer textures, noise breaks their edges, dune swells and close-up grain give relief, the lake bed drifts like water.
  const uTime = uniform(0), uDetail = uniform(1);
  const water = createWater(scene,uTime), footprint = createFootprint();
  // layer textures: a plain colour until load() has the real ones, then the ground's node graph is built again with them
  // (TSL copies the texture into each read, and a swapped texture isn't reliably re-bound under WebGPU)
  const TX = {}, T = {};
  for (const l of LAYERS) { TX[l] = solid(FALLBACK[l]); T[l] = { sample: (uv) => texture(TX[l], uv) }; }
  const noiseTex = noiseTexture();
  const tSplatA = texture(splatA), tSplatB = texture(splatB), tNoise = texture(noiseTex), tDetail = texture(detailTexture()), tDune = texture(duneTexture());
  const W = float(MAP_W), H = float(MAP_H);
  const golden = (c) => mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.72).mul(vec3(1.05, 1.25, 0.95));
  const edge = (w, n) => smoothstep(0.32, 0.68, w.add(n.sub(0.5).mul(0.5)));
  const tile = (t, p, s) => mix(t.sample(p.div(s)).rgb, t.sample(p.div(s * 2.7).add(0.37)).rgb, 0.3);
  const groundColor = Fn(() => {
    const p = positionWorld.xz, suv = p.div(vec2(W, H));
    const A = tSplatA.sample(suv), B = tSplatB.sample(suv);
    const n1 = tNoise.sample(p.mul(0.11)).r, n2 = tNoise.sample(p.mul(0.43)).g, nm = tNoise.sample(p.mul(0.025)).b;
    const n = mix(n1, n2, 0.25);
    const c = golden(mix(T.sand.sample(p.div(6.0)).rgb, T.sand.sample(p.div(15.0).add(0.37)).rgb, 0.45)).toVar(); // paler, golden sand
    const sandW = float(1).toVar(), pebW = float(1).toVar();
    const layer = (w, col, sand = true, peb = false) => { const e = w; c.assign(mix(c, col, e)); if (sand) sandW.mulAssign(float(1).sub(e)); if (peb) pebW.mulAssign(float(1).sub(e)); };
    layer(edge(B.g, n), golden(tile(T.wadi, p, 3.5)));
    layer(edge(B.r, n), golden(tile(T.road, p, 3.0)).mul(0.95));
    layer(edge(A.r, n), tile(T.grass, p, 3.2).mul(1.12), true, true);
    layer(edge(B.b, n), tile(T.farm, p, 2.5), true, true);
    layer(edge(A.b, n).mul(0.85), tile(T.mud, p, 3.0));
    layer(edge(A.g, n), golden(tile(T.rock, p, 3.5)).mul(0.92));
    const landW = float(1).sub(edge(A.a, n));
    If(uDetail.greaterThan(0), () => {
      const SUN = vec2(26.0 / 44.0, -16.0 / 44.0); // the sun stands up-left of the view: slopes facing it are lit
      // broad dune swells over the open sand, lit by the sun so the desert has relief
      const du = tDune.sample(vec2(p.x.mul(0.022).add(p.y.mul(0.004)), p.y.mul(0.046).sub(p.x.mul(0.003))));
      const gu = du.gb.sub(0.5).mul(vec2(1.0, 2.1));
      c.mulAssign(mix(float(1), du.r.mul(0.14).add(0.93).mul(dot(gu, SUN).mul(0.2).add(1)), sandW.mul(landW)));
      // close-up grain, ripples and pebbles; fades out with distance where it would only shimmer
      const fd = float(1).sub(smoothstep(40.0, 110.0, length(positionWorld.sub(cameraPosition)))).mul(landW).mul(uDetail);
      If(fd.greaterThan(0), () => {
        const R = mat2(0.8, -0.6, 0.6, 0.8);
        const d1 = tDetail.sample(p.mul(0.31)), d2 = tDetail.sample(R.mul(p).mul(0.47).add(0.5));
        const gd = d1.gb.sub(0.5).add(R.mul(d2.gb.sub(0.5)));
        const hd = d1.r.add(d2.r).mul(0.5), peb = max(d1.a, d2.a).mul(pebW);
        const cd = c.mul(hd.mul(0.28).add(0.86)).mul(dot(gd, SUN).mul(mix(0.22, 0.5, peb)).add(1)).toVar();
        cd.assign(mix(cd, cd.mul(vec3(0.8, 0.76, 0.74)), peb.mul(0.55)));
        c.assign(mix(c, cd, fd));
      });
    });
    c.assign(footprint.shade(c, suv, n, landW));
    If(A.a.greaterThan(.025), () => { // the lake bed texture drifts in two crossing layers with a slow wobble, so the light pattern moves like real water
      const q = p.add(vec2(sin(p.y.mul(1.1).add(uTime.mul(0.9))), cos(p.x.mul(0.9).add(uTime.mul(0.7)))).mul(0.12));
      const w1 = T.water.sample(q.div(4.0).add(vec2(uTime.mul(0.035), uTime.mul(0.018)))).rgb;
      const w2 = T.water.sample(q.div(6.3).add(vec2(uTime.mul(-0.024), uTime.mul(0.03))).add(0.37)).rgb;
      const w = mix(w1, w2, 0.45).add(max(w1.sub(0.55), 0.0).mul(max(w2.sub(0.55), 0.0)).mul(2.5)); // bright where the two caustic nets cross
      c.assign(mix(c, water.surface(w,A.a,n), edge(A.a, n)));
    });
    c.mulAssign(mix(nm.mul(0.2).add(0.9), float(1), float(1).sub(landW))); // large-scale light/dark patches (not on the lake)
    c.assign(mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.88)); // tame the saturation a touch
    // world-edge rule: the land runs right up to the border, where it breaks off into the cliffs of the diorama below;
    // the last few tenths of a tile darken a little as the lip of that drop
    const in_ = positionWorld.x.min(W.sub(positionWorld.x)).min(positionWorld.z.min(H.sub(positionWorld.z)));
    c.mulAssign(mix(0.62, 1.0, smoothstep(0.0, 0.6, in_)));
    return vec4(c, 1.0);
  });
  const mat = new THREE.MeshLambertNodeMaterial({ color: 0xffffff });
  mat.emissiveNode = lamplight().mul(.68);
  mat.colorNode = groundColor();
  // dunes: real shapes on the flat ground, coloured with the open ground's own sand by world position, so where a dune's
  // foot runs out into the plain there is no edge to see. Their slopes catch the sun through their own normals.
  const sandColor = Fn(() => {
    const p = positionWorld.xz, nm = tNoise.sample(p.mul(0.025)).b, SUN = vec2(26.0 / 44.0, -16.0 / 44.0);
    const c = golden(mix(T.sand.sample(p.div(6.0)).rgb, T.sand.sample(p.div(15.0).add(0.37)).rgb, 0.45)).toVar();
    If(uDetail.greaterThan(0), () => { // the same swells and ripples as the open sand, so a dune's foot runs out into the plain unseen
      const du = tDune.sample(vec2(p.x.mul(0.022).add(p.y.mul(0.004)), p.y.mul(0.046).sub(p.x.mul(0.003))));
      c.mulAssign(du.r.mul(0.14).add(0.93).mul(dot(du.gb.sub(0.5).mul(vec2(1.0, 2.1)), SUN).mul(0.2).add(1)));
      const fd = float(1).sub(smoothstep(40.0, 110.0, length(positionWorld.sub(cameraPosition)))).mul(uDetail);
      If(fd.greaterThan(0), () => {
        const R = mat2(0.8, -0.6, 0.6, 0.8), d1 = tDetail.sample(p.mul(0.31)), d2 = tDetail.sample(R.mul(p).mul(0.47).add(0.5));
        const gd = d1.gb.sub(0.5).add(R.mul(d2.gb.sub(0.5))), hd = d1.r.add(d2.r).mul(0.5);
        c.assign(mix(c, c.mul(hd.mul(0.28).add(0.86)).mul(dot(gd, SUN).mul(0.22).add(1)), fd));
      });
    });
    c.mulAssign(nm.mul(0.2).add(0.9));
    c.assign(mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.88));
    return vec4(c, 1.0);
  });
  const duneMat = new THREE.MeshLambertNodeMaterial({ color: 0xffffff });
  duneMat.colorNode = sandColor();
  duneMat.emissiveNode = duneMat.colorNode.rgb.mul(float(1).sub(normalWorld.y)).mul(vec3(1.04, 0.97, 0.88)).mul(daylight.mul(.85).add(.15)); // light bounced off the plain onto the steep faces only (the flat foot must match the ground): slip faces stay warm sand

  const geo = new THREE.PlaneGeometry(MAP_W, MAP_H, MAP_W, MAP_H); geo.rotateX(-Math.PI / 2); geo.translate(MAP_W / 2, 0, MAP_H / 2);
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
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= total; j++) {
      const p = pts[j], s = (j % total) * step;
      for (let k = 0; k <= R + 1; k++) {
        const t = Math.min(k / R, 1), sink = k > R ? 0.6 : 0; // one extra row sinks under the landscape so no gap shows
        const out = t === 0 ? 0 : (0.15 + 4.2 * Math.pow(t, 2.2)) * (1 + 0.4 * nz(s, 1.3)) + 0.3 * nz(s * 3.1, 4.2) * Math.sin(t * Math.PI); // steep at the top, a scree apron at the foot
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
            const p = positionWorld.xz, c = texture(gt).rgb.toVar();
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
        if (ct) { ct.colorSpace = THREE.SRGBColorSpace; ct.wrapS = THREE.RepeatWrapping; ct.anisotropy = 8; cliffMat.colorNode = texture(ct); cliffMat.color.set(0xffffff); cliffMat.needsUpdate = true; }
      });
    }).catch((e) => console.warn('diorama failed', e));
  }

  function paint(state) {
    const t = state.map.terrain, a = splatA.image.data, b = splatB.image.data;
    const at = (x, y) => (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? TERRAIN.SAND : t[y * MAP_W + x]);
    const M = mapDef(state.mapId), roads = M.roads || [], wadis = M.wadis || [];
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const i = (y * MAP_W + x) * 4, k = at(x, y);
      let nearWater = false, nearFertile = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const q = at(x + dx, y + dy); if (q === TERRAIN.WATER) nearWater = true; if (q === TERRAIN.FERTILE) nearFertile = true;
      }
      const grass = k === TERRAIN.FERTILE ? 1 : k === TERRAIN.PALM ? (nearFertile ? 1 : 0.55) : 0;
      a[i] = grass * 255;
      a[i + 1] = k === TERRAIN.ROCK ? 255 : 0;
      a[i + 2] = k !== TERRAIN.WATER && nearWater ? 255 : 0;
      a[i + 3] = k === TERRAIN.WATER ? 255 : 0;
      const open = k === TERRAIN.SAND || k === TERRAIN.FERTILE;
      let rdd = 99, wdd = 99;
      if (open) for (const r of roads) rdd = Math.min(rdd, bezierDist(x + 0.5, y + 0.5, ...r));
      if (k === TERRAIN.SAND) for (const w of wadis) wdd = Math.min(wdd, bezierDist(x + 0.5, y + 0.5, ...w));
      const rd = open ? 1 - THREE.MathUtils.smoothstep(rdd, 0.5, 1.5) : 0;
      const wd = k === TERRAIN.SAND ? 1 - THREE.MathUtils.smoothstep(wdd, 0.8, 2.2) : 0;
      b[i] = rd * 255; b[i + 1] = wd * 255; b[i + 2] = 0; b[i + 3] = 255;
    }
    baseA = new Uint8Array(a); // the canals are painted over a copy of this (paintCanals)
    splatA.needsUpdate = true; splatB.needsUpdate = true;
    paintCanals(state);
  }
  // irrigation canals in the ground's own textures: a dug trench is shoreline mud (deeper as it is dug), a watered canal
  // the drifting lake bed under the water, with a muddy bank along it like the oasis shore. Cheap: only the canal tiles
  // and their neighbours are touched, over the copy of the full paint.
  let baseA = null;
  function paintCanals(state) {
    if (!baseA) return;
    const a = splatA.image.data; a.set(baseA);
    const put = (x, y, ch, v) => { if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return; const i = (y * MAP_W + x) * 4 + ch; a[i] = Math.max(a[i], v); };
    for (const b of state.buildings.values()) {
      if (b.type !== 'canal') continue;
      const dug = Math.min(1, b.dug || 0);
      if (dug > 0) put(b.x, b.y, 2, 90 + 165 * dug);
      if (b.wet) { put(b.x, b.y, 3, 255); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) put(b.x + dx, b.y + dy, 2, 115); }
    }
    splatA.needsUpdate = true; water.track(a);
  }

  function shape(state) { // the ground stays flat: the lake is painted on it (the drifting lake-bed texture), not sunk
    const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, 0); pos.needsUpdate = true;
  }


  // textures ship as one JS module of data URLs (the artifact host serves .js reliably)
  function load(baseUrl = '../assets/terrain/') {
    loadDiorama(baseUrl);
    return import(baseUrl + 'terrain.js').then((mod) => {
      const loader = new THREE.TextureLoader();
      return Promise.all(LAYERS.map((l) => new Promise((res) => {
        if (!mod.default[l]) return res();
        loader.load(mod.default[l], (tx) => {
          tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 16;
          TX[l] = tx; res();
        }, undefined, () => res());
      })));
    }).then(() => { mat.colorNode = groundColor(); mat.needsUpdate = true; duneMat.colorNode = sandColor(); duneMat.emissiveNode = duneMat.colorNode.rgb.mul(float(1).sub(normalWorld.y)).mul(vec3(1.04, 0.97, 0.88)).mul(daylight.mul(.85).add(.15)); duneMat.needsUpdate = true; })
      .catch((e) => console.warn('terrain textures failed', e));
  }

  return { water, footprint, ground, skirt, dio, cliff, duneMat, paint, paintCanals, shape, load, setTime(t) { uTime.value = t; }, setDetail(on) { uDetail.value = on ? 1 : 0; } };
}
