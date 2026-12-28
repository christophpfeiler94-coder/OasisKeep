// The pictures of the artifacts in the panel and the bar: assets/ui/relics/<kind>.webp, taken from the packed models.
//   CHROME=/path/to/chrome node tools/relics/pictures.mjs [kind ...]
import fs from 'node:fs'; import sharp from 'sharp';
import { hostGame } from '../serve.mjs'; import { browser } from '../browser.mjs';
import { RELICS } from '../../src/relics.js';
const VIEW = { sword: [1.57, .2], shield: [1.8, .25], horn: [1.8, .3], cup: [1.8, .3], sickle: [1.7, .2], hammer: [1.85, .25], camel: [1.95, .2], astrolabe: [1.75, .2] }; // turn, and height of the eye
const only = process.argv.slice(2), root = new URL('../../', import.meta.url), game = await hostGame({ port: 0 }), b = await browser();
try {
  const page = await b.newPage(); page.on('pageerror', (e) => console.error(e)); page.on('console', (e) => e.type() === 'error' && console.error(e.text())); await page.goto(game.url + '/thumb.jpg');
  const html = fs.readFileSync(new URL('index.html', root), 'utf8').match(/<script type="importmap">[\s\S]*?<\/script>/)[0];
  await page.route('**/src/render-assets.js', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: await a.text() + '\nexport { ktx2Loader };' }); }); // the game keeps its texture decoder to itself
  await page.route('**/relic-studio', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' + html })); await page.goto(game.url + '/relic-studio');
  await page.evaluate(async () => {
    const T = window.T = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js'), A = await import('./src/render-assets.js'), R = window.R = new T.WebGPURenderer({ forceWebGL: true, antialias: true, alpha: true }); await R.init(); R.setSize(768, 768); R.setClearColor(0, 0);
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.5; const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(await A.ktx2Loader(R, '../assets/models/'));
    // metal needs something to mirror: a warm sky, a bright window and dark ground
    const room = new T.Scene(), wall = (c, k, s, p) => { const m = new T.Mesh(new T.BoxGeometry(...s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); room.add(m); };
    wall(0xcbb491, .55, [20, 20, 20], [0, 0, 0]); wall(0x5a4024, .5, [20, .1, 20], [0, -6, 0]); wall(0xfff3da, 9, [6, 5, .1], [-3, 6, 8]); wall(0xffd9a0, 5, [.1, 6, 4], [9, 3, 0]); wall(0x9fc4ff, 3, [.1, 5, 5], [-9, 2, -3]);
    const env = new T.PMREMGenerator(R).fromScene(room, .03).texture;
    window.shoot = async (kind, [turn, up]) => {
      const text = await (await fetch('./assets/models/relic-' + kind + '.js')).text(), bin = Uint8Array.from(atob(text.slice(text.indexOf("'") + 1, text.lastIndexOf("'"))), (c) => c.charCodeAt(0));
      const o = (await loader.parseAsync(bin.buffer, '')).scene, box = new T.Box3().setFromObject(o), mid = box.getCenter(new T.Vector3()), scene = new T.Scene(); scene.environment = env; o.position.sub(mid); scene.add(o); scene.updateMatrixWorld(true);
      const key = new T.DirectionalLight(0xfff0d6, 2.2); key.position.set(2, 2, 1); scene.add(key);
      const eye = new T.Vector3(Math.sin(turn), up, Math.cos(turn)).normalize(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .01, 50); cam.position.copy(eye).multiplyScalar(10); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
      const q = new T.Box2(), v = new T.Vector3(); o.traverse((m) => { if (m.isMesh) for (let i = 0; i < m.geometry.attributes.position.count; i++) { v.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse); q.expandByPoint(new T.Vector2(v.x, v.y)); } });
      const c = q.getCenter(new T.Vector2()), s = q.getSize(new T.Vector2()), h = Math.max(s.x, s.y) * .54; Object.assign(cam, { left: c.x - h, right: c.x + h, top: c.y + h, bottom: c.y - h }); cam.updateProjectionMatrix();
      await R.renderAsync(scene, cam); return R.domElement.toDataURL('image/png');
    };
  });
  fs.mkdirSync(new URL('assets/ui/relics/', root), { recursive: true });
  for (const kind of only.length ? only : Object.keys(RELICS)) {
    const url = await page.evaluate(([k, v]) => window.shoot(k, v), [kind, VIEW[kind]]);
    await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(224, 224).webp({ quality: 88 }).toFile(new URL(`assets/ui/relics/${kind}.webp`, root).pathname); console.log(kind);
  }
} catch (e) { console.error(e); process.exitCode = 1;
} finally { await b.close(); process.exit(); }
