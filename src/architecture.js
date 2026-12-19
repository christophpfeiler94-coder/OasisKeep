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

export function paving(lo = false) {
  if (lo) return [block(0xd0a780, 0, .002, 0, 1, .02, 1)];
  const p = [block(0x926947, 0, -.01, 0, 1, .023, 1)];
  // Running bond courses, with alternate courses starting on a half block.
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 3 + j % 2; i++) {
      const x0 = Math.max(0, (i - (j % 2) * .5) / 3), x1 = Math.min(1, (i + 1 - (j % 2) * .5) / 3);
      const w = .5 * (x1 - x0) - .003, d = .096, e = .012;
      const shape = new THREE.Shape([[-w+e, -d], [w-e, -d], [w, -d+e], [w, d-e], [w-e, d], [-w+e, d], [-w, d-e], [-w, -d+e]].map(([u, v]) => new THREE.Vector2(u, v)));
      const g = new THREE.ExtrudeGeometry(shape, { bevelEnabled: false, depth: .012 });
      g.rotateX(-pi / 2);
      p.push({ g, c: stone(i + 5*j), p: [(x0 + x1 - 1) / 2, .012 + (i * 5 + j) % 3 * .001, (j - 2) * .2] });
    }
  }
  return p;
}
export function kerb(lo = false) {
  if (lo) return [block(shade, .46, .025, 0, .078, .019, .98)];
  const p = [];
  for (let i = 0; i < 5; i++) p.push(block(i % 2 ? 0xb48250 : 0xc8925b, .46, .013, (i - 2) * .2, .078, .031, .195));
  p.push(block(0x965c38, .409, .024, 0, .018, .008, .85));
  return p;
}
export function pier(lo = false) {
  const p = [
    block(shade, 0, -.01, 0, .32, .088, .4),
    block(0xcf9969, 0, .078, 0, .26, .67, .33),
    block(limestone, 0, .296, 0, .31, .035, .36),
    block(plaster, 0, .748, 0, .37, .1, .41),
    block(blue, 0, .848, 0, .31, .022, .31)
  ];
  if (!lo) {
    for (let i = 0; i < 6; i++) p.push(block(stone(i), 0, .079 + .109 * i, 0, .265, .104, .337));
    p.push(block(limestone, 0, .077, 0, .29, .029, .38), block(umber, 0, .334, 0, .28, .015, .35));
  }
  return p;
}
// One vaulted span reaches from a node to its neighbour. An open curved
// soffit, individually cut voussoirs and a contrasting glazed keystone.
export function span(lo = false) {
  const p = [], n = lo ? 7 : 13;
  const ring = (a, r) => [.5 - r * Math.cos(a), .331 + r * Math.sin(a)];
  const profile = [[.09, .78], [.09, .33]];
  for (let i = 0; i <= n; i++) profile.push(ring(i * pi / n, .378));
  profile.push([.91, .33], [.91, .78]);
  p.push(face(plaster, profile, 0, .282));
  if (!lo) {
    for (let i = 0; i < n; i++) {
      const a = i * pi / n + .009, b = (i + 1) * pi / n - .009, key = i === (n-1)/2;
      const r = key ? .35 : .37;
      p.push(face(key ? lapis : i % 2 ? 0xc68a55 : limestone, [ring(a, r), ring(b, r), ring(b, .438), ring(a, .438)], 0, key ? .34 : .316, .002));
    }
    for (const z of [-.172, .172]) p.push(diamond(gold, .5, .728, z, .044, .017));
    for (const z of [-.148, .148]) for (const x of [.187, .813]) {
      p.push(diamond(blue, x, .704, z, .062, .012), diamond(tile, x, .704, z * 1.045, .032, .012));
    }
  }
  p.push(block(umber, .5, .768, 0, .82, .025, .32), block(limestone, .5, .793, 0, .82, .057, .373),
    block(0x76634e, .5, .85, 0, .718, .02, .26));
  for (const z of [-.148, .148]) {
    p.push(block(lapis, .5, .85, z, .72, .092, .08), block(limestone, .5, .942, z, .72, .035, .09));
    if (!lo) for (let i = 0; i < 7; i++) {
      p.push(diamond(i % 2 ? tile : white, .5 + (i - 3) * .102, .898, z * 1.276, .045, .009));
    }
  }
  return p;
}
export function stopEnd(lo = false) {
  const p = [block(lapis, .155, .85, 0, .073, .092, .31), block(limestone, .155, .942, 0, .085, .035, .37)];
  if (!lo) for (let i = -1; i < 2; i++) p.push(block(i ? tile : gold, .194, .876, .1*i, .009, .044, .044, [pi/4, 0, 0]));
  return p;
}
export function chute(lo = false) {
  const p = [block(plaster, .366, .766, 0, .49, .105, .29)];
  for (const z of [-.147, .147]) p.push(block(lapis, .37, .863, z, .46, .085, .078), block(limestone, .37, .948, z, .46, .028, .082));
  if (!lo) p.push(block(tile, .37, .86, 0, .45, .012, .218));
  return p;
}
export function aqueductPreview() {
  const parts = [...turn(pier(), -.5, 0), ...turn(pier(), .5, 0), ...turn(span(), -.5, 0),
    block(0x52cfca, 0, .89, 0, 1.17, .013, .232)];
  for (const x of [-.5,.5]) for (const a of [pi/2,-pi/2,x < 0 ? pi : 0]) parts.push(...turn(stopEnd(), x, 0, a));
  return parts;
}

