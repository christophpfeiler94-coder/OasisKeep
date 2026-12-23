"""The herd: python3 goats.py <nanny|billy> <out.glb>

Two Tripo H3.5 goats (source/), each made from one studio photograph. Every vertex learns how far up the neck it sits; the neck
then bends in three joints, the shoulders sink a little as the forelegs give, and the muzzle is brought to an exact height:
the water in the trough, or the grass. Faces +Z, hooves on 0, one unit = one tile.
"""
import sys, os, json, struct, io
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'immortal'))
from build import write, normals
LONG = .66                    # tail to muzzle
WATER, GRASS = .155, .012     # above the ground the goats stand on (herd.js: trough height less the yard)
RIM = (.171, .240)            # the trough's stone rim: its height, and how far ahead of the drinker it starts
def step(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20+n]); bn = b[28+n:]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = np.dtype({5121: 'u1', 5123: 'u2', 5125: 'u4', 5126: 'f4'}[a['componentType']]); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.ndarray((a['count'], c), t, bn, v.get('byteOffset', 0)+a.get('byteOffset', 0), (v.get('byteStride', 0) or c*t.itemsize, t.itemsize)).copy()
    p = g['meshes'][0]['primitives'][0]; v = g['bufferViews'][g['images'][0]['bufferView']]; o = v.get('byteOffset', 0)
    return acc(p['attributes']['POSITION']).astype(float), acc(p['attributes']['TEXCOORD_0']).astype(float), acc(p['indices']).reshape(-1, 3).astype(int), bn[o:o+v['byteLength']]
def weld(V): _, inv = np.unique(np.round(V*1e5).astype(int), axis=0, return_inverse=True); return inv.ravel()
def smooth(W, F, inv, n):
    m = inv.max()+1; f = inv[F]; e = np.unique(np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1), axis=0); e = e[e[:, 0] != e[:, 1]]; w = np.zeros((m, W.shape[1])); w[inv] = W; deg = np.bincount(e.ravel(), minlength=m)[:, None]+1e-9
    for _ in range(n):
        s = np.zeros_like(w); np.add.at(s, e[:, 0], w[e[:, 1]]); np.add.at(s, e[:, 1], w[e[:, 0]]); w = .5*w+.5*s/deg
    w = w[inv]; return w/w.sum(1, keepdims=True)
