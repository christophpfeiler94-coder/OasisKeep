"""Builds the Immortal in code: body, robe, armour and arms for every pose, one topology.

  python3 build.py <halberdier-plain.glb> <out.glb>
The skeleton, walk cycle, eyes, hands and boots come from the game's own halberdier. All
the rest (robe, sleeves, scale corslet, helmet, veil, shield, spear, quiver, dagger) is
generated around the posed joints, so cloth clears the legs and both fists hold their gear.
"""
import sys, json, struct, numpy as np, cv2
from PIL import Image
from rig import Rig, norm, axis_mat, rot_between
from paint import RECT, SIZE, atlas, step, LEATHER
TAU = 2*np.pi; X, Y, Z = np.eye(3); METAL = -3.
SPEAR, GRIP = 1.30, .60        # shaft with ball and blade; distance of the ball from the ground hand at rest
SH, SW = .565, .335            # shield
lerp = lambda a, b, t: a + (b-a)*t

def uvrect(name, u, v, pad=2):
    x, y, w, h = RECT[name]; return np.stack([(x+pad+np.asarray(u, float)*(w-2*pad))/SIZE, (y+pad+np.asarray(v, float)*(h-2*pad))/SIZE], -1)
class Out:
    def __init__(s): s.V, s.F, s.T, s.A, s.G, s.n = [], [], [], [], [], 0
    def add(s, V, F, uv, tag=0., group=None):
        V = np.asarray(V, float).reshape(-1, 3); assert len(uv) == len(V); s.V.append(V); s.F.append(np.asarray(F, int).reshape(-1, 3)+s.n); s.T.append(np.asarray(uv, float)); s.A.append(np.full(len(V), tag)); s.G.append(np.full(len(V), len(s.G) if group is None else group)); s.n += len(V)
def gridfaces(m, n, flip=False):  # m rows of n points
    i = np.arange((m-1)*(n)).reshape(m-1, n)[:, :-1].ravel(); q = np.stack([i, i+n, i+1, i+1, i+n, i+n+1], 1).reshape(-1, 3); return q[:, ::-1] if flip else q
def sheet(o, P, name, u=None, v=None, tag=0., flip=False, urep=1., group=None):  # P: rows x cols x 3
    m, n = P.shape[:2]; u = np.linspace(0, 1, n) if u is None else u; v = np.linspace(0, 1, m) if v is None else v; U, V_ = np.meshgrid(u, v) if np.ndim(u) == 1 and np.ndim(v) == 1 else (u, v)
    o.add(P, gridfaces(m, n, flip), uvrect(name, U.ravel()*urep, V_.ravel()), tag, group)
def basis(up, fwd): up = norm(up); f = norm(fwd-up*(fwd@up)); return np.stack([np.cross(up, f), up, f], 1)  # columns: side, up, forward
def lathe(o, prof, name, M, C, n=16, tag=METAL, vs=None, us=(0, 1), sx=1., sz=1., close=False, group=None):  # prof: (radius, height)
    a = np.linspace(0, TAU, n+1); P = np.array([[[r*np.sin(t)*sx, y, r*np.cos(t)*sz] for t in a] for r, y in prof]); m = len(prof)
    if vs is None: L = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(prof), axis=0).T))]; vs = 1 - L/L[-1]
    sheet(o, P @ M.T + C, name, np.linspace(us[0], us[1], n+1), np.asarray(vs), tag, flip=True, group=group)
def box(o, size, name, M, C, tag=0., uv=(0, 0, 1, 1)):
    x, y, z = np.array(size)/2
    for ax, (a, b, c) in enumerate([(0, 1, 2), (1, 2, 0), (2, 0, 1)]):
        for s in (-1, 1):
            h = [x, y, z]; q = []
            for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p = np.zeros(3); p[a] = i*h[a]; p[b] = j*h[b]; p[c] = s*h[c]; q.append(p)
            o.add(np.array(q) @ M.T + C, [[0, 1, 2], [0, 2, 3]] if s > 0 else [[0, 2, 1], [0, 3, 2]], uvrect(name, [uv[0], uv[2], uv[2], uv[0]], [uv[1], uv[1], uv[3], uv[3]]), tag)

# ---------- the body under the clothes, in the rest pose ----------
def prof(y, t): return np.interp(y, *zip(*t))
AW = [(.48, .108), (.53, .097), (.585, .084), (.63, .087), (.68, .098), (.72, .106), (.75, .102), (.775, .080), (.80, .054)]
FW = [(.48, .094), (.53, .088), (.585, .078), (.63, .083), (.68, .088), (.72, .084), (.75, .071), (.775, .056), (.80, .040)]
BW = [(.48, .082), (.53, .074), (.585, .064), (.63, .072), (.68, .082), (.72, .084), (.75, .076), (.775, .062), (.80, .046)]
def torso(y, th, off=0.):
    s, c = np.sin(th), np.cos(th); e = .86; X_ = np.sign(s)*abs(s)**e*(prof(y, AW)+off); d = np.where(c > 0, prof(y, FW), prof(y, BW))+off; return np.stack([X_, np.broadcast_to(y, X_.shape)+0., np.sign(c)*abs(c)**e*d+.006], -1)
class Pose:
    """One posed skeleton with everything the builders ask of it."""
    REST = None
    def __init__(p, r):
        p.r = r; p.M = r.M.copy(); p.J = {n: r.at(n) for n in r.id}; p.V = r.skin(); boots = SRC['boots'][0]; p.dy = -p.V[np.unique(boots)][:, 1].min()
        for n in p.J: p.J[n] = p.J[n] + Y*p.dy
        p.V = p.V + Y*p.dy
    def mat(p, bone):  # rest -> posed, in the unit's space
        i = p.r.id[bone]; D = p.M[i] @ np.linalg.inv(Pose.REST[i]); return D[:3, :3], D[:3, :3] @ (-p.r.o) + D[:3, 3]*p.r.k + p.r.o + Y*p.dy
    def lbs(p, P, wts):  # wts: {bone: weights}
        tot = sum(wts.values()); out = 0
        for b, w in wts.items(): R, t = p.mat(b); out = out + (P @ R.T + t)*(np.broadcast_to(w, P.shape[:-1])/tot)[..., None]
        return out
    def rot(p, b): R = p.mat(b)[0]; return R/np.linalg.norm(R, axis=0)
SPINE = [('Hips', .565), ('Spine', .625), ('Spine1', .685), ('Spine2', .74)]
def spinew(y):
    ys = [q[1] for q in SPINE]; y = np.clip(y, ys[0], ys[-1]); w = {}
    for k, (n, c) in enumerate(SPINE): w[n] = np.interp(y, ys, [1. if j == k else 0. for j in range(4)])
    return w
