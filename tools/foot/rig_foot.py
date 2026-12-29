"""Skeleton, skin and grip of the foot soldiers with textures of their own (see make.sh); build.py runs it.

The bodies are Tripo Smart Mesh models in an A-pose, unpacked by tools/mounts/unpack.mjs. Here each gets a skeleton. Hips, chest, head
and feet follow tracks.json: how the unit's former model moved in every frame. Legs reach for the feet and arms for a grip (poses.py);
the fingers close round it.
"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'immortal'))
from rig import norm, rot_between, axis_mat
X, Y, Z = np.eye(3)
def step(a, b, x): t = np.clip((np.asarray(x, float)-a)/(b-a), 0, 1); return t*t*(3-2*t)
def lerp(a, b, t): return a+(b-a)*t
def rows(v): return v/(np.linalg.norm(v, axis=1, keepdims=True)+1e-12)
# joints of the left side, in the unit's own space (1 tall, feet at 0, facing +Z; +X is his left); hand = origin of the hand
JOINTS = {
    'slave': dict(s=(.105, .765, -.005), e=(.178, .645, -.018), w=(.238, .545, .018), hand=(0, 0), hip=(.062, .490, 0), k=(.070, .265, -.008), a=(.080, .060, -.040), z=0.),
    'archer': dict(s=(.110, .765, .002), e=(.163, .635, .004), w=(.213, .520, .045), hand=(.012, .009), hip=(.062, .490, .030), k=(.077, .255, .022), a=(.088, .060, -.008), z=.025),
    'spearman': dict(s=(.108, .765, 0), e=(.157, .635, 0), w=(.198, .516, .022), hand=(.009, .014), hip=(.062, .490, .007), k=(.072, .255, .002), a=(.087, .060, -.025), z=.007),
    'swordsman': dict(s=(.112, .765, -.003), e=(.166, .612, .004), w=(.198, .506, .064), o=(.1980, .4898, .0797), hip=(.062, .490, .005), k=(.083, .262, -.003), a=(.090, .060, -.018), z=.005),
    'halberdier': dict(s=(.112, .765, -.003), e=(.164, .612, -.006), w=(.203, .504, .040), o=(.2037, .4842, .0502), hip=(.062, .490, .003), k=(.078, .262, -.003), a=(.090, .060, -.025), z=.003),
    'engineer': dict(s=(.112, .768, -.003), e=(.172, .625, -.012), w=(.209, .533, .024), o=(.2087, .5180, .0300), hip=(.062, .490, .003), k=(.076, .262, -.005), a=(.090, .060, -.030), z=.003),
    'hakim': dict(s=(.110, .765, -.003), e=(.166, .615, -.009), w=(.205, .512, .015), o=(.2063, .4969, .0210), hip=(.055, .490, 0), k=(.070, .262, -.003), a=(.070, .060, -.020), z=0.)}
# his left hand at rest where it hangs otherwise than HX, HY, HZ below: thumb side, fingers, palm
HANDS = {
    'swordsman': [[-.1029, .3149, .9435], [.3299, -.8841, .3310], [-.9384, -.3454, .0129]], 'halberdier': [[-.1478, .2329, .9612], [.3050, -.9138, .2683], [-.9408, -.3328, -.0641]],
    'engineer': [[-.1572, .1718, .9725], [.3520, -.9104, .2177], [-.9227, -.3765, -.0826]], 'hakim': [[-.0099, .1411, .9899], [.2959, -.9452, .1377], [-.9552, -.2943, .0324]]}
# where the arm parts from the trunk (height, distance from the middle), and how far out the bags on the belt reach
ARMPIT = ([.40, .60, .66, .72, .80], [.158, .124, .114, .114, .124])
ARMPITS = {'engineer': ([.40, .50, .56, .62, .66, .72, .80], [.180, .170, .155, .130, .120, .114, .124])}
BAGS = {'swordsman': .150, 'halberdier': .100, 'engineer': .145, 'hakim': .170}
HY = norm([.22, -.95, .22]); HX = norm(np.array([0, .15, 1])-HY*(np.array([0, .15, 1]) @ HY)); HZ = -np.cross(HX, HY)*np.sign(np.cross(HX, HY)[0])*1.  # his left hand at rest: fingers, thumb side, palm
if HZ[0] > 0: HZ = -HZ
GRIP = np.array([.008, .0535, .0065])   # the middle of a closed fist: thumb side, fingers, palm
def basis(a, b): a = norm(a); b = norm(np.asarray(b, float)-a*(np.asarray(b, float) @ a)); return np.stack([a, b, np.cross(a, b)], 1)
def welded(V): _, i = np.unique(np.round(V*1e5).astype(int), axis=0, return_inverse=True); return i.ravel()
def pieces(inv, F):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    f = inv[F]; e = np.r_[f[:, [0, 1]], f[:, [1, 2]]]; n = inv.max()+1; return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)[1][inv]
def diffuse(W, F, inv, n):  # weights flow along the surface, so no two neighbours are torn apart
    m = inv.max()+1; f = inv[F]; e = np.unique(np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1), axis=0); w = np.zeros((m, W.shape[1])); w[inv] = W; deg = np.bincount(e.ravel(), minlength=m)[:, None]+1e-9
    for _ in range(n): s = np.zeros_like(w); np.add.at(s, e[:, 0], w[e[:, 1]]); np.add.at(s, e[:, 1], w[e[:, 0]]); w = .5*w+.5*s/deg
    return w[inv]
BONES = ['Hips', 'Chest', 'Head']+[S+b for S in 'LR' for b in ('Arm', 'Roll', 'Fore', 'Turn', 'Hand', 'Up', 'Leg', 'Foot')]
IX = {b: i for i, b in enumerate(BONES)}
class Body:
    def __init__(s, kind, d):
        s.kind = kind; s.H0 = np.array(HANDS[kind]).T if kind in HANDS else np.stack([HX, HY, HZ], 1); rd = lambda e, t, n: np.fromfile(f'{d}/{kind}.{e}', t).reshape(-1, n); P = rd('pos', 'f4', 3).astype(float); s.UV, F = rd('uv', 'f4', 2), rd('idx', 'u4', 3).astype(int)
        V = np.stack([-P[:, 2], P[:, 1]-P[:, 1].min(), P[:, 0]], 1); s.V = V = V/V[:, 1].max(); s.F = F; s.inv = welded(V); s.part = pieces(s.inv, F)
        j = JOINTS[kind]; s.J = {}
        for S, g in (('L', 1), ('R', -1)):
            for n in ('s', 'e', 'w', 'hip', 'k', 'a'): s.J[S+n] = np.array(j[n])*[g, 1, 1]
            s.J[S+'o'] = np.array(j['o'] if 'o' in j else np.array(j['w'])+HY*j['hand'][0]+HZ*j['hand'][1])*[g, 1, 1]
        s.J['pel'] = np.array([0, .49, j['z']]); s.J['wai'] = np.array([0, .58, j['z']]); s.J['nek'] = np.array([0, .835, j['z']-.005]); s.weigh()
    def hand0(s, S): return s.H0 if S == 'L' else s.H0*np.array([[-1], [1], [1]])   # columns: thumb side, fingers, palm
    def weigh(s):
        V, k = s.V, s.kind; x, y, z = V.T; W = np.zeros((len(V), len(BONES))); size = {c: np.ptp(V[s.part == c], axis=0) for c in np.unique(s.part)}
        tall = np.zeros(len(V), bool)
        for c, q in size.items(): tall[s.part == c] = V[s.part == c][:, 1].max() > .7
        yl = np.where(tall & (k != 'slave'), np.maximum(y, .305), y)
        if k in BAGS:  # a long coat follows the thigh, and only little of the bend of the knee
            for c, q in size.items():
                lo, hi = V[s.part == c][:, 1].min(), V[s.part == c][:, 1].max(); coat = lo > .12 and hi > .40 and q[0] > .2
                if coat: yl[s.part == c] = np.maximum(y[s.part == c], .262); tall[s.part == c] = True
                elif hi < .7: yl[s.part == c] = y[s.part == c]; tall[s.part == c] = False
        hd = step(.80, .872, y) if k == 'archer' else step(.835, .875, y); ch = step(.545, .635, y); up = step(.525, .425, y); kn = step(.292, .232, yl); an = step(.088, .052, yl); wide = lerp(.012, .055, step(.29, .35, y)) if k not in BAGS else np.where(tall, .075, lerp(.012, .055, step(.29, .35, y))); left = step(-1, 1, x/wide)
        W[:, IX['Head']] = hd; W[:, IX['Chest']] = (1-hd)*ch; W[:, IX['Hips']] = (1-ch)*(1-up)
        for S, w in (('L', left), ('R', 1-left)): W[:, IX[S+'Up']] = up*(1-kn)*w; W[:, IX[S+'Leg']] = kn*(1-an)*w; W[:, IX[S+'Foot']] = an*w
        s.hand = {}
        for S, g in (('L', 1), ('R', -1)):
            A, E_, H = s.J[S+'s'], s.J[S+'e'], s.J[S+'w']; xs = x*g; t = (V-A) @ norm(E_-A); u = (V-E_) @ norm(H-E_); lw = np.linalg.norm(H-E_); low = (xs > .14) & (y < .66)
            if k == 'slave': own = np.isin(s.part, np.unique(s.part[(xs > .20)])); arm = np.where(own, step(-.015, .045, t), .55*step(.095, .125, xs)*step(.70, .75, y)*step(.83, .79, y))
            else: arm = np.maximum(step(-.012, .014, xs-np.interp(y, *ARMPITS.get(k, ARMPIT)))*step(.835, .80, y)*(y > .40), 0); own = arm > .5
            hx = (V-s.J[S+'o']) @ s.hand0(S); el = step(-.026, .026, u); tw = np.clip((u-.02)/(lw-.02), 0, 1)
            if k == 'slave': ha = own*step(-.016, .010, (V-H) @ (HY*[g, 1, 1]))
            else: c = s.part[np.argmax(xs)]; ha = (s.part == c)*1.; own = own | (s.part == c); arm = np.where(s.part == c, 1, arm)
            if k in BAGS:
                for c in size:
                    q = V[s.part == c]
                    if q[:, 1].max() < .63 and abs(q[:, 0].mean()) < BAGS[k] and not (ha[s.part == c] > 0).any(): arm[s.part == c] = 0
            W *= (1-arm)[:, None]; ro = np.clip(t/np.linalg.norm(E_-A)*1.05-.1, 0, 1); W[:, IX[S+'Arm']] += arm*(1-el)*(1-ro)*(1-ha); W[:, IX[S+'Roll']] += arm*(1-el)*ro*(1-ha); W[:, IX[S+'Fore']] += arm*el*(1-tw)*(1-ha); W[:, IX[S+'Turn']] += arm*el*tw*(1-ha); W[:, IX[S+'Hand']] += arm*ha; s.hand[S] = (ha*arm > .3, hx)
        soft = diffuse(W, s.F, s.inv, 3); W = soft/soft.sum(1, keepdims=True)
        for c, q in size.items():  # buckles, purses, laces: they ride on the cloth and keep their shape
            m = s.part == c; lo = V[m].min(0); hi = V[m].max(0)
            if k == 'archer' and lo[1] > .53 and hi[2] < -.033: W[m] = 0; W[m, IX['Chest']] = 1       # quiver and arrows
            elif k in BAGS and hi[1] < .63 and .22 < lo[1] < .5 and abs(V[m][:, 0].mean()) < BAGS[k] and q[0] < .1:   # what hangs from the belt swings a little with the thigh
                f = V[m][:, 0].mean(); W[m] = 0; W[m, IX['Hips']] = .72; W[m, IX['LUp']] = .28*step(-.06, .06, f); W[m, IX['RUp']] = .28*(1-step(-.06, .06, f))
            elif q.max() < .17 and not (W[m][:, [IX['LHand'], IX['RHand'], IX['LFoot'], IX['RFoot'], IX['Head']]].max() > .5) and np.linalg.norm(q) < .19 and not (k == 'archer' and hi[1] < .66 and abs(V[m][:, 0].mean()) > .15 and q.max() > .10): top = m & (y > hi[1]-.35*q[1]-1e-6); W[m] = W[top].mean(0)
        s.coat = tall & (y < .42) if k in BAGS else np.zeros(len(V), bool); s.W = W; s.thumb = {}
        for S in 'LR':  # the thumb: what hangs together at its end once the palm is taken away
            m, h = s.hand[S]
            if k in BAGS: q = h[m]; s.thumb[S] = (q[:, 0] > .010) & (q[:, 1] > .022) & (q[:, 1] < .057) & (q[:, 2] > .004+.12*np.maximum(q[:, 1]-.044, 0)*5); s.hand[S] = (m, q); continue
            far = m & (h[:, 1] > .0445); F = s.F[far[s.F].all(1)]; c = pieces(s.inv, F); q = np.where(far)[0]; ids = np.unique(c[q]); score = [h[q[c[q] == i], 0].max()+h[q[c[q] == i], 2].mean() if (c[q] == i).sum() > 12 else -9 for i in ids]; s.thumb[S] = (far & (c == ids[int(np.argmax(score))]))[m]; s.hand[S] = (m, h[m]); print(s.kind, S, 'hand', m.sum(), 'thumb', s.thumb[S].sum())
    def fist(s, S, q):  # his hand, closed by q: 0 as modelled, 1 round a shaft
        h = s.hand[S][1]; P = h.copy()
        if q <= 0: return P
        v, u, w = h[:, 0], h[:, 1], h[:, 2]; thumb = s.thumb[S]; root = (w > .000)*step(.018, .028, v); f = step(.036, .052, u)*~thumb
        def bend(P, c, ang, w_): a = ang*w_; y_, z_ = P[:, 1]-c[0], P[:, 2]-c[1]; return np.stack([P[:, 0], c[0]+y_*np.cos(a)-z_*np.sin(a), c[1]+y_*np.sin(a)+z_*np.cos(a)], 1)
        far = step(.060, .076, u+.35*np.maximum(w+.008, 0))*~thumb; a, b = (74, 32) if s.kind in BAGS else (50, 16)   # the later hands hang straighter
        P = bend(P, (.070, -.007), q*np.radians(a), far); P = bend(P, (.046, -.013), q*np.radians(b), f*(1-root*(u < .046)))
        c = np.array([.030, .033, .010]); R = rot_between([.12, 1, .22], lerp(np.array([.12, 1, .22]), np.array([-.62, .74, .34]), q)); tw = (step(.020, .044, u)*np.where(thumb, 1, root*(u < .046)))[:, None]; return P+(((P-c) @ R.T+c)-P)*tw
    def pose(s, B, curl):
        V = s.V.copy(); M = {b: (B[b][0], B[b][1]) for b in BONES}; out = np.zeros_like(V)
        for S in 'LR': m, _ = s.hand[S]; P = s.fist(S, curl[S]); V[m] = s.J[S+'o']+P @ s.hand0(S).T
        for b in BONES: w = s.W[:, IX[b]:IX[b]+1]; R, t = M[b]; out += w*(V @ R.T+t)
        y = out[s.coat, 1]; out[s.coat, 1] = np.where(y < .03, .012+.018*np.exp(np.minimum(y-.03, 0)/.018), y)   # a coat lies on the ground when he kneels
        return out
def about(R, a, b): return R, b-R @ a   # turn by R and bring a to b
def two(S, T, a, b, pole):
    d = T-S; D = np.clip(np.linalg.norm(d), abs(a-b)+1e-4, (a+b)*.9995); u = norm(d); c = (a*a+D*D-b*b)/(2*a*D); p = np.asarray(pole, float); p = norm(p-u*(p @ u)); return S+a*(u*c+p*np.sqrt(max(0, 1-c*c))), S+u*D
class Tracks:
    def __init__(s, t): s.t = t; s.names = t['names']
    def M(s, part, n): R, t = s.t['parts'][part][n]; return np.array(R), np.array(t)
    def to(s, part, n, p): R, t = s.M(part, n); return R @ np.asarray(p, float)+t
class Frame:
    """One pose. hold() and hang() place the arms, after which pose() gives the vertices."""
    def __init__(s, b, tr, n, tall=1., chest=None, drop=0.):
        s.b, s.n, J = b, n, b.J; old = tr.t['old']; s.c = np.array([old['x'], 0, old['z']]); s.B = {}; s.curl = {'L': 0., 'R': 0.}; s.H = {}; s.gap = {}
        Rh, _ = tr.M('Hips', n); Rc, _ = tr.M('Chest', n); Rn, _ = tr.M('Head', n); c0 = np.array([old['x'], old['hip'], old['z']]); hips = tr.to('Hips', n, c0); hips = np.array([hips[0], J['pel'][1]+(hips[1]-old['hip'])+drop, hips[2]]); J0 = J['pel']
        feet = {}
        for S, g in (('L', 1), ('R', -1)):
            Rf, _ = tr.M(S+'Foot', n); lo, hi = map(np.array, old['feet'][S]); a = J[S+'a']; q = np.array([(lo[0]+hi[0])/2-g*.004, a[1], lerp(lo[2], hi[2], .30)]); at = tr.to(S+'Foot', n, q); sole = b.V[(b.V[:, 1] < .02) & (b.V[:, 0]*g > 0)]; low = ((sole-a) @ Rf.T)[:, 1].min(); was = min(tr.to(S+'Foot', n, [cx, 0, cz])[1] for cx in (lo[0], hi[0]) for cz in (lo[2], hi[2])); at[1] = max(0., was-.004)-low+tr.t['lift'].get(S+n, 0); feet[S] = (Rf, at)
        for _ in range(6):  # he comes down until both legs reach
            over = max(np.linalg.norm(hips+Rh @ (J[S+'hip']-J0)-feet[S][1])-(np.linalg.norm(J[S+'k']-J[S+'hip'])+np.linalg.norm(J[S+'a']-J[S+'k']))*.998 for S in 'LR')
            if over > 0: hips[1] -= over*1.05
        s.B['Hips'] = about(Rh, J0, hips); s.hips = hips; wai = s.at('Hips', J['wai']); s.B['Chest'] = about(Rc, J['wai'], wai); s.B['Head'] = about(Rn, J['nek'], s.at('Chest', J['nek']))
        for S in 'LR':
            Rf, at = feet[S]; h = s.at('Hips', J[S+'hip']); k, a = two(h, at, np.linalg.norm(J[S+'k']-J[S+'hip']), np.linalg.norm(J[S+'a']-J[S+'k']), norm(Rf @ Z*[1, .3, 1])+.8*(Rh @ Z)); g = 1 if S == 'L' else -1
            for bone, p, q, P, Q in (('Up', 'hip', 'k', h, k), ('Leg', 'k', 'a', k, a)): pole = norm(Rh @ Z+Rf @ Z) if bone == 'Up' else norm(.5*Rh @ Z+Rf @ Z); s.B[S+bone] = about(basis(Q-P, pole) @ basis(J[S+q]-J[S+p], Z).T, J[S+p], P)
            s.B[S+'Foot'] = about(Rf, J[S+'a'], a)
        s.shrug = {'L': 0, 'R': 0}
    def at(s, b, p): R, t = s.B[b]; return R @ p+t
    def _arm(s, S, wrist, RH, pole, fist):
        J, g = s.b.J, 1 if S == 'L' else -1; sh = s.at('Chest', J[S+'s']); la, lf = np.linalg.norm(J[S+'e']-J[S+'s']), np.linalg.norm(J[S+'w']-J[S+'e']); need = np.linalg.norm(wrist-sh)-(la+lf)*.985
        if s.b.kind in BAGS: s.shrug[S] = 0
        if need > 0: d = norm(wrist-sh)*min(need, .045); sh = sh+d; s.shrug[S] = round(float(need), 3)
        e, w = two(sh, wrist, la, lf, pole); s.gap[S] = float(np.linalg.norm(w-wrist)); q = e-lerp(sh, w, .5); q = q if np.linalg.norm(q) > .004 else np.asarray(pole, float); back = -Z
        Rc = s.B['Chest'][0]; s.B[S+'Arm'] = about(rot_between(Rc @ (J[S+'e']-J[S+'s']), e-sh) @ Rc, J[S+'s'], sh); s.B[S+'Roll'] = about(basis(e-sh, q) @ basis(J[S+'e']-J[S+'s'], back).T, J[S+'s'], sh)   # the shoulder only swings, the turn comes in towards the elbow
        Rf = basis(w-e, q) @ basis(J[S+'w']-J[S+'e'], back).T; s.B[S+'Fore'] = about(Rf, J[S+'e'], e)
        if RH is None: RH = Rf
        D = RH @ Rf.T; d = norm(w-e); h = RH @ s.b.hand0(S)[:, 0]*1.; h0 = Rf @ s.b.hand0(S)[:, 0]; pr = lambda v: norm(v-d*(v @ d)); a = np.arctan2(np.cross(pr(h0), pr(h)) @ d, pr(h0) @ pr(h)); s.turn = getattr(s, 'turn', {}); s.turn[S] = round(float(np.degrees(a))); s.B[S+'Turn'] = about(axis_mat(d, a) @ Rf, J[S+'e'], e); s.B[S+'Hand'] = about(RH, J[S+'w'], w); s.curl[S] = fist
        H = RH @ s.b.hand0(S); s.H[S] = (w, e, H)
    def hold(s, S, at, thumb, palm, pole, fist=1., free=0.):
        """Close the fist round `at`, the thumb along `thumb`, the palm facing `palm`. Up to `free` degrees round the shaft the
        palm may turn from there, to wherever the wrist bends and twists least."""
        x = norm(thumb); z0 = np.asarray(palm, float); z0 = norm(z0-x*(z0 @ x)); H0 = s.b.hand0(S); J = s.b.J; best = None
        for q in np.radians(np.arange(-free, free+1, 10.) if free else [0.]):
            z = axis_mat(x, q) @ z0; y = np.cross(z, x) if np.linalg.det(H0) > 0 else np.cross(x, z); H = np.stack([x, y, z], 1); RH = H @ H0.T; o = np.asarray(at, float)-H @ GRIP; s._arm(S, o+RH @ (J[S+'w']-J[S+'o']), RH, pole, fist)
            D = RH @ s.B[S+'Fore'][0].T; cost = np.arccos(np.clip((np.trace(D)-1)/2, -1, 1))+.35*abs(np.radians(s.turn[S]))+.15*abs(q)
            if best is None or cost < best[0]: best = (cost, o, RH)
        s._arm(S, best[1]+best[2] @ (J[S+'w']-J[S+'o']), best[2], pole, fist); s.grip = getattr(s, 'grip', {}); s.grip[S] = s.at(S+'Hand', J[S+'o']+H0 @ GRIP); return best[0]+20*s.gap[S]+4*s.shrug[S]
    def hang(s, S, wrist, pole=None, bend=0.):  # an empty hand, as it was modelled
        g = 1 if S == 'L' else -1; s._arm(S, np.asarray(wrist, float), None, [g*.25, 0, -1] if pole is None else pole, bend)
    def pose(s): return s.b.pose(s.B, s.curl)
    def record(s):  # what src/unit-weapons.js reads: the grip lies .82 of the way from wrist to knuckle and .016 towards the palm
        out = {}
        for S in 'RL': w, e, H = s.H[S]; sg = 1 if S == 'R' else -1; g = s.at(S+'Hand', s.b.J[S+'o']+s.b.hand0(S) @ GRIP); y, z = H[:, 1], H[:, 2]; p = g-z*.0155-y*.83*.023; out[S] = [round(float(q), 4) for q in np.r_[p, p+y*.023, e, H[:, 0]*sg, y, z]]
        return out
