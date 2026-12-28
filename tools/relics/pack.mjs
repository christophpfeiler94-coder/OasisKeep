// The artifacts of the dunes, drawn by src/render-relics.js: assets/models/relic-<kind>.js and the pictures of the panel's cut-outs.
//   node tools/relics/pack.mjs <folder with sword.glb, shield.glb ...> [kind ...]
// The models were made with Tripo's H3.5 model and extreme texture, and exported as GLB. Each is thinned to TRIANGLES, its colour, normal and
// metal-roughness pictures go to KTX2. Needs npm i --no-save ktx2-encoder.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, flatten, join, prune, quantize, reorder, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), TRIANGLES = 9000, COLOUR = 1024, SURFACE = 512;
const [dir, ...only] = process.argv.slice(2); if (!dir) throw Error('Which folder?');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const decode = async (b) => { const { data, info } = await sharp(Buffer.from(b)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { width: info.width, height: info.height, data: new Uint8Array(data) }; };
const kinds = only.length ? only : fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
for (const kind of kinds) {
  const doc = await io.read(path.join(dir, kind + '.glb')), R = doc.getRoot();
  for (const a of R.listAnimations()) a.dispose();
  const count = () => R.listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
  await doc.transform(dedup(), flatten(), join(), weld()); const before = count();
  if (before > TRIANGLES) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: TRIANGLES / before, error: .01 }));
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
