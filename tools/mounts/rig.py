"""Skeletons for the riding units: python3 tools/mounts/rig.py <dir> <out dir> [warelephant horsearcher camelknight]

<dir> holds what tools/mounts/unpack.mjs reads out of the Tripo H3.5 originals: <unit>.pos/.nor/.uv/.idx and <unit>-color.jpg.
Writes <unit>.glb: the same surface with named bones and a weight for every corner, facing +Z as render-assets.js expects.
Joints were measured on the models themselves. Every cloth, saddle and howdah stays with the body; a leg hangs on its own four
bones, and the arms of the riders on three each, so that the game can lay a bow or a sabre into their own hands.
Coordinates here: x ahead, y up, z to the right."""
import sys, json, struct, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))

# joint chains [x, y, z]: hip or shoulder, elbow or stifle, wrist or hock, fetlock, sole
R = {
 'warelephant': dict(
   legs=dict(LF=[(.122, .44, -.078), (.128, .245, -.078), (.129, .105, -.078), (.130, .035, -.079)], RF=[(.098, .44, .080), (.097, .245, .083), (.095, .105, .084), (.095, .035, .087)],
             LH=[(-.235, .44, -.092), (-.242, .245, -.092), (-.242, .105, -.097), (-.240, .035, -.099)], RH=[(-.255, .44, .100), (-.258, .245, .100), (-.262, .105, .104), (-.260, .035, .108)]),
   full=.215, wide=(.115, .075), broad=.16, neck=(.100, .47, 0), neckto=(1, 0), neckat=(.03, .12), head=(.19, .47, 0), seat=(.075, .60, .8), low=.43,
   tail=[(-.360, .43, 0), (-.40, .27, 0)], tailbox=(-.343, .046, .455, .36), trunk=[(.365, .42, .02), (.372, .31, .022), (.365, .20, .022), (.345, .11, .022)]),
 'horsearcher': dict(
   legs=dict(LF=[(.190, .489, -.055), (.172, .363, -.050), (.167, .190, -.044), (.160, .055, -.044)], RF=[(.200, .489, .055), (.207, .363, .055), (.203, .190, .050), (.210, .055, .052)],
             LH=[(-.300, .489, -.060), (-.285, .345, -.058), (-.347, .232, -.058), (-.350, .055, -.062)], RH=[(-.280, .489, .055), (-.250, .345, .055), (-.308, .232, .047), (-.298, .055, .045)]),
   full=.265, wide=(.125, .085), broad=.105, neck=(.185, .60, 0), neckto=(.78, .62), neckat=(-.02, .12), head=(.36, .74, 0), low=.52,
   tail=[(-.362, .55, 0), (-.420, .42, 0)], tailbox=(-.372, .07, .60, .50),
   rider=[(-.035, .635, 0), (-.035, .72, 0)], sit=(.625, .70), front=.13,
   arms=dict(R=[(-.026, .785, .080), (-.012, .687, .092), (.066, .646, .068), (.092, .636, .061)], L=[(-.026, .785, -.078), (-.016, .690, -.098), (.062, .667, -.099), (.090, .664, -.093)])),
 'camelknight': dict(
   legs=dict(LF=[(.020, .452, -.060), (-.006, .319, -.050), (-.030, .196, -.041), (-.044, .050, -.045)], RF=[(.072, .452, .060), (.052, .319, .050), (.048, .196, .039), (.062, .050, .039)],
             LH=[(-.268, .505, -.055), (-.290, .322, -.048), (-.327, .205, -.040), (-.297, .050, -.050)], RH=[(-.285, .505, .055), (-.318, .322, .048), (-.371, .205, .048), (-.362, .050, .059)]),
   full=.27, wide=(.120, .080), broad=.092, neck=(.165, .47, 0), neckto=(.80, .60), neckat=(-.03, .12), head=(.27, .72, 0), low=.40,
   tail=[(-.352, .49, 0), (-.375, .38, 0)], tailbox=(-.352, .034, .51, .43),
   rider=[(-.10, .655, 0), (-.10, .75, 0)], sit=(.64, .72), front=.075,
   arms=dict(R=[(-.105, .815, .084), (-.098, .714, .106), (-.022, .690, .078), (.004, .686, .064)])),
}
def weld(V): _, inv = np.unique(np.round(V*2e4).astype(int), axis=0, return_inverse=True); return inv.ravel()
class Surface:
    def __init__(s, V, F):
        s.inv = weld(V); f = s.inv[F]; e = np.unique(np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1), axis=0); s.e = e[e[:, 0] != e[:, 1]]; s.m = s.inv.max()+1
        s.n = np.bincount(s.inv, minlength=s.m); s.deg = np.bincount(s.e.ravel(), minlength=s.m)
    def one(s, x): return np.stack([np.bincount(s.inv, c, s.m) for c in x.T], 1)/s.n[:, None]          # one value for each place
    def flow(s, x, n, hold=None):                                                                      # weights run along the surface
        w = s.one(x); k = np.ones(s.m) if hold is None else 1-s.one(hold[:, None].astype(float))[:, 0]
        for _ in range(n):
            a = np.zeros_like(w); np.add.at(a, s.e[:, 0], w[s.e[:, 1]]); np.add.at(a, s.e[:, 1], w[s.e[:, 0]]); w += (.5*k)[:, None]*(a/np.maximum(s.deg, 1)[:, None]-w)*(s.deg > 0)[:, None]
        return w[s.inv]
