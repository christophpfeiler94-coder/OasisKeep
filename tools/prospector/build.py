"""The Dune Prospector in the game: python3 build.py <halberdier-plain.glb> <out.glb>

The man is a Tripo H3.5 model (source/man.glb) made from one Nano Banana 3 picture, standing with his arms out. Every vertex learns
what it hangs on (bones, the hull of cloth round the legs, or the leather case on his back) and follows the poses below, as in
tools/crossbowman/tripo.py. His proportions are not quite the skeleton's: his arms are drawn onto it joint by joint. Fists and
shovel are code, because a grip has to be exact.
work0-7 is one spadeful: 0 the blade is set down, 1 his foot is on it, 2 driven in, 3 the shaft is levered down, 4-5 up with the
sand, 6 thrown aside, 7 back. src/spadework.js has the pace of it and the place of the blade.
"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); import importlib.util
_s = importlib.util.spec_from_file_location('xman', os.path.join(HERE, '..', 'crossbowman', 'tripo.py')); XM = importlib.util.module_from_spec(_s); _s.loader.exec_module(XM)
from build import *      # tools/immortal/build.py: rig, cloth, poses, file
import build as B
from paint import wood, metal
TALL, HEM = .97, .150
# his joints as Tripo made them (left side): shoulder, elbow, wrist; the leather case from its mouth to its foot
ARM = np.array([[.125, .775, .0], [.187, .660, .022], [.262, .550, .085]])*TALL
CASE = np.array([[.127, .853, -.066], [-.127, .538, -.114]])*TALL
LONG, BLADE = .76, .165                                          # the shovel from its end to its tip, and its blade

class Man(XM.Man):
    def __init__(s, r):
        P, s.UV, F, s.img = XM.load(os.path.join(HERE, 'source', 'man.glb')); V = np.stack([-P[:, 2], P[:, 1]-P[:, 1].min(), P[:, 0]], 1)*TALL/np.ptp(P[:, 1])
        r.rest()
        for S, g in (('Left', 1), ('Right', -1)):
            q = ARM*[g, 1, 1]; r.aim(S+'Arm', S+'ForeArm', norm(q[1]-q[0])); r.aim(S+'ForeArm', S+'Hand', norm(q[2]-q[1])); orient_hand(r, S, norm(q[2]-q[1]), Z)
        a, b = r.at('LeftFoot')*1, r.at('RightFoot')*1; legs(r, [0, -.003, 0], [a[0]+.004, a[1], a[2]], [b[0]-.004, b[1], b[2]], .10, -.10); s.p = p = Pose(r); s.A = {n: p.M[i].copy() for n, i in r.id.items()}
        names = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Head']+[S+q for S in ('Left', 'Right') for q in ('Arm', 'ForeArm', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]+['skirt']; ix = {n: i for i, n in enumerate(names)}; W = np.zeros((len(V), len(names))); y = V[:, 1]; keep = np.ones(len(V), bool)
        d = CASE[1]-CASE[0]; t = np.clip((V-CASE[0]) @ d/(d @ d), 0, 1); ax = CASE[0]+t[:, None]*d; case = (np.linalg.norm(V-ax, axis=1) < .046) & (V[:, 2] < ax[:, 2]+.026)
        sk = step(.560, .525, y); leg = step(.318, .306, y); s.sk = Skirt(p, HEM)
        for n, w in spinew(y).items(): W[:, ix[n]] = w*(1-sk)
        W[:, ix['skirt']] = sk*(1-leg); hd = step(.785, .845, y); W[:, ix['Head']] = hd; W[:, [ix[n] for n, _ in SPINE]] *= (1-hd)[:, None]
        for S, g in (('Left', 1), ('Right', -1)):
            side = V[:, 0]*g > 0; ank = step(.085, .055, y); toe = step(.045, .075, V[:, 2])*ank; kn = step(.305, .255, y)
            for n, w in (('UpLeg', 1-kn), ('Leg', kn-ank), ('Foot', ank-toe), ('ToeBase', toe)): W[:, ix[S+n]] = leg*side*w
            J = ARM*[g, 1, 1]; R = np.array([p.J[S+q] for q in ('Arm', 'ForeArm', 'Hand')]); xb = np.interp(y/TALL, [.40, .56, .62, .68, .74, .80, .83], [.190, .190, .150, .122, .108, .100, .095])*TALL
            arm = step(xb-.012, xb+.018, V[:, 0]*g)*step(.835, .790, y)*((y > .40) & ~case); u0, u1 = norm(J[1]-J[0]), norm(J[2]-J[1]); L0, L1 = np.linalg.norm(J[1]-J[0]), np.linalg.norm(J[2]-J[1])
            t0, t1 = (V-J[0]) @ u0, (V-J[1]) @ u1; low = step(-.02, .02, t1); t = np.where(t1 > 0, L0+t1, np.minimum(t0, L0)); el = step(L0-.028, L0+.028, t)
            W *= (1-arm)[:, None]; W[:, ix[S+'Arm']] += arm*(1-el); W[:, ix[S+'ForeArm']] += arm*el
            keep &= ~((arm > .5) & (t > L0+L1+.004))                                                       # his open hands make way for fists
            shift = np.stack([np.interp(t, [0, L0, L0+L1], (R-J)[:, i]) for i in range(3)], 1); V = V+arm[:, None]*shift
        W[case] = 0; W[case, ix['Spine1']] = 1; F = F[keep[F].all(1)]; used = np.unique(F); mp = np.full(len(V), -1); mp[used] = np.arange(len(used)); s.F = mp[F]; s.V, s.UV, W, case = V[used], s.UV[used], W[used], case[used]
        inv = XM.weld(s.V); hard = W.copy(); s.W = XM.diffuse(W, s.F, inv, 6); s.W[case] = hard[case]; s.names, s.ix, s.inv = names, ix, inv
        K = s.sk; ph0 = np.zeros(len(s.V)); t = np.clip((K.y0-s.V[:, 1])/(K.y0-K.hem), 0, 1.02)   # where each point sits on the hull of cloth
        for _ in range(3): i = np.minimum((np.clip(t, 0, 1)*24).astype(int), 23); f = np.clip(t, 0, 1)*24-i; C = K.C[i]*(1-f)[:, None]+K.C[i+1]*f[:, None]; d = s.V[:, [0, 2]]-C; th = np.arctan2(d[:, 0], d[:, 1])-K.yaw; base = K.at(t, th, 0., 0.); t = np.clip(t+(base[:, 1]-s.V[:, 1])/(K.y0-K.hem), 0, 1.02)
        s.t, s.th = t, th; base = K.at(t, th, 0., 0.); s.off = np.hypot(*(s.V[:, [0, 2]]-C).T)-np.hypot(*(base[:, [0, 2]]-C).T); s.dy = s.V[:, 1]-base[:, 1]
        e = np.sort(np.r_[inv[s.F][:, [0, 1]], inv[s.F][:, [1, 2]], inv[s.F][:, [2, 0]]], 1); u, n = np.unique(e, axis=0, return_counts=True); s.rim = {}   # the open ends of his forearms
        for S in ('Left', 'Right'): H = p.J[S+'Hand']; q = np.unique(u[n == 1]); at = np.array([np.flatnonzero(inv == k)[0] for k in q]); s.rim[S] = at[np.linalg.norm(s.V[at]-H, axis=1) < .06]
        a = np.concatenate([s.rim['Left'], s.rim['Right']]); c = s.UV[a]*len(s.img); s.skin = np.median(s.img[np.clip(c[:, 1].astype(int), 0, len(s.img)-1), np.clip(c[:, 0].astype(int), 0, len(s.img)-1)], 0)
        print('man', len(s.V), 'vertices', len(s.F), 'triangles; case', case.sum(), 'rims', {k: len(v) for k, v in s.rim.items()}, 'skin', s.skin)
    def pose(s, p):
        k = Skirt(p, HEM); out = 0
        for n, i in s.ix.items(): out = out+(k.at(s.t, s.th, s.off, 0.)+Y*s.dy[:, None] if n == 'skirt' else s.bone(p, n, s.V))*s.W[:, i:i+1]
        return out

def shovel(o, P, d, face):  # from its end at P along d; face: the hollow side of the blade
    d = norm(d); f = norm(np.asarray(face, float)-d*(np.asarray(face, float) @ d)); M = basis(d, f); r = .0105; l = LONG-BLADE
    XM.code(o, lambda o: lathe(o, [(.0001, 0), (.0115, .002), (.0120, .012), (r, .03), (r, l*.5), (r*.95, l+.02)], 'wood', M, P, 9, 0., us=(0, 1)))
    XM.code(o, lambda o: lathe(o, [(.0125, l-.052), (.0135, l-.048), (.0145, l+.004), (.0001, l+.022)], 'steel', M, P, 9))
    w = np.linspace(-1, 1, 7); rows = [(0., .72, .010), (.06, .98, .013), (.35, 1., .015), (.62, .90, .013), (.82, .62, .009), (1., .06, .002)]
    g = np.array([[[x*k*.056, l-.004+q*BLADE, .012-c*2.2*(1-(x*k)**2)+.012*(1-q)*0] for x in w] for q, k, c in rows]) @ M.T+P
    for flip, lift in ((True, .0016), (False, -.0016)): XM.code(o, lambda o: sheet(o, g+f*lift, 'steel', tag=METAL, flip=flip))

def build(p, s, man):
    o = Out(); o.add(man.pose(p), man.F, man.UV*np.array([2048/XM.AW_, 1]), 0., 3000); V = o.V[0]
    for S, at in man.rim.items():
        q = V[at]; h, w = p.J[S+'HandMiddle1'], p.J[S+'Hand']; d = norm(w-p.J[S+'ForeArm']); a = norm(np.cross(d, Y+.2*X)); m = .5*np.linalg.norm(q-q.mean(0), axis=1).mean()+.009
        XM.code(o, lambda o: sheet(o, tube([w-d*.022, w, lerp(w, h, .38)], [m*.95, m, .0190], 9, a), 'hands', u=np.full(10, XM.SKIN[0]), v=np.full(3, XM.SKIN[1]), flip=True))
    for name, f, uv, grp in B.CHARTS:
        if name == 'hand': XM.code(o, lambda o: o.add(p.V[f], uv[1], uv[0], 0., 1000+grp))
    shovel(o, *s); return o

def atlas(man, extra):
    A = np.zeros((XM.AH, XM.AW_, 3), np.uint8); im = man.img; im = im if len(im) == 2048 else cv2.resize(im, (2048, 2048), interpolation=cv2.INTER_AREA)
    r_, g_, b_ = np.moveaxis(im.astype(float), 2, 0); m = step(4, 14, b_-r_)*step(-6, 0, b_-g_); b2 = b_*(1+.18*m)+4*m      # the waistcoat blue enough all over that a rival's turns red all over (render-assets.js)
    A[:, :2048] = np.clip(np.stack([lerp(r_, np.minimum(r_, b2-26), m), lerp(g_, np.minimum(g_, b2-13), m), b2], 2), 0, 255); A[:, 2048:] = (60, 40, 28); c = XM.XB.CP.atlas(extra)
    for k, (x, y) in XM.CELL.items():
        a, b, w, h = B.RECT[k]; q = c[b:b+h, a:a+w].astype(float)
        if k == 'hands': m = q.sum(2) > 200; q = q*(man.skin/q[m].mean(0))
        if k == 'wood': q = wood(h, w, np.array([150, 104, 62])/255, 23)*255
        if k == 'steel': q = metal(h, w, np.array([128, 124, 118])/255, 29)*255
        A[1024+y:1024+y+h, 2048+x:2048+x+w] = np.clip(q, 0, 255)
    return A

# ---------- poses ----------
def frames(r):
    out, gaps = {}, {}
    lean = lambda a, tw=0., hd=0.: [r.turn(n, axis_mat(Y, tw*q) @ axis_mat(X, a*q)) for n, q in (('Spine', .4), ('Spine1', .35), ('Spine2', .25))]+[r.turn('Neck', axis_mat(Y, -tw*.4) @ axis_mat(X, -a*.3+hd)), r.turn('Head', axis_mat(Y, -tw*.4) @ axis_mat(X, -a*.25))]
    def done(name, P, tip, face, right, left, rk=None, lk=None, rp=(-1, -.5, -.6), lp=(1, -.5, -.5)):   # right, left: how far down the shaft he holds it, None: that hand is empty
        P = np.array(P, float); d = norm(np.array(tip, float)-P); g = []
        for S, at, kn, pole in (('Right', right, rk, rp), ('Left', left, lk, lp)):
            if at is None: continue
            if S == 'Left' and right < .2:                                     # as far down as his arm goes
                while at > .13 and np.linalg.norm(P+d*at*LONG-r.at('LeftArm')) > .225: at -= .01
            G = P+d*at*LONG; g.append(hold(r, S, G, G-r.at(S+'Arm') if kn is None else kn, d if S == 'Left' else -d if name.startswith('work') and right < .2 else d, pole, .95))
        p = Pose(r); out[name] = (p, (P+Y*p.dy, d, face)); gaps[name] = [round(float(max(0, x))*1000, 1) for x in g]
    def easy(S, sw=0.): g = 1 if S == 'Left' else -1; r.aim(S+'Arm', S+'ForeArm', norm([g*.30, -1, -.04+sw])); r.aim(S+'ForeArm', S+'Hand', norm([g*.10, -1, .28+sw])); orient_hand(r, S, norm([g*.02, -1, .22+sw]), Z); fist(r, S, .55)
    r.rest(); a0, b0 = r.at('LeftFoot')*1, r.at('RightFoot')*1
    # at rest the shovel stands beside him on its tip
    legs(r, [0, -.004, 0], [a0[0]-.004, a0[1], .026], [b0[0]+.004, b0[1]+.001, -.022], .20, -.30); lean(-.01, -.05); easy('Left'); done('idle', (-.205, .80, .105), (-.225, .006, .150), (-.3, 0, 1), .24, None, rk=(-.35, .10, .9), rp=(-1, -.6, -.3))
    # on the march it lies on his right shoulder, the blade behind him
    T = r.acc(r.g['animations'][[a['name'] for a in r.g['animations']].index('Walking')]['samplers'][0]['input']).max()
    for i in range(8):
        r.play('Walking', T*i/8); lean(.05); q = r.at('RightArm'); G = q+np.array([-.012, -.070+.004*np.sin(TAU*i/4), .205]); on = q+np.array([.018, .052, -.010]); d = norm(on-G); P = G-d*.10*LONG
        done(f'walk{i}', P, P+d, (0, 1, .4), .10, None, rk=(.1, .55, .8), rp=(-1, -1, -.2))
    # digging: the end of the shaft, the tip (LONG apart), how far he bends, turns, sinks and leans back, how far down his left hand
    # is, his left ankle, the hollow side of the blade
    a1, on = a0[1], [.030, a0[1]+.012, .232]                                 # his foot on the ground, and on the shoulder of the blade
    D = [((-.060, .715, .135), (.030, -.010, .345), .24, -.04, -.022, .000, .36, [a0[0]+.004, a1, .100], (0, .8, -.5)),
         ((-.055, .665, .140), (.030, -.068, .340), .34, -.06, -.034, .012, .36, on, (0, .8, -.5)),
         ((-.055, .585, .150), (.030, -.148, .335), .58, -.08, -.062, .020, .36, [on[0], on[1]-.074, on[2]], (0, .8, -.5)),
         ((-.095, .480, .075), (.040, -.045, .612), .88, -.12, -.100, -.045, .42, [a0[0]+.004, a1, .105], (0, 1, -.2)),
         ((-.095, .530, .085), (.085, .250, .762), .62, .04, -.060, -.030, .42, [a0[0]+.004, a1, .100], (0, 1, -.2)),
         ((-.085, .570, .120), (.455, .500, .650), .26, .50, -.026, -.012, .42, [a0[0]+.004, a1, .090], (0, 1, -.2)),
         ((-.030, .620, .150), (.660, .680, .420), .12, .84, -.014, .000, .42, [a0[0]+.004, a1, .090], (.75, .35, .2)),
         ((-.080, .670, .150), (.360, .290, .610), .20, .36, -.018, .000, .42, [a0[0]+.004, a1, .092], (.2, .8, -.2))]
    print('blade of work0-7 (left, up, ahead), for src/spadework.js:')
    for i, (P, tip, a, tw, hy, hz, l, foot, face) in enumerate(D):
        r.rest(); legs(r, [-.006, hy, hz-.05*a], foot, [b0[0]-.004, b0[1]+.004, -.090], .10, -.55, tw*.3); lean(a, tw*.7, .05); done(f'work{i}', P, tip, face, .055, l)
        q = out[f'work{i}'][1]; m = q[0]+q[1]*(LONG-BLADE*.5); print('  ', [round(float(x), 3) for x in m], [round(float(x), 3) for x in q[1]])
    return out, gaps

def main(src, out):
    r = Rig(src); pick(r, src.replace('.glb', '.png')); V = r.V0; SRC['face'] = (r.F[((V[:, 1] > .800) & (V[:, 1] < .905) & (abs(V[:, 0]) < .0405) & (V[:, 2] > .008))[r.F].all(1)],); extra = charts(r); r.rest(); Pose.REST = r.M.copy()
    man = Man(r); fr, gaps = frames(r); print('arm short of grip (right, left), thousandths of his height:', gaps); names = list(fr); res = {n: build(p, s, man) for n, (p, s) in fr.items()}
    o0 = res['idle']; F, uv, tag, G = (np.concatenate(q) for q in (o0.F, o0.T, o0.A, o0.G)); V0 = np.concatenate(o0.V)
    for n, o in res.items(): assert np.array_equal(np.concatenate(o.F), F) and np.allclose(np.concatenate(o.T), uv), n
    Vs = [np.concatenate(res[n].V) for n in names]; Ns = [normals(v, F, G, V0) for v in Vs]; png = out.replace('.glb', '.png'); (os.environ.get('DRAFT') and os.path.exists(png)) or Image.fromarray(atlas(man, extra)).save(png); write(out, names, Vs, Ns, F, uv, tag, open(png, 'rb').read()); print(len(V0), 'vertices', len(F), 'triangles')
    if os.environ.get('SAVE'): np.savez(os.environ['SAVE'], V=np.array(Vs), F=F, uv=uv, names=names)
if __name__ == '__main__': main(*sys.argv[1:])
