"""Full PBR sets for the forge (blacksmith.py): burning coals, cold charcoal, the trodden floor with its scale and slag, the anvil's
face, bellows leather, fired hearth clay, watered steel, and iron in the heat. Worked from photos/ (generated for
the game) with the same steps as gen_stock.py, whose helpers it borrows: colour, normals and a roughness sheet each. The packer and
the game know two of them by name: in forge_coals and hot_iron what is orange gives light (src/hearth-glow.js). Runs by itself."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read()
exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
def join(a, w=110):
    """Make a photograph repeat: the strip past each edge fades into the opposite side."""
    for ax in (0, 1):
        a = np.moveaxis(a, ax, 0); n = len(a) - w; t = (np.arange(w, dtype=np.float32) / w).reshape(-1, 1, 1); t = t * t * (3 - 2 * t); h = a[:n].copy(); h[:w] = a[:w] * t + a[n:] * (1 - t); a = np.moveaxis(h, 0, ax)
    return cv2.resize(a, (N, N), interpolation=cv2.INTER_CUBIC if len(a) < N else cv2.INTER_AREA).clip(0, 1)
def ramp(t, stops):
    """Colour along a list of (place, r, g, b)."""
    q = np.array(stops, np.float32); return np.dstack([np.interp(t, q[:, 0], q[:, c]) for c in (1, 2, 3)]).astype(np.float32)
HEAT = [(0, 0, 0, 0), (.18, .20, .015, .0), (.42, .62, .08, .01), (.68, .95, .33, .035), (.88, 1.0, .62, .13), (1, 1.0, .84, .36)]    # the colours of glowing iron and coal
np.random.seed(4); cloud = lambda q: (lambda a: a / a.std())(blur(np.random.normal(0, 1, (N, N)).astype(np.float32), q))
# ---- the fire: one photograph twice, once with its glow and once without
coal = load('firecoals'); g_ = join(coal[:, 330:330 + coal.shape[0]], 100); b = g_[..., 2]; heat = np.clip(g_[..., 0] - 1.02 * b, 0, 1); near = blur(heat, 70)
heat = np.clip(heat * (near.mean() / (near + .012)) ** .75 * 1.55, 0, 1.05); heat = np.clip(heat + .5 * blur(heat, 9) * (blur(b, 1) < .26), 0, 1); crust = np.clip(b * 1.02, 0, 1)[..., None] * np.array([1.02, .97, .92], np.float32)
h = np.clip(.52 + (blur(b, 1.4) - blur(b, 26)) * 1.7 - .30 * blur(heat, 3), 0, 1); m = step(.10, .5, heat)[..., None]
save('forge_coals', (crust * (1 - m) + ramp(heat, HEAT) * m) / WARM, h, 7, np.clip(.93 - .12 * (b > .45), 0, 1), 0)
c_ = join(np.ascontiguousarray(np.rot90(coal[:, 560:560 + coal.shape[0]])), 100); b = np.clip(c_[..., 2] - .25 * np.clip(c_[..., 0] - c_[..., 2], 0, 1), 0, 1); b = b * (b.mean() / blur(b, 90)) ** .8; q = blur(b, 1.2) - blur(b, 22); lit = np.clip(b * .92, 0, 1)
save('charcoal', lit[..., None] * np.array([.97, .98, 1.02], np.float32), np.clip(.5 + q * 1.7, 0, 1), 7, np.clip(.90 - .85 * np.clip(b - .33, 0, .4), .52, .95), .5, 7)      # split faces of good charcoal have a sheen
# ---- the ground
a = even(join(load('forgefloor'), 130), 110, .75); l = lum(a); scale = step(.0, .05, a[..., 2] - a[..., 0] * .93) * step(.30, .44, l)
save('forge_floor', rich(a, 1.15) * 1.02, fromlight(a, 1.0, 15), 4, np.clip(.95 - .42 * blur(scale, .8), .45, .97), .35)                                      # flakes of scale shine, the dust does not
# ---- metal
a = load('anvilface')[40:-46, 30:-30]; a = even(join(a, 90), 60, .9); l = lum(a); rust = step(.03, .14, a[..., 0] - a[..., 2]) * (1 - step(.40, .56, l)); rust = blur(rust, .8); f = fromlight(a, 1.6, 18)
c = np.array([.66, .655, .65], np.float32) * (1 + .55 * (l - l.mean()))[..., None]; save('anvil_steel', c * (1 - rust[..., None]) + a * .8 * rust[..., None], f, 2.4, np.clip(.43 + .10 * (1 - f) + .06 * cloud(14) * .5 + .45 * rust, .3, .92), .12, 4)
a = join(load('wateredsteel')[:, 70:-60], 110); a = even(a, 60, .95); l = lum(a); w = np.clip((l - l.mean()) / (2.6 * l.std()) + .5, 0, 1); w = .5 + (w - .5) * 1.0
save('watered_steel', np.array([.50, .51, .525], np.float32) + (w[..., None] - .45) * np.array([.42, .42, .41], np.float32), w, 1.1, np.clip(.40 - .14 * w, .2, .5), 0)          # etched: the dark lines are duller and a hair lower
# iron in the heat: black scale at v = 0 and 1, white hot at v = .5
a = load('wroughtiron'); w = lum(a); fine = blur(w, .8) - blur(w, 9); fine /= fine.std(); wide = cloud(26); y = np.abs(np.linspace(0, 2, N, dtype=np.float32) - 1)[:, None] * np.ones((1, N), np.float32); t = np.clip(1.12 - 1.5 * y + .035 * wide - .05 * np.clip(cloud(5) - .7, 0, 2), 0, 1)
black = np.array([.215, .205, .20], np.float32) * (1 + .10 * fine + .06 * wide)[..., None]; m = step(.05, .34, t)[..., None]; save('hot_iron', (black * (1 - m) + ramp(t, HEAT) * m) / WARM, np.clip(.5 + .06 * fine, 0, 1), 4, np.clip(.62 + .05 * fine + .1 * t, .4, .9), 0)
# ---- leather and clay
a = even(join(load('bellowshide'), 120), 150, .5); l = lum(a); save('bellows_hide', rich(a, 1.12) * 1.3, fromlight(a, 1.0, 20), 5, np.clip(.62 - .5 * (l - l.mean()) - .12 * step(.0, .3, .5 - l), .38, .8), .3, 7)
a = even(join(load('burntclay'), 130), 150, .45); save('hearth_clay', rich(a, .92) * np.array([.96, .95, .93], np.float32) * .92, fromlight(a, 1.1, 13), 4.5, (.86, .97), .3)
