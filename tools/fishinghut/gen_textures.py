"""Textures of the fishing hut and its boat, all drawn in code (tileable unless noted; wood grain runs along U).
Borrows its noise and normal-map helpers from tools/citadel/gen_textures.py, whose palm banner the hut also flies."""
import os, math, runpy
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); CIT = os.path.join(D, '..', 'citadel'); OUT = os.path.join(D, 'textures')
os.makedirs(OUT, exist_ok=True)
G = runpy.run_path(os.path.join(CIT, 'gen_textures.py'))
hexrgb, tnoise, nfh, wrap_blur = G['hexrgb'], G['tnoise'], G['normal_from_height'], G['wrap_blur']
rng = np.random.default_rng(41)
cf = lambda h, k=1.0: tuple(float(x) * k for x in hexrgb(h))


# Lift for the game's light, where the lake front lies in the building's own shade: (gain, saturation)
LIFT = dict(wood_dark=(1.55, 1.05), wood_warm=(1.22, 1.08), wood_grey=(1.16, 1.0), wood_red=(1.2, 1), rope=(1.3, 1.05), shore=(1.12, 1), weave=(1.4, 1.05), weave_dark=(1.6, 1.05), reed=(1.45, 1.1), reed_dry=(1.3, 1), nets=(1.25, 1), mud=(1.2, 1.0), cob=(1.12, 1.05),
            stone_a=(1.12, 1), stone_b=(1.18, 1), stone_c=(1.05, 1), stone_wet=(1.3, 1), clay=(1.18, 1), clay_band=(1.18, 1), fish_silver=(1.3, 1), fish_red=(1.2, 1), fish_gold=(1.3, 1), paint_turq=(1.12, 1), adobe=(1.12, 1), thatch=(1.28, 1.0), thatch_old=(1.3, 1), frond=(1.16, 1.0), frond_old=(1.22, 1.0))


