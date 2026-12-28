"""The camels: python3 camels.py <dromedary|packcamel> <out.glb>

Two Tripo camels (source/): the bare one that wanders over the land is Chris's own model (1.9 million triangles and 8K colour,
brought down by plain.mjs and reduce.py), the one with saddle and panniers for the camel yard was made from one studio photograph. A camel paces: both legs of one side swing together. Every leg is solved in three joints
from where its foot has to stand, so a planted foot travels back at exactly the speed the animal walks, and stays flat.
Faces +Z, feet on 0, one unit = one tile.
"""
import sys, os, io
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'immortal'))
from build import write, normals
from goats import load, weld, smooth, step
LONG = 1.06                   # muzzle to tail
DUTY = .64                    # share of the cycle a foot is on the ground
# (z, y): where the neck leaves the shoulders, the bottom of its curve, the poll, the muzzle
JOINTS = {'dromedary': [(.15, .51), (.285, .545), (.325, .755), (.49, .745)], 'packcamel': [(.17, .47), (.325, .48), (.33, .645), (.49, .625)]}
# part: z between fore and hind feet; hock, knee, hip, elbow: heights of the joints; top: where a leg melts into the body;
# back, crest: how far back the upright neck and the head reach; face: turns the head of the model straight ahead; toe, lift: how
# a foot leaves the ground; stride: ground covered in one cycle, in the picture's units (camelStride in src/render-camels.js is
# stride*LONG); sink: how far the body goes down for the long reach of the legs
BUILD = {'dromedary': dict(part=-.2, hock=.225, knee=.21, hip=.47, elbow=.43, top=(.33, .47), back=(.16, .24), crest=(.20, .26), face=.22, toe=.34, lift=.8, stride=.50, sink=.022),
         'packcamel': dict(part=0., hock=.225, knee=.205, hip=.43, elbow=.42, top=(.31, .435), back=(.19, .27), crest=(.22, .28), face=0., toe=.55, lift=1.2, stride=.62, sink=.010)}
