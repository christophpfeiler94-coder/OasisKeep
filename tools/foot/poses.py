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