def body(p, y, th, off=0.): y = np.broadcast_to(y, np.broadcast(y, th).shape).astype(float); return p.lbs(torso(y, th, off), spinew(y))

# ---------- the robe below the belt: a hull round both legs, hung from the waist ----------
class Skirt:
    def __init__(s, p, hem=.150):
        s.p = p; R = p.rot('Hips'); f = R @ Z; s.yaw = np.arctan2(f[0], f[2]); s.waist = body(p, .56, np.linspace(0, TAU, 97)[:-1]); s.y0 = s.waist[:, 1].mean(); s.c0 = s.waist.mean(0); s.hem = min(hem, s.y0*.27)
        s.balls = []
        for S in ('Left', 'Right'):
            h, k, a, t = (p.J[S+x] for x in ('UpLeg', 'Leg', 'Foot', 'ToeBase'))
            for q in np.linspace(0, 1, 14): s.balls.append((*lerp(h, k, q), lerp(.074, .056, q))); s.balls.append((*lerp(k, a, q), lerp(.056, .050, q)))
        s.balls = np.array(s.balls); s.phi = np.linspace(0, TAU, 97)[:-1]; s.D = np.stack([np.sin(s.phi), np.cos(s.phi)], 1); s.T = np.linspace(0, 1, 25); s.C, s.Rr = [], []
        for t in s.T:
            y = lerp(s.y0, s.hem, t); near = s.balls[abs(s.balls[:, 1]-y) < .055]; near = s.balls[np.argsort(abs(s.balls[:, 1]-y))[:8]] if len(near) < 4 else near
            mid = .5*(near[:, [0, 2]].min(0)+near[:, [0, 2]].max(0)); c = lerp(s.c0[[0, 2]], mid, .85*step(0, .55, t)); q = near[:, [0, 2]]-c; hull = (q @ s.D.T + near[:, 3:4]).max(0)+.014
            ang = s.phi[:, None]-s.phi[None]; cs = np.cos(ang); rad = np.where(cs > .15, hull[None]/np.maximum(cs, .15), 9).min(1); a, b = .093+.054*t**.8, .080+.052*t**.8; e = a*b/np.hypot(b*np.sin(s.phi-s.yaw), a*np.cos(s.phi-s.yaw))
            r = np.logaddexp(e*60, rad*60)/60 - .004; s.C.append(c); s.Rr.append(r)
        s.C, s.Rr = np.array(s.C), np.array(s.Rr)
        for _ in range(3):  # cloth is smoother than the legs inside it, and never pinches in below a knee
            s.Rr = np.maximum(s.Rr, (np.roll(s.Rr, 1, 1)+np.roll(s.Rr, -1, 1))/2); s.Rr[1:-1] = np.maximum(s.Rr[1:-1], (s.Rr[:-2]+s.Rr[2:])/2); s.C[1:-1] = (s.C[:-2]+s.C[2:]+2*s.C[1:-1])/4
        for k in range(1, 25): s.Rr[k] = np.maximum(s.Rr[k], s.Rr[k-1]*.985)
        w = np.linalg.norm(s.waist[:, [0, 2]]-s.c0[[0, 2]], axis=1); th = np.arctan2(s.waist[:, 0]-s.c0[0], s.waist[:, 2]-s.c0[2]) % TAU; o = np.argsort(th); s.Rr[0] = np.interp(s.phi, th[o], w[o], period=TAU); s.C[0] = s.c0[[0, 2]]; s.Rr[1] = .5*(s.Rr[0]+s.Rr[2])
        s.wy = np.interp(s.phi, th[o], s.waist[o, 1], period=TAU)-s.y0
    def at(s, t, th, off=0., folds=1.):  # t 0 waist .. 1 hem, th measured from the pelvis' front
        t, th = np.broadcast_arrays(np.asarray(t, float), np.asarray(th, float)); ph = (th+s.yaw) % TAU; T = np.clip(t, 0, 1)*24; i = np.minimum(T.astype(int), 23); f = T-i; J = ph/TAU*96; j = J.astype(int) % 96; g = J-np.floor(J)
        R = lambda i_: s.Rr[i_, j]*(1-g)+s.Rr[i_, (j+1) % 96]*g; r = R(i)*(1-f)+R(i+1)*f; c = s.C[i]*(1-f)[..., None]+s.C[i+1]*f[..., None]
        r = r + off + folds*.0085*step(.1, .9, t)*np.cos(14*th+1.1*np.sin(5*th)); y = s.y0+(s.hem-s.y0)*t + np.interp(ph, s.phi, s.wy, period=TAU)*np.clip(1-t*2.5, 0, 1); return np.stack([c[..., 0]+r*np.sin(ph), y, c[..., 1]+r*np.cos(ph)], -1)

def tube(path, radii, n, up0, sag=0., sq=1.):  # rings along a polyline; parallel-transported frame
    path = np.asarray(path, float); T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = norm(up0-T[0]*(up0 @ T[0])); a = np.linspace(0, TAU, n+1); out = []
    for k in range(len(path)):
        if k: u = rot_between(T[k-1], T[k]) @ u; u = norm(u-T[k]*(u @ T[k]))
        w = np.cross(T[k], u); ring = path[k]+radii[k]*(np.outer(np.cos(a), u)+np.outer(np.sin(a), w)*sq)
        if np.ndim(sag): hang = np.clip(-(np.outer(np.cos(a), u)+np.outer(np.sin(a), w)) @ Y, 0, 1); ring = ring - np.outer(hang, Y)*sag[k]
        out.append(ring)
    return np.array(out)
