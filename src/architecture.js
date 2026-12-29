// Original masonry kit. Parts share a ground plane at y=0 and use one game
// tile as the unit. These shapes are shared by previews and instanced scenery.
import * as THREE from 'three';
const pi = Math.PI;
const plaster = 0xdeb887, limestone = 0xf3d9ae, shade = 0x95623b, umber = 0x633f2c,
  lapis = 0x174571, blue = 0x267d96, tile = 0x30a9ab, gold = 0xe7a73b, white = 0xffedc7;
const block = (c, x, y, z, w, h, d, r) => ({ g: new THREE.BoxGeometry(w, h, d), c, p: [x, y + h / 2, z], r });
const round = (c, x, y, z, r, h, n = 8, rt = r) => ({ g: new THREE.CylinderGeometry(rt, r, h, n), c, p: [x, y + h / 2, z] });
function face(c, coords, z, depth, bevel = 0) {
  const shape = new THREE.Shape(coords.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, steps: 1, bevelEnabled: bevel > 0,
    bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  return { c, g, p: [0, 0, z - depth * .5] };
}
function turn(parts, x, z, a = 0) {
  const co = Math.cos(a), si = Math.sin(a);
  for (const pt of parts) {
    const [u, h, v] = pt.p;
    pt.p = [x + u * co + v * si, h, z + v * co - u * si];
    if (a) {
      if (pt.r) { pt.g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...pt.r))); pt.r = null; }
      pt.g.rotateY(a);
    }
  }
  return parts;
}
const diamond = (c, x, y, z, size, d) => block(c, x, y - size * .5, z, size, size, d, [0, 0, pi / 4]);
const tints = [0xc79d75, 0xd5b080, 0xe3bd8c, 0xd7b88c, 0xb89269, 0xdcb587, 0xdaaa78];
const stone = i => tints[(i * 13 + 19) % tints.length];

// Stands in for a road tile while it is being placed. The laid road is render-road.js.
export const paving = () => [block(0xa58a6b, 0, .002, 0, 1, .012, 1)];
// Development fittings sit along the outer edges of a plot. Avoid covering
// the authored models, their doorways, working parts or garrison decks.
export function frontage(lo = false, fort = false) {
  const p = [block(shade, 0, -.009, 0, .984, .093, .096),
    block(fort ? lapis : blue, 0, .084, 0, .986, .067, .086),
    block(limestone, 0, .151, 0, .996, .034, .108)];
  if (!lo) {
    for (let i = -4; i <= 4; i++) p.push(diamond(i % 2 ? white : gold, .108*i, .117, .045, .037, .008));
    for (let i = 0; i < 6; i++) p.push(block(stone(i), (i-2.5)*.164, .006, .048, .157, .067, .014));
  }
  return p;
}
export function finial(lo = false, fort = false) {
  const h = fort ? 1.175 : .48, r = fort ? .132 : .073;
  const p = [round(shade, 0, -.015, 0, r*1.42, .149),
    round(limestone, 0, .125, 0, r*1.18, h-.12, 8, r),
    round(lapis,0,h,0,r*1.18,.081), round(gold,0,h+.081,0,r*1.25,.025)];
  if (!lo) {
    for (let i = 0; i < 3; i++) p.push(round(i === 1 ? blue : tile, 0, h-.105+.03*i, 0, r*1.11, .027));
    for (let i = 0; i < 8; i++) {
      const a = i * pi/4;
      p.push(...turn([diamond(white, 0, h+.04, r*1.14, .038, .008)], 0, 0, a));
    }
  }
  const cap = new THREE.SphereGeometry(r*1.13, lo ? 6 : 12, lo ? 3 : 7, 0, 2*pi, 0, pi / 2);
  cap.scale(1,1.42,1);
  p.push({ g: cap, c: tile, p: [0,h+.106,0] }, round(gold,0,h+.102+r*1.46,0,.022,.097,6,0));
  return p;
}
export function gardenPot(lo = false,leaves=true) {
  const n=lo?8:20;
  const p = [round(0xac5739, 0, 0, 0, .055, .137, n, .097), round(0xd67b4d, 0, .123, 0, .101, .025,n),
    round(0x513028, 0, .147, 0, .084, .008,n)];
  if(!lo) {
    // Glazed collar, painted bands and a raised throwing foot.
    p.push(round(0x954d36,0,0,0,.061,.014,n),round(lapis,0,.088,0,.085,.028,n,.094),
      round(white,0,.084,0,.084,.006,n,.086),round(tile,0,.111,0,.094,.008,n,.096),
      round(white,0,.13,0,.102,.005,n));
    for(let i=0;i<10;i++)p.push(...turn([diamond(0xffcd6d,0,.102,.09,.009,.006)],0,0,i*pi/5));
  }
  if(!leaves)return p;
  p.push(round(0x60432f, 0, .15, 0, .024, .17, 5));
  for (let i=0; i<(lo ? 1 : 7); i++) {
    const a = i * 2.4;
    p.push({ g: new THREE.IcosahedronGeometry(i ? .071 : .108, 0), c: [0x45723d,0x6d923c,0x769740,0x548742][i%4],
      s: [1,1.42,1], p: [i ? .07*Math.cos(a) : 0, .349-.025*(i%3), i ? .07*Math.sin(a) : 0] });
  }
  return p;
}
export function shadeCanopy(lo = false, civic = false) {
  const p = [];
  for (const x of [-.429, .429]) {
    p.push(round(umber,x,0,.072,.022,.787,6), round(gold,x,.708,.072,.032,.076,6), round(umber,x,0,-.209,.027,.91,6));
  }
  p.push(block(umber,0,.682,.072,.96,.043,.046), block(shade,0,.886,-.209,.96,.038,.038));
  const n = lo ? 3 : 9;
  for (let i=0; i<n; i++) {
    const x = .94 * ((i+.5)/n-.5), c = i%2 ? white : civic ? blue : 0xb34728;
    p.push(block(c,x,.797,-.075,.94/n+.0003,.018,.382,[.56,0,0]));
    p.push(block(c,x,.638,.086,.94/n-.003,.087,.014));
    if (!lo) p.push(face(c,[[x-.051,.644],[x+.051,.644],[x,.597]],.086,.014), diamond(gold,x,.641,.096,.022,.007));
  }
  return p;
}
export { block,round,face,turn,diamond };
