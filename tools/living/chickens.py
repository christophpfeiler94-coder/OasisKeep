"""The hens and the rooster of the yards: python3 chickens.py <hen|rooster> <out.glb>

Two Tripo H3.5 birds (source/), each made from one Nano Banana 3 studio picture. One skin: the neck bends in three joints and
stretches, the body tips forward over the hips until the beak is on the ground, the bare shanks swing from the hock while the foot
stays flat, and the feathers of the thigh follow. walk0-7 is one full stride (two steps), the head held back and thrust forward
at every step as birds do. Faces +Z, feet on 0, one unit = one tile.
"""
import sys, os, io
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'immortal'))
from build import write, normals
from goats import load, weld, smooth, step
LONG = {'hen': .205, 'rooster': .255}          # beak to tail
GROUND = .004                                  # how close the beak comes
STEP, STANCE = .125, .6                        # how far a foot goes ahead and behind (in lengths), and its share of the stride on the ground
# in the picture's own units (beak to tail about 1), z and y: where the neck leaves the shoulders, its middle, the poll, the tip of the beak
JOINTS = {'hen': [(.180, .110), (.295, .265), (.370, .365), (.500, .330)], 'rooster': [(.190, .100), (.300, .235), (.375, .345), (.500, .310)]}
HIP = (-.030, -.150)                           # the body tips over this: how far behind the hocks, and its height
HOCK, ANKLE = -.285, -.415                     # heights of the bare shank's two ends
def rot(a): c, n = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -n], [0, n, c]])      # a > 0 tips +Z down
class Bird:
    def __init__(s, kind):
        V, s.UV, s.F, s.jpg = load(os.path.join(HERE, 'source', kind+'.glb'))
        if kind == 'hen': V = np.stack([-V[:, 2], V[:, 1], V[:, 0]], 1)
        s.floor = np.percentile(V[:, 1], .2); s.V = V; s.k = LONG[kind]; s.J = np.array(JOINTS[kind]); x, y, z = V.T
        shin = (y > ANKLE) & (y < HOCK-.02); V[:, 0] -= (V[shin & (x > 0), 0].mean()+V[shin & (x < 0), 0].mean())/2
        A, M, H, N = s.J
        def along(P, Q): d = Q-P; L = np.linalg.norm(d); return ((z-P[0])*d[0]+(y-P[1])*d[1])/L, L
        t1, _ = along(A, M); t2, _ = along(M, H); t0, L0 = along(A, H); n1 = step(-.10, .10, t1); n2 = step(-.07, .07, t2)*n1
        hd = np.maximum(step(L0-.07, L0+.01, t0), step(H[0]+.02, H[0]+.06, z)*step(.10, .16, y)); n2 = np.maximum(n2, hd); n1 = np.maximum(n1, n2)
        s.inv = weld(V); s.W = smooth(np.stack([1-n1, n1-n2, n2-hd, hd], 1), s.F, s.inv, 5); s.beak = z > z.max()-.012
        # the legs: how far each corner belongs to the left or right one, and to its shank or foot
        s.leg = np.stack([step(-.10, HOCK+.01, y)*step(.012, .045, g*x) for g in (1, -1)], 1); s.leg[y < HOCK-.01] = np.stack([x > 0, x < 0], 1)[y < HOCK-.01]
        s.leg = smooth(np.c_[s.leg, 1-s.leg.sum(1)], s.F, s.inv, 3)[:, :2]; s.shank = step(HOCK+.03, HOCK-.01, y); s.foot = step(ANKLE+.02, ANKLE-.012, y)
        s.hock, s.ankle = [], []
        for g in (1, -1):
            q = (g*x > .02); a = q & (abs(y-ANKLE-.02) < .015); b = q & (abs(y-HOCK+.015) < .015); s.ankle.append(np.array([V[a, 0].mean(), ANKLE, V[a, 2].mean()])); s.hock.append(np.array([V[b, 0].mean(), HOCK, V[b, 2].mean()]))
        print(kind, len(V), 'vertices', len(s.F), 'triangles; head', (hd > .9).sum(), 'ankles', np.round(s.ankle, 3).tolist(), 'hocks', np.round(s.hock, 3).tolist())
    def pose(s, a=0., tip=0., reach=0., turn=0., tilt=0., nod=0., thrust=0., bob=0., feet=((0, 0, 0), (0, 0, 0))):
        """a: how far the neck comes down (radians, shared by its joints); tip: the body over the hips; reach: the neck grows longer;
        turn, tilt: the head looks aside and leans; thrust: the head forward; feet: ahead, up and toes down for the left and the right"""
        A, M, H, N = s.J; piv = [None, A, M, H]; R = rot(tip); hip = np.array([0, HIP[1], (s.hock[0][2]+s.hock[1][2])/2+HIP[0]]); T = hip-R @ hip+[0, bob, 0]; out = s.W[:, :1]*(s.V @ R.T+T); ang = [0, .55*a, .45*a, -.35*a+nod]
        for i in (1, 2, 3):
            p = np.array([0, piv[i][1], piv[i][0]]); y = turn*(.2, .35, .45)[i-1]; cy, ny = np.cos(y), np.sin(y); w = tilt*(0, .2, .8)[i-1]; cz, nz = np.cos(w), np.sin(w)
            r = np.array([[cy, 0, ny], [0, 1, 0], [-ny, 0, cy]]) @ rot(ang[i]) @ np.array([[cz, -nz, 0], [nz, cz, 0], [0, 0, 1]])
            T = R @ (p-r @ p)+T; R = R @ r
            if i > 1: d = np.array([0, piv[i][1]-piv[i-1][1], piv[i][0]-piv[i-1][0]]); T = T+R @ d*reach+[0, 0, thrust*(.4, .6)[i-2]]
            out = out+s.W[:, i:i+1]*(s.V @ R.T+T)
        for k, (z, y, toe) in enumerate(feet):
            an, hk = s.ankle[k], s.hock[k]; d = hk-an; to = an+[0, y, z]; L = np.hypot(d[1], d[2]); dz = d[2]-z*.72
            up = np.array([d[0], np.sqrt(L*L-dz*dz), dz]); sw = np.arctan2(d[2], d[1]); sw = np.arctan2(up[2], up[1])-sw
            shank = (s.V-an) @ rot(sw).T+to; foot = (s.V-an) @ rot(toe).T+to; thigh = s.V+(to+up-hk)
            q = foot*s.foot[:, None]+shank*(1-s.foot)[:, None]; q = q*s.shank[:, None]+thigh*(1-s.shank)[:, None]; w = s.leg[:, k:k+1]; out = out*(1-w)+q*w
        out = out.copy(); out[:, 1] = np.maximum(out[:, 1]-s.floor, 0); return out*s.k
    def down(s, t, height=GROUND):
        """stooping, t from 0 to 1: at 1 the bend of the neck brings the beak to this height"""
        lo, hi = 0., 2.4; f = lambda a: s.pose(a, tip=.74, reach=.28, nod=-.35)
        for _ in range(40): m = (lo+hi)/2; lo, hi = (m, hi) if f(m)[s.beak, 1].min() > height else (lo, m)
        return s.pose(lo*t, tip=.74*t, reach=.28*t, nod=-.35*t)