# in the picture's own units (tail to muzzle about 1, hooves about -.42): where the neck leaves the shoulders, its middle, the poll, the muzzle
JOINTS = {'nanny': [(.185, .060), (.285, .185), (.365, .290), (.485, .165)], 'billy': [(.175, .045), (.275, .150), (.350, .245), (.470, .085)]}
class Goat:
    def __init__(s, kind):
        V, s.UV, s.F, s.jpg = load(os.path.join(HERE, 'source', kind+'.glb'))
        if kind == 'nanny': V = np.stack([-V[:, 2], V[:, 1], V[:, 0]], 1)
        # stand it along +Z: the line from between the hind hooves to between the fore hooves
        low = V[:, 1] < V[:, 1].min()+.05; a, b = V[low & (V[:, 2] < 0)], V[low & (V[:, 2] > 0)]; d = b[:, [0, 2]].mean(0)-a[:, [0, 2]].mean(0); t = np.arctan2(d[0], d[1]); c, n = np.cos(t), np.sin(t)
        V = np.stack([V[:, 0]*c-V[:, 2]*n, V[:, 1], V[:, 0]*n+V[:, 2]*c], 1); low = V[:, 1] < V[:, 1].min()+.05; V[:, 0] -= (V[low & (V[:, 2] > 0), 0].mean()+V[low & (V[:, 2] < 0), 0].mean())/2
        s.k = LONG/np.ptp(V[:, 2]); s.J = np.array(JOINTS[kind]); s.floor = V[:, 1].min(); s.V = V; s.kind = kind
        z, y = V[:, 2], V[:, 1]; A, M, H, N = s.J
        def along(P, Q): d = Q-P; L = np.linalg.norm(d); return ((z-P[0])*d[0]+(y-P[1])*d[1])/L, L
        t1, L1 = along(A, M); t2, L2 = along(M, H); n1 = step(-.055, .075, t1); n2 = step(-.05, .05, t2)*n1
        # the head: everything past the poll towards the muzzle, the ears, horns and beard with it
        t3, L3 = along(H, N); t0, _ = along(A, H); L0 = np.linalg.norm(H-A); hd = step(L0-.075, L0+.005, t0); fwd = step(-.02, .05, t3)*step(L0*.50, L0*.78, t0); hd = np.maximum(hd, fwd); hd = np.maximum(hd, step(H[1]+.02, H[1]+.06, y)*(z > .1)); hd = np.where((z > H[0]+.055) & (y > N[1]-.12), 1., hd)
        n2 = np.maximum(n2, hd); n1 = np.maximum(n1, n2); W = np.stack([1-n1, n1-n2, n2-hd, hd], 1); s.inv = weld(V); s.W = smooth(W, s.F, s.inv, 5)
        s.muzzle = (hd > .9) & (z > np.percentile(z[hd > .9], 97))
        print(kind, len(V), 'vertices', len(s.F), 'triangles; scale', s.k.round(3), 'head', (hd > .9).sum(), 'width', np.ptp(V[:, 0]).round(3))
    def pose(s, a, turn=0., tip=0., drop=0., nod=0.):
        """a: how far the neck comes down (radians, shared by its joints); turn, tip: the head looks aside and tilts"""
        A, M, H, N = s.J; P = np.zeros((4, 3)); piv = [None, A, M, H]; R = np.eye(3); T = np.zeros(3); out = s.W[:, :1]*s.V
        ang = [None, .62*a, .38*a, -(a-.52*min(a, 1.4))+nod]
        for i in (1, 2, 3):
            p = np.array([0, piv[i][1], piv[i][0]]); c, n = np.cos(ang[i]), np.sin(ang[i]); rx = np.array([[1, 0, 0], [0, c, -n], [0, n, c]])
            y = turn*(.25, .35, .40)[i-1]; cy, ny = np.cos(y), np.sin(y); ry = np.array([[cy, 0, ny], [0, 1, 0], [-ny, 0, cy]]); z = tip*(0, .2, .8)[i-1]; cz, nz = np.cos(z), np.sin(z); r = ry @ rx @ np.array([[cz, -nz, 0], [nz, cz, 0], [0, 0, 1]])
            T = R @ (p-r @ p)+T; R = R @ r; out = out+s.W[:, i:i+1]*(s.V @ R.T+T)
        # the shoulders sink and the forelegs give at the knee
        h = (s.V[:, 1]-s.floor); f = step(-.12, .14, s.V[:, 2]); leg = step(0, .30, h); out[:, 1] -= drop*f*leg; out[:, 2] += drop*.55*f*np.exp(-((h-.15)/.07)**2)*(1-s.W[:, 3])
        out = out.copy(); out[:, 1] -= s.floor; return out*s.k
    def reach(s, height, part=None, **k):
        """the bend that brings the lowest point of the muzzle (or of another part) to this height"""
        part = s.muzzle if part is None else part
        lo, hi = 0., 2.6
        for _ in range(40):
            m = (lo+hi)/2; y = s.pose(m, drop=.085*step(.8, 2., m), **k)[part, 1].min(); lo, hi = (m, hi) if y > height else (lo, m)
        return lo
def main(kind, out):
    g = Goat(kind); fr = {'idle': g.pose(0)}; pose = lambda a, **k: g.pose(a, drop=.085*step(.8, 2., a), **k)
    fr['look0'] = pose(.05, turn=.55, tip=.05); fr['look1'] = pose(-.04, turn=-.50, tip=-.06); fr['look2'] = pose(.10, nod=.10)
    grass, water = min(g.reach(GRASS), g.reach(.002, g.W[:, 3] > .5)), g.reach(WATER-.004)
    for i in range(5): fr[f'lower{i}'] = pose(grass*(i+1)/5)
    fr['graze0'] = pose(grass*.985, turn=.16, nod=.05); fr['graze1'] = pose(grass*.985, turn=-.16, nod=-.04)
    for i in range(3): fr[f'sip{i}'] = pose(water*(i+1)/3)
    fr['sip3'] = pose(g.reach(WATER+.004))
    for n, v in fr.items(): m = v[g.muzzle]; print(f'{n:7s} muzzle y {m[:,1].min():+.3f} z {m[:,2].max():.3f}  lowest {v[:,1].min():+.4f}  top {v[:,1].max():.3f}')
    for n in ('sip1', 'sip2', 'sip3'): v = fr[n]; m = v[(g.W[:, 3]+g.W[:, 2] > .3) & (v[:, 2] > RIM[1]-.012) & (v[:, 2] < RIM[1]+.03)]; print(n, 'chin over the rim by', (m[:, 1].min()-RIM[0]).round(3) if len(m) else 'nothing near')
    names = list(fr); Vs = [fr[n] for n in names]; G = np.zeros(len(g.V), int); Ns = [normals(v, g.F, G, g.V) for v in Vs]
    from PIL import Image
    im = Image.open(io.BytesIO(g.jpg)).convert('RGB'); b = io.BytesIO(); im.save(b, 'PNG'); write(out, names, Vs, Ns, g.F, g.UV, np.zeros(len(g.V)), b.getvalue())
if __name__ == '__main__': main(*sys.argv[1:])
