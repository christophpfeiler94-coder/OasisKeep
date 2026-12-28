"""The iron and wood of the shovel: python3 paint.py <dir>   (then node pack.mjs <dir>)

source.jpg is one Nano Banana 3 picture of a hand-forged shovel, front (the hollow side) left and back right. It is laid out as
the sheet src/shovel.js maps: the front, the back, and the shaft unrolled in two lengths. shovel-paint.png is the colour with the
picture's own shading taken off, shovel-surface.png holds the relief in x and y, the roughness and the metal.
"""
import os, sys
import cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
W, H, HEAD, STRIP = 1600, 1024, 496, 296                 # the sheet, one side of the head, one length of the shaft
TOP, FOOT, REACH = 524, 1974, 351                        # of the head in the picture: from above the socket to below the tip, half as wide
FRONT, BACK = 514.5, 1537.5                              # the middle of each
step = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)

im = cv2.cvtColor(cv2.imread(os.path.join(HERE, 'source.jpg')), cv2.COLOR_BGR2RGB).astype(np.float32)
thing = (np.abs(im-np.median(im[:, 900:1100].reshape(-1, 3), 0)).max(2) > 14).astype(np.uint8)
thing = cv2.morphologyEx(cv2.morphologyEx(thing, cv2.MORPH_OPEN, np.ones((5, 5))), cv2.MORPH_CLOSE, np.ones((25, 25)))
for a, b in ((0, 1000), (1100, 2048)):                   # iron as grey as the background is still iron
    for row in thing[:, a:b]:
        x = np.flatnonzero(row)
        if len(x): row[x[0]:x[-1]+1] = 1
solid = cv2.erode(thing, np.ones((7, 7)))                # without the blurred rim
def spread(a, m):                                        # the colour of the edge runs on over the background, for the smaller mip levels
    a = a*m[..., None]; w = m.astype(np.float32); out, left = a.copy(), m == 0
    for s in (2, 5, 12, 30, 80, 200):
        k = blur(w, s); q = blur(a, s)/np.maximum(k, 1e-4)[..., None]; now = left & (k > .02); out[now] = q[now]; left = left & ~now
    return out
def even(a, m, s, k):                                    # broad light and dark is lamp, not iron
    l = a @ [.3, .59, .11]; w = m.astype(np.float32); low = blur((l*w).astype(np.float32), s)/np.maximum(blur(w, s), 1e-3)
    return a*np.clip((l[m > 0].mean()/np.maximum(low, 1))**k, .6, 1.7)[..., None]

def head(mid, lip, wood):
    x0 = int(round(mid-REACH)); a, m = im[TOP:FOOT, x0:x0+2*REACH], solid[TOP:FOOT, x0:x0+2*REACH]
    iron = np.zeros(m.shape, np.uint8); cv2.fillPoly(iron, [np.array(lip, int)-[x0, TOP]], 1)
    if wood: cv2.fillPoly(iron, [np.array(wood, int)-[x0, TOP]], 0)
    a = spread(even(a, m, 70, .5), m).astype(np.float32); return [cv2.resize(q.astype(np.float32), (HEAD, H), interpolation=cv2.INTER_AREA) for q in (a, iron)]
far = lambda c, y: [(c+400, y), (c+400, 2047), (c-400, 2047), (c-400, y)]
front = head(FRONT, [(436, 584), (470, 562), (514, 530), (556, 560), (594, 584)]+far(FRONT, 584), None)
back = head(BACK, [(1455, 578), (1500, 612), (1532, 652), (1548, 640), (1580, 612), (1620, 580)]+far(BACK, 580), [(1538, 985), (1500, 1066), (1510, 1076), (1572, 1076), (1582, 1066)])

# The shaft all round and end to end, from the two lengths of wood in the picture, each turned four ways.
R, L = 64, 2530; half = int(np.pi*R)
def bark(k, n):
    mid = (FRONT, BACK)[k % 2]; a = im[14:(516 if k % 2 == 0 else 560), int(mid)-70:int(mid)+71]; l = a @ [.3, .59, .11]
    a = a*((l.mean()/blur(np.tile(l.mean(0), (3, 1)).astype(np.float32), 9)[1])**.85)[None, :, None]
    if k & 2: a = a[::-1]
    if k & 4: a = a[:, ::-1]
    th = np.linspace(-np.pi/2, np.pi/2, n); u = (70+64*np.sin(th)).astype(np.float32); y = np.arange(len(a), dtype=np.float32)
    return cv2.remap(a.astype(np.float32), np.tile(u, (len(a), 1)), np.tile(y[:, None], (1, n)), cv2.INTER_CUBIC)
