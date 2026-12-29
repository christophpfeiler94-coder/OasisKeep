"""What the hands of each foot soldier do, frame by frame. See rig.py."""
import numpy as np
from rig_foot import *
def grip(h, k=.85, c=.016): h = np.array(h).reshape(6, 3); return h[0]*(1-k)+h[1]*k+h[5]*c, h
def archer(f, n, old, tr):
    c = f.c
    if n.startswith('attack'):
        gL, L = grip(old['L'], .8, .015); gR, R = grip(old['R']); f.hold('L', gL, -L[3], L[5], L[2]-(L[0]+f.at('Chest', f.b.J['Ls']))/2, free=60)
        f.hold('R', gR, R[3], R[5], R[2]-(R[0]+f.at('Chest', f.b.J['Rs']))/2, free=40)
    else:
        P = f.at('Chest', np.array([.205, .585, .125])); idle = np.array([.205, .585, .125])+c; at = idle+(P-idle)*.8; at[2] += .25*(old['Lz']); up = norm([.08, 1, .34]); f.hold('L', at, up, [-1, .05, .25], [.5, -.3, -1])
        w = np.array(old['R'][:3]); s0 = f.at('Chest', f.b.J['Rs']); f.hang('R', [s0[0]-.062, w[1]+.0, s0[2]+(w[2]-c[2]+.03)*.95+.01])
THRUST = {  # rear grip from the middle of his hips, the way the point looks, from hand to hand
    'attack0': ([-.150, .075, .030], [.20, .26, 1], .25), 'attack1': ([-.170, .085, -.085], [.13, .10, 1], .26), 'attack2': ([-.150, .110, .050], [.09, .04, 1], .26),
    'attack3': ([-.125, .130, .175], [.05, .0, 1], .29), 'attack4': ([-.130, .125, .140], [.06, .02, 1], .28), 'attack5': ([-.145, .095, .060], [.16, .18, 1], .25)}
def spearman(f, n, old, tr):
    c = f.c
    if n in THRUST:  # both hands on the shaft: the right one drives it, the left one guides
        at, d, span = THRUST[n]; g = f.hips+at; d = norm(d); f.hold('R', g, d, [1, .25, 0], [-.9, -.1, -1], free=120); f.hold('L', g+d*span, d, [-.55, .8, 0], [.5, -1, -.3], free=120)
    else:
        q = np.array([-.205, .610, .125]); P = f.at('Chest', q); at = q+c+(P-q-c)*.8; at[2] += .2*old['Rz']; f.hold('R', at, [0, 1, .12], [1, 0, .15], [-.45, -.4, -1])
        w = np.array(old['L'][:3]); s0 = f.at('Chest', f.b.J['Ls']); f.hang('L', [s0[0]+.060, w[1]+.045, s0[2]+(w[2]-c[2])*.95+.01])
POSES = dict(archer=archer, spearman=spearman)
REACH = np.arange(.15, .25, .02)       # from hand to hand on his shovel
LIFT = {'work3': ([.105, .680, .075], [-.28, -.74, .61]), 'work4': ([.170, .735, .080], [-.68, -.55, .48])}   # the load comes up: steep enough for both wrists
TOP = .70  # where on the old shovel (its shaft along Y, its hollow to +Z) the new one is held at the top
def slave(f, n, old, tr):
    Q = lambda y: tr.to('Tool', n, [-.235, y, .090]); R, _ = tr.M('Tool', n); d, face = R @ -Y, R @ Z
    if n.startswith('work'):  # both hands on the shaft: the left at the end, the right half way down
        g = Q(TOP)+d*.045
        if n in LIFT: g, d = np.array(LIFT[n][0]), norm(LIFT[n][1]); face = norm(Y-d*d[1])
        elbow = {'work3': [.8, -.5, -.5], 'work4': [.6, -1, -.9]}.get(n, [.6, -1, -.4])
        f.hold('L', g+d*.02, -d, [-.6, 0, -1], elbow, free=180); c = [f.hold('R', g+d*q, -d, [.3, .4, 1], [-1, -.1, -.6], free=180) for q in REACH]; q = REACH[int(np.argmin(c))]; f.cost = (f.hold('L', g+d*.02, -d, [-.6, 0, -1], elbow, free=180), f.hold('R', g+d*q, -d, [.3, .4, 1], [-1, -.1, -.6], free=180), q); f.tool = np.r_[g, d, np.cross(d, face)]
    else:                     # the shovel goes along at his right, its blade just off the ground
        g = Q(.655)*[1, 1, 1]+[.012, 0, .015]; f.hold('R', g+d*.055, -d, [1, 0, .2], [-.4, -.4, -1]); f.tool = np.r_[g, d, np.cross(d, face)]; swing(f, n, tr)