def save(name, rgb, hgt=None, k=4.0):
    if name in LIFT: g_, s_ = LIFT[name]; x = np.clip(rgb, 0, 1) * g_; m_ = x.mean(-1, keepdims=True); x = m_ + (x - m_) * s_; rgb = np.where(x > .75, .75 + .25 * np.tanh((x - .75) / .25), x)
    cv2.imwrite(f'{OUT}/{name}.png', cv2.cvtColor((np.clip(rgb, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR))
    if hgt is not None: cv2.imwrite(f'{OUT}/{name}_nrm.png', cv2.cvtColor(nfh(hgt.astype(np.float32), k), cv2.COLOR_RGB2BGR))


def grain(S, stretch=22, sigma=1.3):
    """Noise drawn out along U: fibres."""
    n = tnoise(S, max(32, S // stretch), (sigma, sigma * 4), (.6, .4)); big = np.tile(n, (1, 3))
    big = cv2.resize(big, (3 * S, S), interpolation=cv2.INTER_CUBIC)[:, S:2 * S]; return big / big.std()


# --- timber: fibres, checks, knots, sun-bleaching. One plank wide pieces take a random window of it
def wood(name, hexes, bleach, bl=.35, S=1024, checks=46, knots=9, nk=4.5):
    a, b_, c = (hexrgb(h) for h in hexes); f, f2, m = grain(S, 26, 1.1), grain(S, 60, 5), tnoise(S, S, (8, 30, 90), (.3, .3, .4))
    t = np.clip(.5 + .2 * f + .16 * f2, 0, 1)[..., None]; col = a * (1 - t) + b_ * t; col = col * (1 + .1 * m[..., None])
    h = .35 * f + .25 * f2
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    for _ in range(knots):
        x, y, r = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(7, 15)
        dx = (xx - x + S / 2) % S - S / 2; dy = (yy - y + S / 2) % S - S / 2; d = np.hypot(dx / 2.1, dy) / r
        ring = np.exp(-d * .8) * (.5 + .5 * np.cos(d * 7)); k = np.exp(-(d / .8) ** 2)
        col = col * (1 - .35 * ring[..., None]) * (1 - .55 * k[..., None]); h -= .8 * k
    bl_ = np.clip((tnoise(S, S, (3, 26, 70), (.2, .4, .4)) + .5 * f2) * .5 + .35, 0, 1)[..., None] * bl
    col = col * (1 - bl_) + hexrgb(bleach) * (1 + .12 * f[..., None]) * bl_
    crack = np.zeros((S, S), np.float32)
    for _ in range(checks):
        x, y, L = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(60, 330); w = int(rng.choice([1, 1, 2, 2, 3]))
        p = np.array([(x + L * i / 8, y + rng.normal(0, 1.3)) for i in range(9)])
        for ox in (-S, 0):
            for oy in (-S, 0, S): cv2.polylines(crack, [np.int32((p + (ox, oy)) * 8)], False, 1.0, w, cv2.LINE_AA, 3)
    col = col * (1 - .72 * crack[..., None]) + c * .3 * crack[..., None] * .3; save(name, col, h - 1.7 * crack, nk)
    return col, h - 1.7 * crack


warm, wh = wood('wood_warm', ('#8A5A33', '#B98450', '#3B2413'), '#D3B386', .30)
wood('wood_grey', ('#8C6E50', '#BFA27C', '#46331F'), '#DCC9A6', .50)
wood('wood_dark', ('#4E3220', '#79512F', '#24150B'), '#A98A63', .20)
wood('wood_red', ('#7C3F22', '#A9602F', '#331A0D'), '#CC9A66', .18)


# --- paint worn back to the wood along the grain
def paint(name, hx, wear, S=1024):
    g = grain(S, 30, 1.6); m = tnoise(S, S, (3, 14, 50), (.3, .35, .35)); k = np.clip((m * .7 + g * .45 - wear) * 5 + .5, 0, 1)
    col = hexrgb(hx) * (1 + .07 * m + .05 * g)[..., None]; edge = np.exp(-((m * .7 + g * .45 - wear) * 6) ** 2)
    out = col * (1 - k[..., None]) + warm * 1.05 * k[..., None]; out *= (1 - .12 * edge)[..., None]; save(name, out, .25 * wh + .5 * (1 - k), 4)


paint('paint_turq', '#1C9AA0', 1.1); paint('paint_blue', '#24469A', 1.05); paint('paint_cream', '#EBDDB9', 1.2); paint('paint_red', '#A8402A', 1.0)


# --- palm-leaf thatch: strands run down V (dark at the top, ragged and pale at the tips)
def thatch(name, cols, dark, S=1024, n=9000):
    im = np.zeros((S, S, 3), np.float32) + hexrgb(dark); hg = np.zeros((S, S), np.float32); C = [hexrgb(c) for c in cols]
    for i in range(n):
        x, y, L = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(90, 240); a = rng.normal(0, .13); w = int(rng.integers(2, 6)); c = C[int(rng.integers(len(C)))] * rng.uniform(.72, 1.14); hh = float(i / n)
        p = np.array([(x + L * t * math.sin(a), y + L * t) for t in (0, 1)])
        for ox in (-S, 0, S):
            if not -60 < p[0, 0] + ox < S + 60: continue
            for oy in (-S, 0):
                q = np.int32((p + (ox, oy)) * 8); cv2.line(im, tuple(q[0]), tuple(q[1]), tuple(float(v) * (.66 + .36 * hh) for v in c), w, cv2.LINE_AA, 3); cv2.line(hg, tuple(q[0]), tuple(q[1]), hh, w, cv2.LINE_AA, 3)
    im *= (1 + .09 * tnoise(S, S, (20, 70), (.5, .5)))[..., None]; save(name, im, hg * 1.6, 3.2); return im


thatch('thatch', ('#D6A864', '#C49252', '#E4C084', '#AC7B44', '#D0AC78'), '#4A3115'); thatch('thatch_old', ('#A98650', '#8F6E3E', '#BD9E68', '#7C5E36'), '#352412')


def leaf(name, cols, S=512):
    """One palm-frond segment: leaflets sweeping off a rib along U (V .5 = rib)."""
    im = np.zeros((S, S, 3), np.float32) + hexrgb(cols[3]); hg = np.zeros((S, S), np.float32); C = [hexrgb(c) for c in cols[:3]]
    for s in (-1, 1):
        for i in range(-14, 62):
            x = i * S / 46 + rng.uniform(-3, 3); c = C[int(rng.integers(3))] * rng.uniform(.8, 1.12)
            q = np.int32([(x, S / 2), (x + 15, S / 2), (x + 172, S / 2 + s * S * .56), (x + 158, S / 2 + s * S * .56)]); cv2.fillPoly(im, [q], tuple(float(v) for v in c), cv2.LINE_AA); cv2.fillPoly(hg, [q], float(rng.uniform(.5, 1)), cv2.LINE_AA)
            m = np.int32([(x + 7, S / 2), (x + 165, S / 2 + s * S * .56)]); cv2.line(im, tuple(m[0]), tuple(m[1]), tuple(float(v) * .72 for v in c), 1, cv2.LINE_AA)
            cv2.line(im, (int(x), S // 2), (int(x + 158), int(S / 2 + s * S * .56)), tuple(float(v) for v in hexrgb(cols[3])), 2, cv2.LINE_AA)
    cv2.rectangle(im, (0, S // 2 - 7), (S, S // 2 + 7), cf('#8A6432'), -1); cv2.rectangle(hg, (0, S // 2 - 7), (S, S // 2 + 7), 1.6, -1)
    save(name, im * (1 + .08 * tnoise(S, S, (3, 40), (.5, .5)))[..., None], hg, 2.6)


leaf('frond', ('#E8BD78', '#D8A661', '#F3D6A0', '#8A6234')); leaf('frond_old', ('#C9A272', '#B58B5C', '#DBB98A', '#6E4E2C'))


# --- mud plaster with straw, hairline cracks, damp foot stains, hand-smoothing marks
def plaster(name, hx, cracks=13, S=1024):
    g = tnoise(S, S, (1.2, 6, 26, 90), (.16, .24, .3, .3)); sm = grain(S, 8, 9); col = hexrgb(hx) * (1 + .085 * g + .035 * sm)[..., None]; h = .5 * g + .35 * sm
    pale = np.clip(tnoise(S, S, (14, 60), (.4, .6)) - .55, 0, 1)[..., None]; col = col * (1 - .5 * pale) + hexrgb('#EBD3A6') * .5 * pale
    col = np.ascontiguousarray(col.astype(np.float32)); h = np.ascontiguousarray(h.astype(np.float32))
    for _ in range(900):                                         # chopped straw
        x, y, a, L = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(0, 6.28), rng.uniform(6, 20); c = cf(rng.choice(['#E8CE92', '#A97F48', '#F0DCAA']))
        cv2.line(col, (int(x), int(y)), (int(x + L * math.cos(a)), int(y + L * math.sin(a))), c, 1, cv2.LINE_AA)
    cr = np.zeros((S, S), np.float32)
    def crack(x, y, a, L, w):
        for _ in range(int(L / 9)):
            x2, y2 = x + 9 * math.cos(a), y + 9 * math.sin(a)
            for ox in (-S, 0, S):
                for oy in (-S, 0, S): cv2.line(cr, (int(x + ox), int(y + oy)), (int(x2 + ox), int(y2 + oy)), 1.0, w, cv2.LINE_AA)
            x, y = x2, y2; a += rng.normal(0, .38)
            if rng.random() < .06 and L > 70: crack(x, y, a + rng.choice([-1, 1]) * rng.uniform(.6, 1.2), L * .45, 1)
    for _ in range(cracks): crack(rng.uniform(0, S), rng.uniform(0, S), rng.uniform(0, 6.28), rng.uniform(110, 330), int(rng.choice([1, 2, 2])))
    soft = wrap_blur(cr, 5); col = col * (1 - .62 * cr[..., None]) * (1 - .3 * np.clip(soft * 3, 0, 1))[..., None]; save(name, col, h - 1.4 * cr, 3)


plaster('mud', '#CFA06A'); plaster('lime', '#E3C99B'); plaster('cob', '#C4925C', 0)
g = tnoise(512, 512, (1, 4, 18, 60), (.25, .25, .25, .25))
save('adobe', hexrgb('#B27C49') * (1 + .14 * g)[..., None], g, 3.5)
for n, h in (('stone_a', '#BC9A70'), ('stone_b', '#9C8263'), ('stone_c', '#D0B286')):
    g = tnoise(512, 512, (1, 4, 16, 50), (.25, .3, .25, .2)); pit = np.clip(tnoise(512, 512, (1.6, 4), (.6, .4)) - 1.3, 0, 1); save(n, hexrgb(h) * (1 + .15 * g - .35 * pit)[..., None], g - 1.5 * pit, 4)
# damp stone, weeded at the water's edge
g = tnoise(512, 512, (1, 4, 16, 50), (.25, .3, .25, .2)); k = np.clip(tnoise(512, 512, (3, 12), (.4, .6)) * .6 + .3, 0, 1)[..., None]
save('stone_wet', (hexrgb('#6F5C44') * (1 - k) + hexrgb('#5B6238') * k) * (1 + .16 * g)[..., None], g, 4)


# --- trodden shore: sand, silt, straw and shell
S = 1024; g = tnoise(S, S, (1, 4, 14, 60), (.2, .25, .25, .3)); m = np.clip(tnoise(S, S, (24, 90), (.4, .6)) * .5 + .45, 0, 1)[..., None]
yard = (hexrgb('#B48A58') * (1 - m) + hexrgb('#CDA771') * m) * (1 + .1 * g)[..., None]; yard = np.ascontiguousarray(yard.astype(np.float32)); yh = np.ascontiguousarray((.35 * g).astype(np.float32))
for _ in range(620):
    x, y, a, L = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(0, 6.28), rng.uniform(10, 34); cv2.line(yard, (int(x), int(y)), (int(x + L * math.cos(a)), int(y + L * math.sin(a))), cf(rng.choice(['#DDBB74', '#8F6E3E'])), 1, cv2.LINE_AA)
for _ in range(520):
    x, y, r = int(rng.uniform(8, S - 8)), int(rng.uniform(8, S - 8)), int(rng.integers(2, 7)); c = rng.choice(['#E9DCC0', '#8D7657', '#A38C6C', '#C9B28C']); cv2.ellipse(yard, (x, y), (r, max(1, int(r * .7))), float(rng.uniform(0, 180)), 0, 360, cf(c), -1, cv2.LINE_AA); cv2.circle(yh, (x, y), r, 1.0, -1, cv2.LINE_AA)
save('shore', yard, yh, 3)

# --- rope: strands twist across U; woven basketry; reeds
S = 256; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); u = ((xx + yy * 1.0) % 64) / 64; prof = np.sin(np.pi * u) ** .6; fib = np.sin((xx - yy * .5) * .9) * .5 + .5; g = tnoise(S, S, (1, 8), (.6, .4))
save('rope', hexrgb('#CBA76C') * (.45 + .6 * prof * (.86 + .14 * fib) + .06 * g)[..., None], prof, 5)
S = 512; yy, xx = np.mgrid[0:S, 0:S]; cx, cy = (xx // 64), (yy // 32); over = (cx + cy) % 2; pu = np.sin(np.pi * (xx % 64 + .5) / 64); pv = np.sin(np.pi * (yy % 32 + .5) / 32) ** .5
hh = np.where(over == 1, .35 + .65 * pu, .15 + .2 * (1 - pu)) * pv; tint = rng.normal(0, .09, 256)[(cy * 8 + cx // 2) % 256]; g = tnoise(S, S, (1, 5), (.6, .4))
save('weave', hexrgb('#C39A5B') * (.36 + .72 * hh + tint * .6 + .05 * g)[..., None], hh, 6)
save('weave_dark', hexrgb('#97703E') * (.36 + .72 * hh + tint * .6 + .05 * g)[..., None], hh, 6)
f = grain(512, 20, 1.5); save('reed', (hexrgb('#6E8038') * (1 + .16 * f)[..., None]), f, 2); save('reed_dry', (hexrgb('#B79A55') * (1 + .16 * f)[..., None]), f, 2)

# --- a heap of knotted net: diamond cords over the shadow of the folds beneath
S = 512; im = np.zeros((S, S, 3), np.float32) + hexrgb('#5B4326') * (1 + .25 * tnoise(S, S, (6, 30), (.5, .5)))[..., None]; im = np.ascontiguousarray(im.astype(np.float32)); hg = np.zeros((S, S), np.float32)
for lay, (st, c) in enumerate(((32, '#8D7046'), (32, '#CDB07A'))):
    for i in range(-S, 2 * S, st):
        o = lay * 13
        for s in (1, -1):
            p = np.array([(i + o + s * t * .62 + 4 * math.sin(t / 23 + i), t) for t in range(-10, S + 11, 6)]); cv2.polylines(im, [np.int32(p * 8)], False, cf(c), 3, cv2.LINE_AA, 3); cv2.polylines(hg, [np.int32(p * 8)], False, .5 + .5 * lay, 3, cv2.LINE_AA, 3)
save('nets', im, hg, 5)


# --- fish skin (U nose to tail, V back to belly to back): scales, dark back, bright belly
def fish(name, back, flank, belly, stripe, S=256):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); v = np.abs(yy / S * 2 - 1); im = np.zeros((S, S, 3), np.float32)
    a = np.clip((v - .3) / .35, 0, 1)[..., None]; b_ = np.clip((v - .72) / .2, 0, 1)[..., None]
    im = hexrgb(back) * (1 - a) + hexrgb(flank) * a; im = im * (1 - b_) + hexrgb(belly) * b_
    row = (yy // 9); sx, sy = ((xx + 6 * (row % 2)) % 12 - 6) / 6, (yy % 9) / 9; sc = np.clip(1 - np.hypot(sx, sy) * .8, 0, 1)
    im *= (.84 + .28 * sc)[..., None]
    if stripe: im *= np.where((np.sin(xx / S * 38 + v * 1.4) > .55) & (v < .6), .62, 1)[..., None]
    head = xx < S * .2; im[head] = im[head] * .55 + hexrgb(flank) * .42
    im[(np.abs(xx - S * .2) < 2)] *= .55
    for y in (S * .27, S * .73): cv2.circle(im, (int(S * .1), int(y)), 11, cf('#F2E6C0'), -1, cv2.LINE_AA); cv2.circle(im, (int(S * .1), int(y)), 6, cf('#15100C'), -1, cv2.LINE_AA)
    save(name, im, sc, 1.6)


fish('fish_silver', '#4F6673', '#B9C3BE', '#EFE9DA', True); fish('fish_red', '#A8472F', '#D98A62', '#F1D9BE', False); fish('fish_gold', '#7D6A34', '#C9AD62', '#F0E3BC', True)

# --- fired clay with a painted turquoise and cream band (V = 0..1 over the jar), striped canvas, sail cloth
S = 512; g = tnoise(S, S, (1, 6, 40), (.3, .3, .4)); rings = np.sin(np.arange(S) * .55)[:, None] * .5; im = hexrgb('#B86F42') * (1 + .1 * g + .03 * rings)[..., None]; im = np.ascontiguousarray(im.astype(np.float32))
save('clay', im, .4 * g + .3 * rings, 2.5)
for y0, y1, c in ((150, 158, '#EBDDB9'), (162, 214, '#1C8E98'), (218, 226, '#EBDDB9')): cv2.rectangle(im, (0, y0), (S, y1), cf(c), -1)
for x in range(0, S, 32): cv2.fillPoly(im, [np.int32([(x, 188), (x + 16, 168), (x + 32, 188), (x + 16, 208)])], cf('#EBDDB9'), cv2.LINE_AA)
save('clay_band', im * (1 + .08 * g)[..., None], .4 * g + .3 * rings, 2.5)
xx = np.arange(512); cs = np.where(((xx // 64) % 2)[None, :, None] == 0, hexrgb('#E8D8B2'), hexrgb('#24488F')).repeat(512, 0).astype(np.float32); g = tnoise(512, 512, (1, 3, 40), (.3, .3, .4)); w = ((np.mgrid[0:512, 0:512].sum(0) % 4) < 2) * .05
save('canvas', cs * (1 + .08 * g - w)[..., None], g, 1.5); save('sail', hexrgb('#EFD9A4') * (1 + .07 * g - w * .5)[..., None], g, 1)
print('fishinghut textures', len(os.listdir(OUT)))
