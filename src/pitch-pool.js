// The pitch standing in the trenches: a black, glassy liquid. It mirrors the scene through the same mirrored camera as the oasis
// (render-water.js) and the sky where that is switched off; slow swells, a bubble now and then and a faint oily film keep it alive.
import * as THREE from 'three';
import { uniform, attribute, positionWorld, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, texture, vec2, vec3, vec4, float, mix, clamp, smoothstep,
  normalize, reflect, dot, sin, cos, fract, floor, length, max, min, dFdx, dFdy } from 'three/tsl';
import { waves, waterNormal, viewNormal, mirrorDrift, WATER_LEVEL } from './render-water.js';
import { daylight, lamplight } from './light-field.js';
import { WAYS, ditch, slanted } from './trenches.js';

export const PITCH_LEVEL = -.05;                             // tiles below the ground: between the floor of the trench and its rim
const N = 8;                                                 // squares a tile is cut into, for the rim the film climbs
const hash = (c) => fract(sin(dot(c, vec2(127.1, 311.7))).mul(43758.5453));

function surface(time, { target, reflection, normals, looks }) {
  const mat = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, ior: 1.62 }), p = positionWorld.xz, V = normalize(cameraPosition.sub(positionWorld));
  const shore = attribute('shore', 'vec2'), rim = smoothstep(0, .05, shore.x), t = time.mul(.16);
  // thick as honey: long lazy swells, folded into each other
  const fold = normals.sample(p.mul(.21).add(t.mul(vec2(.021, -.013)))), slow = normals.sample(p.mul(.47).add(fold.rg.sub(.5).mul(.5)).sub(t.mul(vec2(.017, .024))));
  const swell = waves(p.mul(1.15).add(fold.rg.mul(1.4)), t.mul(2.6), float(0));
  // bubbles: one in a few places at a time swells, stands, and sinks back into a ring
  const at = p.mul(1.7), cell = floor(at), seed = hash(cell), life = fract(time.mul(.045).add(seed)), mid = vec2(hash(cell.add(3.7)), hash(cell.add(9.1))).mul(.5).add(.25);
  const off = fract(at).sub(mid).div(1.7), d = length(off), grown = smoothstep(0, .16, life).mul(smoothstep(.2, .165, life)), size = seed.mul(.022).add(.016).mul(grown.max(.05));
  const dome = smoothstep(size, size.mul(.35), d).mul(grown), ring = smoothstep(.02, 0, d.sub(life.sub(.18).mul(1.1)).abs()).mul(smoothstep(.17, .19, life)).mul(smoothstep(.3, .2, life));
  const away = off.div(max(d, .001)), near = smoothstep(.02, .004, max(length(dFdx(p)), length(dFdy(p))));
  const slope = swell.xy.mul(.5).add(slow.rg.sub(.5).mul(.085)).add(away.mul(dome.mul(-.75).mul(smoothstep(0, size, d)).add(ring.mul(.16))).mul(near))
    .add(shore.y.mul(0)).mul(rim.mul(.7).add(.3));
  const normal = waterNormal(slope), cosine = clamp(dot(normal, V), 0, 1), f = cosine.oneMinus().pow(5).mul(.94).add(.057), R = reflect(V.negate(), normal);
  // what stands around the trench, else the sky: brightest low over the desert, deep blue overhead, slow bright bands of haze
  // (the mirror lies at the water's level: follow the ray up from the pitch to there)
  const still = reflect(V.negate(), vec3(0, 1, 0)), up = positionWorld.add(still.mul(float(WATER_LEVEL - PITCH_LEVEL).div(max(still.y, .12))));
  const clip = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(up, 1))), on = clip.xy.div(clip.w).mul(.5).add(.5);
  const offset = cameraViewMatrix.mul(vec4(slope.x, 0, slope.y, 0)).xy.mul(vec2(-.16, -.24)), uv = vec2(on.x.oneMinus(), on.y.oneMinus()).add(offset).add(mirrorDrift(looks, up));
  const room = min(min(uv.x, uv.y), min(uv.x.oneMinus(), uv.y.oneMinus())), mirror = texture(target.texture, clamp(uv, .001, .999)).rgb;
  const over = R.xz.div(max(R.y, .3)), haze = smoothstep(.38, .74, normals.sample(over.mul(.05).add(p.mul(.021)).add(time.mul(.0012))).b.mul(.6).add(normals.sample(over.mul(.021).sub(p.mul(.013))).b.mul(.4)));
  const sky = mix(vec3(1.05, .95, .78), vec3(.27, .33, .40), smoothstep(.05, .8, R.y)).add(haze.mul(vec3(.92, .88, .80))).mul(mix(vec3(.05, .09, .19), vec3(1), daylight));
  const clear = mix(sky, mirror.add(haze.mul(daylight.mul(.75).add(.06))), reflection.mul(smoothstep(.002, .042, room)));
  const seen = mix(vec3(dot(clear, vec3(.3, .55, .15))), clear, .5); // black glass takes most of the colour out of what it shows
  // the film on it: thin colours that show only here and there, and more at a flat angle
  const thick = fold.b.mul(9).add(slow.g.mul(5)).add(cosine.mul(3)), film = cos(vec3(thick, thick.mul(1.21).add(1.9), thick.mul(1.47).add(3.6))).mul(.5).add(.5);
  const oily = smoothstep(.5, .72, normals.sample(p.mul(.13).sub(t.mul(.011))).r);
  const glow = shore.y, burn = normals.sample(p.mul(.9).add(time.mul(vec2(.05, -.21)))).b.mul(1.5).sub(.25).max(0); // alight: it glows from within
  mat.colorNode = vec3(.0042, .0034, .0030);
  mat.normalNode = viewNormal(normal);
  mat.roughnessNode = float(.085).add(rim.oneMinus().mul(.12));
  mat.emissiveNode = seen.mul(seen.mul(.72).add(.62)).mul(f).mul(mix(vec3(1), film.mul(1.5), oily.mul(.22))).mul(rim.mul(.75).add(.25)).add(lamplight().mul(.03))
    .add(vec3(2.6, .62, .07).mul(burn).mul(glow));
  return mat;
}

