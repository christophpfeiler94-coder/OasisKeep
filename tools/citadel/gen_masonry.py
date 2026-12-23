"""The masonry of the keep and the Ark Citadel: two walls of eight courses that repeat in both directions, laid from single stones.
stones.jpg is the old keep's stonework repainted in high detail by Gemini Nano Banana 3; as a whole it neither repeats nor has
clean joints, so only its good stones are cut out, evened in brightness, and set here with fresh joints and a worked relief.
python3 gen_masonry.py -> textures/masonry.png, masonry_light.png and their _nrm.png"""
import cv2, numpy as np, os
D = os.path.dirname(os.path.abspath(__file__)); OUT = D + '/textures'; os.makedirs(OUT, exist_ok=True); S = 1024
src = cv2.imread(D + '/stones.jpg').astype(np.float32) / 255
STONES = [(118, 69, 290, 129), (550, 171, 930, 270), (106, 270, 270, 352), (570, 386, 940, 490), (277, 144, 378, 252), (394, 178, 516, 274), (458, 74, 660, 160), (672, 66, 890, 158), (731, 512, 940, 610), (430, 644, 505, 730), (520, 640, 620, 730), (632, 646, 750, 730),
          (453, 744, 556, 806), (440, 820, 610, 878), (546, 898, 780, 1004), (6, 148, 184, 254), (426, 379, 546, 494), (6, 368, 188, 442), (60, 828, 250, 906), (934, 642, 1020, 736)]
def noise(rng, cell):                                 # smooth noise that repeats over the tile
    n = S // cell; g = rng.standard_normal((n, n)).astype(np.float32); g = np.pad(g, 3, mode='wrap')
    return cv2.resize(g, ((n + 6) * cell, (n + 6) * cell), interpolation=cv2.INTER_CUBIC)[3 * cell:3 * cell + S, 3 * cell:3 * cell + S]
def face(k, w, h, rng):                               # a piece of stone k, w x h pixels, evenly lit
    x0, y0, x1, y1 = STONES[k]; r = src[y0:y1, x0:x1]; W, H = x1 - x0, y1 - y0; s = max(w / W, h / H, 1); a, b = min(W, int(np.ceil(w / s))), min(H, int(np.ceil(h / s)))
    x, y = rng.integers(0, W - a + 1), rng.integers(0, H - b + 1); r = cv2.resize(r[y:y + b, x:x + a], (w, h), interpolation=cv2.INTER_LANCZOS4)
    if rng.random() < .5: r = r[:, ::-1]
    lab = cv2.cvtColor(np.clip(r, 0, 1), cv2.COLOR_BGR2LAB); low = cv2.GaussianBlur(lab, (0, 0), 22, borderType=cv2.BORDER_REFLECT); return lab - low * (1, .75, .75) - (0, .25 * low[..., 1].mean(), .25 * low[..., 2].mean())
def wall(name, seed, tone):
    rng = np.random.default_rng(seed); hs = rng.uniform(.84, 1.16, 8); ys = np.round(np.concatenate([[0], np.cumsum(hs / hs.sum())]) * S).astype(int); lab = np.zeros((S, S, 3), np.float32); d = np.full((S, S), -9, np.float32); last = []; prev = []
    warp = (noise(rng, 64) * 1.6 + noise(rng, 16) * 1.3, noise(rng, 64) * 1.6 + noise(rng, 16) * 1.3); chip = noise(rng, 8) * 1.1 + noise(rng, 32) * 1.2
    for j in range(8):
        h = ys[j + 1] - ys[j]
        for _ in range(400):                          # joints never line up with the course below
            n = rng.choice([4, 5, 5, 6]); w = rng.uniform(.6, 1.7, n); xs = np.round(np.cumsum(w / w.sum()) * S + rng.uniform(0, S)).astype(int) % S
            if all(min(abs(x - p), S - abs(x - p)) > 34 for x in xs for p in prev) and (j < 7 or all(min(abs(x - p), S - abs(x - p)) > 34 for x in xs for p in first)): break
        prev = xs; first = xs if j == 0 else first; xs = np.sort(xs)
        for i, x in enumerate(xs):
            w = int((xs[(i + 1) % n] - x) % S); ok = [k for k in range(len(STONES)) if k not in last[-13:]]
            fit = [max(w / (STONES[k][2] - STONES[k][0]), h / (STONES[k][3] - STONES[k][1]), 1) + rng.uniform(0, .5) for k in ok]; k = ok[int(np.argmin(fit))]; last.append(k)
            f = face(k, w, h, rng); f = f + (rng.normal(tone, 2.6), 8.4 + rng.normal(0, .55), 28.5 + rng.normal(0, 1.7)); cx = np.arange(x, x + w) % S; lab[ys[j]:ys[j + 1], cx] = f
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); W = np.ix_(range(ys[j], ys[j + 1]), cx); px, py = np.abs(xx + .5 - w / 2 + warp[0][W]), np.abs(yy + .5 - h / 2 + warp[1][W]); r = 13
            qx, qy = px - (w / 2 - 2.6 - r), py - (h / 2 - 2.6 - r); d[W] = r - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0) - np.maximum(chip[W], 0)
    st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    m = st(-1.2, 1.6, d); grain = (lab[..., 0] - cv2.GaussianBlur(np.pad(lab[..., 0], 32, mode='wrap'), (0, 0), 5)[32:-32, 32:-32]) / 14
    hgt = 7.5 * st(-1, 15, d) ** .6 + 1.7 * np.clip(grain, -1.5, 1) * m + .5 * noise(rng, 32) * m
    joint = np.array([33, 8, 17], np.float32) + noise(rng, 8)[..., None] * (2.2, 0, 0); out = lab * m[..., None] + joint * (1 - m[..., None]); out[..., 0] *= .82 + .18 * st(-1, 9, d)
    up = np.roll(hgt, 2, 0) - np.roll(hgt, -2, 0); out[..., 0] -= np.clip(up, -3.5, 3.5) * .9 * m     # light dust lies on upper edges
    out[..., 0] += (noise(rng, 128) * 1.5 + noise(rng, 32) * .9) * m
    bgr = cv2.cvtColor(out.astype(np.float32), cv2.COLOR_LAB2BGR); cv2.imwrite(f'{OUT}/{name}.png', np.clip(bgr * 255, 0, 255).astype(np.uint8)); print(name, (bgr.mean((0, 1))[::-1] * 255).round())
    nx, ny = np.roll(hgt, 1, 1) - np.roll(hgt, -1, 1), np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0); v = np.stack([nx * .55, ny * .55, np.ones_like(nx)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True); cv2.imwrite(f'{OUT}/{name}_nrm.png', ((v * .5 + .5) * 255).round().astype(np.uint8)[..., ::-1])
wall('masonry', 11, 60); wall('masonry_light', 29, 64)