def cloth_of(kind, C):
    r, g, b = C.T; hi, lo = C.max(1), C.min(1); sat = (hi-lo)/np.maximum(hi, .02); hue = np.degrees(np.arctan2(np.sqrt(3)*(g-b), 2*r-g-b)) % 360
    blue = (b > r+.02); red = ((hue < 14) | (hue > 330)) & (sat > .5); gold = (hue > 28) & (hue < 55) & (sat > (.62 if kind == 'camelknight' else .5)) & (hi > .35)
    return blue | red | gold | ((sat > (.42 if kind == 'horsearcher' else .47)) & (kind != 'camelknight'))
def along(P, J):                                                                                        # where on a chain, and how far from it
    best, at, dist = np.full(len(P), 9.), np.zeros(len(P)), None
    for i in range(len(J)-1):
        a, d = J[i], J[i+1]-J[i]; t = np.clip((P-a) @ d/(d @ d), 0, 1); q = np.linalg.norm(P-a-t[:, None]*d, axis=1); m = q < best; best[m] = q[m]; at[m] = i+t[m]
    return at, best
def prepare(kind, P, U, F, img):                                                                        # what lay in hands that now have a weapon to hold
    H, W = img.shape[:2]; r, g, b = img[np.clip((U[:, 1]*H).astype(int), 0, H-1), np.clip((U[:, 0]*W).astype(int), 0, W-1)].T/255.; x, y, z = P.T; hold = np.zeros(len(P), bool)
    if kind == 'camelknight':                                                                           # the rein goes to the left fist alone
        hold = (r > 1.6*g) & (r > 1.3*b) & (b > g) & (y > .58) & (x > .008) & (x < .095) & (z > .03) & (z < .075)
        P = P+(sm(.075, .03, x)*hold)[:, None]*np.array([-.016, .012, -.044])
    return P, hold
