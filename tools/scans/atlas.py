"""What each texel of a painted building is: its place, direction and colour, from the plain GLB of tools/plain-glb.mjs."""
import json, struct, numpy as np, cv2
F = np.float32
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); raw = b[28 + n:]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; t = {5123: np.uint16, 5125: np.uint32, 5126: F, 5121: np.uint8}[a['componentType']]
        size = np.dtype(t).itemsize; step = v.get('byteStride') or k * size; at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.lib.stride_tricks.as_strided(np.frombuffer(raw, np.uint8)[at:], (a['count'], k * size), (step, 1)).copy().view(t)
    meshes = []
    for node in g['nodes']:                                              # the body and its moving parts share one sheet
        if 'mesh' not in node: continue
        for pr in g['meshes'][node['mesh']]['primitives']:
            p = acc(pr['attributes']['POSITION']) * np.array(node.get('scale', [1, 1, 1]), F) + np.array(node.get('translation', [0, 0, 0]), F)
            meshes.append((p, acc(pr['attributes']['TEXCOORD_0']), acc(pr['indices']).reshape(-1, 3).astype(int)))
    lo = np.min([m[0].min(0) for m in meshes], 0); hi = np.max([m[0].max(0) for m in meshes], 0); mid = (lo + hi) / 2; span = max(hi[0] - lo[0], hi[2] - lo[2])
    off = np.array([mid[0], lo[1], mid[2]], F)
    return [((p - off) / span, uv, t) for p, uv, t in meshes]             # x and z from -.5 to .5, y up from 0
def texels(path, size=1024):
    """The triangle, place, normal and mean colour of every texel; tri is -1 where the sheet is empty."""
    paint = cv2.cvtColor(cv2.imread(path + '.png'), cv2.COLOR_BGR2RGB); small = cv2.resize(paint, (size, size), interpolation=cv2.INTER_AREA)
    tri = np.full((size, size), -1, np.int32); P, N, base = [], [], 0; corners, uvs = [], []
    for p, uv, t in load(path):
        a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]; n = np.cross(b - a, c - a); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        q = (uv[t] * size * 16).astype(np.int32)
        for i in range(len(t)): cv2.fillConvexPoly(tri, q[i] - 8, base + i, cv2.LINE_8, 4)
        corners.append(p[t]); uvs.append(uv[t]); N.append(n); base += len(t)
    corners, uvs, N = np.concatenate(corners), np.concatenate(uvs), np.concatenate(N)
    y, x = np.nonzero(tri >= 0); k = tri[y, x]; q = np.stack([(x + .5) / size, (y + .5) / size], -1); a, b, c = uvs[k, 0], uvs[k, 1], uvs[k, 2]
    d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); d = np.where(abs(d) < 1e-12, 1e-12, d)
    v = ((q[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (q[:, 1] - a[:, 1])) / d; w = ((b[:, 0] - a[:, 0]) * (q[:, 1] - a[:, 1]) - (q[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])) / d
    v, w = np.clip(v, 0, 1)[:, None], np.clip(w, 0, 1)[:, None]; at = corners[k, 0] * (1 - v - w) + corners[k, 1] * v + corners[k, 2] * w
    return dict(paint=small, tri=tri, y=y, x=x, k=k, p=at.astype(F), n=N[k].astype(F), rgb=small[y, x].astype(F) / 255, corners=corners, uvs=uvs, normals=N)
def view(t, rgb, path, yaw=.5, pitch=.5, size=900):
    """A quick picture from outside, one dot a texel."""
    c, s = np.cos(yaw), np.sin(yaw); cp, sp = np.cos(pitch), np.sin(pitch); p = t['p'] - [0, .3, 0]; r = p[:, 0] * c - p[:, 2] * s; d = p[:, 0] * s + p[:, 2] * c; u = p[:, 1] * cp - d * sp; z = p[:, 1] * sp + d * cp
    X = ((r / 1.5 + .5) * size).astype(int).clip(0, size - 2); Y = ((.5 - u / 1.5) * size).astype(int).clip(0, size - 2); im = np.full((size, size, 3), 40, np.uint8); o = np.argsort(z)
    for dx in (0, 1):
        for dy in (0, 1): im[Y[o] + dy, X[o] + dx] = (rgb[o] * 255).astype(np.uint8)
    cv2.imwrite(path, im[..., ::-1])