def armpath(p, S, n=15):  # chest -> shoulder -> elbow -> wrist, corners rounded
    sg = 1 if S == 'Left' else -1; a, e, h = p.J[S+'Arm'], p.J[S+'ForeArm'], p.J[S+'Hand']; c = p.lbs(np.array([[sg*.042, .752, -.002]]), {'Spine2': 1.})[0]; pts = np.array([c, a, e, h]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    d = np.linspace(0, L[-1], 160); q = np.stack([np.interp(d, L, pts[:, i]) for i in range(3)], 1); k = 23; g = np.hanning(k+2)[1:-1]; g /= g.sum(); pad = np.r_[2*q[0]-q[k:0:-1], q, 2*q[-1]-q[-2:-k-2:-1]]; q = np.stack([np.convolve(pad[:, i], g, 'same') for i in range(3)], 1)[k:-k]
    t = d/L[-1]; return lambda s: np.stack([np.interp(s, t, q[:, i]) for i in range(3)], 1), L/L[-1]

# ---------- bare parts from the halberdier ----------
SRC = {}
def pick(r, png):
    V = r.V0 = r.skin(); F = r.F; dom = np.array([r.names_j[r.J[i, r.W[i].argmax()]] for i in range(len(V))]); im = np.asarray(Image.open(png).convert('RGB'), float)/255
    c = im[np.clip((r.UV[:, 1]*2048).astype(int), 0, 2047), np.clip((r.UV[:, 0]*2048).astype(int), 0, 2047)]; T = lambda m: F[m[F].all(1)]
    for S in ('Left', 'Right'): SRC['hand'+S] = (T(np.array([d.startswith(S+'Hand') for d in dom]) & (V[:, 1] < .555)),)
    SRC['boots'] = (T(np.array([any(k in d for k in ('Foot', 'Toe', 'Leg')) and 'UpLeg' not in d for d in dom]) & (V[:, 1] < .215)),)
    SRC['face'] = (T((V[:, 1] > .845) & (V[:, 1] < .905) & (abs(V[:, 0]) < .046) & (V[:, 2] > .022)),)
    SRC['img'] = im

def build(p, spec):
    o = Out(); r = p.r
    # borrowed skin and boots
    for name, f, uv, grp in CHARTS:
        o.add(p.V[f], uv[1], uv[0], 0., 1000+grp)
    sk = Skirt(p)
    # robe
    n = 56; th = np.linspace(0, TAU, n+1); t = np.array([0, .08, .18, .3, .43, .56, .69, .81, .92, 1.]); P = np.array([sk.at(k, th+np.pi) for k in t]); inner = P[-1:]*1; lip = np.array([sk.at(1., th+np.pi, -.007), sk.at(.80, th+np.pi, -.016)])
    sheet(o, P, 'skirt', v=t, flip=False); sheet(o, np.r_[inner, lip], 'purple', v=[.2, .4, 1], flip=False)
    # corslet of gilded scales: every row laps the one below, with two rows of peplum over the robe
    rows = 9; ys = np.linspace(.800, .572, 8); n = 44; th = np.linspace(0, TAU, n+1)+np.pi
    for k in range(rows):
        v0, v1 = k/rows, (k+1)/rows
        if k < 7: a, b = body(p, ys[k], th, .012), body(p, ys[k+1]-.004, th, .0185)
        else: q = k-7; a, b = sk.at(.02+.10*q, th, .007+.003*q, 0), sk.at(.125+.105*q, th, .015+.003*q, .3)
        m = .5*(a+b)+0; sheet(o, np.array([a, b]), 'cuirass', v=[v0, v1], tag=METAL, group=300); sheet(o, np.array([b, body(p, ys[k+1], th, .006) if k < 7 else sk.at(.12+.105*(k-7), th, .004, .3)]), 'dark', v=[0, 1], group=400+k)
    # collar closes the neck
    a = body(p, .800, th, .012); c = body(p, .806, th, -.012); sheet(o, np.array([c, a]), 'gold', tag=METAL)
    # belt, sash and its two ends
    n = 40; th = np.linspace(0, TAU, n+1)+np.pi; yb = .573
    P = np.array([body(p, yb+d, th, f) for d, f in ((.020, .014), (.018, .025), (-.018, .027), (-.021, .014))]); sheet(o, P[:2], 'gold', tag=METAL, group=410); sheet(o, P[1:3], 'belt', v=[0, 1], tag=METAL); sheet(o, P[2:], 'gold', tag=METAL, group=411)
    P = np.array([body(p, yb-.019-d, th, f) for d, f in ((0, .017), (.010, .029), (.026, .029), (.036, .015))]); sheet(o, P, 'sash')
    # tabards in the lord's cloth, front from the belt and back from the shoulders
    def panel(f, m, w, name, vpt, flip=False):  # f(v, u): surface with u in metres; pointed foot
        us = np.array([-1, -.92, -.5, 0, .5, .92, 1]); vs = np.linspace(0, 1, m); P = np.array([[f(v*(1-vpt*abs(u)), u*w) for u in us] for v in vs]); Vv = np.array([[v*(1-vpt*abs(u)) for u in us] for v in vs]); U = np.array([[.5+.5*u for u in us] for v in vs])
        sheet(o, P, name, u=U, v=Vv, flip=flip); N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); N = N/(np.linalg.norm(N, axis=-1)[..., None]+1e-9)*(1 if flip else -1); B = P-N*.005; sheet(o, B, 'purple', flip=not flip); e = lambda q: np.concatenate([q[:, 0], q[-1, 1:], q[::-1, -1][1:]]); E = np.array([e(P), e(B)]); sheet(o, E, 'gold', flip=not flip, group=500); sheet(o, E, 'gold', flip=flip, group=501)
    hang = lambda t: .030-.018*step(.22, .48, t)
    def frontf(v, u): t = .10+.66*v; q = sk.at(t, 0., 0, 0); rr = np.hypot(*(q-sk.c0)[[0, 2]]); return sk.at(t, u/max(.09, rr), hang(t), step(.2, .5, t))
    P = panel(frontf, 11, .060, 'front', .17)
    def backf(v, u):
        y = .768-v*.50
        if y > yb-.03: return body(p, np.array(y), np.array(np.pi-u/.082), .021+.010*step(.06, .02, y-yb))
        t = (yb-.03-y)/.40+.075; q = sk.at(t, np.pi, 0, 0); rr = np.hypot(*(q-sk.c0)[[0, 2]]); return sk.at(t, np.pi-u/max(.088, rr), hang(t), step(.2, .5, t))
    P = panel(backf, 17, .064, 'back', .12, True)
    # sleeves, scale pauldrons, gold bracelets
    for S in ('Left', 'Right'):
        path, K = armpath(p, S); s = np.r_[.12, np.linspace(K[1]+.10, .985, 11)]; rad = np.interp(s, [0, K[1], .5, K[2], .8, .93, 1], [.045, .045, .042, .040, .038, .042, .046]); sag = np.interp(s, [0, .4, K[2], .85, 1], [0, .004, .012, .018, .012])
        tb = tube(path(s), rad, 14, Y+.2*Z, sag); sheet(o, tb, 'sleeve', v=np.linspace(0, 1, len(s)), flip=True); tl = path(np.array([.985, .90])); e = tb[-1]; c = e.mean(0); inn = np.array([e, c+(e-c)*.80, c+(e-c)*.6-(norm(path(np.array([1.]))[0]-path(np.array([.9]))[0]))*.03, c+(e-c)*.01-(norm(path(np.array([1.]))[0]-path(np.array([.9]))[0]))*.035]); sheet(o, inn, 'purple'); sheet(o, inn, 'purple', flip=True)
        s = np.array([.06, .12, K[1]*.8, K[1], lerp(K[1], K[2], .22), lerp(K[1], K[2], .47), lerp(K[1], K[2], .70)]); rad = [.036, .046, .0535, .0565, .0550, .0545, .0580]; P = tube(path(s), rad, 16, Y+.2*Z)
        sheet(o, P, 'pauldron', v=np.linspace(0, 1, 7), tag=METAL, flip=PF); e = P[-1]; c = e.mean(0); sheet(o, np.array([e, c+(e-c)*.72]), 'dark')
    head(o, p); quiver(o, p); dagger(o, p, sk); shield(o, p, spec); spear(o, p, spec)
    return o