def rig(kind, P, U, F, img, hold):
    r = R[kind]; S = Surface(P, F); H, W = img.shape[:2]; C = img[np.clip((U[:, 1]*H).astype(int), 0, H-1), np.clip((U[:, 0]*W).astype(int), 0, W-1)]/255.
    cloth = S.flow(cloth_of(kind, C)[:, None].astype(float), 3)[:, 0] > .45
    names, par, at = ['Body'], [-1], [(0, .5, 0)]
    def bone(n, p, x): names.append(n); par.append(names.index(p)); at.append(x)
    for l, J in r['legs'].items():
        for i, x in enumerate(J): bone(l+str(i), 'Body' if not i else l+str(i-1), x)
    bone('Neck', 'Body', r['neck']); bone('Head', 'Neck', r['head']); bone('Tail1', 'Body', r['tail'][0]); bone('Tail2', 'Tail1', r['tail'][1])
    for i, x in enumerate(r.get('trunk', [])): bone(f'Trunk{i+1}', 'Head' if not i else f'Trunk{i}', x)
    for i, x in enumerate(r.get('rider', [])): bone(f'Rider{i+1}', 'Body' if not i else 'Rider1', x)
    for s, J in r.get('arms', {}).items():
        for i, x in enumerate(J[:3]): bone(f'Arm{s}{i}', 'Rider2' if not i else f'Arm{s}{i-1}', x)
        bone(f'Grip{s}', f'Arm{s}2', J[3])                                                              # the middle of the fist
    ix = {n: i for i, n in enumerate(names)}; w = np.zeros((len(P), len(names))); x, y, z = P.T
    # legs
    legs = np.zeros(len(P))
    for l, J in r['legs'].items():
        J = np.array(J); side = z*(-1 if l[0] == 'L' else 1) > 0; ys = J[::-1, 1]; cx = np.interp(y, ys, J[::-1, 0])
        near = np.abs(x-cx) < (.13 if l[1] == 'F' else .15); other = np.array(r['legs'][l[0]+('H' if l[1] == 'F' else 'F')]); mine = np.abs(x-cx) < np.abs(x-np.interp(y, other[::-1, 1], other[::-1, 0]))
        bare = ~cloth & (np.abs(z) < r['broad']); k = side*mine*np.where(y < r['full'], np.abs(x-cx) < .10, bare*near*sm(r['wide'][0], r['wide'][1], np.abs(x-cx))*sm(J[0, 1]-.02, r['full']+.02, y))
        b = [sm(J[i+1, 1]-(.03 if i < 2 else .016), J[i+1, 1]+(.03 if i < 2 else .016), y) for i in range(3)]
        for i in range(4): w[:, ix[l+str(i)]] = k*(1 if not i else 1-b[i-1])*(b[i] if i < 3 else 1)
        legs += k
    # neck and head
    n = np.array(r['neck']); d = np.array(r['neckto']); t = (x-n[0])*d[0]+(y-n[1])*d[1]; nk = sm(*r['neckat'], t)*(legs < .01)*sm(r['low']-.06, r['low'], np.where(x > n[0]+.16, 1, y))
    if 'seat' in r: s = r['seat']; m = sm(s[1], s[1]+.03, y)*(x > s[0])*(x < .24); nk = nk*(1-m)+s[2]*m; nk[(x < s[0]) & (y > .5) | (y > .80)] = 0
    if 'rider' in r:
        man = (y > .56) & (x < r['front']); nk[man] = 0
    w[:, ix['Neck']] = nk
    if 'trunk' in r:
        T = np.array(r['trunk']); m = (x > .305) & (np.abs(z-.022) < .043) & (y < .47); tw = m*sm(.46, .40, y); w[:, ix['Neck']] *= 1-tw
        b = [sm(T[i+1, 1]-.03, T[i+1, 1]+.03, y) for i in range(3)]
        for i in range(4): w[:, ix[f'Trunk{i+1}']] = tw*(1 if not i else 1-b[i-1])*(b[i] if i < 3 else 1)
    # tail
    bx, bz, hi, lo = r['tailbox']; T = np.array(r['tail']); m = (x < bx) & (np.abs(z) < bz) & (y < hi) & (~cloth | (y < lo-.03))
    tl = m*sm(hi, lo, y)*sm(bx, bx-.012, x); w *= (1-tl)[:, None]; b = sm(T[1, 1]-.05, T[1, 1]+.05, y); w[:, ix['Tail1']] = tl*b; w[:, ix['Tail2']] = tl*(1-b)
    w[:, 0] = np.clip(1-w.sum(1), 0, 1); w /= w.sum(1, keepdims=True); w = S.flow(w, 6)
    # the rider from his belt up, then his arms, whose bracers and fists must not bend with what they touch
    if 'rider' in r:
        up = (x < r['front'])*(x > -.30)*(np.abs(z) < .15)
        a, b = sm(*r['sit'], y)*up, sm(r['sit'][1]-.01, r['sit'][1]+.06, y)*up; w *= (1-a)[:, None]; w[:, ix['Rider1']] = a*(1-b); w[:, ix['Rider2']] = a*b
        w = S.flow(w, 3)
    free = np.zeros(len(P)); cut = np.zeros(len(P), int); low = np.zeros(len(P), bool)
    for q, (s, J) in enumerate(r.get('arms', {}).items()):
        J = np.array(J); g = 1 if s == 'R' else -1; at_, far = along(P, J); lat = z*g
        hand = np.linalg.norm(P-J[3], axis=1); k = arm_mask(kind, s, P, C, J, at_, far, lat, hand) & ~hold; k = whole(S, F, S.flow(k[:, None].astype(float), 2)[:, 0] > .5)
        cut[k] = q+1; low[k] = at_[k] > .22                                                             # hard all along the arm, soft only at the shoulder
        k = S.flow((k*sm(.02, .30, at_))[:, None], 4, at_ > .30)[:, 0]
        w *= (1-k)[:, None]; e = sm(.86, 1.14, at_); h = sm(1.90, 2.05, at_)
        w[:, ix[f'Arm{s}0']] += k*(1-e); w[:, ix[f'Arm{s}1']] += k*e*(1-h); w[:, ix[f'Arm{s}2']] += k*h; free += k
    return names, par, np.array(at, float), w, cut, low, S
