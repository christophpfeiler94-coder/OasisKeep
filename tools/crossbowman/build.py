"""The crossbowman, in code: python3 build.py <halberdier-plain.glb> <out.glb>

Same method as tools/immortal/build.py (which this borrows): a posed skeleton, clothes generated round it. He wears a coat of
laced goat-leather lames and carries the fletcher's crossbow, whose string, prod and bolt move with the pose. attack0-7 is one
whole shot (src/combat.js): 0 loosed, 1 lowered, 2 butt at the belt and both hands on the string, 3 spanned, 4 a bolt from the quiver, 5 raised, 6-7 aim.
"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'immortal'))
import importlib.util
import build as B
from build import *
spec_ = importlib.util.spec_from_file_location('bowpaint', os.path.join(HERE, 'paint.py')); CP = importlib.util.module_from_spec(spec_); spec_.loader.exec_module(CP)
B.RECT = CP.RECT
# the crossbow, measured from the nut along the tiller: butt, front end, prod, and the string's place when slack
BUTT, FRONT, PROD, SLACK = -.215, .215, .185, .130
def build(p, s):
    o = Out()
    for name, f, uv, grp in B.CHARTS: o.add(p.V[f], uv[1], uv[0], 0., 1000+grp)
    sk = Skirt(p, .235); n = 48; th = np.linspace(0, TAU, n+1)+np.pi
    for S in ('Left', 'Right'):  # trousers into the boots
        h, k, a = (p.J[S+q] for q in ('UpLeg', 'Leg', 'Foot')); path = np.array([lerp(h, k, q) for q in (.45, .7, .9)]+[lerp(k, a, q) for q in (.1, .3, .42, .5)]); sheet(o, tube(path, [.055, .058, .056, .056, .056, .050, .038], 12, Z+0.), 'trouser', flip=True)
    t = np.array([0, .12, .28, .46, .64, .82, 1.]); P = np.array([sk.at(k, th) for k in t]); sheet(o, P, 'tunic', v=t); sheet(o, np.array([P[-1], sk.at(1., th, -.007), sk.at(.75, th, -.016)]), 'purple', v=[.2, .4, 1])
    # the coat: lames in lapping rows, seven on the body, four on the skirts, which part in front for the stride
    rows = 11; ys = np.linspace(.800, .572, 8)
    for k in range(7): a, b = body(p, ys[k], th, .013), body(p, ys[k+1]-.004, th, .0205); sheet(o, np.array([a, b]), 'coat', v=[k/rows, (k+1)/rows], group=300); sheet(o, np.array([b, body(p, ys[k+1], th, .006)]), 'dark', v=[0, 1], group=400+k)
    a_ = np.linspace(0, 1, n+1); gap = lambda q: .05+.62*q
    for k in range(4):
        t0, t1 = .02+.125*k, .02+.125*(k+1)+.012; f = lambda t_, d: sk.at(t_, lerp(gap(t_), TAU-gap(t_), a_), d, .4); a, b = f(t0, .010+.003*k), f(t1, .019+.003*k); sheet(o, np.array([a, b]), 'coat', u=a_, v=[(k+7)/rows, (k+8)/rows], group=310); sheet(o, np.array([b, f(t1-.01, .004)]), 'dark', group=420+k); sheet(o, np.array([a, b])-(b-b.mean(0))*.03, 'dark', flip=True, group=430+k)
    sheet(o, np.array([body(p, .806, th, -.012), body(p, .800, th, .013)]), 'strap')
    yb = .573; P = np.array([body(p, yb+d, th, f) for d, f in ((.032, .012), (.024, .025), (.0, .029), (-.022, .026), (-.032, .014))]); sheet(o, P, 'sash'); P = np.array([body(p, yb+d, th, f) for d, f in ((.012, .027), (.010, .034), (-.010, .034), (-.012, .027))]); sheet(o, P, 'belt', v=[0, .1, .9, 1])
    C = body(p, np.array(yb), np.array(0.), .034); F = p.rot('Hips') @ Z; lathe(o, [(.017, -.003), (.017, .003), (.011, .006), (.0001, .0065)], 'gold', basis(F, Y), C, 12)
    for S in ('Left', 'Right'):
        path, K = armpath(p, S); q = np.r_[.12, np.linspace(K[1]+.05, .80, 8)]; rad = np.interp(q, [0, K[1], .5, K[2], .8], [.038, .041, .041, .039, .034]); sag = np.interp(q, [0, .4, K[2], .8], [0, .003, .008, .003]); sheet(o, tube(path(q), rad, 14, Y+.2*Z, sag), 'sleeve', v=np.linspace(0, 1, len(q)), flip=True)
        q = np.array([.755, .77, .86, .955, .97]); tb = tube(path(q), [.034, .037, .0335, .0305, .0275], 14, Y+.2*Z); sheet(o, tb, 'bracer', v=[0, .03, .5, .97, 1], flip=True); e = tb[-1]; c = e.mean(0); sheet(o, np.array([e, c+(e-c)*.55]), 'dark'); sheet(o, np.array([e, c+(e-c)*.55]), 'dark', flip=True)
        e1 = lerp(K[1], K[2], .52); st = [.05, K[1]*.72, K[1]*1.02, lerp(K[1], K[2], .18), lerp(K[1], K[2], .35), e1]; ra = [.034, .0470, .0525, .0500, .0470, .0445]
        for k in range(5): P = tube(path(np.array([st[k], st[k+1]+.006])), [ra[k]+.001, ra[k+1]+.0055], 16, Y+.2*Z); sheet(o, P, 'pauldron', v=[k/5, (k+1)/5], flip=True, group=440+k)
        e = P[-1]; c = e.mean(0); sheet(o, np.array([e, c+(e-c)*.7]), 'dark'); sheet(o, np.array([e, c+(e-c)*.7]), 'dark', flip=True)
    head(o, p); quiver(o, p, sk); crossbow(o, s); bolt(o, *s['bolt']); return o
def head(o, p):
    H = lambda P: p.lbs(np.asarray(P, float), {'Head': 1.}); n = 48; a = np.linspace(0, TAU, n+1)+np.pi; cy = np.array([.001, 0, .007]); ring = lambda r, y, w=0.: np.stack([r*np.sin(a), y+.010*np.cos(a)*w, r*1.12*np.cos(a)], 1)+cy
    prf = [(.0530, .912), (.0555, .930), (.0535, .950), (.0470, .970), (.0365, .988), (.0235, 1.001), (.0110, 1.008), (.0001, 1.010)]; sheet(o, H(np.array([ring(r, y) for r, y in prf])), 'cap', v=1-np.linspace(0, 1, 8), flip=True)
    M, C = p.rot('Head'), H([cy+Y*1.006])[0]; lathe(o, [(.0115, -.001), (.0125, .004), (.006, .009), (.0085, .016), (.0055, .023), (.0001, .034)], 'gold', M, C, 10)
    prf = [(.0500, .889), (.0590, .892), (.0655, .902), (.0660, .914), (.0610, .925), (.0540, .929)]; sheet(o, H(np.array([ring(r*(1+.0*k), y, .8) for k, (r, y) in enumerate(prf)])), 'turban', v=1-np.linspace(0, 1, 6), flip=True)
    # aventail of lames round neck and jaw, open at the face; its hem lies on the shoulders
    n = 44; a = np.linspace(0, TAU, n+1)+np.pi; d = abs((a+np.pi) % TAU-np.pi); face = step(.92, .70, d); top = .896-.086*face; bot = np.interp(d, [0, .9, 1.57, 2.4, np.pi], [.756, .766, .784, .768, .758]); rowsv = np.linspace(0, 1, 9); P = []
    for v in rowsv:
        y = lerp(top, bot, v); wd = np.interp(y, [.75, .775, .80, .83, .87, .90], [.112, .100, .078, .061, .0540, .0515]); z = np.cos(a); fz = np.where(z > 0, np.interp(y, [.75, .775, .80, .815, .84, .87, .90], [.108, .100, .088, .082, .066, .058, .056]), np.interp(y, [.75, .78, .82, .87, .9], [.106, .090, .066, .057, .0550])); P.append(np.stack([wd*np.sin(a), y, fz*z+.004], 1))
    P = np.array(P); w = step(.775, .85, P[..., 1]); W = {'Head': w, 'Spine2': 1-w}; Q = p.lbs(P, W); sheet(o, Q, 'aventail', v=rowsv); inn = p.lbs(P*np.array([.95, 1, .95]), W); sheet(o, inn, 'purple', flip=True); sheet(o, np.array([Q[-1], lerp(Q[-1], Q[-1].mean(0), .10)]), 'dark'); sheet(o, np.array([inn[0], Q[0]]), 'strap')
def quiver_frame(p, sk):
    a, b = sk.at(.42, -1.72, .052, 0), sk.at(.02, -1.52, .062, 0); up = norm(b-a+np.array([0, .02, .02])); return a, basis(up, norm(np.cross(up, Y+.3*Z)*1.)), np.linalg.norm(b-a)+.035
def quiver(o, p, sk):  # bolts at the right hip, heads down
    C, M, L = quiver_frame(p, sk); lathe(o, [(.0001, -.006), (.020, -.004), (.025, .004), (.026, .03), (.029, L*.55), (.034, L-.004), (.036, L), (.030, L), (.028, L-.03)], 'quiver', M, C, 14, 0., vs=[1, .99, .97, .9, .45, .06, .02, .01, 0], sz=.72); lathe(o, [(.030, L-.02), (.0001, L-.02)], 'dark', M, C, 10, 0., sz=.72)
    rg = np.random.default_rng(4)
    for x, z in ((-.018, -.006), (0, -.010), (.017, -.004), (-.009, .008), (.010, .009)): vane(o, C+M @ np.array([x, L-.05, z]), M @ norm(np.array([x*2+rg.normal()*.05, 1, z*2])), .05+.012*rg.random())
def vane(o, A, d, l):
    D = basis(d, X if abs(d[0]) < .9 else Z); lathe(o, [(.0026, 0), (.0026, l+.022)], 'wood', D, A, 5, 0., us=(0, .1))
    for q in (0, 1): E_ = D @ axis_mat(Y, q*np.pi/2); w = np.array([[-.0085, l-.010, 0], [.0085, l-.010, 0], [.0085, l+.018, 0], [-.0085, l+.018, 0]]) @ E_.T+A; uv = uvrect('fletch', [0, 0, 1, 1], [0, 1, 1, 0]); o.add(w, [[0, 1, 2], [0, 2, 3]], uv); o.add(w, [[0, 2, 1], [0, 3, 2]], uv)
def bolt(o, T_, d):  # tail at T_, flying along d
    d = norm(d); M = basis(d, Y if abs(d[1]) < .9 else X); lathe(o, [(.0001, 0), (.0036, .001), (.0036, .128)], 'wood', M, T_, 6, 0., us=(0, .2)); lathe(o, [(.0036, .124), (.0075, .130), (.0060, .139), (.0001, .158)], 'steel', M, T_, 4); vane(o, T_+d*.045, -d, .024)
def crossbow(o, s):
    N, f, u = s['nut'], norm(s['f']), norm(s['u']-norm(s['f'])*(s['u'] @ norm(s['f']))); q = s['draw']; sd = np.cross(u, f); W = lambda a, b, c: N+sd*a+u*b+f*c; pull = lerp(SLACK, 0., q)
    st = [(BUTT, .0001, 0), (BUTT+.001, .0145, -.006), (BUTT+.03, .0150, -.006), (-.12, .0120, -.004), (-.05, .0128, -.001), (-.012, .0175, 0), (.03, .0175, 0), (.11, .0150, .001), (PROD, .0160, .001), (FRONT, .0140, .001), (FRONT+.001, .0001, .001)]
    path = np.array([W(0, b, c) for c, _, b in st]); a = np.linspace(0, TAU, 11); R = np.array([[c+(u*np.clip(np.cos(t)*1.25, -1, 1)+sd*np.clip(np.sin(t)*1.25, -1, 1)*.72)*r for t in a] for c, (_, r, _) in zip(path, st)])
    c = np.array([k[0] for k in st]); sheet(o, R, 'wood', u=np.tile(((c-BUTT)/(FRONT-BUTT))[:, None], (1, 11)), v=np.tile(np.linspace(0, 1, 11), (len(st), 1)), flip=True)
    M = np.stack([sd, u, f], 1); lathe(o, [(.0001, -.0135), (.0098, -.0135), (.0098, .0135), (.0001, .0135)], 'gold', np.stack([f, sd, u], 1), W(0, .013, 0), 12)   # the nut
    sheet(o, np.array([[W(x, .0195, z) for x in (-.0045, .0045)] for z in (.008, .06, .13, FRONT-.004)]), 'string', v=np.linspace(0, 1, 4), flip=False); sheet(o, np.array([[W(x, .0195, z) for x in (-.0045, .0045)] for z in (.008, .06, .13, FRONT-.004)]), 'string', v=np.linspace(0, 1, 4), flip=True)
    box(o, (.0375, .006, .030), 'steel', M, W(0, 0, PROD), METAL); box(o, (.030, .040, .006), 'steel', M, W(0, .001, FRONT-.006), METAL)
    # trigger: a long bar under the tiller
    tr = np.array([W(0, -.012, .012), W(0, -.030, -.010), W(0, -.036, -.06), W(0, -.034, -.125)]); sheet(o, tube(tr, [.0042, .0042, .0038, .0034], 6, sd), 'steel', tag=METAL, flip=True)
    # stirrup
    w = np.linspace(-.15, np.pi+.15, 12); sheet(o, tube(np.array([W(.030*np.cos(k), 0, FRONT+.004+.050*np.sin(k)) for k in w]), np.full(12, .0046), 6, u), 'steel', tag=METAL, flip=True)
    # prod: two limbs bent back, further when it is spanned
    span, back = lerp(.200, .186, q), lerp(.055, .092, q); x = np.linspace(-1, 1, 17); tip = [W(k*span, .004, PROD+.004-back*abs(k)**1.7+.012*np.clip((abs(k)-.88)/.12, 0, 1)) for k in x]; r = .0145-.0075*abs(x); T_ = np.gradient(np.array(tip), axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; a = np.linspace(0, TAU, 9)
    R = np.array([[c+u*np.cos(t)*k*1.05+np.cross(t_, u)*np.sin(t)*k*.62 for t in a] for c, k, t_ in zip(tip, r, T_)]); sheet(o, R, 'horn', u=np.tile(((x+1)/2)[:, None], (1, 9)), v=np.tile(np.linspace(0, 1, 9), (17, 1)), flip=True)
    for e in (0, -1): c = R[e, :-1].mean(0); sheet(o, np.array([R[e], np.tile(c, (9, 1))]), 'horn', flip=e != 0)
    c = W(0, .0185, pull); hw = lerp(.004, .007, q)                  # the string, from nock to nock over the tiller
    for sg in (-1, 1): A = tip[0 if sg < 0 else -1]-f*.004; j = c+sd*sg*hw; sheet(o, tube(np.array([A, lerp(A, j, .5), j]), [.0030, .0030, .0034], 5, u), 'string', flip=True)
    sheet(o, tube(np.array([c-sd*.016, c+sd*.016]), [.0044, .0044], 6, u), 'strap', flip=True)
# ---------- poses ----------
def frames(r):
    out, gaps = {}, {}
    def done(name, N, f, u, draw, bolt_='nut', right='tiller', left='fore', rk=None, lk=None, rp=(-1, -.7, -.35), lp=(.45, -1, -.05)):
        N = np.array(N, float); f = norm(f); u = norm(np.array(u, float)-f*(np.array(u, float) @ f)); sd = np.cross(u, f); W = lambda a, b, c: N+sd*a+u*b+f*c; g = []
        tail = (W(0, .0235, .008), f)
        if right == 'tiller': g.append(hold(r, 'Right', W(0, -.016, -.095), sd*.85-u*.45 if rk is None else np.array(rk, float), f, rp, .98))
        elif right == 'bolt': tail = (W(0, .055, .020), norm(f-u*.12)); g.append(hold(r, 'Right', tail[0]+tail[1]*.010, [.75, -.25, .45], tail[1], [-1, -.8, -.4], .95))
        else: g.append(hold(r, 'Right', W(-sd @ X*0-.052*np.sign(sd @ X), .020, right), [0, -1, .1], X, [-1, .3, .2], .9))
        if left == 'fore': g.append(hold(r, 'Left', W(0, -.008, .058), -sd*.9-u*.15 if lk is None else np.array(lk, float), f, lp, .72))
        else: g.append(hold(r, 'Left', W(.052*np.sign(sd @ X), .020, left), [0, -1, .1], -X, [1, .3, .2], .9))
        p = Pose(r); dy = Y*p.dy
        if bolt_ == 'quiver': C, M, L = quiver_frame(p, Skirt(p, .235)); tail = (C+M @ np.array([.004, L-.012, .002]), -M[:, 1])
        else: tail = (tail[0]+dy, tail[1])
        out[name] = (p, dict(nut=N+dy, f=f, u=u, draw=draw, bolt=tail)); gaps[name] = [round(float(max(0, x))*1000, 1) for x in g]
    lean = lambda a, tw=0., hd=0.: [r.turn(n, axis_mat(Y, tw*q) @ axis_mat(X, a*q)) for n, q in (('Spine', .4), ('Spine1', .35), ('Spine2', .25))]+[r.turn('Neck', axis_mat(Y, -tw*.5) @ axis_mat(X, -a*.35+hd)), r.turn('Head', axis_mat(Y, -tw*.5) @ axis_mat(X, -a*.35))]
    # carried ready across the breast, spanned
    port = lambda b, sw=0.: ((-.012+b[0], .600+b[1]+.006*sw, .185+b[2]*.6), (.66, .60, .34), (-.10, -.25, 1.))
    PK = (.75, -.40, .50)
    r.rest(); a0, b0 = r.at('LeftFoot')*1, r.at('RightFoot')*1; legs(r, [0, -.004, 0], [a0[0]+.006, a0[1], .030], [b0[0]-.006, b0[1]+.001, -.026], .22, -.30); lean(-.02); c0 = r.at('Spine2')*1; done('idle', *port(np.zeros(3)), 1., rk=PK)
    T = r.acc(r.g['animations'][[a['name'] for a in r.g['animations']].index('Walking')]['samplers'][0]['input']).max(); base = None
    for i in range(8): r.play('Walking', T*i/8); c = r.at('Spine2')*1; base = c if base is None else base; lean(.03); done(f'walk{i}', *port(c-base, np.sin(TAU*i/4)), 1., rk=PK)
    def stand(hz=0., hy=0., turn=-.34, wide=1.): r.rest(); legs(r, [-.004, hy, hz], [a0[0]-.012, a0[1], .092*wide], [b0[0]+.004, b0[1]+.004, -.112*wide], .05, -.80, turn)
    def aim(name, N, f, draw, bolt_, back=0., hz=0.): stand(hz, -.022); lean(.06-back, .05); r.turn('Head', axis_mat(Y, .28) @ axis_mat(X, .10-.4*back) @ axis_mat(Z, .10)); done(name, N, f, Y, draw, bolt_, rp=(-1, -.35, -.25), lp=(.35, -1, .15))
    S0 = (-.040, .805, .205)
    aim('attack0', (-.040, .817, .180), (.0, .085, 1), 0., 'quiver', .085, -.012)
    stand(.0, -.02, -.22); lean(.16); r.turn('Head', axis_mat(X, .18)); done('attack1', (.0, .610, .205), (.10, -.62, .78), (0, 1, .6), 0., 'quiver')
    # the butt against the belt, prod down and away: he leans over it, takes the string in both hands and hauls it back with his weight
    def span(name, bend, hy, N, at, draw): stand(-.01, hy, -.05, .8); lean(bend, 0, .10); done(name, N, (0, -.80, .60), (0, .60, .80), draw, 'quiver', right=at, left=at)
    span('attack2', .74, -.060, (.0, .545, .178), SLACK, 0.); span('attack3', .30, -.030, (.0, .560, .165), 0., 1.)
    stand(.0, -.012, -.24, .9); lean(.14, .06); r.turn('Head', axis_mat(X, .30)); done('attack4', (-.030, .610, .180), (.16, .02, 1), (.0, 1, 0), 1., right='bolt')
    stand(.004, -.018); lean(.07, .05); r.turn('Head', axis_mat(Y, .15) @ axis_mat(X, .08)); done('attack5', (-.040, .725, .200), (.02, .03, 1), (0, 1, 0), 1.)
    aim('attack6', (-.040, .803, .200), (.0, .01, 1), 1., 'nut', 0., .004); aim('attack7', (-.040, .805, .206), (.0, .0, 1), 1., 'nut', -.015, .008)
    return out, gaps
def main(src, out):
    r = Rig(src); pick(r, src.replace('.glb', '.png')); V = r.V0
    SRC['face'] = (r.F[((V[:, 1] > .800) & (V[:, 1] < .905) & (abs(V[:, 0]) < .0405) & (V[:, 2] > .008))[r.F].all(1)],); extra = charts(r); r.rest(); Pose.REST = r.M.copy(); fr, gaps = frames(r); res = {n: build(p, s) for n, (p, s) in fr.items()}
    print('arm short of grip (right, left), thousandths of his height:'); [print(' ', n, g) for n, g in gaps.items()]
    o0 = res['idle']; F, uv, tag, G = (np.concatenate(q) for q in (o0.F, o0.T, o0.A, o0.G)); V0 = np.concatenate(o0.V); names = list(res)
    for n, o in res.items(): assert np.array_equal(np.concatenate(o.F), F) and np.allclose(np.concatenate(o.T), uv), n
    for n in ('attack7',): s = fr[n][1]; print('muzzle (head of the bolt in attack7):', np.round(s['bolt'][0]+norm(s['bolt'][1])*.158, 3))
    Vs = [np.concatenate(res[n].V) for n in names]; Ns = [normals(v, F, G, V0) for v in Vs]; Image.fromarray(CP.atlas(extra)).save(out.replace('.glb', '.png')); write(out, names, Vs, Ns, F, uv, tag, open(out.replace('.glb', '.png'), 'rb').read()); print(len(V0), 'vertices', len(F), 'triangles', names)
if __name__ == '__main__': main(*sys.argv[1:])