PF = True
def head(o, p):
    H = lambda P: p.lbs(np.asarray(P, float), {'Head': 1.}); n = 48; a = np.linspace(0, TAU, n+1)+np.pi; cy = np.array([.001, 0, .008])
    ring = lambda r, y, fl=0.: np.stack([r*(1+fl*np.cos(16*(a-np.pi)))*np.sin(a), np.full(n+1, y), r*1.12*(1+fl*np.cos(16*(a-np.pi)))*np.cos(a)], 1)+cy
    prof = [(.0500, .902), (.0508, .915), (.0512, .931), (.0500, .949), (.0465, .969), (.0405, .991), (.0325, 1.013), (.0230, 1.035), (.0135, 1.054), (.0080, 1.066)]
    fl = [0, 0, -.018, -.03, -.035, -.04, -.045, -.05, -.05, -.04]; P = np.array([ring(r, y, -abs(f)) for (r, y), f in zip(prof, fl)]); sheet(o, H(P), 'helmet', v=1-np.linspace(0, 1, 10)**.9, tag=METAL, flip=True)
    M, C = p.rot('Head'), H([cy+Y*1.062])[0]; lathe(o, [(.010, 0), (.0125, .006), (.0075, .012), (.0115, .021), (.0085, .030), (.0035, .036), (.0030, .050), (.0001, .064)], 'gold', M, C, 10)
    b = np.array([ring(.0475, .890), ring(.0560, .8915), ring(.0580, .901), ring(.0560, .9105), ring(.0490, .912)]); sheet(o, H(b), 'brow', v=[1.0, .95, .5, .05, 0], tag=METAL, flip=True)
    # nasal bar
    N = np.array([[[x, y, z+.0045*(1-abs(x)/w)] for x in (-w, 0, w)] for y, z, w in ((.9, .0735, .008), (.885, .0765, .0055), (.874, .0785, .0048), (.864, .0790, .0056))]); sheet(o, H(N), 'gold', tag=METAL)
    # mail veil: hangs from the brow band all round, from under the eyes in front; upper edge follows the head, hem lies on the shoulders
    n = 44; a = np.linspace(0, TAU, n+1)+np.pi; d = abs((a+np.pi) % TAU-np.pi); eye = step(.80, .62, d); top = .893-.0265*eye+.004*np.exp(-(d/.12)**2); rows = np.linspace(0, 1, 9); bot = np.interp(d, [0, .9, 1.57, 2.4, np.pi], [.735, .752, .776, .762, .752]); P = []
    for v in rows:
        y = lerp(top, bot, v); hr = np.interp(y, [.72, .755, .775, .80, .835, .87, .90], [.118, .104, .088, .068, .058, .0535, .0525]); wd = np.interp(y, [.72, .755, .775, .80, .835, .87, .90], [.128, .116, .100, .073, .059, .054, .0520]); z = np.cos(a); fz = np.where(z > 0, np.interp(y, [.72, .755, .78, .81, .84, .87, .90], [.122, .108, .096, .085, .0780, .0715, .0640]), np.interp(y, [.72, .755, .78, .82, .87, .9], [.116, .108, .090, .066, .056, .0545])); rip = 1+.022*step(.35, 1, v)*np.cos(11*a)
        P.append(np.stack([wd*np.sin(a)*rip, y, fz*z*rip+.004], 1))
    P = np.array(P); yy = P[..., 1]; w = step(.76, .85, yy); Q = p.lbs(P, {'Head': w, 'Spine2': 1-w}); sheet(o, Q, 'veil', v=rows, tag=METAL); sheet(o, np.array([Q[-1], lerp(Q[-1], Q[-1].mean(0), .10)]), 'dark')
    # face opening shadow behind the eyes
    b = np.array([[[x, y, -.012+.060*np.sqrt(max(0, 1-(x/.0515)**2))] for x in .0505*np.sin(np.linspace(-1.57, 1.57, 11))] for y in (.905, .80)]); sheet(o, H(b), 'dark', flip=True); sheet(o, H(b), 'dark')
    for sg in (-1, 1): b = np.array([[[sg*.0505*np.sin(t), y, .0625*np.cos(t)+.004] for t in np.linspace(.70, 1.6, 6)] for y in (.898, .855)]); sheet(o, H(b), 'dark'); sheet(o, H(b), 'dark', flip=True)
def quiver(o, p):
    T = lambda P: p.lbs(np.asarray(P, float), {'Spine2': 1.}); a, b = np.array([.078, .550, -.140]), np.array([-.024, .768, -.150]); up = norm(b-a); M = p.rot('Spine2') @ basis(up, -Z); C = T([a])[0]; L = np.linalg.norm(b-a)
    lathe(o, [(.0001, -.006), (.022, -.004), (.029, .004), (.0305, .03), (.035, L*.55), (.041, L-.004), (.043, L), (.037, L), (.034, L-.04)], 'quiver', M, C, 14, 0., vs=[1, .99, .97, .9, .45, .06, .02, .01, 0], sz=.74)
    lathe(o, [(.036, L-.03), (.0001, L-.03)], 'dark', M, C, 10, 0.)
    rg = np.random.default_rng(4); pts = [(-.020, -.010), (0, -.014), (.020, -.008), (-.012, .008), (.010, .010), (.024, .006), (-.026, .002)]
    for k, (x, z) in enumerate(pts):
        l = .050+.026*rg.random(); A = C+M @ np.array([x, L-.03, z]); tilt = M @ np.array([x*2.2+rg.normal()*.04, 1, z*2+rg.normal()*.04]); B = basis(tilt, axis_mat(Y, k) @ X); lathe(o, [(.0022, 0), (.0022, l+.03)], 'wood', B, A, 4, 0., us=(0, .1))
        for q in (0, 1):  # crossed vanes
            D = B @ axis_mat(Y, q*np.pi/2); h0, h1 = l-.012, l+.030; quad = [[-.0095, h0+.006, 0], [.0095, h0+.006, 0], [.0095, h1-.004, 0], [-.0095, h1-.004, 0]]; w = np.array(quad) @ D.T+A; uv = uvrect('fletch', [0, 0, 1, 1], [0, 1, 1, 0]); o.add(w, [[0, 1, 2], [0, 2, 3]], uv); o.add(w, [[0, 2, 1], [0, 3, 2]], uv)
    # baldric over the corslet
    m = 40; q = np.linspace(0, 1, m+1); th = q*TAU+np.pi; yc = .690+.082*np.cos(th+np.pi*.5+.62); w = .0115
    P = np.array([body(p, np.minimum(yc+d*w, .785), th, .024) for d in (-1, 1)]); sheet(o, P[::-1], 'strap', u=q*3 % 1.0001 if False else q, tag=0.)
