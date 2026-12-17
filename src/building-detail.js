import * as THREE from 'three';
import { texture, triplanarTexture, positionGeometry, normalLocal, float, smoothstep, length, dFdx, dFdy, max, clamp } from 'three/tsl';

// A single seamless, linear, neutral-grey detail tile shared by all buildings.
// Fine grains and larger mineral flecks have separate scales. Hardware mips
// average both back to grey before they can sparkle at strategy zoom.
function mineralTile() {
  let seed = 41;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const size = 256, data = new Uint8Array(size * size);
  const flecks = Float32Array.from(data, () => rand() - 0.5);
  const at = (x, y) => flecks[(y & 255) * size + (x & 255)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const patch = at(x, y) + at(x + 1, y) + at(x, y + 1) + at(x + 1, y + 1);
    data[y * size + x] = Math.round(127.5 + 105 * (rand() - 0.5) + 36 * patch);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const grain = mineralTile();
export function buildingColor(map) {
  // Use the original undeformed coordinates so detail follows moving parts.
  // Project along the surface instead of stretching grain over thin UV islands.
  const p = positionGeometry;
  const footprint = max(length(dFdx(p)), length(dFdy(p)));
  const close = float(1).sub(smoothstep(0.005, 0.016, footprint));
  const detail = triplanarTexture(texture(grain), null, null, 1.5, p, normalLocal.abs().pow(4)).r.sub(0.5);
  const color = texture(map).bias(float(-0.35)).rgb;
  // Limit local contrast to avoid bright rims around dark windows and atlas seams.
  const contrast = clamp(color.sub(texture(map).bias(float(1.0)).rgb), -0.07, 0.07);
  return color.add(contrast.mul(0.36).mul(close)).max(0).mul(detail.mul(0.55).mul(close).add(1));
}
