"""The crossbowman in the game: python3 tripo.py <halberdier-plain.glb> <out.glb>

Man and crossbow are two Tripo H3.5 models (source/man.glb, source/bow.glb), each made from one picture of what build.py draws, so
they have the skeleton's own proportions. The man was made standing with his arms out; here every vertex learns what it hangs on
(bones, the hull of cloth round the legs, or the quiver at the hip) and follows build.py's poses. Closed fists, string and bolt are
still build.py's: a grip and a drawn string have to be exact. The limbs of the bow bend with the draw.
"""
import sys, os, io
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import importlib.util
_s = importlib.util.spec_from_file_location('xbow', os.path.join(HERE, 'build.py')); XB = importlib.util.module_from_spec(_s); _s.loader.exec_module(XB)
from build import *   # tools/immortal/build.py, whose rig and poses all of this rests on
import build as B
TALL, HEM = 1.037, .150
AW_, AH = 3072, 2048    # the atlas: the man left, the crossbow top right, fists and string below it
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20+n]); bn = b[28+n:]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = np.dtype({5121: 'u1', 5123: 'u2', 5125: 'u4', 5126: 'f4'}[a['componentType']]); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.ndarray((a['count'], c), t, bn, v.get('byteOffset', 0)+a.get('byteOffset', 0), (v.get('byteStride', 0) or c*t.itemsize, t.itemsize)).copy()
    p = g['meshes'][0]['primitives'][0]; v = g['bufferViews'][g['images'][0]['bufferView']]; o = v.get('byteOffset', 0)
    return acc(p['attributes']['POSITION']).astype(float), acc(p['attributes']['TEXCOORD_0']).astype(float), acc(p['indices']).reshape(-1, 3).astype(int), np.asarray(Image.open(io.BytesIO(bn[o:o+v['byteLength']])).convert('RGB'))
def weld(V): _, inv = np.unique(np.round(V*1e5).astype(int), axis=0, return_inverse=True); return inv.ravel()
def diffuse(W, F, inv, n):  # weights flow along the surface, so no two neighbours are torn apart
    m = inv.max()+1; f = inv[F]; e = np.unique(np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1), axis=0); e = e[e[:, 0] != e[:, 1]]; w = np.zeros((m, W.shape[1])); w[inv] = W; deg = np.bincount(e.ravel(), minlength=m)[:, None]+1e-9
    for _ in range(n):
        s = np.zeros_like(w); np.add.at(s, e[:, 0], w[e[:, 1]]); np.add.at(s, e[:, 1], w[e[:, 0]]); w = .5*w+.5*s/deg
    w = w[inv]; return w/w.sum(1, keepdims=True)