def dagger(o, p, sk):  # the akinakes on the right hip
    q0, q1 = sk.at(.035, -1.42, .045, 0), sk.at(.40, -1.30, .036, 0); up = norm(q0-q1); out = norm(np.cross(up, sk.at(.2, -1.2)-sk.at(.2, -1.6))); M = basis(up, out if out @ (q0-sk.c0) > 0 else -out); L = .150; C = q0-up*L
    pr = [(.0001, -.004), (.014, .006), (.0125, .03), (.016, L*.72), (.021, L*.80), (.018, L*.86)]; lathe(o, pr, 'dagger', M, C, 8, METAL, vs=np.full(6, .5), sz=.5); x, y, w, h = RECT['dagger']; i = o.T[-1]; m = np.repeat([1., .95, .87, .5, .34, .2], 9); o.T[-1] = uvrect('dagger', m, np.tile(np.linspace(0, 1, 9), 6))
    lathe(o, [(.0085, L*.86), (.0085, L*1.10), (.021, L*1.12), (.021, L*1.16), (.004, L*1.19)], 'gold', M, C, 8, METAL, sz=.5); box(o, (.052, .012, .016), 'gold', M, C+M @ np.array([0, L*.87, 0]), METAL)
def shield(o, p, s):
    C, nrm, up = s['shield']; M = basis(up, nrm); C = np.asarray(C)+0.; m, n = 9, 9; bow = lambda x, y: .040*(1-(2*x/SW)**2)+.010*(1-(2*y/SH)**2)-.03; us, vs = np.linspace(-.5, .5, n), np.linspace(.5, -.5, m); surf = lambda off, k=1.: np.array([[[u*SW*k, v*SH*k, bow(u*SW, v*SH)+off] for u in us] for v in vs])
    F, B = surf(.006), surf(-.006); sheet(o, F @ M.T+C, 'shield', flip=False); sheet(o, B @ M.T+C, 'shieldback', flip=True)
    # rolled leather rim, square in section
    loop = [(u, .5) for u in us]+[(.5, v) for v in vs[1:]]+[(u, -.5) for u in us[::-1][1:]]+[(-.5, v) for v in vs[::-1][1:]]; L = np.array(loop); c = np.stack([L[:, 0]*SW, L[:, 1]*SH, np.array([bow(u*SW, v*SH) for u, v in loop])], 1); w = np.sign(L)*(abs(L) > .4999); out = np.c_[w, np.zeros(len(L))]*1.; rings = np.array([c-out*.012+Z*.0055, c-out*.006+Z*.011, c+out*.004+Z*.009, c+out*.006, c+out*.004-Z*.009, c-out*.006-Z*.011, c-out*.012-Z*.0055]); sheet(o, rings @ M.T+C, 'rim', flip=True)
    # gilded boss, dished, with its own chased face
    r = np.array([.0001, .016, .030, .042, .050, .054]); h = np.array([.034, .0325, .027, .017, .008, .004]); a = np.linspace(0, TAU, 21); P = np.array([[[q*np.sin(t), q*np.cos(t), z+.016] for t in a] for q, z in zip(r, h)]); uv = np.array([[(.5+.47*q/.054*np.sin(t), .5-.47*q/.054*np.cos(t)) for t in a] for q in r]).reshape(-1, 2); o.add(P @ M.T+C, gridfaces(6, 21, True), uvrect('boss', uv[:, 0], uv[:, 1]), METAL)
    # handgrip and forearm strap on the back
    gy, gx = s.get('gy', 0), s.get('gx', .075); G = np.array([-gx, gy, bow(gx, gy)-.034]) if s.get('hold') else np.array([0, 0, bow(0, 0)-.034]); lathe(o, [(.007, -.05), (.0075, 0), (.007, .05)], 'strap', M, C+M @ G, 6, 0.)
    for e in (-1, 1): box(o, (.012, .012, .034), 'rim', M, C+M @ (G+np.array([0, e*.05, .017])), 0., (0, 0, .02, 1))
def spear(o, p, s):
    G, d = s['grip'], norm(s['dir']); M = basis(d, X if abs(d[0]) < .9 else Z); C = G-d*s['slide']; L = SPEAR-.02
    lathe(o, [(.0001, -.021), (.013, -.017), (.0195, -.004), (.0195, .006), (.013, .017), (.0085, .021), (.0105, .027), (.0085, .033)], 'gold', M, C, 12)    # the golden counterweight
    lathe(o, [(.0082, .03), (.0082, L*.3), (.0080, L*.6), (.0072, L*.86)], 'wood', M, C, 8, 0., vs=[0, .33, .66, 1])
    x, y, w, h = RECT['wood']; q = np.repeat([0, .33, .66, 1], 9); o.T[-1] = uvrect('wood', q, np.tile(np.linspace(0, 1, 9), 4))
    for y in (.09, .22, L*.62, L*.82): lathe(o, [(.0085, y-.011), (.0102, y-.008), (.0102, y+.008), (.0085, y+.011)], 'gold', M, C, 8)
    lathe(o, [(.0105, L*.845), (.0115, L*.86), (.0085, L*.895)], 'gold', M, C, 8); b = L*.885; e = [(0.0, .006), (.022, .021), (.045, .0265), (.075, .021), (.105, .011), (.130, .0004)]
    P = np.array([[[-w_, b+y_, 0], [0, b+y_, .0062*(1-y_/.14)+.001], [w_, b+y_, 0], [0, b+y_, -.0062*(1-y_/.14)-.001], [-w_, b+y_, 0]] for y_, w_ in e])
    for k in range(4): sheet(o, P[:, k:k+2] @ M.T+C, 'steel', tag=METAL, flip=True)

