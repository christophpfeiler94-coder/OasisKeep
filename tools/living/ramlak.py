"""The Ramlak: python3 ramlak.py <in.glb> <out.glb>

One Tripo H3.5 beast with an 8K picture, made from a painted reference (reduce.py has brought it to game size). It has no legs and
no joints in its body: every vertex learns where along the spine it sits and how far beside and above it, and a pose is a line in
space that the whole body follows. Going, that line lies still on the ground while the beast slides along it, as a snake does.
Its head does have joints: four scythe jaws that swing in from their sockets, and a skull whose halves close on each other. It was
made with all of it wide open; `shut` 0-1 is how far a pose closes it.
Faces +Z, belly on 0, one unit = one tile.

walk0-7  one bend of the body's length (GAIT tiles); rest0-3  it breathes and feels about with its snout
work0-7  digging for spice: it rears up with its jaws spread, strikes, turns the sand over below and pulls free
dive0-7  over and down into a hole HOLE tiles ahead of its middle; rise0-7  out of a hole HOLE tiles behind it
"""
import sys, os, io
import numpy as np
from scipy.ndimage import gaussian_filter1d
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'immortal')]
from build import write, normals
from goats import load, step
LONG = 5.4                    # tips of the jaws to tail
S = LONG/2.7                  # the poses were drawn for a beast of 2.7 tiles
GAIT, SWING = 2.0*S, .62        # tiles one bend covers (render-assets.js), and how far the body turns out of its course in it
HOLE = 1.45*S                  # render-beasts.js, beasts.js
SINK = .05                    # its belly lies this deep in the sand
N = 400
# in the picture's own units (tail to jaws about 1): socket and elbow of an upper and a lower jaw, on its left
JAWS = [((.078, .130, .405), (.125, .150, .440)), ((.078, .060, .415), (.115, .035, .445))]
SWUNG, NARROW = 1.05, .30      # how far a jaw swings in, and how much narrower the closed skull is
class Ramlak:
    def __init__(s, path):
        V, s.UV, s.F, s.jpg = load(path); V = np.stack([-V[:, 2], V[:, 1]-V[:, 1].min(), V[:, 0]], 1); z = V[:, 2]; s.V = V  # Tripo made it facing +X
        # the line of the spine: the middle of every slice, then a curve through them, straight on through the head
        e = np.linspace(z.min(), .30, 33); m = (e[1:]+e[:-1])/2
        x = np.array([(np.percentile(q, 2)+np.percentile(q, 98))/2 for q in (V[(z >= a) & (z <= b), 0] for a, b in zip(e, e[1:]))]); P = np.polyfit(np.r_[m, .36, .42, .48], np.r_[x, 0, 0, 0], 7)
        g = np.linspace(z.min()-.02, z.max()+.02, 2000); c = np.stack([np.polyval(P, np.clip(g, m[0], .48)), g], 1); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
        s.line = g, c, t, np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
        q = s.place(V)[0]; s.k = LONG/np.ptp(q); s.tail = q.min(); s.mid = .062*s.k; s.sockets()
        a, y = s.place(V)[1]*s.k, V[:, 1]*s.k; print(len(V), 'vertices', len(s.F), 'triangles; wide', np.ptp(a).round(2), 'high', np.ptp(y).round(2))
    def place(s, V):
        """how far along the spine, and how far beside it"""
        g, c, t, arc = s.line; z = V[:, 2]; w = z.copy()
        for _ in range(12): d = (V[:, 0]-np.interp(w, g, c[:, 0]))*np.interp(w, g, t[:, 0])+(z-w)*np.interp(w, g, t[:, 1]); w = np.clip(w+d, g[0], g[-1])
        return np.interp(w, g, arc), (V[:, 0]-np.interp(w, g, c[:, 0]))*np.interp(w, g, t[:, 1])-(z-w)*np.interp(w, g, t[:, 0])
    def sockets(s):
        """which jaw a vertex belongs to, and how much of the swing it takes"""
        s.jaws = []
        for A, B in JAWS:
            for side in (-1, 1):
                a, b = np.array([side, 1, 1])*A, np.array([side, 1, 1])*B; d = (b-a)/np.linalg.norm(b-a); p = s.V-a; t = p@d; off = np.linalg.norm(p-t[:, None]*d, axis=1)
                w = step(-.004, .020, t)*np.where(t > .05, 1, 1-step(.030, .040, off))*(s.V[:, 0]*side > .06)*(s.V[:, 2] > .37); up = s.V[:, 1] > .095-.15*(s.V[:, 0]*side-.08); w *= up if A[1] > .095 else ~up
                s.jaws.append((side, a, w))
    def bite(s, shut):
        """the head with its jaws swung in and its skull closed, `shut` of the way"""
        V = s.V.copy()
        for side, a, w in s.jaws:
            f = -side*shut*SWUNG*w; p = V-a; V = a+np.stack([p[:, 0]*np.cos(f)+p[:, 2]*np.sin(f), p[:, 1], -p[:, 0]*np.sin(f)+p[:, 2]*np.cos(f)], 1)
        V[:, 0] *= 1-NARROW*shut*step(.31, .40, s.V[:, 2]); return V
    def along(s, line, shut=.8):
        """line: points at even steps from tail to snout, at the height of the belly"""
        V = s.bite(shut); l, a = s.place(V); l, a, y = (l-s.tail)*s.k, a*s.k, V[:, 1]*s.k
        q = np.linspace(0, LONG, len(line)); t = np.gradient(line, q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
        side = np.cross([0, 1, 0], t); flat = np.linalg.norm(side, axis=1)
        side = np.where(flat[:, None] > .02, side/np.maximum(flat, 1e-6)[:, None], [1, 0, 0]); up = np.cross(t, side); at = lambda f: np.stack([np.interp(l, q, f[:, i]) for i in range(3)], 1)
        # it bends about the middle of the body, not about its belly
        spine = line+np.array([0, s.mid, 0]); return at(spine)+a[:, None]*at(side)+(y-s.mid)[:, None]*at(up)-[0, SINK, 0]
    def turned(s, yaw, pitch, tail=None):
        """a line from how far each point of it turns aside and up; the tail stays, or the middle lies on 0"""
        d = LONG/N; t = np.stack([np.sin(yaw)*np.cos(pitch), np.sin(pitch), np.cos(yaw)*np.cos(pitch)], 1); L = np.r_[np.zeros((1, 3)), np.cumsum(t[:-1]*d, 0)]
        L -= [L[:, 0].mean(), 0, LONG/2 if tail is None else -tail]; return L
def path(pts, soft):
    """a path of even steps through these points, its corners rounded; returns a function of the distance along it"""
    pts = np.array(pts, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; q = np.arange(0, L[-1], .01)
    p = gaussian_filter1d(np.stack([np.interp(q, L, pts[:, i]) for i in range(3)], 1), soft/.01, axis=0, mode='nearest'); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return lambda d: np.stack([np.interp(d, l, p[:, i]) for i in range(3)], 1), l, p
ROAR = [.9, .1, 0, 0, .15, .95, .7, .8]  # it breaks out with its mouth wide open, and snaps it shut as it comes down
def arch(h, wide, sign):  # up out of the hole and down on the sand, lower at the far side
    u = np.linspace(0, np.pi, 40)[1:]; return np.stack([0*u, h*np.sin(u)*(1-.12*u/np.pi), sign*(-HOLE+wide*(1-np.cos(u))/2)], 1)
def main(src, out):
    r = Ramlak(src); u = np.linspace(0, 1, N); q = u*LONG; fr = {}; keep = {}
    rest = lambda a: r.turned(.38*np.sin(u*5.2+.4)*(1-.3*u)+a*step(.70, .98, u), .34*np.exp(-((u-.82)/.055)**2)-.15*np.exp(-((u-.97)/.05)**2))
    fr['idle'] = r.along(rest(0.))
    # going: the course it follows is a line of even bends; one step slides it on by one of them
    g = np.linspace(-6, 10, 16001); bend = GAIT/np.mean(np.cos(SWING*np.sin(np.linspace(0, 2*np.pi, 721)[:-1]))); a = SWING*np.sin(2*np.pi*g/bend); X = np.cumsum(np.sin(a))*.001; Z = np.cumsum(np.cos(a))*.001
    X -= (X[(g >= 0) & (g < bend)]).mean(); Z -= np.interp(0, g, Z)
    for i in range(8):
        f = i/8*bend; at = f-LONG/2+q; L = np.stack([np.interp(at, g, X), (.035*S)*np.maximum(0, np.sin(2*np.pi*at/bend*2))*step(0, .3, u), np.interp(at, g, Z)-i/8*GAIT], 1); fr[f'walk{i}'] = r.along(L)
    for i in range(4): p = 2*np.pi*i/4; fr[f'rest{i}'] = r.along(rest(.42*np.sin(p)), .8-.25*(i == 2)) 
    # digging: how steeply the front half climbs and falls, in three attitudes, and where the loop stands between them
    b = lambda c, w: np.exp(-((u-c)/w)**2)
    LOW, HIGH, DOWN = .35*b(.80, .06)-.2*b(.95, .08), 1.25*b(.68, .10)-.95*step(.80, .93, u), .88*b(.55, .07)-1.45*step(.61, .76, u)
    tail = -LONG*.5
    for i, (lo, hi, dn, yaw, shut) in enumerate([(.55, .25, .2, 0, .6), (.15, .85, 0, .10, .1), (0, 1.05, 0, .12, 0), (0, .45, .6, .03, .1), (0, 0, 1, -.10, .9), (0, 0, 1.03, .22, 1), (0, 0, .98, -.24, 1), (.25, 0, .72, -.08, .9)]):
        fr[f'work{i}'] = r.along(r.turned(.30*np.sin(u*5.2+.4)*(1-step(.45, .8, u))+yaw*step(.45, .8, u)*2, lo*LOW+hi*HIGH+dn*DOWN, tail), shut)
    # through a hole. The snout is `on` tiles past the mouth of it; the arch it makes sinks as the last of it comes out
    for i, (h, on) in enumerate(zip([.95, 1., 1., .9, .7, .45, .2, .03], [.25, .75, 1.3, 1.8, 2.25, 2.6, 2.85, 2.99])):
        for name, sign in (('rise', 1), ('dive', -1)):
            A = arch(h*S, 1.25*S, sign); f, l, p = path(np.r_[[[0, -9, -HOLE*sign]], [[0, 0, -HOLE*sign]], A, [[0, 0, 9*sign]]], .10*S)
            mouth = l[np.argmax(p[:, 1] > -.01)]
            if name == 'rise': L = f(mouth+on*S-LONG+q)
            else: L = f(mouth+on*S-q)
            fr[f'{name}{i if name == "rise" else 7-i}'] = r.along(L, ROAR[i] if name == 'rise' else 1)
    names = ['idle']+[f'{k}{i}' for k in ('walk', 'work', 'rest', 'dive', 'rise') for i in range(4 if k == 'rest' else 8)]; Vs = [fr[n] for n in names]
    for n in names: v = fr[n]; print(f'{n:6s} y {v[:, 1].min():+.2f} {v[:, 1].max():.2f}  z {v[:, 2].min():+.2f} {v[:, 2].max():+.2f}')
    G = np.zeros(len(r.V), int); Ns = [normals(v, r.F, G, r.V) for v in Vs]
    from PIL import Image
    im = Image.open(io.BytesIO(r.jpg)).convert('RGB').resize((2048, 2048), Image.LANCZOS); o = io.BytesIO(); im.save(o, 'PNG'); write(out, names, Vs, Ns, r.F, r.UV, np.zeros(len(r.V)), o.getvalue())
if __name__ == '__main__': main(*sys.argv[1:])