def arm_mask(kind, s, P, C, J, at, far, lat, hand):
    x, y, z = P.T
    if kind == 'horsearcher': upper = (at < 1) & (far < .058) & (lat > .058-.004*(y < .74)) & (x < .045) & (x > -.085); fore = (at >= 1) & (at < 2) & (far < .040) & (lat > .040)
    else: upper = (at < 1) & (far < .066) & (lat > .062) & (x < -.050) & (x > -.152); fore = (at >= 1) & (at < 2) & (far < .042)
    fist = (at >= 2) & (hand < .034)
    return upper | fore | fist
def pieces(m, e):                                                                                       # connected parts: the smallest place number in each
    c = np.arange(m)
    while True:
        o = c.copy(); np.minimum.at(c, e[:, 0], c[e[:, 1]]); np.minimum.at(c, e[:, 1], c[e[:, 0]]); c = c[c]
        if (o == c).all(): return c
def whole(S, F, k):                                                                                     # one arm in one piece, and no specks of the body in it
    m = np.zeros(S.m, bool); m[S.inv[k]] = True
    c = pieces(S.m, S.e[m[S.e].all(1)]); n = np.bincount(c[m], minlength=S.m); m &= c == n.argmax()
    c = pieces(S.m, S.e[~m[S.e].any(1)]); n = np.bincount(c[~m], minlength=S.m); m |= n[c] < 60
    return m[S.inv]
def loops(nxt):                                                                                         # every ring in a set of edges, open ends closed
    left = sum(map(len, nxt.values())); ends = {k for l in nxt.values() for k in l}
    while left:
        a = next((k for k in nxt if nxt[k] and k not in ends), None) or next(k for k in nxt if nxt[k]); path = [a]
        while nxt.get(a):
            a = nxt[a].pop(); left -= 1
            if a in path: i = path.index(a); yield path[i:]; path = path[:i+1]
            else: path.append(a)
        if len(path) > 2: yield path
def split(P, N, U, F, w, cut, low, S, C):
    """Part the arms from the body. The originals are one skin, so an arm that lay against the ribs shares its surface with them:
    every triangle goes to one side, both sides get corners of their own, and the two openings are closed with a patch."""
    c = cut[F]; mixed = c.max(1) != c.min(1); hard = mixed & (low[F].sum(1) >= (c > 0).sum(1)); soft = mixed & ~hard
    side = np.where(hard, np.sort(c, 1)[:, 1], c.min(1)); wrong = hard[:, None] & (c != side[:, None])
    v, at = np.unique(F[wrong]*4+np.repeat(side[:, None], 3, 1)[wrong], return_inverse=True); v, own = v//4, v % 4; W = w[v].copy()
    for t in np.unique(own): ok = np.flatnonzero(cut == t); m = own == t; W[m] = w[ok[((P[ok][None]-P[v[m]][:, None])**2).sum(2).argmin(1)]]
    pull = np.zeros((len(v), 3)); n = np.zeros(len(v)); i, j = np.nonzero(wrong)                         # no spikes: an arm's border lies back on the arm
    for k in range(3): ok = ~wrong[i, k]; np.add.at(pull, at[ok], P[F[i[ok], k]]); np.add.at(n, at[ok], 1)
    X = np.where((own > 0)[:, None], P[v]*.1+.9*pull/np.maximum(n, 1)[:, None], P[v])
    F = F.copy(); F[wrong] = len(P)+at; inv = np.r_[S.inv, S.inv[v]]; P, N, U, w = np.r_[P, X], np.r_[N, N[v]], np.r_[U, U[v]], np.r_[w, W]
    if len(set(cut)) == 3:                                                                              # the reins between the archer's fists would hang in the air: out with them
        x, y, z = P[F].mean(1).T; side = np.where((side == 0) & ~soft & (x > .022) & (x < .13) & (y > .640) & (y < .69) & (np.abs(z) < .075), 9, side)
    # openings: edges between two sides, walked ring by ring
    Q = np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]; E = inv[Q]; T = np.tile(side, 3); live = ~np.tile(soft, 3) & (E[:, 0] != E[:, 1]); pair = {}
    for i in np.flatnonzero(live): pair.setdefault((min(E[i]), max(E[i])), []).append(i)
    ring, corner = {}, {}
    for l in pair.values():
        if len({T[i] for i in l}) > 1:
            for i in l: ring.setdefault(T[i], {}).setdefault(E[i, 1], []).append(E[i, 0]); corner[T[i], E[i, 0]], corner[T[i], E[i, 1]] = Q[i]
    out = [P], [N], [U], [w], [F]; n = len(P); caps = 0; sides = []; H, X, _ = C.shape; C = C[np.clip((U[:, 1]*H).astype(int), 0, H-1), np.clip((U[:, 0]*X).astype(int), 0, X-1)].astype(float)
    for t, nxt in ring.items():
        for loop in loops(nxt):
            if len(loop) < 3: continue
            q = np.array([corner[t, k] for k in loop]); L = q[patch(P[q])]; m = np.cross(P[L[:, 1]]-P[L[:, 0]], P[L[:, 2]]-P[L[:, 0]]); m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)
            for o, x in zip(out, (P[L].reshape(-1, 3), np.repeat(m, 3, 0), np.repeat(U[L[np.arange(len(L)), np.abs(C[L]-np.median(C[q], 0)).sum(2).argmin(1)]], 3, 0), w[L].reshape(-1, w.shape[1]), np.arange(L.size).reshape(-1, 3)+n)): o.append(x)
            n += L.size; caps += len(L); sides.append(np.full(len(L), t))
    P, N, U, w, F = (np.concatenate(o) for o in out); side = np.concatenate([side]+sides)
    keep = side != 9; caps -= int((~keep[len(keep)-caps:]).sum()); F, side = F[keep], side[keep]
    return P, N, U, w, F, side, int(hard.sum()), caps
