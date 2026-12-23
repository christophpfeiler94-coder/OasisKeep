"""The children of the town: python3 children.py <boy|girl> <out.glb> [sheet clip n]

Two Tripo H3.5 children (source/) on a Mixamo skeleton with Tripo's own clips. This samples the clips into pose frames: idle,
eight of the walk, eight of the run, eight of a pass with the foot. The child is 1.0 tall, faces +Z and never leaves the spot:
render-life.js moves them.
"""
import sys, os, json, struct, io
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'immortal'))
from build import write, normals
# clip -> frame name, how many
CUTS = {'walk': ('walk', 8), 'run': ('run', 8)}  # each clip holds two strides; one is enough
# the pass: from the leg drawn back to standing again, in seconds
KICK = {'boy': (.3, 1.3), 'girl': (.3, 1.3)}
def quat(q):
    x, y, z, w = q/np.linalg.norm(q); return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
class Child:
    def __init__(s, kind):
        b = open(os.path.join(HERE, 'source', kind+'.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = s.g = json.loads(b[20:20+n]); bn = b[28+n:]
        def acc(i):
            a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = np.dtype({5121: 'u1', 5123: 'u2', 5125: 'u4', 5126: 'f4'}[a['componentType']]); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
            r = np.ndarray((a['count'], c), t, bn, v.get('byteOffset', 0)+a.get('byteOffset', 0), (v.get('byteStride', 0) or c*t.itemsize, t.itemsize)).copy(); return r/np.iinfo(t).max if a.get('normalized') else r
        s.acc = acc; p = g['meshes'][0]['primitives'][0]; at = p['attributes']; s.V = acc(at['POSITION']).astype(float); s.UV = acc(at['TEXCOORD_0']).astype(float); s.F = acc(p['indices']).reshape(-1, 3).astype(int)
        s.J = acc(at['JOINTS_0']).astype(int); s.W = acc(at['WEIGHTS_0']).astype(float); s.W /= s.W.sum(1, keepdims=True); sk = g['skins'][0]; s.joints = sk['joints']; s.inv = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        s.parent = {c: i for i, nd in enumerate(g['nodes']) for c in nd.get('children', [])}; v = g['bufferViews'][g['images'][0]['bufferView']]; o = v.get('byteOffset', 0); s.jpg = bn[o:o+v['byteLength']]
        s.clips = {}
        for a in g['animations']:
            ch = [(c['target']['node'], c['target']['path'], acc(a['samplers'][c['sampler']]['input'])[:, 0].astype(float), acc(a['samplers'][c['sampler']]['output']).astype(float)) for c in a['channels'] if c['target']['path'] != 'weights']
            s.clips[a['name']] = (ch, max(c[2][-1] for c in ch))
        s.names = [n.get('name', '') for n in g['nodes']]; s.hips = next(i for i, n in enumerate(s.names) if n.endswith('Hips')); s.turn = None
    def skin(s, clip=None, t=0.):
        TRS = {i: [np.array(n.get('translation', [0, 0, 0]), float), np.array(n.get('rotation', [0, 0, 0, 1]), float), np.array(n.get('scale', [1, 1, 1]), float)] for i, n in enumerate(s.g['nodes'])}
        if clip:
            for node, path, T, O in s.clips[clip][0]:
                i = int(np.clip(np.searchsorted(T, t)-1, 0, max(0, len(T)-2))); j = min(i+1, len(T)-1); k = 0 if T[j] == T[i] else np.clip((t-T[i])/(T[j]-T[i]), 0, 1); a, b = O[i], O[j]
                if path == 'rotation' and a @ b < 0: b = -b
                TRS[node][{'translation': 0, 'rotation': 1, 'scale': 2}[path]] = a*(1-k)+b*k
        G = {}
        def world(i):
            if i not in G: tr, q, sc = TRS[i]; M = np.eye(4); M[:3, :3] = quat(q)*sc; M[:3, 3] = tr; G[i] = world(s.parent[i]) @ M if i in s.parent else M
            return G[i]
        M = np.stack([world(j) @ s.inv[k] for k, j in enumerate(s.joints)]); h = np.c_[s.V, np.ones(len(s.V))]; v = np.einsum('nk,nkij,nj->ni', s.W, M[s.J], h)[:, :3]
        s.at = {s.names[i]: world(i)[:3, 3] for i in s.joints}; return v
    def stride(s, clip, n=48):
        """how far one stride carries the child: a planted foot stays where it is while the body passes over it"""
        T = s.clips[clip][1]/2; feet = []
        for i in range(n+1): s.skin(clip, T*i/n); hip = s.at[s.names[s.hips]]; feet.append([(p-hip)*[1, 0, 1]+[0, p[1], 0] for k, p in s.at.items() if k.endswith('ToeBase')])
        P = np.array(feet)/s.size; c, m = np.cos(s.turn), np.sin(s.turn); z = P[..., 0]*m+P[..., 2]*c; low = P[..., 1].argmin(1); d = [z[i, low[i]]-z[i+1, low[i]] for i in range(n)]; return float(np.sum(d))
    def pose(s, clip, t, ground=True):
        v = s.skin(clip, t); a = lambda n: next(p for k, p in s.at.items() if k.endswith(n)); hip = a('Hips').copy()
        if s.turn is None:  # which way the child looks: across the hips, and up
            across = a('LeftUpLeg')-a('RightUpLeg'); f = np.cross(across, [0, 1, 0]); s.turn = np.arctan2(f[0], f[2]); s.size = np.ptp(v[:, 1])
        c, n = np.cos(s.turn), np.sin(s.turn); v = v-[hip[0], 0, hip[2]]; v = np.stack([v[:, 0]*c-v[:, 2]*n, v[:, 1], v[:, 0]*n+v[:, 2]*c], 1)
        v[:, 1] -= v[:, 1].min() if ground else 0; return v/s.size
def main(kind, out, *a):
    c = Child(kind); idle = c.pose('idle', .5); print(kind, len(c.V), 'vertices', len(c.F), 'triangles', {k: round(v[1], 2) for k, v in c.clips.items()}, 'turn', round(float(np.degrees(c.turn)))); fr = {'idle': idle}
    if a:  # a contact sheet to choose the moments from
        for i in range(int(a[2])): fr[f'{a[1]}{i}'] = c.pose(a[1], c.clips[a[1]][1]*i/int(a[2])); 
    else:
        for clip, (name, n) in CUTS.items():
            T = c.clips[clip][1]/2; low = min(c.pose(clip, T*i/24, False)[:, 1].min() for i in range(24))
            for i in range(n): v = c.pose(clip, T*i/n, False); v[:, 1] -= low; fr[f'{name}{i}'] = v
        t0, t1 = KICK[kind]
        for i in range(8): fr[f'kick{i}'] = c.pose('football_pass', t0+(t1-t0)*i/7)
        print('one stride carries', {k: round(c.stride(k), 3) for k in CUTS}, 'of the height')
        for n, v in fr.items(): print(f'{n:6s} low {v[:,1].min():+.3f} top {v[:,1].max():.3f} ahead {v[:,2].min():+.3f}..{v[:,2].max():+.3f}')
    names = list(fr); Vs = [fr[n] for n in names]; G = np.zeros(len(c.V), int); Ns = [normals(v, c.F, G, c.V) for v in Vs]
    from PIL import Image
    b = io.BytesIO(); Image.open(io.BytesIO(c.jpg)).convert('RGB').save(b, 'PNG'); write(out, names, Vs, Ns, c.F, c.UV, np.zeros(len(c.V)), b.getvalue())
if __name__ == '__main__': main(*sys.argv[1:])
