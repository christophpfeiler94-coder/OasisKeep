// plain GLB -> game GLB: webp textures, quantized + meshopt geometry (as the game's other buildings), then wrapped as a JS module
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, reorder, weld, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp'; import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [src, outGlb, outJs] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
const root = doc.getRoot();
doc.createExtension(EXTTextureWebP).setRequired(true);
const mat = root.listMaterials()[0];
for (const [tex, q] of [[mat.getBaseColorTexture(), 86], [mat.getNormalTexture(), 92]]) {
  const buf = await sharp(Buffer.from(tex.getImage())).webp({ quality: q, effort: 6 }).toBuffer();
  tex.setImage(buf).setMimeType('image/webp'); console.log('texture', tex.getName() || '', buf.length);
}
await doc.transform(dedup(), weld(), prune(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 14 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const bytes = await io.writeBinary(doc);
fs.writeFileSync(outGlb, bytes);
fs.writeFileSync(outJs, "export default '" + Buffer.from(bytes).toString('base64') + "';\n");
const p = root.listMeshes()[0].listPrimitives()[0];
console.log('glb', bytes.length, 'verts', p.getAttribute('POSITION').getCount(), 'tris', p.getIndices().getCount() / 3);