def swing(f, n, tr):
    m = np.array(tr.t['pts']['LHand']); w = tr.to('LHand', n, m); s0 = f.at('Chest', f.b.J['Ls']); f.hang('L', [s0[0]+.082, w[1]+.052, s0[2]+(w[2]-m[2])*.92+.015])
def torch(f, n, old, tr):
    g = tr.to('RHand', n, tr.t['pts']['RHand']); d = norm(np.array(old['tip'])-g); f.hold('R', g, d, [1, .2, 0], [-.6, -.5, -1], free=50); f.tool = np.r_[g, d, [1, 0, 0]]; swing(f, n, tr)
POSES.update(slave=slave, torch=torch)
# ---- the men with new bodies since 29 December: swordsman, halberdier, engineer, hakim. tracks.json has their former arms too: wrist, knuckle,
# elbow, shoulder, then the hand's thumb side, fingers and palm; and what they held: its grip, the way it points, its side.
def arm(tr, n, S): return np.array(tr.t['arms'][n][S], float).reshape(7, 3)
def bend(a): p = a[2]-(a[3]+a[0])/2; return p if np.linalg.norm(p) > .012 else np.array([0, 0, -1.])
def follow(f, tr, n, S, out=0., up=0., ahead=0.):  # an empty arm swings as it did, longer or shorter as his own is
    g, a, J = 1 if S == 'L' else -1, arm(tr, n, S), f.b.J; ln = lambda *p: sum(np.linalg.norm(q-r) for q, r in zip(p, p[1:])); k = ln(J[S+'s'], J[S+'e'], J[S+'w'])/ln(a[3], a[2], a[0])
    return f.at('Chest', J[S+'s'])+(a[0]-a[3])*k+[g*out, up, ahead], bend(a)+[g*.03, 0, -.02]
def gear(f, at, up, side): f.tool = np.r_[at, norm(up), side]
def halberdier(f, n, old, tr):
    t = np.array(tr.t['tool'][n]).reshape(3, 3); u = norm(t[1])
    if n.startswith('attack'):  # one fist drives it, the other guides it, as far apart as the shaft allows
        t[0] += [-.01, -.075, 0]; g = t[0]-u*.282; f.hold('R', g, u, [1, .2, 0], [-.6, -.6, -.6], free=90); f.hold('L', g+u*.215, u, [-.5, .9, 0], [.5, -1, -.1], free=60); gear(f, t[0], u, t[2])
    else:
        t[0] += [-.082, 0, .012]; m = arm(tr, n, 'R')[:2].mean(0); g = t[0]+u*((m-t[0]) @ u-.015); f.hold('R', g, u, [1, 0, .25], [-.5, -.4, -1], free=40); gear(f, *t); w, p = follow(f, tr, n, 'L', .055); f.hang('L', w, p)
