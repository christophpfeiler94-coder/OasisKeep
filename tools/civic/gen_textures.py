"""Textures of the Cathedral and the University. Stone, brick, star tile, friezes, carved doors, lattices, brass and glaze
are cut out of the Observatory's own trim sheet (assets/materials/arcade*.webp, drawn by tools/bake-facade.mjs), so the
three buildings share one mason. Added here, also in code: stained glass, the rose window, glazed roof tiles, bookshelves,
a carpet and paving."""
import os, math, runpy
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(D, '..', '..'); OUT = os.path.join(D, 'textures'); os.makedirs(OUT, exist_ok=True)
G = runpy.run_path(os.path.join(D, '..', 'citadel', 'gen_textures.py')); hexrgb, tnoise, nfh = G['hexrgb'], G['tnoise'], G['normal_from_height']
rng = np.random.default_rng(61); c8 = lambda h, k=1.0: tuple(int(min(1, x * k) * 255) for x in hexrgb(h))
def save(name, rgb, hgt=None, k=4.0):
    cv2.imwrite(f'{OUT}/{name}.png', cv2.cvtColor((np.clip(rgb, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR))
    if hgt is not None: cv2.imwrite(f'{OUT}/{name}_nrm.png', cv2.cvtColor(nfh(hgt.astype(np.float32), k), cv2.COLOR_RGB2BGR))
# ---- the Observatory's sheet
M = os.path.join(R, 'assets', 'materials'); A = cv2.cvtColor(cv2.imread(f'{M}/arcade.webp'), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
S = cv2.imread(f'{M}/arcade-surface.webp', cv2.IMREAD_UNCHANGED).astype(np.float32) / 255; hgt = S[..., 2]; ao = S[..., 3]
CUT = dict(blocks=(0, 0, 1024, 1024), brick=(1024, 0, 1024, 1024), limestone=(2048, 0, 1024, 1024), field=(3072, 0, 1024, 1024), gate=(0, 1024, 1536, 2048), screen=(1536, 1024, 768, 1024),
           shutter=(2304, 1024, 768, 1024), sun=(3072, 1024, 1024, 1024), frieze=(1536, 2048, 1536, 512), flowers=(1536, 2560, 1536, 512), vine=(3072, 2048, 1024, 1024), cedar=(0, 3072, 1024, 1024),
           brass=(1024, 3072, 512, 512), turquoise=(1536, 3072, 512, 512), lapis=(1024, 3584, 512, 512), slate=(1536, 3584, 512, 512), braid=(2048, 3072, 2048, 256), chain=(2048, 3328, 2048, 256), wedge=(2048, 3840, 2048, 256))
for n, (x, y, w, h) in CUT.items():
    a = cv2.resize(ao[y // 2:(y + h) // 2, x // 2:(x + w) // 2], (w, h)); save(n, A[y:y + h, x:x + w] * (.62 + .38 * a)[..., None], cv2.resize(hgt[y // 2:(y + h) // 2, x // 2:(x + w) // 2], (w, h), interpolation=cv2.INTER_CUBIC), 7 if n in ('blocks', 'brick') else 4)
cream = A[0:1024, 2048:3072].mean((0, 1)); b_ = A[0:1024, 0:1024]; a = cv2.resize(ao[0:512, 0:512], (1024, 1024)); save('blocks', (b_ * .72 + cream * b_.mean(-1, keepdims=True) / b_.mean() * .28) * (.7 + .3 * a)[..., None], cv2.resize(hgt[0:512, 0:512], (1024, 1024), interpolation=cv2.INTER_CUBIC), 7)   # a touch creamier: the sheet is lit by the Observatory's own shader
save('limestone', np.clip(A[0:1024, 2048:3072] * .97, 0, 1), cv2.resize(hgt[0:512, 1024:1536], (1024, 1024)), 3)
O = cv2.cvtColor(cv2.imread(f'{M}/observatory.webp'), cv2.COLOR_BGR2RGB).astype(np.float32) / 255; save('compass', O[1541 - 545:1541 + 545, 1293 - 545:1293 + 545])
# ---- glass: leaded, in the Observatory's colours with a little ruby and amber
LEAD = c8('#1B1712'); GLASS = ['#1E6FA8', '#28A8AD', '#174A94', '#4CC3BE', '#E2A83C', '#B23A34', '#EBD9A0', '#123F82']
def leaded(w, h, fn, name, back='#174A94'):
    can = np.zeros((h, w, 3), np.uint8); can[:] = c8(back); fn(can); f = can.astype(np.float32) / 255
    g = tnoise(h, w, (2, 9, 40), (.3, .4, .3)); lead = (f.max(-1) < .13); f *= (1 + .13 * g)[..., None]; save(name, f * 1.08, np.where(lead, .5, .2) + .05 * g, 4)
def lancet(can):                                                 # diamond quarries, medallions up the middle, a border of small panes
    h, w = can.shape[:2]; q = w // 8
    for j in range(-1, h // q + 2):
        for i in range(-1, 10):
            x, y = i * q + (j % 2) * q // 2, j * q // 1; p = np.int32([(x, y - q), (x + q // 2, y), (x, y + q), (x - q // 2, y)]); col = GLASS[[0, 1, 2, 3, 0, 7][int(rng.integers(0, 6))]]
            cv2.fillPoly(can, [p], c8(col), cv2.LINE_AA); cv2.polylines(can, [p], True, LEAD, 5, cv2.LINE_AA)
    n = max(2, round(h / w * 1.15)); st = h / n
    for k in range(n):
        c = (w // 2, int(st * (k + .5))); r = int(w * .3); cv2.circle(can, c, r + 12, LEAD, -1, cv2.LINE_AA); cv2.circle(can, c, r, c8(['#E2A83C', '#B23A34', '#EBD9A0'][k % 3]), -1, cv2.LINE_AA)
        for rr, col in ((r * .84, '#174A94'), (r * .3, '#E2A83C')):
            cv2.circle(can, c, int(rr) + 6, LEAD, -1, cv2.LINE_AA); cv2.circle(can, c, int(rr), c8(col), -1, cv2.LINE_AA)
        for i in range(8):
            a = math.pi * i / 4; e = (int(c[0] + r * .57 * math.cos(a)), int(c[1] + r * .57 * math.sin(a))); cv2.ellipse(can, e, (int(r * .25), int(r * .13)), math.degrees(a), 0, 360, c8('#4CC3BE' if i % 2 else '#EBD9A0'), -1, cv2.LINE_AA)
    b = w // 12
    for y in range(0, h, b * 2):
        for x0 in (0, w - b): cv2.rectangle(can, (x0, y), (x0 + b, y + 2 * b), c8(GLASS[(y // (2 * b)) % 2 * 4 + (0 if (y // (2 * b)) % 2 else 1)]), -1); cv2.rectangle(can, (x0, y), (x0 + b, y + 2 * b), LEAD, 5)
leaded(512, 1280, lancet, 'glass'); leaded(512, 768, lancet, 'glass_low')
def rose(can):
    S_ = can.shape[0]; c = S_ / 2; st = c8('#E9C692'); P = lambda r, a: (int(c + r * math.cos(a)), int(c + r * math.sin(a)))
    cv2.circle(can, (int(c),) * 2, int(c * .99), LEAD, -1, cv2.LINE_AA)
    for k in range(24):
        a0, a1 = math.pi * k / 12, math.pi * (k + 1) / 12; cv2.fillPoly(can, [np.int32([P(c * .76, a0), P(c * .93, a0), P(c * .95, (a0 + a1) / 2), P(c * .93, a1), P(c * .76, a1)])], c8(['#28A8AD', '#174A94', '#B23A34'][k % 3]), cv2.LINE_AA)
    for k in range(12):
        a = math.pi * k / 6; e = P(c * .55, a); cv2.ellipse(can, e, (int(c * .23), int(c * .115)), math.degrees(a), 0, 360, c8('#1E6FA8' if k % 2 else '#28A8AD'), -1, cv2.LINE_AA); cv2.circle(can, P(c * .63, a), int(c * .07), c8('#EBD9A0'), -1, cv2.LINE_AA); cv2.circle(can, P(c * .845, a + math.pi / 12), int(c * .055), c8('#E2A83C'), -1, cv2.LINE_AA)
    for k in range(12): a = math.pi * (k + .5) / 6; cv2.line(can, P(c * .25, a), P(c * .95, a), st, int(c * .05), cv2.LINE_AA)
    for r, w in ((.95, .07), (.74, .05), (.27, .06)): cv2.circle(can, (int(c),) * 2, int(c * r), st, int(c * w), cv2.LINE_AA)
    cv2.circle(can, (int(c),) * 2, int(c * .23), c8('#B23A34'), -1, cv2.LINE_AA)
    for k in range(8): a = math.pi * k / 4; cv2.ellipse(can, P(c * .12, a), (int(c * .1), int(c * .045)), math.degrees(a), 0, 360, c8('#E2A83C'), -1, cv2.LINE_AA)
leaded(1024, 1024, rose, 'rose', '#1B1712')
# ---- glazed roof tiles, courses across V
def roof(size=1024, rows=10, cols=12):
    base = [hexrgb(x) for x in ('#28A8AD', '#23989F', '#31B3B2', '#1D8794', '#3AB4A8')]; yy, xx = np.mgrid[0:size, 0:size].astype(np.float32); rh, cw = size / rows, size / cols
    row = np.floor(yy / rh); u = xx / cw + .5 * (row % 2); col = np.floor(u) % cols; fu, fv = u % 1 - .5, (yy % rh) / rh; tail = fv + .42 * (1 - np.sqrt(np.clip(1 - (2 * fu) ** 2, 0, 1)))
    idx = rng.integers(0, 5, (rows, cols)); c = np.array(base)[idx[row.astype(int), col.astype(int)]]; h_ = (fv * .75 + .25 * np.cos(fu * math.pi)); gap = np.clip((np.abs(fu) - .455) / .03, 0, 1); lip = np.clip((fv - .9) / .08, 0, 1)
    c = c * (.72 + .36 * h_)[..., None] * (1 - .55 * gap)[..., None] * (1 - .5 * lip)[..., None]; g = tnoise(size, size, (1, 6, 40), (.3, .3, .4)); save('roofglaze', c * (1 + .07 * g)[..., None], h_ * .7 - .5 * gap - .6 * lip + .03 * g, 6)
roof()
# ---- bookshelves: four boards of bound volumes, scrolls and a few gaps
def books(w=1024, h=1024, n=4):
    can = np.zeros((h, w, 3), np.uint8); can[:] = c8('#2A170C'); sh = h // n; cols = ['#7E2A22', '#1F4B7A', '#256F6C', '#8A5A24', '#5A2F1C', '#C49A4A', '#34315E', '#9B4A2A', '#D8BE8A']
    for s in range(n):
        x = 14; base = (s + 1) * sh - 22
        while x < w - 30:
            k = rng.random(); bw = int(rng.integers(20, 44)); bh = int(sh * rng.uniform(.56, .8))
            if k < .06: x += bw; continue
            if k < .15:
                for j in range(3):
                    for i in range(3 - j): cv2.circle(can, (x + 16 + i * 30 + j * 15, base - 15 - j * 26), 14, c8('#E3CE9C'), -1, cv2.LINE_AA); cv2.circle(can, (x + 16 + i * 30 + j * 15, base - 15 - j * 26), 5, c8('#6B4A26'), -1, cv2.LINE_AA)
                x += 100; continue
            c = cols[int(rng.integers(0, len(cols)))]; f = rng.uniform(.8, 1.15); cv2.rectangle(can, (x, base - bh), (x + bw - 3, base), c8(c, f), -1); cv2.line(can, (x + 3, base - bh + 2), (x + 3, base - 2), c8(c, f * 1.4), 3)
            for q in (.16, .24, .78): cv2.line(can, (x + 2, int(base - bh * (1 - q))), (x + bw - 5, int(base - bh * (1 - q))), c8('#E2B155'), 3)
            x += bw
        cv2.rectangle(can, (0, base), (w, base + 22), c8('#9B5A2C'), -1); cv2.line(can, (0, base + 1), (w, base + 1), c8('#C98A4E'), 3)
    for x in (0, w // 2 - 9, w - 18): cv2.rectangle(can, (x, 0), (x + 18, h), c8('#8A4E26'), -1)
    f = can.astype(np.float32) / 255; g = tnoise(h, w, (1, 5), (.5, .5)); save('books', f * (1 + .06 * g)[..., None], cv2.GaussianBlur(f.mean(-1), (0, 0), 2), 3)
books()
def carpet(w=1024, h=704):
    can = np.zeros((h, w, 3), np.uint8); can[:] = c8('#8E2A28')
    for i, (c, m) in enumerate((('#E8D2A0', 14), ('#17396E', 24), ('#E2B155', 74), ('#8E2A28', 82))): cv2.rectangle(can, (m, m), (w - m, h - m), c8(c), -1)
    for x in range(50, w - 30, 46):
        for y in (49, h - 49): cv2.drawMarker(can, (x, y), c8('#4CC3BE'), cv2.MARKER_DIAMOND, 24, 5, cv2.LINE_AA)
    for y in range(50, h - 30, 46):
        for x in (49, w - 49): cv2.drawMarker(can, (x, y), c8('#4CC3BE'), cv2.MARKER_DIAMOND, 24, 5, cv2.LINE_AA)
    def star(cx, cy, r, c, n=8, k=.6): cv2.fillPoly(can, [np.int32([(cx + (r if i % 2 == 0 else r * k) * math.cos(math.pi * i / n), cy + (r if i % 2 == 0 else r * k) * math.sin(math.pi * i / n)) for i in range(2 * n)])], c8(c), cv2.LINE_AA)
    for cx in range(150, w - 90, 92):
        for cy in range(150, h - 90, 92): star(cx, cy, 24, '#B8553C'); star(cx, cy, 10, '#E8D2A0')
    for r, c in ((190, '#E2B155'), (176, '#17396E'), (120, '#E8D2A0'), (106, '#256F6C'), (54, '#E2B155'), (36, '#8E2A28')): star(w // 2, h // 2, r, c, 8, .8)
    f = can.astype(np.float32) / 255; xx = np.arange(w)[None]; yy = np.arange(h)[:, None]; wv = np.sin(xx * 1.6) * np.sin(yy * 1.6); g = tnoise(h, w, (1, 8, 50), (.3, .3, .4)); save('carpet', f * (1 + .06 * wv + .07 * g)[..., None], .2 * wv + .05 * g, 2)
carpet()
def paving(size=1024, n=5):                                       # large pale flags with lapis cabochons at the corners
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32); s = size / n; i, j = np.floor(xx / s).astype(int), np.floor(yy / s).astype(int); fx, fy = np.abs(xx % s - s / 2), np.abs(yy % s - s / 2)
    base = np.array([hexrgb(x) for x in ('#E3BC87', '#DDB37C', '#E8C592', '#D6A872')])[rng.integers(0, 4, (n, n))[j, i]]; e = s / 2 - np.maximum(fx, fy); g = tnoise(size, size, (1, 4, 20, 70), (.2, .2, .3, .3)); d = (s / 2 - fx) + (s / 2 - fy); joint = np.clip(1 - e / 4, 0, 1)
    c = base * (1 + .07 * g)[..., None] * (1 - .5 * joint)[..., None]; cab = np.clip((s * .13 - d) / 3, 0, 1)[..., None]; rim = np.clip((s * .16 - d) / 3, 0, 1)[..., None]; c = c * (1 - rim) + hexrgb('#5A4630') * rim; c = c * (1 - cab) + hexrgb('#1D6F95') * (1 + .1 * g)[..., None] * cab
    save('flags', c, .4 - .3 * joint + .04 * g, 4)
paving(); print(len(os.listdir(OUT)), 'textures')
