"""Generate tileable textures (albedo + normal) for the Oasis Keep citadel.
Palette from the reference sheet: sandstone #D2A86E, turquoise #1A8A94,
terracotta #B06E44, deep lapis #1A3EBD, aged brick #E4B570."""
import os, math
import numpy as np
import cv2

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textures")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255.0


def wrap_blur(img, sigma):
    """Gaussian blur that tiles seamlessly (blur a 3x3 tiling, crop centre)."""
    h, w = img.shape[:2]
    big = np.tile(img, (3, 3) + (1,) * (img.ndim - 2))
    k = int(sigma * 6) | 1
    big = cv2.GaussianBlur(big, (k, k), sigma)
    return big[h:2 * h, w:2 * w]


def tnoise(h, w, sigmas=(2, 6, 18, 48), weights=(0.15, 0.25, 0.3, 0.3)):
    """Tileable multi-octave value noise in roughly [-1, 1]."""
    acc = np.zeros((h, w), np.float32)
    for s, wt in zip(sigmas, weights):
        n = rng.standard_normal((h, w)).astype(np.float32)
        n = wrap_blur(n, s)
        n /= (n.std() + 1e-6)
        acc += wt * n
    return acc / (sum(weights))


def normal_from_height(hgt, strength):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 0.5
    dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 0.5
    n = np.dstack([-dx * strength, dy * strength, np.ones_like(hgt)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)


def save(name, rgb, normal=None):
    img = (np.clip(rgb, 0, 1) * 255).astype(np.uint8)
    cv2.imwrite(os.path.join(OUT, name + ".png"), cv2.cvtColor(img, cv2.COLOR_RGB2BGR))
    if normal is not None:
        cv2.imwrite(os.path.join(OUT, name + "_nrm.png"), cv2.cvtColor(normal, cv2.COLOR_RGB2BGR))


def block_field(size, rows, min_w, max_w, mortar, seed_shift=0):
    """Running-bond blocks that tile. Returns (block_id map, edge-distance map)."""
    ids = np.zeros((size, size), np.int32)
    dist = np.zeros((size, size), np.float32)
    rh = size // rows
    bid = 1
    yy = np.arange(rh)
    for r in range(rows):
        # random widths summing exactly to size
        widths = []
        while sum(widths) < size:
            widths.append(int(rng.integers(min_w, max_w)))
        widths[-1] -= sum(widths) - size
        if widths[-1] < min_w // 2:
            widths[-2] += widths[-1]
            widths.pop()
        offset = int(rng.integers(0, size))
        x = 0
        for wdt in widths:
            cols = (np.arange(x, x + wdt) + offset) % size
            # distance to block edge (in px) for bevel
            dxl = np.arange(wdt)
            dxe = np.minimum(dxl, wdt - 1 - dxl)[None, :]
            dye = np.minimum(yy, rh - 1 - yy)[:, None]
            d = np.minimum(dxe, dye).astype(np.float32)
            ids[r * rh:(r + 1) * rh][:, cols] = bid
            dist[r * rh:(r + 1) * rh][:, cols] = d
            bid += 1
            x += wdt
    return ids, dist, bid


# ---------------------------------------------------------------- ashlar (matches the game's Meshy/Tripo stonework)
# pale cream-buff blocks in regular courses, pillowed faces with soft rounded arrises, thin warm-brown joints,
# faint vertical tooling and a little baked top-light, like the watchtower / great gatehouse atlases
def ashlar(name, face_hex, size=1024, rows=8, ratio=(1.5, 2.3), joint=3, nrm=6.0, seed_tint=0.05, cracks=3):
    face = hexrgb(face_hex)
    rh = size // rows
    ids, dist, nb = block_field(size, rows, int(rh * ratio[0]), int(rh * ratio[1]), joint)
    solid = (dist >= joint).astype(np.float32)
    pillow = wrap_blur(solid, rh * 0.06)                    # gently rounded arrises
    pillow = np.clip((pillow - 0.35) / 0.65, 0, 1) ** 0.6 * solid
    lum = rng.normal(0, seed_tint, nb).astype(np.float32)
    warm = rng.normal(0, 0.02, nb).astype(np.float32)
    col = face[None, None, :] * (1 + lum[ids][..., None])
    col[..., 0] *= (1 + warm[ids]); col[..., 2] *= (1 - 1.5 * warm[ids])
    grain = tnoise(size, size, (1, 3, 10, 40), (0.15, 0.25, 0.3, 0.3))
    col *= (1 + 0.04 * grain[..., None])
    # broad soft clouding inside each face (lighter centre, a little darker toward the arrises)
    col *= (0.9 + 0.1 * pillow)[..., None]
    # hairline cracks / veins, as in the game's AI-baked stone
    crack = np.zeros((size, size), np.uint8)
    for _ in range(int(nb * cracks / 3)):
        x, y = int(rng.integers(0, size)), int(rng.integers(0, size))
        pts = [(x, y)]
        ang = rng.uniform(0, 2 * math.pi)
        for k in range(int(rng.integers(3, 8))):
            ang += rng.normal(0, 0.6)
            L = rng.uniform(6, 22)
            x, y = x + L * math.cos(ang), y + L * math.sin(ang)
            pts.append((x, y))
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                cv2.polylines(crack, [np.int32([(px + dx, py + dy) for px, py in pts])], False, 255, 1, cv2.LINE_AA)
    crack = crack.astype(np.float32) / 255 * solid
    col *= (1 - 0.28 * crack)[..., None]
    hgt = pillow + 0.04 * grain - 0.2 * crack
    gy = (np.roll(hgt, 2, 0) - np.roll(hgt, -2, 0))
    gx = (np.roll(hgt, 2, 1) - np.roll(hgt, -2, 1))
    shade = np.clip(1 + 1.6 * gy + 0.6 * gx, 0.7, 1.12)       # faint baked top-left light, like the game atlases
    col *= shade[..., None]
    jcol = hexrgb("#4A3018")
    jm = ((1 - np.clip(pillow * 3.0, 0, 1)) ** 1.2)[..., None]
    col = col * (1 - jm) + jcol * jm
    save(name, col, normal_from_height(hgt, nrm))


ashlar("sandstone", "#D9AA70")                                   # walls, bastions, towers (4 m tile, 0.5 m courses)
ashlar("sandstone_light", "#DFB47C", rows=10, ratio=(1.4, 2.1))   # palace and quarters
ashlar("brick_aged", "#DDB078", rows=16, ratio=(1.6, 2.4), joint=2, nrm=5.0, cracks=1)   # small coursed ashlar (3 m tile)


# ---------------------------------------------------------------- lapis frieze (game style: navy band, gold diamond lattice)
def trim(size_w=1024, size_h=256):
    navy = hexrgb("#0E1C4E"); gold = hexrgb("#D9A740"); cream = hexrgb("#E8D0A0"); pale = hexrgb("#F2E6C8")
    img = np.zeros((size_h, size_w, 3), np.float32) + navy
    hgt = np.zeros((size_h, size_w), np.float32)
    can = (img * 255).astype(np.uint8)
    c8 = lambda v: tuple(int(x * 255) for x in v)
    b = 34  # cream mouldings top and bottom
    cv2.rectangle(can, (0, 0), (size_w, b), c8(cream), -1)
    cv2.rectangle(can, (0, size_h - b), (size_w, size_h), c8(cream), -1)
    cv2.line(can, (0, b - 6), (size_w, b - 6), c8(cream * 0.7), 3)
    cv2.line(can, (0, size_h - b + 6), (size_w, size_h - b + 6), c8(cream * 0.7), 3)
    per = 128; cy = size_h // 2; hh = (size_h - 2 * b) // 2 - 12
    for k in range(-1, size_w // per + 2):
        cx = k * per + per // 2
        d = np.int32([(cx, cy - hh), (cx + hh, cy), (cx, cy + hh), (cx - hh, cy)])
        cv2.polylines(can, [d], True, c8(gold), 6, cv2.LINE_AA)
        # four-petal star inside
        for a in range(4):
            ang = a * math.pi / 2
            p = np.int32([(cx, cy), (cx + 22 * math.cos(ang + 0.35), cy + 22 * math.sin(ang + 0.35)),
                          (cx + 34 * math.cos(ang), cy + 34 * math.sin(ang)),
                          (cx + 22 * math.cos(ang - 0.35), cy + 22 * math.sin(ang - 0.35))])
            cv2.fillPoly(can, [p], c8(gold), cv2.LINE_AA)
        cv2.circle(can, (cx, cy), 6, c8(pale), -1, cv2.LINE_AA)
        # dots between diamonds
        for dy in (-hh // 2, hh // 2):
            cv2.circle(can, (cx + per // 2, cy + dy), 5, c8(pale), -1, cv2.LINE_AA)
    img = can.astype(np.float32) / 255
    g = tnoise(size_h, size_w, (1, 3, 9), (0.4, 0.3, 0.3))
    img *= (1 + 0.06 * g[..., None])
    yy = np.arange(size_h)[:, None].repeat(size_w, 1)
    hgt = np.where((yy < b) | (yy >= size_h - b), 0.8, 0.0) + 0.3 * (can[..., 1] > 120) + 0.05 * g
    save("trim_band", img, normal_from_height(hgt.astype(np.float32), 3.0))


trim()

# ---------------------------------------------------------------- glazed turquoise tile (domes)
def dome_tile(size=1024):
    turq = hexrgb("#1A8A94")
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    g = tnoise(size, size, (1, 6, 30), (0.3, 0.3, 0.4))
    col = turq[None, None, :] * (1 + 0.12 * g[..., None])
    # tile grid 64px, gores every 128px darker line
    tx = (xx % 64) < 3
    ty = (yy % 48) < 3
    col[tx | ty] *= 0.7
    gore = (xx % 256) < 6
    col[gore] = turq * 0.45
    # random lighter/darker tiles
    tid = (xx // 64).astype(int) * 1000 + (yy // 48).astype(int)
    lum = rng.normal(0, 0.08, int(tid.max()) + 1).astype(np.float32)
    col *= (1 + lum[tid])[..., None]
    # sparse lighter glaze highlight tiles (cobalt accents)
    hgt = np.where(tx | ty, -0.3, 0.2) + np.where(gore, -0.8, 0) + 0.05 * g
    save("dome_tile", col, normal_from_height(hgt, 3.0))


dome_tile()

# ---------------------------------------------------------------- mosaic panel (girih-like 8-point stars)
def mosaic(size=512):
    lapis = hexrgb("#183078"); turq = hexrgb("#1A8A94"); white = hexrgb("#EDE2C6")
    gold = hexrgb("#D9A740"); dark = hexrgb("#0E1C4E")
    img = np.zeros((size, size, 3), np.float32) + lapis
    c = size // 2
    canvas = (np.dstack([img] * 1)[..., :3] * 255).astype(np.uint8).copy()

    def star(cx, cy, r, color, thick=-1):
        pts = []
        for i in range(16):
            ang = math.pi / 8 * i + math.pi / 8
            rr = r if i % 2 == 0 else r * 0.62
            pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
        cv2.fillPoly(canvas, [np.int32(pts)], tuple(int(v * 255) for v in color), lineType=cv2.LINE_AA) if thick < 0 else \
            cv2.polylines(canvas, [np.int32(pts)], True, tuple(int(v * 255) for v in color), thick, cv2.LINE_AA)

    for (cx, cy) in [(0, 0), (size, 0), (0, size), (size, size), (c, c)]:
        star(cx, cy, size * 0.36, white)
        star(cx, cy, size * 0.30, turq)
        star(cx, cy, size * 0.14, gold)
    for (cx, cy) in [(c, 0), (0, c), (size, c), (c, size)]:
        pts = np.int32([(cx, cy - size * 0.16), (cx + size * 0.16, cy), (cx, cy + size * 0.16), (cx - size * 0.16, cy)])
        cv2.fillPoly(canvas, [pts], tuple(int(v * 255) for v in white), lineType=cv2.LINE_AA)
        pts2 = np.int32([(cx, cy - size * 0.1), (cx + size * 0.1, cy), (cx, cy + size * 0.1), (cx - size * 0.1, cy)])
        cv2.fillPoly(canvas, [pts2], tuple(int(v * 255) for v in dark), lineType=cv2.LINE_AA)
    img = canvas.astype(np.float32) / 255
    g = tnoise(size, size, (1, 4), (0.5, 0.5))
    img *= (1 + 0.05 * g[..., None])
    # tile grout
    yy, xx = np.mgrid[0:size, 0:size]
    grout = ((xx % 32) < 2) | ((yy % 32) < 2)
    img[grout] *= 0.82
    hgt = np.where(grout, -0.4, 0.1) + 0.05 * g
    save("mosaic", img, normal_from_height(hgt, 2.0))


mosaic()

# ---------------------------------------------------------------- cedar planks (tiling)
def cedar(size=1024):
    wood = hexrgb("#7A5234")
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    n = rng.standard_normal((size, size)).astype(np.float32)
    grain = wrap_blur(n, 1.0)
    grain = cv2.resize(cv2.resize(grain, (size // 2, size // 32)), (size, size), interpolation=cv2.INTER_CUBIC)
    grain = grain.T  # vertical grain
    grain /= grain.std() + 1e-6
    plank = (xx // 128).astype(int)
    lum = rng.normal(0, 0.1, 16).astype(np.float32)
    col = wood[None, None] * (1 + 0.12 * grain[..., None] + lum[plank][..., None])
    gap = (xx % 128) < 4
    col[gap] *= 0.35
    weathered = tnoise(size, size, (8, 40), (0.5, 0.5))
    col = col * (1 - 0.15 * np.clip(weathered, 0, 1))[..., None] + 0.1 * np.clip(weathered, 0, 1)[..., None] * hexrgb("#9A8A78")
    hgt = 0.15 * grain + np.where(gap, -1.0, 0)
    save("cedar", col, normal_from_height(hgt, 4.0))
    return col, hgt


wood_col, wood_h = cedar()

# ---------------------------------------------------------------- gate door (planar, whole door)
def door(w=512, h=768):
    col = cv2.resize(wood_col, (w, h)) * 0.85
    hgt = cv2.resize(wood_h, (w, h))
    iron = hexrgb("#2A2420")
    # horizontal iron straps
    for yf in (0.18, 0.45, 0.72):
        y0 = int(yf * h)
        col[y0:y0 + 16] = iron
        hgt[y0:y0 + 16] = 0.8
    # centre seam
    col[:, w // 2 - 4:w // 2 + 4] = iron * 0.8
    # studs
    for yf in np.linspace(0.08, 0.95, 12):
        for xf in np.linspace(0.08, 0.92, 7):
            cv2.circle(col, (int(xf * w), int(yf * h)), 6, tuple(float(v) * 1.4 for v in iron), -1, cv2.LINE_AA)
            cv2.circle(hgt, (int(xf * w), int(yf * h)), 6, 1.0, -1, cv2.LINE_AA)
    save("door", col, normal_from_height(hgt, 5.0))


door()

# ---------------------------------------------------------------- paving slabs
def paving(size=1024):
    base = hexrgb("#CDB48C")
    ids, dist, nb = block_field(size, 6, 140, 280, 4)
    lum = rng.normal(0, 0.06, nb).astype(np.float32)
    col = base[None, None] * (1 + lum[ids][..., None])
    g = tnoise(size, size, (1, 4, 16, 60), (0.3, 0.25, 0.25, 0.2))
    col *= (1 + 0.08 * g[..., None])
    m = dist < 4
    col[m] = base * 0.62
    edge = np.clip(dist / 14.0, 0, 1)
    col *= (0.9 + 0.1 * edge)[..., None]
    hgt = np.where(m, -0.5, np.clip(dist / 8, 0, 1) ** 0.5) + 0.1 * g
    save("paving", col, normal_from_height(hgt, 3.5))


paving()

# ---------------------------------------------------------------- banner (lapis with gold palm)
def banner(w=256, h=768):
    lapis = hexrgb("#102056"); gold = hexrgb("#E0AE3A")
    img = np.zeros((h, w, 3), np.float32) + lapis
    c8 = lambda v: tuple(int(x * 255) for x in v)
    can = (img * 255).astype(np.uint8)
    # gold border
    cv2.rectangle(can, (10, 10), (w - 11, h - 11), c8(gold), 8, cv2.LINE_AA)
    cv2.rectangle(can, (26, 26), (w - 27, h - 27), c8(gold * 0.8), 2, cv2.LINE_AA)
    # palm: trunk
    cx = w // 2
    trunk = [(cx + 6 * math.sin(t * 2.0), int(560 - t * 300)) for t in np.linspace(0, 1, 20)]
    for i in range(len(trunk) - 1):
        cv2.line(can, (int(trunk[i][0]), trunk[i][1]), (int(trunk[i + 1][0]), trunk[i + 1][1]), c8(gold), 14 - i // 3, cv2.LINE_AA)
    for t in np.linspace(0.05, 0.95, 9):
        y = int(560 - t * 300)
        cv2.line(can, (cx - 9, y), (cx + 9, y - 4), c8(lapis * 0.9), 2, cv2.LINE_AA)
    top = (int(trunk[-1][0]), trunk[-1][1])
    # fronds
    for ang in [-160, -130, -100, -75, -50, -20, 10]:
        a = math.radians(ang)
        pts = []
        for s in np.linspace(0, 1, 14):
            L = 95 * s
            droop = 40 * s * s
            pts.append((top[0] + L * math.cos(a), top[1] + L * math.sin(a) + droop))
        pts = np.array(pts)
        for i in range(len(pts) - 1):
            th = max(2, int(14 * (1 - i / len(pts))))
            cv2.line(can, tuple(np.int32(pts[i])), tuple(np.int32(pts[i + 1])), c8(gold), th, cv2.LINE_AA)
    # dates
    for dx, dy in [(-12, 12), (0, 18), (12, 12), (-6, 26), (6, 26)]:
        cv2.circle(can, (top[0] + dx, top[1] + dy), 7, c8(gold * 0.85), -1, cv2.LINE_AA)
    # base mound and star
    cv2.ellipse(can, (cx, 575), (55, 14), 0, 180, 360, c8(gold), -1, cv2.LINE_AA)
    star = []
    for i in range(16):
        a = math.pi / 8 * i
        r = 34 if i % 2 == 0 else 16
        star.append((cx + r * math.cos(a), 120 + r * math.sin(a)))
    cv2.fillPoly(can, [np.int32(star)], c8(gold), cv2.LINE_AA)
    # pennant point: gold edging along the two lower edges (the geometry is cut to a point)
    tip = h - 12
    cv2.line(can, (10, h - 190), (w // 2, tip), c8(gold), 8, cv2.LINE_AA)
    cv2.line(can, (w - 11, h - 190), (w // 2, tip), c8(gold), 8, cv2.LINE_AA)
    img = can.astype(np.float32) / 255
    g = tnoise(h, w, (1, 3, 30), (0.3, 0.3, 0.4))
    # cloth folds (vertical)
    xx = np.arange(w, dtype=np.float32)
    fold = 0.08 * np.sin(xx / w * math.pi * 6)[None, :]
    img *= (1 + 0.05 * g[..., None] + fold[..., None])
    hgt = fold[0][None, :].repeat(h, 0) * 4 + 0.05 * g
    save("banner", img, normal_from_height(hgt, 6.0))


banner()

# ---------------------------------------------------------------- foliage
def foliage(size=512):
    g = tnoise(size, size, (1, 2, 5, 12), (0.3, 0.3, 0.2, 0.2))
    base = hexrgb("#33582A")
    col = base[None, None] * (1 + 0.35 * g[..., None])
    col[..., 1] += 0.04 * np.clip(g, 0, None)
    save("foliage", col, normal_from_height(g, 6.0))


foliage()


def palm_textures(size=512):
    # leaflet: olive green with fine lengthwise veins, lighter tips
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    v = wrap_blur(rng.standard_normal((size, size)).astype(np.float32), 0.7)
    v = cv2.resize(cv2.resize(v, (size // 32, size)), (size, size), interpolation=cv2.INTER_CUBIC)
    v /= v.std() + 1e-6
    g = tnoise(size, size, (2, 8, 30), (0.3, 0.3, 0.4))
    leaf = hexrgb("#5E7434")[None, None] * (1 + 0.10 * v[..., None] + 0.12 * g[..., None])
    leaf[..., 2] *= 0.9
    save("palmleaf", leaf, normal_from_height(0.3 * v, 3.0))
    dry = hexrgb("#8A6A3E")[None, None] * (1 + 0.12 * v[..., None] + 0.15 * g[..., None])
    save("palmdry", dry, normal_from_height(0.3 * v, 3.0))
    # bark: overlapping leaf-base scales in a diamond lattice
    u = xx / size * 6 * 2 * math.pi; w = yy / size * 12 * 2 * math.pi
    lattice = np.abs(np.sin((u + w) / 2)) * np.abs(np.sin((u - w) / 2))
    scale = np.clip(1 - lattice * 1.6, 0, 1)
    bark = hexrgb("#7A5C3C")[None, None] * (0.72 + 0.4 * scale[..., None]) * (1 + 0.1 * g[..., None])
    save("palmbark", bark, normal_from_height(scale.astype(np.float32) * 1.5, 4.0))


palm_textures()

# ---------------------------------------------------------------- stucco / carved light stone (columns, trims)
def stucco(size=512):
    base = hexrgb("#E6CC9C")
    g = tnoise(size, size, (1, 4, 20, 60), (0.3, 0.3, 0.2, 0.2))
    col = base[None, None] * (1 + 0.06 * g[..., None])
    save("stucco", col, normal_from_height(g, 1.5))
    save("stucco_dark", col * np.array([0.40, 0.36, 0.33], np.float32), normal_from_height(g, 1.5))


stucco()

# ---------------------------------------------------------------- ground sand
def sand(size=1024):
    base = hexrgb("#D9BE8C")
    g = tnoise(size, size, (1, 3, 12, 60), (0.3, 0.25, 0.25, 0.2))
    col = base[None, None] * (1 + 0.08 * g[..., None])
    save("sand", col, normal_from_height(g, 2.0))


sand()
print("textures written:", sorted(os.listdir(OUT)))