# ---------- poses ----------
def orient_hand(r, S, knuckles, across):
    f0 = r.at(S+'HandMiddle1')-r.at(S+'Hand'); a0 = r.at(S+'HandIndex1')-r.at(S+'HandPinky1'); A = basis(f0, a0); B = basis(knuckles, across); r.turn(S+'Hand', B @ A.T)
def fist(r, S, k=1.):
    f = norm(r.at(S+'HandMiddle1')-r.at(S+'Hand')); a = norm(r.at(S+'HandIndex1')-r.at(S+'HandPinky1')); pal = np.cross(f, a)*(1 if S == 'Left' else -1); ax = np.cross(f, pal)
    for n in ('Index', 'Middle', 'Ring', 'Pinky'):
        for j, g in ((1, 52), (2, 62), (3, 48)): r.turn(f'{S}Hand{n}{j}', axis_mat(ax, np.radians(g)*k))
    for j, g in ((1, 18), (2, 26), (3, 22)): r.turn(f'{S}HandThumb{j}', axis_mat(norm(ax*.6-a*(1 if S == 'Left' else 1)*.5), np.radians(g)*k))
def hold(r, S, G, knuckles, across, pole, k=1.):  # close a fist round a bar through G lying along `across`
    f, a = norm(np.asarray(knuckles, float)-norm(across)*(np.asarray(knuckles, float) @ norm(across))), norm(across); pal = np.cross(f, a)*(1 if S == 'Left' else -1); l = np.linalg.norm(r.at(S+'HandMiddle1')-r.at(S+'Hand')); W = G-f*(l*.98)-pal*.0175; gap = r.reach(S, W, pole); orient_hand(r, S, f, a); fist(r, S, k); return gap
def legs(r, hip, L, R, yawL=0., yawR=0., turn=0.):  # feet planted at ankle points, hips moved
    h = r.id['Hips']; r.T[h] = r.T[h]+np.linalg.solve(r.M[r.parent[h]][:3, :3], np.asarray(hip, float)/r.k); r.update(); feet = {S: r.rot(S+'Foot') for S in ('Left', 'Right')}; toe = {S: r.rot(S+'ToeBase') for S in feet}
    if turn: r.turn('Hips', axis_mat(Y, turn))
    for S, A, yw in (('Left', L, yawL), ('Right', R, yawR)):
        H = r.at(S+'UpLeg'); a = np.linalg.norm(r.at(S+'Leg')-H); b = np.linalg.norm(r.at(S+'Foot')-r.at(S+'Leg')); to = np.asarray(A)-H; D = min(np.linalg.norm(to), a+b-1e-4); u = norm(to); ca = (a*a+D*D-b*b)/(2*a*D); pole = axis_mat(Y, yw) @ Z; q = norm(pole-u*(pole @ u))
        r.aim(S+'UpLeg', S+'Leg', u*ca+q*np.sqrt(max(0, 1-ca*ca))); r.aim(S+'Leg', S+'Foot', H+u*D-r.at(S+'Leg')); W = axis_mat(Y, yw) @ feet[S]; r.turn(S+'Foot', W @ r.rot(S+'Foot').T)
def frames(r):
    out = {}; GAPS = {}
    def done(name, G, d, slide, sh, hold=True, **k): p = Pose(r); out[name] = (p, dict(grip=np.asarray(G)+Y*p.dy, dir=np.asarray(d, float), slide=slide, shield=(np.asarray(sh[0])+Y*p.dy, norm(sh[1]), norm(sh[2])), hold=hold, **k))
    # at ease: spear planted, shield grounded at the left knee, hand on its rim
    r.rest(); r.turn('Hips', axis_mat(Y, 0.)); foot = -Pose(r).dy; G = np.array([-.205, foot+GRIP+.02, .105]); g1 = hold(r, 'Right', G, [.35, -.15, 1], Y, [-.6, -1, -.25]); C = np.array([.150, foot+SH/2+.006, .185]); n = np.array([.18, .06, 1]); M = basis(np.array([0, 1, -.04]), n); T = C+M @ np.array([.0, SH/2+.004, .008]); g2 = hold(r, 'Left', T+M @ np.array([.02, 0, 0]), [-.05, -.45, 1], -M[:, 0], [.9, -.6, -.4], .75); GAPS['idle'] = (g1, g2); done('idle', G, [0, 1, .0], GRIP, (C, n, M[:, 1]), False)
    # on the march: spear sloped, shield carried at the left side
    T = r.acc(r.g['animations'][[a['name'] for a in r.g['animations']].index('Walking')]['samplers'][0]['input']).max(); base = None
    for i in range(8):
        r.play('Walking', T*i/8); foot = -Pose(r).dy; c = r.at('Spine2'); base = c if base is None else base; b = c-base; sw = np.sin(TAU*i/8); G = np.array([-.185, .585, .125])+b*np.array([1, 1, .6])+np.array([0, 0, .012*sw]); g1 = hold(r, 'Right', G, [.3, -.1, 1], [-.02, 1, .16], [-.7, -1, -.4]); n = np.array([.97, .02, .26]); up = np.array([0.02, 1, .05+.02*sw]); M = basis(up, n); C = np.array([.228, .500, .070])+b*np.array([1, 1, .6])-Z*.012*sw; H = C+M @ np.array([-.045, .055, bowz(.045)+.010*(-(2*.055/SH)**2)-.034]); g2 = hold(r, 'Left', H, -M[:, 0], M[:, 1], [.5, -1, -.5]); GAPS[f'walk{i}'] = (g1, g2); done(f'walk{i}', G, [-.02, 1, .16], .54, (C, n, up), gy=.055, gx=.045)
    # over the shield: frame 0 is the blow landing, then recover, guard, wind back
    A = [  # lean, twist, hip z, hip y, fist, aim, shield centre
        (.30, .22, .050, -.040, (-.088, .818, .270), (.0, -.13, 1), (.098, .490, .242)), (.25, .18, .040, -.036, (-.096, .824, .222), (.0, -.12, 1), (.096, .490, .236)), (.10, .02, .010, -.028, (-.126, .840, .075), (.03, -.08, 1), (.090, .495, .220)),
        (.03, -.16, -.010, -.024, (-.150, .848, -.030), (.07, -.06, 1), (.084, .500, .212)), (-.02, -.34, -.030, -.026, (-.180, .850, -.110), (.09, -.05, 1), (.082, .500, .206)), (.05, -.28, -.012, -.032, (-.168, .850, -.075), (.08, -.07, 1), (.088, .496, .216))]
    def stance(lean, tw, hz, hy): r.rest(); a0, b0 = r.at('LeftFoot'), r.at('RightFoot'); legs(r, [0, hy, hz], [a0[0]-.02, a0[1], .118], [b0[0]+.012, b0[1]+.004, -.128], .06, -.50, -.10); [r.turn(n, axis_mat(X, lean*q)) for n, q in (('Spine', .55), ('Spine1', .45))]; r.turn('Spine1', axis_mat(Y, tw)); r.turn('Head', axis_mat(Y, -tw*.8+.06) @ axis_mat(X, -lean*.55))
    def fight(name, a, up=(0, 1, -.06), n=(.16, .02, 1), gy=.13):
        lean, tw, hz, hy, G, d, C = a; stance(lean, tw, hz, hy); G, C, d = np.array(G), np.array(C), norm(d); g1 = hold(r, 'Right', G, [.25, 1, -.35], -d, [-1, .1, -.45]); M = basis(np.array(up, float), np.array(n, float)); H = C+M @ np.array([-.075, gy, bowz(.075)+.010*(-(2*gy/SH)**2)-.034]); g2 = hold(r, 'Left', H, -M[:, 0], M[:, 1], [.8, -1, -.35]); GAPS[name] = (g1, g2); done(name, G, d, .52, (C, np.array(n, float), M[:, 1]), gy=gy)
    for i, a in enumerate(A): fight(f'attack{i}', a)
    # shield wall: knees bent, shield grounded edge to edge, spear levelled over the rim
    fight('guard0', (.16, -.05, .0, -.062, (-.118, .795, .075), (.05, -.05, 1), (.062, .014+SH/2, .238)), n=(.05, .10, 1), up=(0, 1, -.10), gy=.20)
    return out, GAPS
