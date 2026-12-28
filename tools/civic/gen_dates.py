"""Two PBR sets for the date baskets (datework.py). date_skin: 24 ripe dates and 8 half ripe ones, each unrolled into a cell of its own,
round it from left to right and from the stalk (top) to the tip, wrinkled lengthwise, with the pale cap of the stalk. date_basket: from
the top the wall of a coiled basket, twelve ropes of palm fibre bound stitch by stitch with split leaf, a stepped pattern dyed into it;
the lowest quarter is the wrapped rim. Both are drawn in code. python3 gen_dates.py, then node ../pack-layers.mjs"""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read()
exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
F = np.float32; A = lambda *c: np.array(c, F); TAU = 2 * np.pi; rng = np.random.default_rng(12)
half = lambda a: cv2.resize(a, (a.shape[1] // 2, a.shape[0] // 2), interpolation=cv2.INTER_AREA)
def cloud(w, h, sx, sy):
    """Soft noise, mean 0 and deviation 1, that closes at the sides. sx, sy: size of its grains."""
    a = np.pad(rng.standard_normal((h, w)).astype(F), ((0, 0), (w, w)), 'wrap'); a = cv2.GaussianBlur(a, (0, 0), sigmaX=sx, sigmaY=sy, borderType=cv2.BORDER_REFLECT)[:, w:2 * w]; return (a - a.mean()) / a.std()

# ---- the skins: 8 by 4 cells, drawn at twice the size
W, H = 256, 512; C = np.zeros((2 * N, 2 * N, 3), F); Z = np.zeros((2 * N, 2 * N), F); R = np.zeros((2 * N, 2 * N), F); y = ((np.arange(H, dtype=F) + .5) / H)[:, None]
for k in range(32):
    ripe = k < 24; tone = rng.uniform(.82, 1.2); wob = (cloud(W, H, 30, 60) * 9).astype(int); at = (np.arange(H)[:, None], (np.arange(W)[None] + wob) % W); long_ = cloud(W, H, 6.5, 60)[at]; fine = cloud(W, H, 2.4, 22)[at]; net = cloud(W, H, 5, 9); blot = cloud(W, H, 26, 40); speck = cloud(W, H, 1.2, 1.2)
    ends = step(.02, .16, y) * step(1.0, .84, y); fold = 1 - np.abs(np.clip(long_, -2, 2)) / 1.1; fold = np.clip(fold, -.8, 1); deep = (1. if ripe else .28)                                    # ridges where the noise crosses nought: a dried skin
    h = deep * (9 * fold + 2.6 * fine + 1.6 * net) * (.35 + .65 * ends) + .3 * speck; ridge = np.clip((h - h.mean()) / (h.std() + 1e-6), -2, 2)
    base = [A(.250, .098, .045), A(.330, .140, .058), A(.195, .080, .042), A(.390, .185, .075)][rng.integers(4)] if ripe else [A(.60, .30, .07), A(.52, .22, .06)][rng.integers(2)]
    c = base[None, None] * tone * (1 + .17 * ridge + .13 * blot)[..., None]
    if ripe: c = c + (np.clip(ridge, 0, 2) * .035 + .02 * np.clip(blot, 0, 2))[..., None] * A(1, .74, .50)                      # sugar bloom on the ridges
    else: t = step(.25, .75, y + .10 * blot)[..., None]; c = c * (1 - t) + A(.27, .105, .04) * tone * (1 + .14 * ridge)[..., None] * t                    # ripe from the tip
    r = np.clip((.36 if ripe else .27) + .05 * blot - .05 * ridge, .2, .62)
    a = (np.arange(W, dtype=F) / W)[None]; edge = .085 + .014 * np.cos(a * TAU * 3 + k) + .004 * fine; cap = step(edge + .006, edge - .006, y); ring = .75 + .25 * np.cos(y / .085 * TAU * 1.5); fibre = 1 + .10 * cloud(W, H, 1.6, 16)
    c = c * (1 - .45 * step(edge + .05, edge, y) * (1 - cap))[..., None]; c = c * (1 - cap[..., None]) + (A(.60, .43, .21) * tone ** .5 * (ring * fibre)[..., None]) * cap[..., None]; h = h * (1 - cap) + (12 + 3 * ring) * cap; r = r * (1 - cap) + .82 * cap
    i, j = k % 8, k // 8; s = np.s_[j * H:(j + 1) * H, i * W:(i + 1) * W]; C[s], Z[s], R[s] = c, h - h.mean(), r
c, h, r = half(C), half(Z) / 2, half(R); lo, hi = np.percentile(h, .2), np.percentile(h, 99.8); save('date_skin', np.clip(c * 1.32, 0, 1), np.clip((h - lo) / (hi - lo), 0, 1).astype(F), (hi - lo) * .34, r.astype(F), .22, 4)

# ---- the basket: twelve coils in the upper three quarters (768 px), the wrapped rim below
S = 2 * N; y, x = np.mgrid[0:S, 0:S].astype(F); M_ = 60; wall = int(S * .75); coil = wall / 12
def bound(x, y, h, m, slant, seed):
    """One rope after another, h high, each bound with m stitches across the sheet. -> height, stitch number, place across the stitch, row, place across the rope"""
    row = np.floor(y / h).astype(int); f = y / h - row; k = x / S * m + slant * f + row * .5; i = np.floor(k).astype(int); a = k - i; return row, f, np.mod(i, m), a
row, f, i, a = bound(x, y, coil, M_, .55, 1); g2 = cloud(S, S, 1.5, 26); g1 = cloud(S, S, 2.2, 9); age = cloud(S, S, 90, 90)
tint = np.array([(.76, .60, .35), (.70, .53, .29), (.82, .68, .44), (.64, .47, .25), (.73, .58, .36), (.78, .64, .38)], F)[rng.integers(6, size=(16, M_))] * rng.uniform(.84, 1.12, (16, M_, 1)).astype(F) * A(1.05, .97, .88)
pat = np.zeros((16, M_), int)                                                                   # stepped lozenges in madder and indigo between two dyed ropes
for q in range(M_):
    d = abs((q % 20) - 9.5)
    for t in range(3, 9): u = abs(t - 5.5); pat[t, q] = 1 if d + u * 2.6 < 7.2 and d + u * 2.6 > 3.4 else 2 if d + u * 2.6 <= 1.9 else 0
    pat[1, q] = pat[10, q] = 1 if q % 4 < 2 else 0
dye = np.array([(1, 1, 1), (.70, .27, .19), (.33, .40, .42)], F); tint = tint * dye[pat]
round_ = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)); lip = 1 - np.abs(2 * a - 1) ** 5; split = np.exp(-((a - .5 - .12 * np.sin(i * 2.7 + row)) / .035) ** 2) * ((i * 7 + row * 3) % 5 < 2)
H1 = 30 * round_ + 7 * lip * round_ + .9 * g2 - 3 * split + 1.2 * g1; C1 = tint[np.clip(row, 0, 15), i] * (1 + .075 * g2 + .05 * g1)[..., None] * (.50 + .50 * lip)[..., None] * (.40 + .60 * round_ ** .8)[..., None] * (1 - .3 * split)[..., None]
yr = y - wall; row, f, i, a = bound(x, yr, S * .125, 44, 1.5, 2); round_ = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)); lip = 1 - np.abs(2 * a - 1) ** 6; t2 = np.array([(.74, .57, .32), (.66, .49, .26), (.80, .65, .41)], F)[rng.integers(3, size=(2, 44))] * rng.uniform(.86, 1.1, (2, 44, 1)).astype(F) * A(1.05, .97, .88); r2 = np.clip(row, 0, 1); t2 = t2 * np.where((np.arange(44) % 11 < 2)[None, :, None], A(.70, .27, .19), A(1, 1, 1))
H2 = 26 * round_ ** .6 + 13 * lip + .9 * g2; C2 = t2[r2, i] * (1 + .08 * g2)[..., None] * (.45 + .55 * lip)[..., None] * (.62 + .38 * round_)[..., None]
top = yr < 0; c = half(np.where(top[..., None], C1, C2) * (1 + .06 * age)[..., None]); h = half(np.where(top, H1, H2)) / 2; r = half(np.clip(.66 + .05 * g2 - .06 * np.where(top, 0, 1), .4, .95)); lo, hi = np.percentile(h, .1), np.percentile(h, 99.9)
save('date_basket', np.clip(c, 0, 1), np.clip((h - lo) / (hi - lo), 0, 1).astype(F), (hi - lo) * .42, r.astype(F), .16, 4)
