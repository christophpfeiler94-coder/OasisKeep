// The artifacts of the dunes, drawn by src/render-relics.js: assets/models/relic-<kind>.js and the pictures of the panel's cut-outs.
//   node tools/relics/pack.mjs <folder with sword.glb, shield.glb ...> [kind ...]
// The models were made with Tripo's H3.5 model and extreme texture, and exported as GLB. Each is thinned to TRIANGLES, its colour, normal and
// metal-roughness pictures go to KTX2. Needs npm i --no-save ktx2-encoder.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, flatten, join, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), TRIANGLES = 14000, NORMALS = .5, COLOUR = 1024, SURFACE = 512;
const [dir, ...only] = process.argv.slice(2); if (!dir) throw Error('Which folder?');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const decode = async (b) => { const { data, info } = await sharp(Buffer.from(b)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { width: info.width, height: info.height, data: new Uint8Array(data) }; };
const kinds = only.length ? only : fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
// The normals count while thinning: without them a smooth bowl keeps the steep normals of its relief on far too large triangles and looks shattered.
const floats = (a, size) => { const out = new Float32Array(a.getCount() * size), v = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let k = 0; k < size; k++) out[i * size + k] = v[k]; } return out; };
const thin = (p, triangles) => {
  const index = p.getIndices(), at = floats(p.getAttribute('POSITION'), 3), n = floats(p.getAttribute('NORMAL'), 3);
  const [left] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index.getArray()), at, 3, n, 3, [NORMALS, NORMALS, NORMALS], null, Math.floor(triangles) * 3, .05);
  p.setIndices(index.clone().setArray(left));
};
// Tripo's sword lies across all three axes. Laid out by its own spread like the others: flat side to X, its length in the YZ plane.
const upright = (p) => {
  const at = floats(p.getAttribute('POSITION'), 3), count = at.length / 3, mid = [0, 0, 0], C = [0, 1, 2].map(() => [0, 0, 0]);
  for (let i = 0; i < at.length; i++) mid[i % 3] += at[i] / count;
  for (let i = 0; i < count; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += (at[i * 3 + a] - mid[a]) * (at[i * 3 + b] - mid[b]) / count;
  const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const main = (off) => { let v = unit([.3, .5, .8]); for (let i = 0; i < 300; i++) { v = C.map((row) => dot(row, v)); if (off) { const d = dot(v, off); v = v.map((c, k) => c - d * off[k]); } v = unit(v); } return v; };
  const long = main(), wide = main(long), flat = cross(long, wide), s = Math.SQRT1_2, axes = [flat, long.map((c, k) => -s * (c + wide[k])), long.map((c, k) => s * (c - wide[k]))]; // half upright, the hilt on top
  for (const name of ['POSITION', 'NORMAL']) { const a = p.getAttribute(name), v = [], out = new Float32Array(a.getCount() * 3); for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); axes.forEach((x, k) => { out[i * 3 + k] = dot(x, v); }); } a.setNormalized(false).setArray(out); }
};
for (const kind of kinds) {
  const doc = await io.read(path.join(dir, kind + '.glb')), R = doc.getRoot();
  for (const a of R.listAnimations()) a.dispose();
  const count = () => R.listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
  await doc.transform(dedup(), flatten(), join(), weld()); const before = count(); if (kind === 'sword') R.listMeshes().flatMap((m) => m.listPrimitives()).forEach(upright);
  if (before > TRIANGLES) for (const p of R.listMeshes().flatMap((m) => m.listPrimitives())) thin(p, p.getIndices().getCount() / 3 * TRIANGLES / before);
  for (const p of R.listMeshes().flatMap((m) => m.listPrimitives())) for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(s)) p.setAttribute(s, null);
  await doc.transform(prune());
  for (const m of R.listMaterials()) {
    m.setAlphaMode('OPAQUE').setDoubleSided(false).setOcclusionTexture(null);
    for (const [t, size, srgb] of [[m.getBaseColorTexture(), COLOUR, true], [m.getNormalTexture(), SURFACE * 2, false], [m.getMetallicRoughnessTexture(), SURFACE, false], [m.getEmissiveTexture(), SURFACE, true]]) {
      if (!t || t.getMimeType() === 'image/ktx2') continue;
      const png = await sharp(Buffer.from(t.getImage())).removeAlpha().resize(size, size).png().toBuffer();
      t.setImage(await encodeToKTX2(new Uint8Array(png), { isUASTC: false, qualityLevel: srgb ? 200 : 230, compressionLevel: 2, generateMipmap: true, isPerceptual: srgb, isNormalMap: false, isSetKTX2SRGBTransferFunc: srgb, isYFlip: false, imageDecoder: decode })).setMimeType('image/ktx2');
    }
  }
  await doc.transform(prune()); doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = `${root}/assets/models/relic-${kind}.js`; fs.writeFileSync(file, "export default '" + Buffer.from(await io.writeBinary(doc)).toString('base64') + "';\n");
  console.log(kind, Math.round(before), '->', Math.round(count()), 'triangles,', fs.statSync(file).size, 'bytes');
}