def bowz(x): return .040*(1-(2*x/SW)**2)+.010-.03

# ---------- export ----------
def charts(r):  # (name, faces, uv, group): lay the borrowed triangles flat in the new atlas, and copy their paint across
    global CHARTS; V, CHARTS, jobs = r.V0, [], []; N = np.cross(V[r.F[:, 1]]-V[r.F[:, 0]], V[r.F[:, 2]]-V[r.F[:, 0]])
    def lay(f, key, rect, u0, u1, v0, v1, ax, grp):
        q = V[f.ravel()] @ np.array(ax).T; lo, hi = q.min(0), q.max(0); k = min((u1-u0)*RECT[rect][2]/(hi-lo)[0], (v1-v0)*RECT[rect][3]/(hi-lo)[1]); u = u0+(q[:, 0]-lo[0])*k/RECT[rect][2]; v = v0+(hi[1]-q[:, 1])*k/RECT[rect][3]; uv = uvrect(rect, u, v, 3); _, i, inv = np.unique(np.c_[f.ravel(), np.round(uv*SIZE*8)], axis=0, return_index=True, return_inverse=True); CHARTS.append((key, f.ravel()[i], (uv[i], inv.reshape(-1, 3)), grp)); jobs.append((key, uv.reshape(-1, 3, 2), r.UV[f]))
    def nrm(f): return norm_rows(np.cross(V[f[:, 1]]-V[f[:, 0]], V[f[:, 2]]-V[f[:, 0]]))
    f = SRC['face'][0]; f = f[nrm(f)[:, 2] > -.4]; lay(f, 'face', 'face', 0, 1, 0, 1, [X, Y], 0)
    for i, S in enumerate(('Left', 'Right')):
        f = SRC['hand'+S][0]; s = nrm(f)[:, 0] > 0; [lay(f[s == b], 'hand', 'hands', .25*(2*i+b)+.005, .25*(2*i+b)+.245, 0, 1, [Z*(-1 if b else 1), Y], 1+i) for b in (0, 1)]
    f = SRC['boots'][0]; L = V[f].mean(1)[:, 0] > 0; m = nrm(f)
    for i in (0, 1):
        g = f[L == bool(i)]; k = m[L == bool(i)]; s = np.where(abs(k[:, 1]) > .75, 2, (k[:, 0] > 0)*1); [lay(g[s == b], 'boots', 'boots', *([.005+.25*(2*i+b), .24+.25*(2*i+b), 0, .68] if b < 2 else [.02+.5*i, .48+.5*i, .69, 1]), [Z*(-1 if b else 1), Y] if b < 2 else [Z, X], 3+i) for b in (0, 1, 2) if (s == b).any()]
    def extra(A):
        src = SRC['img']; mask = np.zeros((SIZE, SIZE), bool)
        for key, uv, old in jobs:
            for a, b in zip(uv*SIZE, old*2048):
                x0, y0 = np.floor(a.min(0)-1.5).astype(int); x1, y1 = np.ceil(a.max(0)+1.5).astype(int); gx, gy = np.meshgrid(np.arange(x0, x1+1), np.arange(y0, y1+1)); d = (a[1, 1]-a[2, 1])*(a[0, 0]-a[2, 0])+(a[2, 0]-a[1, 0])*(a[0, 1]-a[2, 1])
                if abs(d) < 1e-9: continue
                px, py = gx+.5, gy+.5; u = ((a[1, 1]-a[2, 1])*(px-a[2, 0])+(a[2, 0]-a[1, 0])*(py-a[2, 1]))/d; v = ((a[2, 1]-a[0, 1])*(px-a[2, 0])+(a[0, 0]-a[2, 0])*(py-a[2, 1]))/d; w = 1-u-v; e = 1.2*(abs(a[1]-a[0]).max()+abs(a[2]-a[0]).max())/abs(d)*1.0; ins = (np.minimum(np.minimum(u, v), w) >= 0) ; soft = (np.minimum(np.minimum(u, v), w) >= -e) & ~mask[gy, gx]; q = ins | soft
                uu, vv = np.clip(u, 0, 1), np.clip(v, 0, 1); ww = np.clip(1-uu-vv, 0, 1); t = uu+vv+ww; sx = ((uu*b[0, 0]+vv*b[1, 0]+ww*b[2, 0])/t).astype(np.float32); sy = ((uu*b[0, 1]+vv*b[1, 1]+ww*b[2, 1])/t).astype(np.float32); c = cv2.remap(src.astype(np.float32), sx, sy, cv2.INTER_LINEAR)
                if key == 'boots': l = c.mean(2, keepdims=True); c = np.clip(l*np.array([2.35, 1.50, .86]), 0, 1)       # dark leather boots turn saffron-tan
                A[gy[q], gx[q]] = c[q]; mask[gy[ins], gx[ins]] = True
        x, y, w, h = RECT['face']; q = V[SRC['face'][0].ravel()]; f = CHARTS[0]; b = A[y:y+h, x:x+w]; xs = np.interp(np.arange(w)+x, *(lambda i: (f[2][0][i, 0]*SIZE, V[f[1][i], 0]))(np.argsort(f[2][0][:, 0]))); ys = np.interp(np.arange(h)+y, *(lambda i: (f[2][0][i, 1]*SIZE, V[f[1][i], 1]))(np.argsort(f[2][0][:, 1])))
        m = step(.0125, .0085, abs(xs))[None]*(step(.845, .855, ys)*step(.905, .897, ys))[:, None]; b[:] = b*(1-m[..., None])+np.array([.62, .43, .34])*(1-.22*step(.004, .010, abs(xs))[None, :, None])*m[..., None]
    return extra