export function createPitch(scene, time, water) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), surface(time, water.optics));
  mesh.name = 'Pitch'; mesh.receiveShadow = true; mesh.visible = false; mesh.userData.noMirror = true; scene.add(mesh);
  let was = '';
  // every trench tile, with how far each point lies from the bank; the film stands a little higher where it clings to it
  function lay(tiles, joinsOf, now) {
    const lit = (b) => +!!(b.lit && now >= b.lit), key = tiles.map((b) => b.x + ',' + b.y + ',' + joinsOf(b) + lit(b)).join(';'); if (key === was) return; was = key;
    const pos = [], shore = [], index = [], spots = [];
    const patch = (b, m, left, top, n) => { // n by n squares, from this one on, counted from the corner of the tile
      const start = pos.length / 3, d = [];
      for (let j = top; j <= top + n; j++) for (let i = left; i <= left + n; i++) {
        const v = ditch(m, i / N, j / N) - .04; d.push(v); // the planks stand .04 inside the opening of the ground
        pos.push(b.x + i / N, PITCH_LEVEL + .012 * Math.max(0, 1 - Math.max(0, v) / .05), b.y + j / N); shore.push(v, lit(b));
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i, c = a + n + 1; if (Math.max(d[a], d[a + 1], d[c], d[c + 1]) < -.09) continue;
        index.push(start + a, start + c, start + a + 1, start + c, start + c + 1, start + a + 1);
      }
    };
    for (const b of tiles) {
      const m = joinsOf(b); spots.push(new THREE.Sphere(new THREE.Vector3(b.x + .5, 0, b.y + .5), .8));
      patch(b, m, 0, 0, N);
      for (const k of [1, 3]) if (slanted(m, k)) { // a slanting ditch cuts the corners of the two tiles beside it: the upper of its trenches fills them
        const dx = WAYS[k][0]; patch(b, m, dx > 0 ? N : -N / 2, N / 2, N / 2); patch(b, m, dx > 0 ? N / 2 : 0, N, N / 2);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('shore', new THREE.Float32BufferAttribute(shore, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => +(i % 3 === 1)), 3)); g.setIndex(index); if (pos.length) g.computeBoundingSphere();
    mesh.geometry.dispose(); mesh.geometry = g; mesh.visible = tiles.length > 0; water.pools(spots);
  }
  return { mesh, lay };
}