def round_off(P, N, U, w, F, side, caps, arms):
    """The inner half of an arm never had a surface of its own, so it gets that of the outer half: mirrored in the plane through
    shoulder, elbow and wrist. Shoulder piece and fist stay as they are."""
    for t, (s, J) in enumerate(arms.items(), 1):
        J = np.array(J); m = np.cross(J[1]-J[0], J[2]-J[1]); m /= np.linalg.norm(m); m *= np.sign(m[2])*(1 if s == 'R' else -1); d = (P-J[0]) @ m; at, _ = along(P, J)
        lid = np.arange(len(F)) >= len(F)-caps; lid &= (side == t) & (at[F].min(1) < 1.86)
        mid = lid | (side == t) & (at[F].mean(1) > .30) & (at[F].mean(1) < 1.90); out = mid & ~lid & (d[F].mean(1) > 0); G = F[out]
        inv = weld(P); f = inv[G]; e = np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1); u, n = np.unique(e, axis=0, return_counts=True); rim = np.zeros(inv.max()+1, bool); rim[u[n == 1]] = True
        used = np.unique(G); lie = used[(rim[inv[used]] & (np.abs(d[used]) < .02)) | (d[used] < 0)]; P = P.copy(); P[lie] -= d[lie, None]*m; d = (P-J[0]) @ m
        look = np.zeros(len(P), int); look[used] = np.arange(len(used))+len(P); Q = P[used]-2*d[used, None]*m; M = N[used]-2*(N[used] @ m)[:, None]*m
        F = np.r_[look[G][:, ::-1], F[~(mid & ~out)]]; side = np.r_[np.full(len(G), t), side[~(mid & ~out)]]; caps -= int(lid.sum()); P, N, U, w = np.r_[P, Q], np.r_[N, M], np.r_[U, U[used]], np.r_[w, w[used]]
    return P, N, U, w, F
def patch(p):                                                                                           # the smallest surface over a ring of points
    n = len(p); cost = np.zeros((n, n)); via = np.zeros((n, n), int)
    for g in range(2, n):
        for i in range(n-g):
            j = i+g; m = np.arange(i+1, j); a = np.linalg.norm(np.cross(p[m]-p[i], p[j]-p[i]), axis=1)+cost[i, m]+cost[m, j]; k = a.argmin(); cost[i, j] = a[k]; via[i, j] = m[k]
    out, todo = [], [(0, n-1)]
    while todo:
        i, j = todo.pop()
        if j-i > 1: m = via[i, j]; out.append((i, m, j)); todo += [(i, m), (m, j)]
    return np.array(out)
