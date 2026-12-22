"""The level 1 keep in fresh masonry. Its walls, towers and floors take the repeating stone (gen_masonry.py) through tile
coordinates; carved gate, banners, domes, timber and windows keep the model's own paint. In the new sheet alpha says which:
1 = stone, and the colour is only its shade (weathering and torchlight, softened from the old paint); 0 = the paint itself.
python3 keep_dress.py game/keep.glb game   -> keep_plain.glb, keep_sheet.png   (textures: game/keep.glb.png, tools/plain-glb.mjs)"""
import bpy, numpy as np, cv2, sys, json, os
SRC, OUT = sys.argv[1:3]; HERE = os.path.dirname(os.path.abspath(__file__)); names = list(json.load(open(HERE + '/../civic/layers.json')))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
o = max((x for x in bpy.data.objects if x.type == 'MESH'), key=lambda x: len(x.data.polygons)); me = o.data; W = o.matrix_world
P = np.array([W @ v.co for v in me.vertices], np.float32); F = np.array([p.vertices[:] for p in me.polygons]); uv = np.array([l.uv[:] for l in me.uv_layers[0].data], np.float32).reshape(-1, 3, 2)
tex = cv2.imread(SRC + '.png').astype(np.float32) / 255; R = tex.shape[0]; T = P[F]; c = T.mean(1); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); area = np.linalg.norm(n, axis=1); n /= np.maximum(area, 1e-12)[:, None]
AX = np.array(((-.236, -.300), (.325, -.304), (.247, .269), (-.241, .300))); da = np.linalg.norm(c[:, None, :2] - AX[None], axis=2); near = da.argmin(1); dn = da.min(1)
round_ = ((c[:, :2] - AX[near]) * n[:, :2]).sum(1) / np.maximum(dn, 1e-6) > .62                   # faces that look away from a tower's axis
# ---- which faces are stone
x, y, z = c.T; inside = (abs(x - .02) < .19) & (abs(y) < .2); FLOOR = float(np.median(z[inside & (n[:, 2] > .97) & (z > .45) & (z < .62)])); print('terrace', FLOOR)
stone = ~((z > .69) & (dn < .16)) & (z < .72); stone &= ~((x > -.115) & (x < .172) & (y < -.2) & (z < .37))      # domes; the carved gate
stone &= ~((x < -.29) & (abs(y) < .185) & (z < .36)); stone &= ~(inside & (z > FLOOR + .012))                       # the stall; canopy and barrels
front = float(np.median(y[(n[:, 1] < -.9) & (abs(x + .1) < .06) & (z > .4) & (z < .5)])); print('front wall', front); proud = y < front - .014
stone &= ~(proud & (x > -.065) & (x < .13) & (z > .3)); stone &= ~(proud & (z < .25) & (((x > -.17) & (x < -.1)) | ((x > .15) & (x < .222))) & (~round_ | (dn > .118)))      # the hanging banner, the torches
# ---- tile coordinates: round the towers, flat elsewhere; courses level all round
REP = .3017; up = abs(n[:, 2]) > .72; tower = (dn < .15) & round_ & ~up; C = AX[near]; a = np.arctan2(T[..., 1] - C[:, None, 1], T[..., 0] - C[:, None, 0]); a0 = np.arctan2(c[:, 1] - C[:, 1], c[:, 0] - C[:, 0])[:, None]
a = a0 + (a - a0 + np.pi) % (2 * np.pi) - np.pi; t = np.empty((len(F), 3, 2), np.float32); xw = abs(n[:, 0]) > abs(n[:, 1])
t[..., 1] = T[..., 2] / REP; t[..., 0] = np.where(xw[:, None], T[..., 1] * np.sign(n[:, :1]), -T[..., 0] * np.sign(n[:, 1:2])) / REP; t[tower, :, 0] = (a / np.pi)[tower]; t[up] = T[up][..., :2] / REP
lay = np.empty((len(F), 3, 2), np.float32); lay[..., 0] = np.where(up, names.index('masonry_light'), names.index('masonry'))[:, None]; lay[..., 1] = 1 - .9
# ---- the sheet
px = np.stack([uv[..., 0] * R, (1 - uv[..., 1]) * R], -1); fid = np.full((R, R), -1, np.int32)
for i, q in enumerate(px): cv2.fillConvexPoly(fid, np.round(q * 16).astype(np.int32), i, shift=4)
gap = (fid < 0).astype(np.uint8); _, lab = cv2.distanceTransformWithLabels(gap, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); look = np.zeros(lab.max() + 1, np.int32); look[lab[gap == 0]] = fid[gap == 0]; fid = look[lab]
lum = tex @ np.float32((.114, .587, .299)); sat = 1 - tex.min(-1) / np.maximum(tex.max(-1), .02); blue = tex[..., 0] > tex[..., 2] * .92
ok = stone[fid] & ~blue; cnt = np.bincount(fid[ok], minlength=len(F)).astype(np.float32); mean = np.stack([np.bincount(fid[ok], tex[..., k][ok], len(F)) for k in range(3)], 1) / np.maximum(cnt, 1)[:, None]
use = stone & (cnt > 3) & (mean.sum(1) > .3); cu = c[use]; w = cnt[use]; m = mean[use]
v3 = np.empty((len(P), 3), np.float32); nv = np.zeros((len(P), 3), np.float32); np.add.at(nv, F.ravel(), np.repeat(n * area[:, None], 3, 0)); nv /= np.maximum(np.linalg.norm(nv, axis=1), 1e-9)[:, None]; nu = n[use]
d, j = np.empty((len(P), 48), np.float32), np.empty((len(P), 48), np.int64)
for i in range(0, len(P), 1000):                      # the 48 nearest stone faces of every point
    e = ((P[i:i + 1000, None] - cu[None]) ** 2).sum(-1); q = np.argpartition(e, 48, 1)[:, :48]; j[i:i + 1000] = q; d[i:i + 1000] = np.sqrt(np.take_along_axis(e, q, 1))
