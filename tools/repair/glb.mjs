// A packed model (assets/models/<name>.js) as plain arrays and a PNG, and back again. For repairs made by repair.py.
//   node tools/repair/glb.mjs unpack <model.js> <dir>      writes pos/nrm/uv/sway .f32, idx .u32, paint.png
//   node tools/repair/glb.mjs pack <model.js> <dir> <out.js>    puts new.*.f32, new.idx.u32 and new.png (if there is one) in their place
// Everything the repair leaves alone keeps its exact bits: the paint is only encoded again when new.png exists.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
import { execFileSync } from 'child_process';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [job, src, dir, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.readBinary(new Uint8Array(Buffer.from((await import(pathToFileURL(resolve(src)))).default, 'base64')));
const root = doc.getRoot(), node = root.listNodes().find(n => n.getMesh()), prim = node.getMesh().listPrimitives()[0];
const t = node.getWorldTranslation(), s = node.getWorldScale();
const NAMES = { pos: 'POSITION', nrm: 'NORMAL', uv: 'TEXCOORD_0', sway: '_SWAY' };
const file = n => dir + '/' + n;
if (job === 'unpack') {
  fs.mkdirSync(dir, { recursive: true });
  for (const [key, name] of Object.entries(NAMES)) {
    const a = prim.getAttribute(name); if (!a) continue;
    const k = a.getElementSize(), v = [], o = new Float32Array(a.getCount() * k);
    for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let c = 0; c < k; c++) o[i * k + c] = key === 'pos' ? v[c] * s[c] + t[c] : v[c]; }
    fs.writeFileSync(file(key + '.f32'), Buffer.from(o.buffer));
  }
  fs.writeFileSync(file('idx.u32'), Buffer.from(Uint32Array.from(prim.getIndices().getArray()).buffer));
  execFileSync('node', [new URL('../unpack-texture.mjs', import.meta.url).pathname, src, file('paint.png')]);
} else {
  const read = (n, T) => { const b = fs.readFileSync(file(n)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  for (const [key, name] of Object.entries(NAMES)) {
    const a = prim.getAttribute(name); if (!a) continue;
    const v = read(`new.${key}.f32`, Float32Array);
    if (key === 'pos') for (let i = 0; i < v.length; i++) v[i] = (v[i] - t[i % 3]) / s[i % 3];
    a.setNormalized(false).setArray(key === 'sway' ? Int8Array.from(v) : v);
  }
  const idx = read('new.idx.u32', Uint32Array);
  prim.getIndices().setArray(idx);
  if (fs.existsSync(file('new.png'))) {
    const paint = prim.getMaterial().getBaseColorTexture();
    if (paint.getMimeType() === 'image/ktx2') {
      const { encodeToKTX2 } = await import('ktx2-encoder');
      paint.setImage(await encodeToKTX2(new Uint8Array(fs.readFileSync(file('new.png'))), { isUASTC: false, qualityLevel: 200, compressionLevel: 2, generateMipmap: true,
        isPerceptual: true, isSetKTX2SRGBTransferFunc: true, isYFlip: false,
        imageDecoder: async b => { const { data, info } = await sharp(Buffer.from(b)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { width: info.width, height: info.height, data: new Uint8Array(data) }; } }));
    } else paint.setImage(await sharp(file('new.png')).webp({ quality: 88, effort: 6 }).toBuffer());
  }
  await doc.transform(dedup(), weld(), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD_0)$/, quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 16 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const bytes = await io.writeBinary(doc);
  fs.writeFileSync(out, "export default '" + Buffer.from(bytes).toString('base64') + "';\n");
  console.log(out, idx.length / 3, 'triangles', fs.statSync(out).size, 'bytes');
}
