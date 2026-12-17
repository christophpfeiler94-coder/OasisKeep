// A minimal .zip writer and reader for stored (uncompressed) entries: downloads must use an extension the
// artifact platform allows, so saves and exports travel as ordinary zip files any unzip tool can open.
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export function makeZip(files) { // [{ name, data: Uint8Array }] -> Blob
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true);
    parts.push(h, name, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    dir.push(c, name); off += 30 + name.length + size;
  }
  const dirSize = dir.reduce((n, p) => n + p.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dirSize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...dir, e], { type: 'application/zip' });
}

export function readZip(u8) { // stored entries only -> [{ name, data }]
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), dec = new TextDecoder(), out = []; let p = 0;
  while (p + 30 <= u8.length && v.getUint32(p, true) === 0x04034b50) {
    const method = v.getUint16(p + 8, true), size = v.getUint32(p + 18, true), nl = v.getUint16(p + 26, true), xl = v.getUint16(p + 28, true);
    if (method !== 0) throw new Error('Compressed zip entries are not supported');
    const name = dec.decode(u8.subarray(p + 30, p + 30 + nl)), at = p + 30 + nl + xl;
    out.push({ name, data: u8.subarray(at, at + size) }); p = at + size;
  }
  return out;
}
