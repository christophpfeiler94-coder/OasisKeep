"""The Ramlak: python3 ramlak.py <in.glb> <out.glb>

One Tripo H3.5 beast with an 8K picture, made from a painted reference (reduce.py has brought it to game size). It has no legs and
no joints: every vertex learns where along the spine it sits and how far beside and above it, and a pose is a line in space that
the whole body follows. Going, that line lies still on the ground while the beast slides along it, as a snake does.
Faces +Z, belly on 0, one unit = one tile.

walk0-7  one bend of the body's length (GAIT tiles); rest0-3  it breathes and feels about with its snout
work0-7  digging for spice: it rears up, strikes, turns the sand over below and pulls free
dive0-7  over and down into a hole HOLE tiles ahead of its middle; rise0-7  out of a hole HOLE tiles behind it
"""
import sys, os, io
import numpy as np
from scipy.ndimage import gaussian_filter1d
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'immortal')]
from build import write, normals
from goats import load, step
LONG = 2.7                    # snout to tail
GAIT, SWING = 2.0, .62        # tiles one bend covers (render-assets.js), and how far the body turns out of its course in it
HOLE = 1.45                   # render-beasts.js, beasts.js
SINK = .03                    # its belly lies this deep in the sand
N = 400
class Ramlak:
    def __init__(s, path):
        V, s.UV, s.F, s.jpg = load(path); V = V-[0, V[:, 1].min(), 0]; z = V[:, 2]
        # the line of the spine: the middle of every slice, then a curve through them
        e = np.linspace(z.min(), z.max(), 41); m = (e[1:]+e[:-1])/2
        x = np.array([(np.percentile(q, 2)+np.percentile(q, 98))/2 for q in (V[(z >= a) & (z <= b), 0] for a, b in zip(e, e[1:]))]); P = np.polyfit(m, x, 7)
        g = np.linspace(z.min()-.02, z.max()+.02, 2000); c = np.stack([np.polyval(P, np.clip(g, m[0], m[-1])), g], 1); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; w = z.copy()
        for _ in range(12): d = (V[:, 0]-np.interp(w, g, c[:, 0]))*np.interp(w, g, t[:, 0])+(z-w)*np.interp(w, g, t[:, 1]); w = np.clip(w+d, g[0], g[-1])
        s.a = (V[:, 0]-np.interp(w, g, c[:, 0]))*np.interp(w, g, t[:, 1])-(z-w)*np.interp(w, g, t[:, 0]); s.s = np.interp(w, g, arc)
        s.s += (z-np.interp(w, g, c[:, 1]))*0; k = LONG/np.ptp(s.s); s.s = (s.s-s.s.min())*k; s.a = s.a*k; s.y = V[:, 1]*k; s.mid = .07*k; s.V = V
        print(len(V), 'vertices', len(s.F), 'triangles; wide', np.ptp(s.a).round(2), 'high', np.ptp(s.y).round(2))
    def along(s, line):
        """line: points at even steps from tail to snout, at the height of the belly"""
        q = np.linspace(0, LONG, len(line)); t = np.gradient(line, q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
        side = np.cross([0, 1, 0], t); flat = np.linalg.norm(side, axis=1)
        side = np.where(flat[:, None] > .02, side/np.maximum(flat, 1e-6)[:, None], [1, 0, 0]); up = np.cross(t, side); at = lambda f: np.stack([np.interp(s.s, q, f[:, i]) for i in range(3)], 1)
        # it bends about the middle of the body, not about its belly
        spine = line+np.array([0, s.mid, 0]); return at(spine)+s.a[:, None]*at(side)+(s.y-s.mid)[:, None]*at(up)-[0, SINK, 0]
    def turned(s, yaw, pitch, tail=None):
        """a line from how far each point of it turns aside and up; the tail stays, or the middle lies on 0"""
        d = LONG/N; t = np.stack([np.sin(yaw)*np.cos(pitch), np.sin(pitch), np.cos(yaw)*np.cos(pitch)], 1); L = np.r_[np.zeros((1, 3)), np.cumsum(t[:-1]*d, 0)]
        L -= [L[:, 0].mean(), 0, LONG/2 if tail is None else -tail]; return L
def path(pts, soft):
    """a path of even steps through these points, its corners rounded; returns a function of the distance along it"""
    pts = np.array(pts, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; q = np.arange(0, L[-1], .01)
    p = gaussian_filter1d(np.stack([np.interp(q, L, pts[:, i]) for i in range(3)], 1), soft/.01, axis=0, mode='nearest'); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return lambda d: np.stack([np.interp(d, l, p[:, i]) for i in range(3)], 1), l, p
def arch(h, wide, sign):  # up out of the hole and down on the sand, lower at the far side
    u = np.linspace(0, np.pi, 40)[1:]; return np.stack([0*u, h*np.sin(u)*(1-.12*u/np.pi), sign*(-HOLE+wide*(1-np.cos(u))/2)], 1)
def main(src, out):
    r = Ramlak(src); u = np.linspace(0, 1, N); q = u*LONG; fr = {}; keep = {}
    rest = lambda a: r.turned(.38*np.sin(u*5.2+.4)*(1-.3*u)+a*step(.70, .98, u), .34*np.exp(-((u-.82)/.055)**2)-.15*np.exp(-((u-.97)/.05)**2))
    fr['idle'] = r.along(rest(0.))
    # going: the course it follows is a line of even bends; one step slides it on by one of them
    g = np.linspace(-3, 5, 8001); bend = GAIT/np.mean(np.cos(SWING*np.sin(np.linspace(0, 2*np.pi, 721)[:-1]))); a = SWING*np.sin(2*np.pi*g/bend); X = np.cumsum(np.sin(a))*.001; Z = np.cumsum(np.cos(a))*.001
    X -= (X[(g >= 0) & (g < bend)]).mean(); Z -= np.interp(0, g, Z)
    for i in range(8):
        f = i/8*bend; at = f-LONG/2+q; L = np.stack([np.interp(at, g, X), .035*np.maximum(0, np.sin(2*np.pi*at/bend*2))*step(0, .3, u), np.interp(at, g, Z)-i/8*GAIT], 1); fr[f'walk{i}'] = r.along(L)
    for i in range(4): p = 2*np.pi*i/4; fr[f'rest{i}'] = r.along(rest(.42*np.sin(p))) 
    # digging: how steeply the front half climbs and falls, in three attitudes, and where the loop stands between them
    b = lambda c, w: np.exp(-((u-c)/w)**2)
    LOW, HIGH, DOWN = .35*b(.80, .06)-.2*b(.95, .08), 1.25*b(.68, .10)-.95*step(.80, .93, u), .88*b(.55, .07)-1.45*step(.61, .76, u)
    tail = -LONG*.5
    for i, (lo, hi, dn, yaw) in enumerate([(.55, .25, .2, 0), (.15, .85, 0, .10), (0, 1.05, 0, .12), (0, .45, .6, .03), (0, 0, 1, -.10), (0, 0, 1.03, .22), (0, 0, .98, -.24), (.25, 0, .72, -.08)]):
        fr[f'work{i}'] = r.along(r.turned(.30*np.sin(u*5.2+.4)*(1-step(.45, .8, u))+yaw*step(.45, .8, u)*2, lo*LOW+hi*HIGH+dn*DOWN, tail))
    # through a hole. The snout is `on` tiles past the mouth of it; the arch it makes sinks as the last of it comes out
    for i, (h, on) in enumerate(zip([.95, 1., 1., .9, .7, .45, .2, .03], [.25, .75, 1.3, 1.8, 2.25, 2.6, 2.85, 2.99])):
        for name, sign in (('rise', 1), ('dive', -1)):
            A = arch(h, 1.25, sign); f, l, p = path(np.r_[[[0, -5, -HOLE*sign]], [[0, 0, -HOLE*sign]], A, [[0, 0, 5*sign]]], .10)
            mouth = l[np.argmax(p[:, 1] > -.01)]
            if name == 'rise': L = f(mouth+on-LONG+q)
            else: L = f(mouth+on-q)
            fr[f'{name}{i if name == "rise" else 7-i}'] = r.along(L)
    names = ['idle']+[f'{k}{i}' for k in ('walk', 'work', 'rest', 'dive', 'rise') for i in range(4 if k == 'rest' else 8)]; Vs = [fr[n] for n in names]
    for n in names: v = fr[n]; print(f'{n:6s} y {v[:, 1].min():+.2f} {v[:, 1].max():.2f}  z {v[:, 2].min():+.2f} {v[:, 2].max():+.2f}')
    G = np.zeros(len(r.V), int); Ns = [normals(v, r.F, G, r.V) for v in Vs]
    from PIL import Image
    im = Image.open(io.BytesIO(r.jpg)).convert('RGB').resize((2048, 2048), Image.LANCZOS); o = io.BytesIO(); im.save(o, 'PNG'); write(out, names, Vs, Ns, r.F, r.UV, np.zeros(len(r.V)), o.getvalue())
if __name__ == '__main__': main(*sys.argv[1:])