def stride(s, u):
    def foot(u):
        u %= 1
        if u < STANCE: return STEP*(1-2*u/STANCE), 0., 0.
        q = (u-STANCE)/(1-STANCE); return STEP*(2*q*q*(3-2*q)-1), .075*np.sin(np.pi*q), .75*np.sin(np.pi*q)*(1-.75*q)
    h = 2*u % 1; hold = 1-2*h/.7 if h < .7 else -1+2*step(0, 1, (h-.7)/.3)
    return s.pose(thrust=.036*hold, bob=.010*np.cos(4*np.pi*u+.6), tip=.03, feet=(foot(u), foot(u+.5)))
def main(kind, out):
    s = Bird(kind); fr = {'idle': s.pose()}
    fr['look0'] = s.pose(-.05, turn=.95, tilt=.12); fr['look1'] = s.pose(-.05, turn=-.95, tilt=-.16); fr['look2'] = s.pose(-.16, reach=.10, turn=.2, tilt=.3)
    for i in range(8): fr[f'walk{i}'] = stride(s, i/8)
    for i in range(3): fr[f'stoop{i}'] = s.down((i+1)/4)
    fr['peck0'] = s.down(1); fr['peck1'] = s.down(1, .034)
    if kind == 'rooster': fr['crow0'] = s.pose(-.22, tip=-.14, reach=.08, nod=.1); fr['crow1'] = s.pose(-.34, tip=-.28, reach=.22, nod=-.36)
    for n, v in fr.items(): b = v[s.beak]; print(f'{n:7s} beak y {b[:, 1].min():+.4f} z {b[:, 2].max():+.3f}  lowest {v[:, 1].min():+.4f}  top {v[:, 1].max():.3f}')
    print('one stride covers', round(2*STEP/STANCE*s.k, 4), 'tiles')
    names = list(fr); Vs = [fr[n] for n in names]; G = np.zeros(len(s.V), int); Ns = [normals(v, s.F, G, s.V) for v in Vs]
    from PIL import Image
    im = Image.open(io.BytesIO(s.jpg)).convert('RGB'); b = io.BytesIO(); im.save(b, 'PNG'); write(out, names, Vs, Ns, s.F, s.UV, np.zeros(len(s.V)), b.getvalue())
if __name__ == '__main__': main(*sys.argv[1:])