MID, TALL = (-.0060, -.0047), .99912   # of the engineer at rest: the middle and the height of his figure
def engineer(f, n, old, tr):
    if n in tr.t['tool']:
        t = np.array(tr.t['tool'][n]).reshape(3, 3); u = norm(t[1]); swing_ = n[:4] in ('atta', 'work')
        if not swing_: t[0] += [-.040, 0, .012]
        for _ in range(4):   # his arms are shorter than they were: the hammer comes nearer until both hands reach it
            f.hold('R', t[0]-u*.0094, u, [1, 0, .2] if not swing_ else [1, .3, -.2], [-.8, -.8, -.5], free=60 if not swing_ else 150)
            if n.startswith('work'): f.hold('L', t[0]+u*.056, u, [-1, .3, -.2], [.8, -.8, -.5], free=150)
            far = max((f.shrug[S], S) for S in ('LR' if n.startswith('work') else 'R'))
            if far[0] < .016: break
            t[0] = t[0]+norm(f.at('Chest', f.b.J[far[1]+'s'])-t[0])*(far[0]-.010)
        gear(f, *t)
        if not n.startswith('work'): w, p = follow(f, tr, n, 'L', .05); f.hang('L', w, p)
    else:   # hands on the bar or the winch (src/siege-crew.js, in tiles: he is .6 tall)
        for S in 'LR': w, p = follow(f, tr, n, S, .05) if S == 'L' else (f.at('Chest', f.b.J['Rs'])-[.05, .2, 0], X); f.hang(S, w, p)
        f.floor = f.pose()[:, 1].min()   # the game sets every pose down on its lowest point
        for S, g in (('R', -1), ('L', 1)):
            if n.startswith('winch') and S == 'L': w, p = follow(f, tr, n, 'L', .05); f.hang('L', w, p); continue
            a = 2*np.pi*int(n[5:] or 0)/12 if n.startswith('winch') else 0
            at = np.array([-(.06+.073*np.cos(a)), .393+.073*np.sin(a), .132] if n.startswith('winch') else [g*.069, .407, .178])*TALL/.6+[MID[0], f.floor, MID[1]]
            f.hold(S, at, [-g, 0, 0], [0, -.6, 1], [g*.8, -1, -.3], free=70); f.bar = getattr(f, 'bar', {}); f.bar[S] = at
        f.tool = np.r_[f.grip['R'], np.zeros(6)]
def hakim(f, n, old, tr):
    for S in 'LR':
        w, p = follow(f, tr, n, S, .05 if not n.startswith('attack') else .0)
        if n.startswith('attack'): a = arm(tr, n, S); f._arm(S, w, a[4:].T @ f.b.hand0(S).T, p, 0)
        else: f.hang(S, w, p)
def swordsman(f, n, old, tr):
    R, L = (np.array(old[S], float).reshape(6, 3) for S in 'RL'); fight = n.startswith('attack'); g = R[0]*.15+R[1]*.85+R[5]*.018; u = R[3]+(0 if fight else R[4]*.35); u = norm(u)
    if n == 'idle': u = norm(u-[.5, .42, 0])
    if not fight: g = g+[-.05, 0, .012]
    if n.startswith('walk'): u = norm(u*.45+norm([-.22, -.42, 1]))   # on the march the point stays low and ahead
    f.hold('R', g, u, R[5], [-.8, -.8, -.6] if not fight else R[2]-(R[0]+f.at('Chest', f.b.J['Rs']))/2, free=40); gear(f, f.grip['R'], u, -f.H['R'][2][:, 1])
    w = L[0]+([.035, 0, .01] if not fight else [0, 0, 0]); f._arm('L', w, None, L[2]-(L[0]+f.at('Chest', f.b.J['Ls']))/2+[.02, 0, 0], .55)
    w, e, H = f.H['L']; ax = norm(w-e); out = -(L[5]-ax*(L[5] @ ax)); out = norm(out); f.back = np.r_[w*.62+e*.38+out*.052, out, ax]
POSES.update(halberdier=halberdier, engineer=engineer, hakim=hakim, swordsman=swordsman)