k = np.exp(-(d / .03) ** 2) * w[j] * np.clip((nv[:, None] * nu[j]).sum(-1), .02, 1); v3 = (m[j] * k[..., None]).sum(1) / np.maximum(k.sum(1), 1e-9)[:, None]
base = np.average(m, axis=0, weights=w); print('mean stone', base[::-1]); g = np.clip(v3 / base, .2, 2.2) ** .55 * .86
yy, xx = np.mgrid[0:R, 0:R].astype(np.float32); q = px[fid]; e1, e2 = q[..., 1, :] - q[..., 0, :], q[..., 2, :] - q[..., 0, :]; dx, dy = xx + .5 - q[..., 0, 0], yy + .5 - q[..., 0, 1]; D = e1[..., 0] * e2[..., 1] - e1[..., 1] * e2[..., 0]; D = np.where(abs(D) < 1e-6, 1e-6, D)
b1 = np.clip((dx * e2[..., 1] - dy * e2[..., 0]) / D, 0, 1); b2 = np.clip((e1[..., 0] * dy - e1[..., 1] * dx) / D, 0, 1 - b1); G = g[F[fid]]; shade = np.clip(G[..., 0, :] * (1 - b1 - b2)[..., None] + G[..., 1, :] * b1[..., None] + G[..., 2, :] * b2[..., None], 0, 1)
local = (v3[F].mean(1) @ np.float32((.114, .587, .299)))[fid]; E = lambda s: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (s, s))
hole = cv2.morphologyEx(((lum < .36 * local) & ok).astype(np.uint8), cv2.MORPH_OPEN, E(13)); hole = cv2.dilate(cv2.morphologyEx(hole, cv2.MORPH_CLOSE, E(31)), E(7)); other = cv2.morphologyEx((stone[fid] & (blue & (sat > .3))).astype(np.uint8), cv2.MORPH_OPEN, E(5)); other = cv2.dilate(other, E(5))
mask = cv2.GaussianBlur((stone[fid] & (hole == 0) & (other == 0)).astype(np.float32), (0, 0), .8); print('stone share', mask.mean())
rgb = tex * (1 - mask[..., None]) + shade * mask[..., None]; cv2.imwrite(OUT + '/keep_sheet.png', np.round(np.dstack([rgb, mask]) * 255).astype(np.uint8))
for nm, v in (('tile', np.round(t * 2048) / 2048), ('layer', lay)): me.uv_layers.new(name=nm).data.foreach_set('uv', v.astype(np.float32).ravel())
mt = me.materials[0]; nt = mt.node_tree
for l in list(nt.links):
    if l.to_socket.name == 'Normal': nt.links.remove(l)
for ob in bpy.data.objects: ob.select_set(ob == o)
bpy.ops.export_scene.gltf(filepath=OUT + '/keep_plain.glb', export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