def norm_rows(a): return a/(np.linalg.norm(a, axis=1)[:, None]+1e-12)
def normals(V, F, G, V0):  # smooth inside a part (seam copies share), hard between parts
    key = np.c_[np.round(V0*2e4).astype(np.int64), G]; _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); n = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); acc = np.zeros((inv.max()+1, 3)); 
    for k in range(3): np.add.at(acc, inv[F[:, k]], n)
    return norm_rows(acc[inv])
def write(path, names, Vs, Ns, F, uv, tag, png):
    buf = bytearray(); views, accs = [], []
    def put(a, comp, typ, target=None, mm=False):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, **({'target': target} if target else {})}); buf.extend(a.tobytes()); accs.append({'bufferView': len(views)-1, 'componentType': comp, 'count': len(a), 'type': typ, **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})}); return len(accs)-1
    I = put(F.astype(np.uint16 if uv.shape[0] < 65536 else np.uint32).reshape(-1), 5123, 'SCALAR', 34963); U = put(uv.astype(np.float32), 5126, 'VEC2', 34962); w = np.zeros((len(uv), 4), np.float32); w[:, 3] = tag; W = put(w, 5126, 'VEC4', 34962); nodes, meshes = [], []
    for k, n in enumerate(names):
        P = put(Vs[k].astype(np.float32), 5126, 'VEC3', 34962, True); N = put(Ns[k].astype(np.float32), 5126, 'VEC3', 34962); meshes.append({'name': n, 'primitives': [{'attributes': {'POSITION': P, 'NORMAL': N, 'TEXCOORD_0': U, '_WCOL': W}, 'indices': I, 'material': 0}]}); nodes.append({'name': n, 'mesh': k})
    while len(buf) % 4: buf.append(0)
    views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(png)}); buf.extend(png)
    while len(buf) % 4: buf.append(0)
    g = {'asset': {'version': '2.0', 'generator': 'tools/immortal/build.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}], 'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .8}, 'doubleSided': False}], 'textures': [{'source': 0}], 'images': [{'bufferView': len(views)-1, 'mimeType': 'image/png'}]}
    j = json.dumps(g).encode(); j += b' '*(-len(j) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546c67, 2, 28+len(j)+len(buf))+struct.pack('<II', len(j), 0x4e4f534a)+j+struct.pack('<II', len(buf), 0x4e4942)+bytes(buf))

def main(src, out, png=None):
    r = Rig(src); pick(r, png or src.replace('.glb', '.png')); extra = charts(r); r.rest(); Pose.REST = r.M.copy(); fr, gaps = frames(r); res = {}
    for n, (p, s) in fr.items(): res[n] = build(p, s)
    for n, (p, s) in fr.items():  # nothing may touch: shaft against head, quiver mouth, shield
        G, d = s['grip'], norm(s['dir']); C, nn, up = s['shield']; M = basis(up, nn); q = np.linspace(-s['slide'], SPEAR-s['slide'], 200); L = G+q[:, None]*d; h = p.lbs(np.array([[0, .86, .008], [0, .92, .008], [0, 1., .008]]), {'Head': 1.}); hd = min(np.hypot(*(L-c)[:, [0, 2]].T)[abs(L[:, 1]-c[1]) < .05].min(initial=9) for c in h); w = (L-C) @ M; ins = (abs(w[:, 0]) < SW/2+.02) & (abs(w[:, 1]) < SH/2+.015); sd = abs(w[ins, 2]).min(initial=9); Q = p.lbs(np.array([[-.024, .768, -.15], [-.052, .840, -.153]]), {'Spine2': 1.}); qd = min(np.linalg.norm(L-c, axis=1).min() for c in Q); B = np.concatenate([sk_.at(t_, np.linspace(0, TAU, 60), .016) for sk_ in [Skirt(p)] for t_ in np.linspace(.2, 1, 9)]); wb = (B-C) @ M; i_ = (abs(wb[:, 0]) < SW/2) & (abs(wb[:, 1]) < SH/2); rb = (.040*(1-(2*wb[i_, 0]/SW)**2)+.010*(1-(2*wb[i_, 1]/SH)**2)-.03-.006-wb[i_, 2]).min(initial=9); print(f'  {n}: robe behind shield {rb:.3f} (> 0)  shaft to head axis {hd:.3f} (needs .075)  shield {sd:.3f} (.03)  quiver {qd:.3f} (.045)')
    print('reach shortfall (hand to grip, thousandths of his height):', {k: tuple(round(max(0, x)*1000, 1) for x in v) for k, v in gaps.items()})
    o0 = res['idle']; F, uv, tag, G = np.concatenate(o0.F), np.concatenate(o0.T), np.concatenate(o0.A), np.concatenate(o0.G); V0 = np.concatenate(o0.V); names = list(res)
    for n, o in res.items(): assert np.array_equal(np.concatenate(o.F), F) and np.allclose(np.concatenate(o.T), uv), n
    Vs = [np.concatenate(res[n].V) for n in names]; Ns = [normals(v, F, G, V0) for v in Vs]; img = atlas(extra=extra); Image.fromarray(img).save(out.replace('.glb', '.png')); write(out, names, Vs, Ns, F, uv, tag, open(out.replace('.glb', '.png'), 'rb').read()); print(len(V0), 'vertices', len(F), 'triangles', len(names), 'frames', names)
if __name__ == '__main__': main(*sys.argv[1:])
