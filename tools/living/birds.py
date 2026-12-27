"""The birds in the air: python3 birds.py <dove|eagle> <out.glb>

A rock dove and a steppe eagle, Tripo H3.5 (source/), each made from two Nano Banana 3 studio pictures, one from straight above and
one from straight below, with the wings spread flat. The wing is one skin on a bent line: the line leaves the shoulder, bends again
at the wrist and gives towards the tip, and every feather keeps its distance from it, so nothing tears and nothing hinges.
flap0-7 is one beat: down with the wing wide and the hand lagging, up with the wrist folded and the hand swept back. glide0 and
glide1 hold still; a beat sets off from glide0 and comes back to it. Faces +Z, one unit = one tile, the middle of the body on 0.
"""
import sys, os, io
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'immortal'))
from build import write, normals
from goats import load, weld, step
# span: wing tip to wing tip in tiles. root, wrist: where the wing leaves the body and where it bends, in spans from the middle.
# neck, poll: where the neck bends, how high, and by how much, since in both pictures the bird looks down; leg: the hip, the height
# below which everything belongs to the leg, and how far it is folded up under the tail. up, amp: the middle and the reach of the beat (radians)
BIRDS = {
    'dove': dict(span=.5, root=.062, wrist=.215, up=.16, amp=.86, fold=.62, sweep=.60, glide=[(.40, -.12, .10), (.52, -.10, .16)], start=.22,
                 neck=(.125, .010, -.28), poll=(.185, .018, 1.02), leg=(-.066, -.022, -.012, .42)),
    'eagle': dict(span=1.25, root=.058, wrist=.235, up=.10, amp=.50, fold=.50, sweep=.42, glide=[(.10, .02, .26), (.17, -.13, .30)], start=.25,
                  neck=(.085, .005, -.20), poll=(.130, .010, .80), leg=(-.058, .004, .012, .62)),
}
class Bird:
    def __init__(s, kind):
        s.b = b = BIRDS[kind]; V, s.UV, s.F, s.jpg = load(os.path.join(HERE, 'source', kind+'.glb'))
        V = orient(V, s.F); s.k = b['span']/np.ptp(V[:, 0]); V = s.compose(V/np.ptp(V[:, 0])); s.V = V; x, y, z = V.T
        s.side = np.where(x < 0, -1., 1.); s.s = np.abs(x); far = s.s > .15
        # the line the wing lies along: the height of its skin's middle, in steps from the body to the tip
        g = np.linspace(.09, .47, 20); mid = [np.median(y[np.abs(s.s-q) < .02]) for q in g]; s.line = np.interp(s.s, g, np.convolve(np.r_[mid[0], mid, mid[-1]], np.ones(3)/3, 'valid'))
        back = np.percentile(z[(s.s > .10) & (s.s < .14)], 1); s.wing = np.maximum(step(b['root']-.022, b['root']+.022, s.s)*step(back-.03, back+.02, z), step(.10, .13, s.s))
        s.lead = np.interp(s.s, g, [np.percentile(z[np.abs(s.s-q) < .02], 97) for q in g]); s.back = back
        print(kind, len(V), 'corners', len(s.F), 'triangles, wing ends at', round(back, 3), 'beak', round(z.max(), 3), 'tail', round(z.min(), 3), 'thick', np.round(np.ptp(y[s.s < .05]), 3))
    def compose(s, V):
        """The flying bird out of the one in the picture: head level, legs folded away"""
        V = V.copy(); near = step(.075, .055, np.abs(V[:, 0])); (z0, y0, a), (z1, y1, b), (zl, yl, top, c) = s.b['neck'], s.b['poll'], s.b['leg']
        def turn(z, y, a, w): t = a*w; dz, dy = V[:, 2]-z, V[:, 1]-y; q, n = np.cos(t), np.sin(t); V[:, 2] = z+dz*q-dy*n; V[:, 1] = y+dz*n+dy*q
        head, neck, leg = step(z1-.035, z1+.030, V[:, 2])*near, step(z0-.04, z0+.05, V[:, 2])*near, step(zl+.015, zl-.015, V[:, 2])*step(top, top-.014, V[:, 1])*near
        turn(zl, yl, -c, leg); turn(z1, y1, b, head); turn(z0, y0, a, neck); return V
    def pose(s, arm, hand, tip, sweep=0., twist=0., lift=0., tail=0.):
        """arm: the wing's rise from the shoulder; hand: the bend at the wrist; tip: how far the ends of the feathers give upwards;
        sweep: the hand folded back; twist: leading edge down; lift: the body against the wings; tail: its end down"""
        b = s.b; u, z = s.s.copy(), s.V[:, 2].copy(); W = b['wrist']; zw = np.interp(W, *map(np.array, zip(*sorted(set(zip(np.round(s.s, 2), np.round(s.lead, 3)))))))-.03
        # fold in the plane of the wing first: the arm a little forward, the hand back about the wrist
        fw = sweep*.45*step(b['root'], b['root']+.05, s.s)*s.wing; r = np.maximum(u-b['root'], 0); z = z+np.sin(fw)*np.minimum(r, W-b['root']); u = u-(1-np.cos(fw))*np.minimum(r, W-b['root'])
        a = sweep*step(W-.07, W+.09, s.s); du, dz = s.s-W, s.V[:, 2]-zw; c, n = np.cos(a), np.sin(a); u = u+(du*c+dz*n-du); z = z+(-du*n+dz*c-dz)
        t = np.clip(u, 0, None); g = np.linspace(0, .7, 701); th = arm*step(b['root']-.02, b['root']+.05, g)+hand*step(W-.05, W+.06, g)+tip*np.clip((g-W)/(.5-W), 0, 1.2)**1.6
        P = np.stack([np.r_[0, np.cumsum(np.cos(th[:-1]))], np.r_[0, np.cumsum(np.sin(th[:-1]))]])*.001; X, Y, T = (np.interp(t, g, q) for q in (P[0], P[1], th))
        off = s.V[:, 1]-s.line+(z-s.lead)*twist*step(b['root'], .5, s.s); wx, wy = X-np.sin(T)*off, Y+np.cos(T)*off+s.line; w = s.wing
        x, y = s.s*(1-w)+wx*w, s.V[:, 1]*(1-w)+wy*w; z = s.V[:, 2]*(1-w)+z*w
        end = np.clip((s.back-s.V[:, 2])/.2, 0, 1.5)*(1-w); y = y-tail*.2*end**1.4
        return np.stack([x*s.side, y+lift, z], 1)*s.k