function catcher(lo) {
  const p = [block(0xc89160, 0, .042, 0, .255, 1.11, .255),
    block(limestone, 0, .6, 0, .298, .055, .298), block(lapis, 0, .655, 0, .275, .08, .275),
    block(0x573822, 0, 1.135, 0, .211, .294, .211), block(plaster, 0, 1.424, 0, .27, .066, .27),
    block(tile, 0, 1.49, 0, .29, .037, .29), block(limestone, 0, 1.53, 0, .314, .046, .314)];
  for (const x of [-.108, .108]) for (const z of [-.108, .108]) {
    p.push(block(limestone, x, 1.106, z, .052, .33, .052));
    if (!lo) p.push(block(plaster, x, .123, z, .052, .443, .052),
      block(limestone, x, 1.57, z, .052, .056, .052));
  }
  if (!lo) {
    p.push(block(limestone, 0, 1.057, 0, .29, .078, .29), block(lapis, 0, 1.026, 0, .275, .031, .275));
    for (const a of [0, pi/2, pi, -pi/2]) {
      const faceParts = [];
      for (let i = -1; i <= 1; i++) {
        faceParts.push(block(plaster, i*.052, 1.125, .117, .022, .318, .033),
          diamond(i ? tile : gold, i*.077, .698, .143, .044, .012));
      }
      faceParts.push(block(0x6d432c, 0, .165, .132, .126, .37, .013), block(0xa4643d, 0, .175, .141, .088, .342, .005));
      p.push(...turn(faceParts, 0, 0, a));
    }
  }
  return p;
}
export function reservoir(lo = false) {
  const p = [block(shade, 0, -.01, 0, 1.985, .114, 1.985), block(limestone, 0, .104, 0, 1.94, .08, 1.94),
    block(0xab6840, 0, .184, 0, 1.819, .268, 1.819), block(0x275161, 0, .452, 0, 1.815, .026, 1.815)];
  for (const x of [-.833,.833]) for (const z of [-.833,.833]) p.push(...turn(catcher(lo), x, z));
  for (const a of [0, pi/2, pi, -pi/2]) {
    const side = [block(plaster, 0, .17, .84, 1.478, .49, .186),
      block(limestone, 0, .61, .84, 1.475, .045, .232), block(lapis, 0, .655, .84, 1.45, .082, .214),
      block(limestone, 0, .737, .84, 1.475, .052, .231), block(blue, 0, .479, .755, 1.5, .259, .022)];
    if (!lo) {
      for (let i = -3; i <= 3; i++) {
        const x = i * .193;
        side.push(face(0x71412c, [[x-.075,.216],[x-.075,.488],[x-.045,.545],[x,.58],[x+.045,.545],[x+.075,.488],[x+.075,.216]], .941, .022),
          block(0xad7047, x, .23, .957, .124, .252, .012), diamond(tile, x, .493, .959, .062, .016));
        for (const u of [-.047,.047]) side.push(diamond(u < 0 ? tile : white, x+u, .697, .951, .047, .013));
      }
      side.push(block(white, 0, .587, .94, 1.43, .021, .034),block(0x2da4a5,0,.785,.84,1.43,.006,.034));
    }
    p.push(...turn(side, 0, 0, a));
  }
  // The float and stepped central gauge stay visible as the water draws down.
  p.push(round(limestone, 0, .462, 0, .215, .065), round(blue, 0, .528, 0, .08, .245),
    round(white, 0, .77, 0, .073, .064, 8, .164), round(tile, 0, .834, 0, .17, .021),
    round(gold, 0, .855, 0, .054, .052, 8, .022));
  if (!lo) {
    for (let n = 0; n < 4; n++) {
      p.push(round(white, 0, .539 + n * .062, 0, .083, .013));
      p.push(...turn([block(gold,.116,.844,0,.097,.012,.044),
        block(gold,.116,.854,.021,.097,.019,.008),block(gold,.116,.854,-.021,.097,.019,.008)],0,0,n*pi/2));
    }
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4;
      p.push(block(blue, .45 * Math.cos(a), .478, .45 * Math.sin(a), .31, .004, .31, [0, -a + pi / 4, 0]));
    }
  }
  return p;
}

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
export function stanchion(lo = false) {
  const p = [round(umber,0,-.01,0,.025,1.1,5),block(shade,0,.51,0,.99,.035,.038),
    block(shade,0,1.01,0,.99,.035,.038),block(0xbd894f,0,.98,-.076,1,.028,.162),
    block(umber,0,.53,0,.029,1.29,.026,[0,0,.84])];
  if (!lo) for (const y of [.5,1.01]) for (let i=0;i<3;i++) p.push(round(0xf4c777,0,y+.016*i,0,.035,.012,6));
  return p;
}

export { block,round,face,turn,diamond };