def rot(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s], [s, c]])   # in (z, y)
class Camel:
    def __init__(s, kind):
        V, s.UV, s.F, s.jpg = load(os.path.join(HERE, 'source', kind+'.glb'))
        B = s.B = BUILD[kind]; V = V*[-1, 1, -1] if kind == 'packcamel' else np.stack([-V[:, 2], V[:, 1], V[:, 0]], 1)
        V[:, 1] -= V[:, 1].min(); low = V[:, 1] < .05
        V[:, 0] -= (V[low & (V[:, 2] > B['part']), 0].mean()+V[low & (V[:, 2] < B['part']), 0].mean())/2
        s.k = LONG/np.ptp(V[:, 2]); s.V = V; s.kind = kind; s.inv = weld(V); x, y, z = V.T
        s.J = np.array(JOINTS[kind]); A, M, H, N = s.J
        def along(P, Q): d = Q-P; L = np.linalg.norm(d); return ((z-P[0])*d[0]+(y-P[1])*d[1])/L, L
        t1, _ = along(A, M); n1 = step(-.07, .10, t1)*step(.09, .20, z); up = step(M[1]+.0, M[1]+.09, y)*n1*step(*B['back'], z)
        hd = np.maximum(step(H[1]-.045, H[1]+.02, y), step(.40, .43, z)*step(H[1]-.10, H[1]-.06, y))*n1*step(*B['crest'], z)
        up = np.maximum(up, hd)
        load_ = (np.abs(x) > .125) | ((kind == 'packcamel') & (y > .40) & (z < .12))
        W = [None, np.where(load_, 0, n1-up), np.where(load_, 0, up-hd), np.where(load_, 0, hd)]
        s.legs = []; limbs = []
        for back in (0, 1):
            for side in (-1, 1):
                sel = low & (x*side > 0) & ((z < B['part']) if back else (z > B['part'])); f = V[sel].mean(0); fz, fx = f[2]-.012, f[0]
                band = lambda h, w=.02: V[(np.abs(y-h) < w) & (x*side > .012) & (np.abs(z-fz-(.0 if back else 0)) < .11) & (np.abs(x) < .15)]
                ank = np.array([band(.055)[:, 2].mean(), .055]); kn = np.array([band(B['hock'] if back else B['knee'])[:, 2].mean(), B['hock'] if back else B['knee']]); hp = np.array([kn[0]+(.075 if back else .0), B['hip'] if back else B['elbow']])
                s.legs.append(dict(back=back, side=side, x=fx, hip=hp, knee=kn, ankle=ank))
                axis = np.interp(y, [ank[1], kn[1], hp[1]], [ank[0], kn[0], hp[0]]); near = 1-step(.055+.05*step(.2, .38, y), .085+.075*step(.2, .38, y), np.abs(z-axis)); near = np.maximum(near, (1-step(.24, .30, y))*((z < B['part']) == bool(back))) if kind == 'dromedary' else near
                L = near*step(.004, .03, x*side)*(1-step(*B['top'], y))*(np.abs(x) < .14)
                lo = L*(1-step(kn[1]-.035, kn[1]+.03, y)); ft = L*(1-step(ank[1]-.018, ank[1]+.016, y)); limbs += [L-lo, lo-ft, ft]
        for a in (0, 2):                                   # it was made in mid-step: on the walk both feet of a pair swing about the same place
            m = (s.legs[a]['ankle'][0]+s.legs[a+1]['ankle'][0])/2
            for l in s.legs[a:a+2]: l['even'] = m-l['ankle'][0] if kind == 'dromedary' else 0.
        tail = step(.40, .46, -z)*step(.0, .10, .60-y)*(np.abs(x) < .05)*(y > .22); s.tail = tail
        rest = 1-sum(W[1:])-sum(limbs); W = np.stack([np.clip(rest, 0, 1)]+W[1:]+limbs, 1)
        s.W = smooth(W/W.sum(1, keepdims=True), s.F, s.inv, 4)
        s.muzzle = (s.W[:, 3] > .9) & (z > .465)
        print(kind, len(V), 'vertices', len(s.F), 'triangles; scale', s.k.round(3), 'head', (hd > .9).sum()); [print('  leg', {k: np.round(v, 3).tolist() if hasattr(v, '__len__') else round(float(v), 3) for k, v in l.items()}) for l in s.legs]
    def leg(s, l, dz, lift, bob, toe):
        """rotations and pivots of thigh, shank and foot for an ankle moved by (dz, lift) while the body rises by bob"""
        h, k, a = l['hip']+[0, bob], l['knee'], l['ankle']; A = np.linalg.norm(l['knee']-l['hip']); B = np.linalg.norm(a-k)
        t = a+[dz, lift]; d = t-h; D = min(np.linalg.norm(d), (A+B)*.9995); base = np.arctan2(d[1], d[0]); c = np.arccos(np.clip((A*A+D*D-B*B)/(2*A*D), -1, 1))
        # hind hocks point back, fore knees forward
        knee = h+A*np.array([np.cos(base+(-c if l['back'] else c)), np.sin(base+(-c if l['back'] else c))])
        ankle = h+D*np.array([np.cos(base), np.sin(base)]); ang = lambda p, q: np.arctan2(*(q-p)[::-1])
        return (ang(h, knee)-ang(l['hip'], k), h, l['hip']), (ang(knee, ankle)-ang(k, a), knee, k), (toe, ankle, a)
    def pose(s, neck=0., turn=0., tip=0., nod=0., feet=None, bob=0., roll=0., sway=0., drop=0.):
        turn += s.B['face']; A, M, H, N = s.J; V = s.V; R = np.eye(3); T = np.array([0, bob, 0.]); out = s.W[:, :1]*(V+T); ang = [None, .66*neck, .34*neck, -(neck-.62*min(neck, 1.5))+nod]
        for i in (1, 2, 3):
            q = [None, A, M, H][i]; p = np.array([0, q[1], q[0]]); c, n = np.cos(ang[i]), np.sin(ang[i]); rx = np.array([[1, 0, 0], [0, c, -n], [0, n, c]])
            y = turn*(.2, .35, .45)[i-1]; cy, ny = np.cos(y), np.sin(y); ry = np.array([[cy, 0, ny], [0, 1, 0], [-ny, 0, cy]]); z = tip*(0, .2, .8)[i-1]; cz, nz = np.cos(z), np.sin(z); r = ry @ rx @ np.array([[cz, -nz, 0], [nz, cz, 0], [0, 0, 1]])
            T = R @ (p-r @ p)+T; R = R @ r; out = out+s.W[:, i:i+1]*(V @ R.T+T)
        body = out.copy() if False else None
        for j, l in enumerate(s.legs):
            dz, lift, toe = feet[j] if feet else (0, 0, 0)
            for i, (a, to, frm) in enumerate(s.leg(l, dz, lift, bob, toe)):
                p = (V[:, [2, 1]]-frm) @ rot(a).T+to; out = out+s.W[:, 4+3*j+i:5+3*j+i]*np.stack([V[:, 0], p[:, 1], p[:, 0]], 1)
        # the body rolls a little over the legs that carry it, and the tail swings
        up = step(.25, .46, V[:, 1]); out[:, 0] += roll*up*(V[:, 1]-.2); out[:, 0] += sway*s.tail*step(.0, .3, .60-V[:, 1])
        return out*s.k
    def step(s, t):
        """the walk at t of a cycle"""
        feet = []
        for l in s.legs:
            f = (t+(.5 if l['side'] > 0 else 0)+(.06 if l['back'] else 0)) % 1; S = s.B['stride']; half = S*DUTY/2
            if f < DUTY: feet.append((l['even']+half-S*f, 0, 0)); continue
            u = (f-DUTY)/(1-DUTY); e = u-np.sin(2*np.pi*u)/(2*np.pi)*.55; feet.append((l['even']-half+2*half*e, .075*np.sin(np.pi*u)**s.B['lift'], -s.B['toe']*np.sin(np.pi*min(1, u*1.35))*(1-u)))
        w = 2*np.pi*t
        return s.pose(neck=.05+.045*np.sin(2*w+.6), nod=-.03*np.sin(2*w+.6), feet=feet, bob=-s.B['sink']+.007*np.sin(2*w-.5), roll=.045*np.sin(w+.35), sway=.07*np.sin(w))
    def reach(s, height):
        lo, hi = 0., 2.3
        for _ in range(30): m = (lo+hi)/2; y = s.pose(m)[s.muzzle, 1].min(); lo, hi = (m, hi) if y > height else (lo, m)
        return lo