def run(order, n, off):
    out, w, y = np.zeros((L+1200, n, 3), np.float32), np.zeros((L+1200, 1, 1), np.float32), 0
    for k in order:
        b = bark(k, n); t = np.minimum(1, np.minimum(np.arange(len(b))+1, np.arange(len(b))[::-1]+1)/70.)[:, None, None].astype(np.float32); out[y:y+len(b)] += b*t; w[y:y+len(b)] += t; y += len(b)-70
        if y > L+500: break
    return (out/np.maximum(w, 1e-3))[off:off+L]
F_ = 26; A, B = run([0, 3, 4, 7, 2, 1, 6], half+2*F_, 90), run([5, 6, 1, 2, 7, 0, 3], half+2*F_, 300)
round_ = np.zeros((L, 2*half, 3), np.float32); w = np.zeros((1, 2*half, 1), np.float32); t = np.clip(np.minimum(np.arange(half+2*F_)+.5, np.arange(half+2*F_)[::-1]+.5)/(2*F_), 0, 1)[None, :, None]
for s, q in ((0, A), (half, B)): i = (np.arange(half+2*F_)-F_+s) % (2*half); round_[:, i] += q*t; w[:, i] += t
round_ /= w
ply = [cv2.resize(np.hstack([q[:, -8:], q, q[:, :8]]), (STRIP, H), interpolation=cv2.INTER_AREA) for q in (round_[:L//2], round_[L//2:])]

paint = np.zeros((H, W, 3), np.float32); iron = np.zeros((H, W), np.float32); box = []
for x, q, m in ((2, front[0], front[1]), (502, back[0], back[1]), (1002, ply[0], None), (1302, ply[1], None)):
    n = q.shape[1]; paint[:, x-2:x+n+2] = cv2.copyMakeBorder(q, 0, 0, 2, 2, cv2.BORDER_REPLICATE); box.append((x-2, x+n+2))
    if m is not None: iron[:, x-2:x+n+2] = cv2.copyMakeBorder(m, 0, 0, 2, 2, cv2.BORDER_REPLICATE)
lum = paint @ [.3, .59, .11]; relief = np.zeros((H, W, 2), np.float32)
for a, b in box:                                         # what is darker than its surroundings lies deeper
    l = np.log(lum[:, a:b]+12).astype(np.float32); h = .55*(l-blur(l, 1.6))+.75*(blur(l, 1.2)-blur(l, 6))+1.0*(blur(l, 5)-blur(l, 22))
    h = blur(h, .7); relief[:, a:b, 0] = -np.gradient(h, axis=1); relief[:, a:b, 1] = -np.gradient(h, axis=0)
relief = np.tanh(relief*5.5)
warm = (paint[..., 0]-paint[..., 2])/np.maximum(paint.max(2), 1); rust = step(.20, .50, blur(warm.astype(np.float32), 1)); bright = step(60, 165, lum)
rough = np.where(iron > .5, .60-.26*bright*(1-rust)+.27*rust, .70-.10*step(90, 150, lum)); metal = iron*(.55-.45*rust)
paint = np.where(iron[..., None] > .5, paint*1.42, paint*[1.30, 1.22, 1.12])          # among sunlit sand the picture's own values look black
half = lambda a: a.astype(np.float32).reshape(H//2, 2, W//2, 2, -1).mean((1, 3))              # half of it is all the closest view shows
save = lambda n, a: cv2.imwrite(os.path.join(sys.argv[1], n), a)
save('shovel-paint.png', np.clip(half(np.clip(paint[..., ::-1], 0, 255))+.5, 0, 255).astype(np.uint8))
save('shovel-surface.png', np.clip(half(np.dstack([rough, relief[..., 1]*.5+.5, relief[..., 0]*.5+.5, metal]))*255+.5, 0, 255).astype(np.uint8))
lin = (np.clip(paint, 0, 255)/255)**2.2; print('mean iron', lin[iron > .5].mean(0).round(3), 'mean wood', lin[:, 1002:].mean((0, 1)).round(3), 'metal', metal[iron > .5].mean().round(2), 'rough', rough[iron > .5].mean().round(2))