def orient(V, F):
    """The picture from above was the front of Tripo's model: turn its back up, its head to +Z, and set the body's middle on 0"""
    V = V-(V.max(0)+V.min(0))/2; ext = np.ptp(V, axis=0); wide = int(np.argmax(ext)); thin = int(np.argmin(ext)); long = 3-wide-thin
    P = np.stack([V[:, wide], V[:, thin], V[:, long]], 1); w = np.ptp(P[:, 0]); s = np.abs(P[:, 0])/w
    # the wings sit nearer the head than the tail's end: the longer part behind them is the tail
    tips = np.median(P[s > .3, 2]); 
    if P[:, 2].max()-tips > tips-P[:, 2].min(): P[:, 2] *= -1
    return P
def upright(V, F, UV, jpg):
    """+1 when +Y is the bird's back: the belly hangs below the wings"""
    s = np.abs(V[:, 0])/np.ptp(V[:, 0]); y = V[:, 1]; w = np.median(y[(s > .12) & (s < .2)]); return 1 if w-y[s < .05].min() > y[s < .05].max()-w else -1
def beat(s, u):
    b = s.b; c = np.cos(2*np.pi*u); up = np.clip(-np.sin(2*np.pi*u), 0, 1); down = np.clip(np.sin(2*np.pi*u), 0, 1); late = np.clip(-np.sin(2*np.pi*(u-.04)), 0, 1)
    return s.pose(b['up']+b['amp']*c, -b['fold']*late**1.2+.10*down, .30*down-.12*up, sweep=b['sweep']*late**1.1, twist=.22*down-.10*up, lift=-.022*c*b['amp'], tail=.10*down)
def main(kind, out):
    s = Bird(kind)
    if upright(s.V, s.F, s.UV, s.jpg) < 0: raise SystemExit('upside down')
    fr = {f'glide{i}': s.pose(*g) for i, g in enumerate(s.b['glide'])}; fr['idle'] = fr['glide0'].copy()
    for i in range(8): fr[f'flap{i}'] = beat(s, i/8+s.b['start'])
    tip = np.argsort(-s.V[:, 0])[:12]
    for n, v in fr.items(): print(f'{n:7s} tip height {v[tip, 1].mean():+.3f} out {v[tip, 0].mean():.3f} back {v[tip, 2].mean():+.3f}')
    names = ['idle']+[n for n in fr if n != 'idle']; Vs = [fr[n] for n in names]; G = np.zeros(len(s.V), int); Ns = [normals(v, s.F, G, s.V) for v in Vs]
    from PIL import Image
    im = Image.open(io.BytesIO(s.jpg)).convert('RGB'); b = io.BytesIO(); im.save(b, 'PNG', compress_level=1); write(out, names, Vs, Ns, s.F, s.UV, np.zeros(len(s.V)), b.getvalue())
if __name__ == '__main__': main(*sys.argv[1:])