def main(kind, out):
    g = Camel(kind); fr = {'idle': g.pose()}
    fr['look0'] = g.pose(-.03, turn=.75, tip=.06); fr['look1'] = g.pose(.06, turn=-.65, tip=-.08); fr['look2'] = g.pose(.16, nod=.10, sway=.05)
    for i in range(8): fr[f'walk{i}'] = g.step(i/8)
    if kind == 'dromedary':
        a = g.reach(.05)
        for i in range(4): fr[f'lower{i}'] = g.pose(a*(i+1)/4)
        fr['graze0'] = g.pose(a*.96, turn=.18, nod=.08); fr['graze1'] = g.pose(a*.96, turn=-.2, nod=-.05)
    for n, v in fr.items(): m = v[g.muzzle]; print(f'{n:7s} muzzle y {m[:,1].min():+.3f} z {m[:,2].max():.3f}  lowest {v[:,1].min():+.4f}  top {v[:,1].max():.3f}')
    names = list(fr); Vs = [fr[n] for n in names]; G = np.zeros(len(g.V), int); Ns = [normals(v, g.F, G, g.V) for v in Vs]
    from PIL import Image
    im = Image.open(io.BytesIO(g.jpg)).convert('RGB'); b = io.BytesIO(); im.save(b, 'PNG'); write(out, names, Vs, Ns, g.F, g.UV, np.zeros(len(g.V)), b.getvalue())
    np.savez(out+'.npz', F=g.F, UV=g.UV, **fr)
if __name__ == '__main__': main(*sys.argv[1:])