class Man:
    def __init__(s, r):
        P, s.UV, F, s.img = load(os.path.join(HERE, 'source', 'man.glb')); k = TALL/np.ptp(P[:, 1]); V = np.stack([-P[:, 2], P[:, 1]-P[:, 1].min(), P[:, 0]], 1)*k
        # the skeleton, stood as he stands
        r.rest()
        for S, g in (('Left', 1), ('Right', -1)): d = norm(np.array([g*.80, -.62, .04])); r.aim(S+'Arm', S+'ForeArm', d); r.aim(S+'ForeArm', S+'Hand', norm(d+np.array([0, 0, .05]))); orient_hand(r, S, d, Z)
        a, b = r.at('LeftFoot')*1, r.at('RightFoot')*1; legs(r, [0, -.003, 0], [a[0]+.018, a[1], a[2]], [b[0]-.018, b[1], b[2]], .10, -.10); s.p = p = Pose(r); s.A = {n: p.M[i].copy() for n, i in r.id.items()}
        keep = np.ones(len(V), bool); names = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Head']+[S+q for S in ('Left', 'Right') for q in ('Arm', 'ForeArm', 'Leg', 'Foot', 'ToeBase')]+['skirt', 'quiver']; ix = {n: i for i, n in enumerate(names)}; W = np.zeros((len(V), len(names))); y = V[:, 1]
        quiv = (V[:, 0] < -.128) & (y > .325) & (y < .60) & (V[:, 0] > -.232)
        sk = step(.555, .520, y); leg = step(.175, .160, y); s.sk = Skirt(p, HEM); c = s.sk.c0
        for n, w in spinew(y).items(): W[:, ix[n]] = w*(1-sk)
        W[:, ix['skirt']] = sk*(1-leg)
        hd = step(.775, .85, y)
        W[:, ix['Head']] = hd; W[:, [ix[n] for n, _ in SPINE]] *= (1-hd)[:, None]
        for S, g in (('Left', 1), ('Right', -1)):
            side = V[:, 0]*g > 0; ank = step(.085, .055, y); toe = step(.045, .075, V[:, 2])*ank
            for n, w in (('Leg', 1-ank), ('Foot', ank-toe), ('ToeBase', toe)): W[:, ix[S+n]] = leg*side*w
            A, E_, H = (p.J[S+q] for q in ('Arm', 'ForeArm', 'Hand')); d = norm(H-A); t = (V-A) @ d; xb = np.interp(y, [.48, .56, .64, .68, .72, .76, .80], [.235, .200, .158, .140, .116, .100, .092]); arm = step(xb-.012, xb+.020, V[:, 0]*g)*step(.840, .800, y)*((y > .44) & ~quiv)
            le = (E_-A) @ d; el = step(le-.028, le+.028, t); W *= (1-arm)[:, None]; W[:, ix[S+'Arm']] += arm*(1-el); W[:, ix[S+'ForeArm']] += arm*el
            # his bracer reaches past the wrist: draw it back, and cut his open hand off behind it
            lh = (H-A) @ d; m = arm > .5; END = lh+.030; keep &= ~(m & (t > END)); q = np.where(t < le+.02, t, np.interp(t, [le+.02, END], [le+.02, lh+.012])); ax = A+t[:, None]*d; ca = (V[m & (t > END-.03)]-A); ca = ca-(ca @ d)[:, None]*d; ca = ca.mean(0); w = step(lh-.05, END, t)[:, None]; V[m] = (ax+(V-ax-ca*w)*(1-.24*w)+(q-t)[:, None]*d)[m]
        W[quiv] = 0; W[quiv, ix['quiver']] = 1; F = F[keep[F].all(1)]; used = np.unique(F); mp = np.full(len(V), -1); mp[used] = np.arange(len(used)); s.F = mp[F]; s.V, s.UV, W = V[used], s.UV[used], W[used]
        inv = weld(s.V); hard = W[:, ix['quiver']] > .5; s.W = diffuse(W, s.F, inv, 4); s.names, s.ix = names, ix; s.inv = inv
        # where each point sits on the hull of cloth: how far down, which way round, how far out
        K = s.sk; ph0 = np.zeros(len(s.V)); t = np.clip((K.y0-s.V[:, 1])/(K.y0-K.hem), 0, 1.02)
        for _ in range(3): i = np.minimum((np.clip(t, 0, 1)*24).astype(int), 23); f = np.clip(t, 0, 1)*24-i; C = K.C[i]*(1-f)[:, None]+K.C[i+1]*f[:, None]; d = s.V[:, [0, 2]]-C; th = np.arctan2(d[:, 0], d[:, 1])-K.yaw; base = K.at(t, th, 0., 0.); t = np.clip(t+(base[:, 1]-s.V[:, 1])/(K.y0-K.hem), 0, 1.02)
        s.t, s.th = t, th; base = K.at(t, th, 0., 0.); s.off = np.hypot(*(s.V[:, [0, 2]]-C).T)-np.hypot(*(base[:, [0, 2]]-C).T); s.dy = s.V[:, 1]-base[:, 1]
        # open ends of the bracers: a leather plug behind each fist
        e = np.sort(np.r_[inv[s.F][:, [0, 1]], inv[s.F][:, [1, 2]], inv[s.F][:, [2, 0]]], 1); u, n = np.unique(e, axis=0, return_counts=True); s.rim = {}
        for S, g in (('Left', 1), ('Right', -1)): H = p.J[S+'Hand']; q = np.unique(u[n == 1]); at = np.array([np.flatnonzero(inv == k)[0] for k in q]); s.rim[S] = at[np.linalg.norm(s.V[at]-H, axis=1) < .07]
        qv = s.V[hard]; top = qv[qv[:, 1] > .50]; low = qv[qv[:, 1] < .37]; s.quiver = (top.mean(0), norm(low.mean(0)-top.mean(0)))
        print('man', len(s.V), 'vertices', len(s.F), 'triangles; quiver', hard.sum(), 'rims', {k: len(v) for k, v in s.rim.items()}, 'cloth stands off', s.off[(t > .3) & (s.W[:, ix['skirt']] > .9)].mean().round(3))
    def bone(s, p, n, P): i = p.r.id[n]; D = p.M[i] @ np.linalg.inv(s.A[n]); R = D[:3, :3]; o = p.r.o; return ((P-Y*s.p.dy-o) @ R.T)+D[:3, 3]*p.r.k+o+Y*p.dy
    def frame(s, k): a, b = k.at(.36, -1.68, .030, 0), k.at(.02, -1.52, .030, 0); up = norm(b-a); return .5*(a+b), basis(up, norm(np.cross(up, Y+.3*Z)))
    def hang(s, k, P): (c0, M0), (c1, M1) = s.frame(s.sk), s.frame(k); return (P-c0) @ (M1 @ M0.T).T+c1
    def pose(s, p):
        k = Skirt(p, HEM); out = 0
        for n, i in s.ix.items():
            w = s.W[:, i:i+1]
            if n == 'skirt': q = k.at(s.t, s.th, s.off, 0.)+Y*s.dy[:, None]
            elif n == 'quiver': q = s.hang(k, s.V)
            else: q = s.bone(p, n, s.V)
            out = out+q*w
        return out, k