def write(path, names, par, at, w, P, N, U, F, img):
    turn = lambda v: np.stack([-v[:, 2], v[:, 1], v[:, 0]], 1); P, N, at = turn(P), turn(N), turn(at)
    o = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, o, 1); q[q < .004] = 0; q /= q.sum(1, keepdims=True); o[q == 0] = 0
    bn, views, acc = b'', [], []
    def add(a, typ, comp, target=None, mm=False):
        nonlocal bn; bn += b'\0'*(-len(bn) % 4); v = dict(buffer=0, byteOffset=len(bn), byteLength=a.nbytes); target and v.update(target=target); views.append(v); bn += a.tobytes()
        c = dict(bufferView=len(views)-1, componentType=comp, count=len(a), type=typ); mm and c.update(min=a.min(0).tolist(), max=a.max(0).tolist()); acc.append(c); return len(acc)-1
    A = dict(POSITION=add(P.astype('<f4'), 'VEC3', 5126, 34962, True), NORMAL=add(N.astype('<f4'), 'VEC3', 5126, 34962), TEXCOORD_0=add(U.astype('<f4'), 'VEC2', 5126, 34962), JOINTS_0=add(o.astype('u1'), 'VEC4', 5121, 34962), WEIGHTS_0=add(q.astype('<f4'), 'VEC4', 5126, 34962))
    I = add(F.astype('<u4').ravel(), 'SCALAR', 5125, 34963); ibm = np.tile(np.eye(4), (len(at), 1, 1)); ibm[:, 3, :3] = -at; B = add(ibm.astype('<f4').reshape(len(at), 16), 'MAT4', 5126)
    bn += b'\0'*(-len(bn) % 4); views.append(dict(buffer=0, byteOffset=len(bn), byteLength=len(img))); bn += img; bn += b'\0'*(-len(bn) % 4)
    n = len(names); nodes = [dict(name=m, translation=(at[i]-(at[par[i]] if par[i] >= 0 else 0)).tolist(), **({'children': c} if (c := [j for j in range(n) if par[j] == i]) else {})) for i, m in enumerate(names)]
    nodes += [dict(name='mount', mesh=0, skin=0), dict(name='rig', children=[0, n])]
    g = dict(asset=dict(version='2.0', generator='tools/mounts/rig.py'), scene=0, scenes=[dict(nodes=[n+1])], nodes=nodes, skins=[dict(joints=list(range(n)), inverseBindMatrices=B, skeleton=0)],
      meshes=[dict(primitives=[dict(attributes=A, indices=I, material=0)])], materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0))], textures=[dict(source=0)], images=[dict(bufferView=len(views)-1, mimeType='image/jpeg')], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(bn))])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28+len(j)+len(bn))+struct.pack('<I4s', len(j), b'JSON')+j+struct.pack('<I4s', len(bn), b'BIN\0')+bn)
def read(d, kind):
    f = lambda e, t, c: np.fromfile(f'{d}/{kind}.{e}', t).reshape(-1, c)
    return f('pos', '<f4', 3).astype(float), f('nor', '<f4', 3).astype(float), f('uv', '<f4', 2).astype(float), f('idx', '<u4', 3).astype(int)
if __name__ == '__main__':
    d, out = sys.argv[1:3]
    for kind in sys.argv[3:] or R:
        P, N, U, F = read(d, kind); img = np.asarray(Image.open(f'{d}/{kind}-color.jpg').convert('RGB').resize((1024, 1024), Image.BOX)); Q = P; P, hold = prepare(kind, P, U, F, img); F = F[np.ptp(np.linalg.norm(P-Q, axis=1)[F], 1) < .012]; names, par, at, w, cut, low, S = rig(kind, P, U, F, img, hold); P, N, U, w, G, side, parted, caps = split(P, N, U, F, w, cut, low, S, img); P, N, U, w, G = round_off(P, N, U, w, G, side, caps, R[kind].get('arms', {}))
        write(f'{out}/{kind}.glb', names, par, at, w, P, N, U, G, open(f'{d}/{kind}-color.jpg', 'rb').read()); print(kind, len(P), len(G), 'parted', parted, 'patched', caps, {n: int((w[:, i] > .5).sum()) for i, n in enumerate(names)})
