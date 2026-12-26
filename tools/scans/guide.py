"""The guide sheet of a painted building: which scanned material each spot is made of (src/scan-buildings.js reads it).
  node tools/plain-glb.mjs assets/models/<name>.js /tmp/<name>.glb;  python3 tools/scans/guide.py <name> /tmp/<name>.glb [preview.png]
Writes assets/materials/guide-<name>.png, 1024 square, on the building's own texture coordinates:
  red    0 keeps the paint, else 1 + the layer in library.json, + 64 for a beam along x, + 128 for one along z, + 192 for the paint's colour on the scan's grain
  green  the mean brightness of the paint round about, on the same material: the shader takes it out and keeps joints and edges
Rules: buildings.py. python3 tools/scans/ortho.py <glb> out.jpg draws the building over the grid the boxes are measured on."""
import json, os, sys
from scipy.ndimage import gaussian_filter, map_coordinates
from atlas import *
from buildings import BUILDINGS
HERE = os.path.dirname(os.path.abspath(__file__)); LAYERS = list(json.load(open(f'{HERE}/library.json'))); GRAIN = {'up': 0, 'x': 64, 'z': 128}
def within(v, span): return (v >= span[0]) & (v <= span[1])
def codes(t, rules):
    hsv = cv2.cvtColor(cv2.medianBlur((t['paint']).astype(np.uint8), 5).astype(F) / 255, cv2.COLOR_RGB2HSV)[t['y'], t['x']]; p = t['p']; out = np.zeros(len(p), np.uint8)
    for r in rules:
        m = np.ones(len(p), bool)
        if 'box' in r: b = r['box']; m &= np.all((p >= b[:3]) & (p <= b[3:]), 1)
        if 'r' in r: x, z, k = r['r']; m &= np.hypot(p[:, 0] - x, p[:, 2] - z) < k
        for k, c in (('hue', 0), ('sat', 1), ('val', 2)):
            if k in r: m &= within(hsv[:, c], r[k])
        if 'to' in r: out[m] = 0 if r['to'] is None else 1 + LAYERS.index(r['to']) + GRAIN[r.get('grain', 'up')]
        if r.get('dye'): out[m] = np.where(out[m] == 0, 0, out[m] | 192)
    return out
def calm(t, code):                                                        # a lone texel takes the side of its neighbours on the same face
    sheet = np.zeros(t['tri'].shape, np.uint8); sheet[t['y'], t['x']] = code; votes = []
    for c in np.unique(code): votes.append((c, cv2.boxFilter(((sheet == c) & (t['tri'] >= 0)).astype(F), -1, (5, 5))))
    best = np.argmax([v for _, v in votes], 0); return np.array([c for c, _ in votes], np.uint8)[best][t['y'], t['x']]
def around(t, code, cell=.0125, reach=.05):                               # mean brightness in space, not on the sheet, whose pieces lie anywhere
    lin = t['rgb'] ** 2.2 @ np.array([.3, .59, .11], F); out = np.zeros(len(lin), F); lo = t['p'].min(0) - .1; n = np.ceil((t['p'].max(0) + .1 - lo) / cell).astype(int)
    for c in np.unique(code):
        m = code == c; q = (t['p'][m] - lo) / cell; i = np.ravel_multi_index(tuple(q.astype(int).T), n); s = reach / cell
        a = np.bincount(i, lin[m], np.prod(n)).reshape(n).astype(F); k = np.bincount(i, minlength=np.prod(n)).reshape(n).astype(F); a, k = gaussian_filter(a, s), gaussian_filter(k, s)
        out[m] = map_coordinates(a, q.T - .5, order=1, mode='nearest') / np.maximum(map_coordinates(k, q.T - .5, order=1, mode='nearest'), 1e-6)
    return out
def main(name, glb, preview=None):
    t = texels(glb); code = calm(t, codes(t, BUILDINGS[name])); mean = around(t, code)
    sheet = np.zeros((*t['tri'].shape, 3), np.uint8); sheet[t['y'], t['x'], 0] = code; sheet[t['y'], t['x'], 1] = np.clip(np.sqrt(mean) * 255 + .5, 1, 255)
    empty = (t['tri'] < 0).astype(np.uint8); _, near = cv2.distanceTransformWithLabels(empty, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); known = np.zeros(near.max() + 1, int); y, x = np.nonzero(empty == 0); known[near[y, x]] = y * empty.shape[1] + x
    sheet = sheet.reshape(-1, 3)[known[near]]; sheet[..., 1] = sheet[..., 1] // 4 * 4   # the gutters carry on what lies beside them
    out = f'{HERE}/../../assets/materials/guide-{name}.png'; cv2.imwrite(out, sheet[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 9]); print(name, os.path.getsize(out))
    for c in np.unique(code): print(' ', c >> 6, 'paint' if not c else LAYERS[(c & 63) - 1], round(float((code == c).mean()), 3))
    if preview:
        hue = (np.arange(256) * 47 % 180).astype(np.uint8); pal = cv2.cvtColor(np.stack([hue, np.full(256, 190, np.uint8), np.full(256, 255, np.uint8)], -1)[None], cv2.COLOR_HSV2RGB)[0].astype(F) / 255; pal[0] = .35
        lum = np.clip(t['rgb'].mean(1) / np.maximum(np.sqrt(mean), .05), .3, 1.3)[:, None]
        ims = []
        for yaw in (.5, 2.1, 3.7, 5.3): view(t, np.clip(pal[code] * lum, 0, 1), preview, yaw, .5, 700); ims.append(cv2.imread(preview))
        cv2.imwrite(preview, np.hstack(ims))
if __name__ == '__main__': main(*sys.argv[1:])