class Bow:
    """The nut at 0, `a` to the side, `u` up, `f` forward; TIP is where the string is tied."""
    K, TIP = .487, (.189, .0095, .1545)
    def __init__(s): P, s.UV, s.F, s.img = load(os.path.join(HERE, 'source', 'bow.glb')); P = P/np.ptp(P[:, 2]); s.q = np.stack([-P[:, 0], P[:, 1]-.017, -(P[:, 2]-.06)], 1)*s.K; print('bow', len(P), 'vertices', len(s.F), 'triangles', s.q.min(0).round(3), s.q.max(0).round(3))
    def bend(s, q, draw):  # the limbs come back and in as the string is drawn
        q = np.array(q, float); k = abs(q[..., 0])/.2; w = step(.10, .13, q[..., 2])*step(.215, .200, q[..., 2])*step(.020, .034, abs(q[..., 0]))*draw; q[..., 2] -= .040*k**1.7*w; q[..., 0] *= 1-.075*k*w; return q
    def pose(s, o, spec):
        N, f = spec['nut'], norm(spec['f']); u = norm(spec['u']-f*(spec['u'] @ f)); R = np.stack([np.cross(u, f), u, f]); dr = spec['draw']; o.add(s.bend(s.q, dr) @ R+N, s.F, s.UV*np.array([1024/AW_, 1024/AH])+np.array([2048/AW_, 0]), 0., 2000)
        c = np.array([0, .0205, lerp(XB.SLACK+.006, .002, dr)]); hw = lerp(.004, .008, dr); W = lambda q: np.asarray(q) @ R+N
        for g in (-1, 1): A = s.bend(np.array(s.TIP)*[g, 1, 1], dr); j = c+X*g*hw; code(o, lambda o: sheet(o, tube(W([A, lerp(A, j, .5), j]), [.0026]*3, 5, u), 'string', flip=True))
        code(o, lambda o: sheet(o, tube(W([c-X*.016, c+X*.016]), [.0036]*2, 6, u), 'strap', flip=True))
SKIN = (.13, .30)
# ---------- the parts still drawn in code, moved to their corner of the atlas ----------
CELL = {'hands': (0, 0), 'string': (0, 260), 'strap': (0, 310), 'wood': (400, 0), 'fletch': (400, 140), 'steel': (600, 140)}
def code(o, f):
    n = len(o.T); f(o)
    for i in range(n, len(o.T)):
        q = o.T[i]*B.SIZE; m = q.mean(0); k = next(k for k in CELL if (m >= np.array(B.RECT[k][:2])).all() and (m <= np.array(B.RECT[k][:2])+B.RECT[k][2:]).all()); o.T[i] = (q-B.RECT[k][:2]+np.array(CELL[k])+[2048, 1024])/[AW_, AH]
