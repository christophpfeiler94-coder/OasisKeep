"""The war drummer, in code: python3 build.py <halberdier-plain.glb> <out.glb>

Same method as tools/immortal/build.py (which this borrows): a posed skeleton, clothes generated round it. The drum hangs on the
body and both mallets are solved from the skins outwards, so a stroke really lands: work0/4 are the right hand's blows, work2/6
the left's, four to the bar (defs.js DRUM.beat).
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'immortal'))
import importlib.util
import build as B
from build import *
spec_ = importlib.util.spec_from_file_location('drumpaint', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'paint.py')); DP = importlib.util.module_from_spec(spec_); spec_.loader.exec_module(DP)
B.RECT = DP.RECT; R0, HALF = .150, .108      # drum radius and half its depth
CENTRE = np.array([0., .545, .262])
def drum_frame(p):  # carried on belly and straps: turns with the waist
    A = p.lbs(np.array([CENTRE, CENTRE+X, CENTRE+Y, CENTRE+Z]), {'Hips': .5, 'Spine': .5}); M = basis(norm(A[2]-A[0]), norm(A[3]-A[0])) ; return A[0], M @ axis_mat(X, -.18)
def build(p, s):
    o = Out(); 
    for name, f, uv, grp in B.CHARTS: o.add(p.V[f], uv[1], uv[0], 0., 1000+grp)
    sk = Skirt(p, .245); n = 48; th = np.linspace(0, TAU, n+1)+np.pi
    for S in ('Left', 'Right'):  # baggy trousers into the boots
        h, k, a = (p.J[S+q] for q in ('UpLeg', 'Leg', 'Foot')); path = np.array([lerp(h, k, q) for q in (.45, .7, .9)]+[lerp(k, a, q) for q in (.1, .3, .42, .5)]); sheet(o, tube(path, [.055, .060, .060, .060, .062, .056, .040], 12, Z+0.), 'trouser', flip=True)
    t = np.array([0, .12, .28, .46, .64, .82, 1.]); P = np.array([sk.at(k, th) for k in t]); sheet(o, P, 'tunic', v=t); sheet(o, np.array([P[-1], sk.at(1., th, -.007), sk.at(.75, th, -.016)]), 'purple', v=[.2, .4, 1])
    # the lord's coat: open below the belt in front
    ys = [.800, .775, .745, .70, .65, .605, .575]; v = np.r_[np.linspace(0, .60, 7)]; P = np.array([body(p, y, th, .008) for y in ys]); sheet(o, P, 'coat', v=v)
    gap = lambda q: .16+.40*q; tt = np.linspace(.0, .74, 6); a_ = np.linspace(0, 1, n+1); Q = np.array([sk.at(k, lerp(gap(k), TAU-gap(k), a_), .012+.004*k) for k in tt]); sheet(o, Q, 'coat', u=a_, v=np.linspace(.62, 1, 6)); sheet(o, Q-(Q-Q.mean(1, keepdims=True))*.012, 'purple', flip=True)
    e = np.array([Q[-1], sk.at(tt[-1], lerp(gap(tt[-1]), TAU-gap(tt[-1]), a_), .006)]); sheet(o, e, 'gold')
    sheet(o, np.array([body(p, .806, th, -.012), body(p, .800, th, .008)]), 'gold')
    yb = .573; P = np.array([body(p, yb+d, th, f) for d, f in ((.034, .010), (.026, .020), (.0, .023), (-.024, .020), (-.034, .012))]); sheet(o, P, 'sash'); P = np.array([body(p, yb+d, th, f) for d, f in ((.013, .021), (.011, .027), (-.011, .027), (-.013, .021))]); sheet(o, P, 'belt', v=[0, .1, .9, 1], tag=METAL)
    for S in ('Left', 'Right'):
        path, K = armpath(p, S); q = np.r_[.12, np.linspace(K[1]+.05, .985, 11)]; rad = np.interp(q, [0, K[1], .5, K[2], .8, .93, 1], [.040, .043, .043, .041, .036, .034, .036]); sag = np.interp(q, [0, .4, K[2], .85, 1], [0, .003, .010, .012, .004])
        tb = tube(path(q), rad, 14, Y+.2*Z, sag); sheet(o, tb, 'sleeve', v=np.linspace(0, 1, len(q)), flip=True); e = tb[-1]; c = e.mean(0); ax = norm(path(np.array([1.]))[0]-path(np.array([.9]))[0]); inn = np.array([e, c+(e-c)*.86-ax*.004, c+(e-c)*.6-ax*.030, c+(e-c)*.01-ax*.034]); sheet(o, inn, 'purple'); sheet(o, inn, 'purple', flip=True)
        q = np.array([.06, .12, K[1]*.8, K[1], lerp(K[1], K[2], .22), lerp(K[1], K[2], .42)]); P = tube(path(q), [.034, .044, .050, .0515, .050, .055], 16, Y+.2*Z); sheet(o, P, 'cap', v=np.linspace(0, 1, 6), flip=True); e = P[-1]; c = e.mean(0); sheet(o, np.array([e, c+(e-c)*.72]), 'dark'); sheet(o, np.array([e, c+(e-c)*.72]), 'dark', flip=True)
    head(o, p); drum(o, p, s)
    return o
def head(o, p):
    H = lambda P: p.lbs(np.asarray(P, float), {'Head': 1.}); n = 48; a = np.linspace(0, TAU, n+1)+np.pi; cy = np.array([.001, 0, .006])
    pr = [(.0475, .889), (.0580, .893), (.0670, .905), (.0705, .920), (.0690, .936), (.0615, .951), (.0480, .963), (.0300, .971), (.0001, .974)]; rows = []
    for k, (r, y) in enumerate(pr): w = r*(1+.035*np.cos(9*(a-np.pi)+k*1.7)); rows.append(np.stack([w*np.sin(a), y+.012*np.cos(a-.2)*(r/.07)+0*a, w*1.10*np.cos(a)], 1)+cy)
    sheet(o, H(np.array(rows)), 'turban', v=1-np.linspace(0, 1, 9), flip=True)
    # jewel and plume over the brow
    M, C = p.rot('Head'), H([[.0, .935, .078]])[0]; F = basis(M @ norm(np.array([0, .25, 1])), M @ Y); lathe(o, [(.0165, -.004), (.0165, .004), (.010, .010), (.0001, .013)], 'gold', F, C, 10)
    for k, (yaw, lean, L) in enumerate(((0., .12, .175), (.42, .30, .135), (-.42, .30, .135))):
        S_ = [];
        for t in np.linspace(0, 1, 8): w = .0165*np.sin(np.pi*min(1, t*.93+.07))**.7*(1 if k == 0 else .85); c = np.array([np.sin(yaw)*L*t*.8, L*t, -(lean*L*t*t*1.6)]); S_.append([c-X*w-Z*.004, c+Z*.002, c+X*w-Z*.004])
        Q = H(np.array(S_)+np.array([0, .938, .074])); sheet(o, Q, 'feather', v=1-np.linspace(0, 1, 8), flip=True); sheet(o, Q, 'feather', v=1-np.linspace(0, 1, 8))
    # scarf round neck and jaw, open at the face
    n = 44; a = np.linspace(0, TAU, n+1)+np.pi; d = abs((a+np.pi) % TAU-np.pi); face = step(.92, .70, d); top = .894-.082*face; bot = np.interp(d, [0, .9, 1.57, 2.4, np.pi], [.758, .768, .786, .772, .764]); rowsv = np.linspace(0, 1, 9); P = []
    for v in rowsv:
        y = lerp(top, bot, v); wd = np.interp(y, [.75, .775, .80, .83, .87, .90], [.098, .088, .070, .058, .0525, .0500]); z = np.cos(a); fz = np.where(z > 0, np.interp(y, [.75, .775, .80, .815, .84, .87, .90], [.100, .094, .086, .082, .066, .058, .056]), np.interp(y, [.75, .78, .82, .87, .9], [.094, .080, .062, .056, .0545])); rip = 1+.03*step(.2, .9, v)*np.cos(9*a+v*7); P.append(np.stack([wd*np.sin(a)*rip, y, fz*z*rip+.004], 1))
    P = np.array(P); w = step(.775, .85, P[..., 1]); Q = p.lbs(P, {'Head': w, 'Spine2': 1-w}); sheet(o, Q, 'scarf', v=rowsv); inn = p.lbs(P*np.array([.95, 1, .95]), {'Head': w, 'Spine2': 1-w}); sheet(o, inn, 'purple', flip=True); sheet(o, np.array([Q[-1], lerp(Q[-1], Q[-1].mean(0), .10)]), 'dark')
def drum(o, p, s):
    C, M = drum_frame(p); T = M @ np.stack([-Y, X, Z], 1)  # lathe axis (+Y) along the man's left
    prf = [(R0*.985, -HALF), (R0*1.02, -HALF+.006), (R0*1.02, -HALF+.016), (R0*1.0, -HALF+.020), (R0*1.045, -.045), (R0*1.055, 0), (R0*1.045, .045), (R0*1.0, HALF-.020), (R0*1.02, HALF-.016), (R0*1.02, HALF-.006), (R0*.985, HALF)]
    lathe(o, prf, 'shell', T, C, 32, 0., vs=(np.array([y for _, y in prf])/HALF+1)/2)
    for sg in (-1, 1):  # the two skins, pulled over the hoop
        a = np.linspace(0, TAU, 33); rr = np.array([.0001, .5, .93, .985])*R0; P = np.array([[[q*np.cos(t), sg*(HALF+.0005), q*np.sin(t)] for t in a] for q in rr]); uv = np.array([[(.5+.49*q/rr[-1]*np.cos(t), .5+.49*q/rr[-1]*np.sin(t)) for t in a] for q in rr]).reshape(-1, 2); o.add(P @ T.T+C, gridfaces(4, 33, sg > 0), uvrect('skin', uv[:, 0], uv[:, 1]))
        # carrying strap: from the hoop over chest and shoulder to the back
        q = [C+M @ np.array([sg*.070, R0*1.03, -.02]), body(p, np.array(.70), np.array(sg*.62), .030)*.55+(C+M @ np.array([sg*.074, R0*1.05, -.05]))*.45, body(p, np.array(.735), np.array(sg*.66), .024), body(p, np.array(.782), np.array(sg*1.0), .022), body(p, np.array(.790), np.array(np.pi-sg*.9), .020), body(p, np.array(.74), np.array(np.pi-sg*.45), .017), body(p, np.array(.66), np.array(np.pi+sg*.35), .016), body(p, np.array(.60), np.array(np.pi+sg*.75), .018)]
        q = np.array(q); m = len(q); f = np.linspace(0, m-1, 25); q = np.stack([np.interp(f, range(m), q[:, i]) for i in range(3)], 1); q[1:-1] = (q[:-2]+2*q[1:-1]+q[2:])/4; T_ = np.gradient(q, axis=0); out = q-np.array([0, 0, 0])-lerp(p.J['Spine1'], p.J['Neck'], .3); W = np.cross(T_, out); W /= np.linalg.norm(W, axis=1)[:, None]; Nn = np.cross(W, T_); Nn /= np.linalg.norm(Nn, axis=1)[:, None]; Q = np.array([q-W*.011+Nn*.002, q+W*.011+Nn*.002]); sheet(o, Q, 'strap', u=f/(m-1)); sheet(o, Q, 'strap', u=f/(m-1), flip=True)
    for S in ('Right', 'Left'):
        G, D = s[S]; B_ = basis(D, Y if abs(D[1]) < .9 else Z); lathe(o, [(.0001, -.036), (.0075, -.033), (.0070, 0), (.0062, .06), (.0058, .150)], 'wood', B_, G, 8, 0., vs=[0, .05, .3, .6, 1]); lathe(o, [(.0001, .143), (.012, .146), (.0200, .157), (.0225, .170), (.0195, .184), (.0100, .1925), (.0001, .1945)], 'felt', B_, G, 10, 0.); lathe(o, [(.0085, .136), (.0095, .140), (.0085, .147)], 'gold', B_, G, 8)
HEAD, HR = .170, .0225                       # where the mallet's head sits on its stick, and its radius
def frames(r):
    out, gaps = {}, {}
    def arms(name, lifts):
        p = Pose(r); C, M = drum_frame(p); C = C-Y*p.dy; s = {}; g = []
        for S, sg in (('Right', -1), ('Left', 1)):
            q = lifts[S]; hit = C+M @ np.array([sg*(HALF+HR+.001), .030, .015]); d0, d1 = norm(M @ np.array([-sg*.52, -.42, .62])), norm(M @ np.array([-sg*.02, .92, .30]))  # stick direction on the skin and at the top of the swing
            G0 = hit-d0*HEAD; G1 = G0+M @ np.array([sg*.030, .085, -.030]); d = norm(lerp(d0, d1, q)); G = lerp(G0, G1, q); g.append(hold(r, S, G, norm(G-r.at(S+'Arm')+X*(-sg)*.04), d, [sg*1., -.75, -.45], .95)); s[S] = (G, d)
        p = Pose(r); s = {S: (G+Y*p.dy, d) for S, (G, d) in s.items()}; out[name] = (p, s); gaps[name] = g
        C, M = drum_frame(p); t = {S: (abs((s[S][0]+s[S][1]*HEAD-C) @ M[:, 0])-HALF-HR)*1000 for S in s}; gaps[name] = [round(float(max(0, x))*1000, 1) for x in g]+[{S: round(float(v), 1) for S, v in t.items()}]
    lean = lambda a: [r.turn(n, axis_mat(X, a*q)) for n, q in (('Spine', -.4), ('Spine1', -.3), ('Neck', .4))]
    r.rest(); lean(.12); arms('idle', {'Right': .22, 'Left': .22})
    T = r.acc(r.g['animations'][[a['name'] for a in r.g['animations']].index('Walking')]['samplers'][0]['input']).max()
    for i in range(8): r.play('Walking', T*i/8); lean(.12); arms(f'walk{i}', {'Right': .30+.10*np.sin(TAU*i/8), 'Left': .30-.10*np.sin(TAU*i/8)})
    lift = [0, .55, 1, .75, 0, .40, .80, .55]
    for i in range(8):  # a man who marches on the spot: weight and shoulders follow the heavy hand
        ph = TAU*i/8; r.rest(); a0, b0 = r.at('LeftFoot'), r.at('RightFoot'); k = np.cos(2*ph)*.5+.5; legs(r, [-.012*np.cos(ph), -.010-.012*k, .004], [a0[0]-.004, a0[1], .030], [b0[0]+.004, b0[1]+.002, -.035], .10, -.18); lean(.14-.10*k); r.turn('Spine1', axis_mat(Y, .11*np.cos(ph))); r.turn('Head', axis_mat(Y, -.09*np.cos(ph)) @ axis_mat(X, .05+.07*k)); arms(f'work{i}', {'Right': lift[i], 'Left': lift[(i-2) % 8]})
    return out, gaps
def main(src, out):
    r = Rig(src); pick(r, src.replace('.glb', '.png')); V = r.V0
    SRC['face'] = (r.F[((V[:, 1] > .800) & (V[:, 1] < .905) & (abs(V[:, 0]) < .0405) & (V[:, 2] > .008))[r.F].all(1)],); extra = charts(r); r.rest(); Pose.REST = r.M.copy(); fr, gaps = frames(r); res = {n: build(p, s) for n, (p, s) in fr.items()}
    print('arm short of grip (right, left) and mallet head off the skin, thousandths of his height:'); [print(' ', n, g) for n, g in gaps.items()]
    o0 = res['idle']; F, uv, tag, G = (np.concatenate(q) for q in (o0.F, o0.T, o0.A, o0.G)); V0 = np.concatenate(o0.V); names = list(res)
    for n, o in res.items(): assert np.array_equal(np.concatenate(o.F), F) and np.allclose(np.concatenate(o.T), uv), n
    Vs = [np.concatenate(res[n].V) for n in names]; Ns = [normals(v, F, G, V0) for v in Vs]; Image.fromarray(DP.atlas(extra)).save(out.replace('.glb', '.png')); write(out, names, Vs, Ns, F, uv, tag, open(out.replace('.glb', '.png'), 'rb').read()); print(len(V0), 'vertices', len(F), 'triangles', names)
if __name__ == '__main__': main(*sys.argv[1:])