def build(p, s, man, bow):
    o = Out(); V, k = man.pose(p); o.add(V, man.F, man.UV*np.array([2048/AW_, 1]), 0., 3000)
    for S, at in man.rim.items():
        q = V[at]; c = q.mean(0); d = norm(p.J[S+'Hand']-p.J[S+'ForeArm']); a = norm(np.cross(d, Y+.2*X)); b = np.cross(d, a); z = np.linspace(0, TAU, 11); r = np.linalg.norm(q-c, axis=1).mean()*.96; ring = c-d*.006+r*(np.outer(np.cos(z), a)+np.outer(np.sin(z), b)); code(o, lambda o: [sheet(o, np.array([ring, np.tile(c-d*.006, (11, 1))]), 'strap', flip=x) for x in (False, True)]); h = p.J[S+'HandMiddle1']; w = p.J[S+'Hand']; code(o, lambda o: sheet(o, tube([w-d*.022, w, lerp(w, h, .38)], [.0185, .0185, .0190], 8, a), 'hands', u=np.full(9, SKIN[0]), v=np.full(3, SKIN[1]), flip=True))   # the wrist
    for name, f, uv, grp in B.CHARTS:
        if name == 'hand': code(o, lambda o: o.add(p.V[f], uv[1], uv[0], 0., 1000+grp))
    bow.pose(o, s); T_, d = s['bolt']
    if s['stowed']: T_, d = man.hang(k, man.quiver[0]-man.quiver[1]*.01), man.hang(k, man.quiver[0]+man.quiver[1])-man.hang(k, man.quiver[0])
    code(o, lambda o: XB.bolt(o, T_, d)); return o
def atlas(man, bow, extra):
    A = np.zeros((AH, AW_, 3), np.uint8); fit = lambda im, n: cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA) if im.shape[0] != n else im
    A[:, :2048] = fit(man.img, 2048); A[:1024, 2048:] = fit(bow.img, 1024); c = XB.CP.atlas(extra); A[1024:, 2048:] = (60, 40, 28)
    for k, (x, y) in CELL.items():
        a, b, w, h = B.RECT[k]; im = c[b:b+h, a:a+w].astype(float)
        if k == 'hands': m = im.sum(2) > 200; im = im*(np.array([168, 112, 90])/im[m].mean(0))   # the fists take the colour of his face
        A[1024+y:1024+y+h, 2048+x:2048+x+w] = np.clip(im, 0, 255)
    return A
def main(src, out):
    r = Rig(src); pick(r, src.replace('.glb', '.png')); V = r.V0; SRC['face'] = (r.F[((V[:, 1] > .800) & (V[:, 1] < .905) & (abs(V[:, 0]) < .0405) & (V[:, 2] > .008))[r.F].all(1)],); extra = charts(r); r.rest(); Pose.REST = r.M.copy()
    man, bow = Man(r), Bow(); fr, gaps = XB.frames(r); names = list(fr); res = {}
    for n, (p, s) in fr.items(): s['stowed'] = n in ('attack0', 'attack1', 'attack2', 'attack3'); res[n] = build(p, s, man, bow)
    o0 = res['idle']; F, uv, tag, G = (np.concatenate(q) for q in (o0.F, o0.T, o0.A, o0.G)); V0 = np.concatenate(o0.V)
    for n, o in res.items(): assert np.array_equal(np.concatenate(o.F), F) and np.allclose(np.concatenate(o.T), uv), n
    s = fr['attack7'][1]; print('muzzle (head of the bolt in attack7):', np.round(s['bolt'][0]+norm(s['bolt'][1])*.158, 3)); Vs = [np.concatenate(res[n].V) for n in names]; Ns = [normals(v, F, G, V0) for v in Vs]; png = out.replace('.glb', '.png'); (os.environ.get('DRAFT') and os.path.exists(png)) or Image.fromarray(atlas(man, bow, extra)).save(png); write(out, names, Vs, Ns, F, uv, tag, open(png, 'rb').read()); print(len(V0), 'vertices', len(F), 'triangles')
if __name__ == '__main__': main(*sys.argv[1:])
