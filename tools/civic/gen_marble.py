"""Full PBR sets for marble: the stone as it stands under the dunes, a face fresh from the saw and the wedge, and the floor of white chips
it is worked on. Used by excavator.py and marblequarry.py. The first two are pictures made for the game (photos/marble_*.webp:
docs/asset-fidelity.md), the floor is laid from the scans of the sandstone quarry's. Runs by itself, with the helpers of gen_stock.py."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D, 'gen_stock.py')).read()
exec(compile(src[:src.index('# ---- the yard')], 'gen_stock.py', 'exec'))
norm = lambda a, lo=1, hi=99: np.clip((a - np.percentile(a, lo)) / (np.percentile(a, hi) - np.percentile(a, lo)), 0, 1).astype(np.float32)
col = lambda *c: np.array(c, np.float32)
def sized(n): a = load(n); return a if a.shape[0] == N else cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA)
# ---- a cut face: grey veins stand a hair lower than the white, which takes a dull polish
a = even(sized('marble_cut'), 130, .8); l = lum(a); vein = norm(blur(l, 26) - blur(l, 1.2), 40, 99.5); a = a * .76 / a.mean((0, 1)) * col(1.0, .985, .955)
save('marble_cut', np.clip(a * (1 - .16 * vein)[..., None], 0, 1), np.clip(.7 - .5 * vein + .10 * (fromlight(a, .7, 5) - .5), 0, 1), 3, (.42, .62), .08, 4)
# ---- as the desert left it: broken, stained by sand in every crack, blue-white where a corner has lately come off
a = even(sized('marble_wild'), 140, .75); l = lum(a)[..., None]; a = np.clip(l * .96 + (a - l) * .8, 0, 1); h = fromlight(a, 1.6, 30)
save('marble_wild', np.clip(a * col(1.0, .985, .955), 0, 1), .85 * h + .15 * fromlight(a, .7, 6), 9, (.66, .93), .34, 8)
# ---- the floor: white dust and chips over sand
a, h = even(load('limegravel'), 140, .8), height('limegravel'); b, hb = even(load('stonechips'), 140, .8), height('stonechips'); hb = norm(hb - .85 * blur(hb, 70)); h = norm(h - blur(h, 60))
ramp = lambda q, lo, hi: lo + (hi - lo) * norm(lum(q))[..., None]
c, d = ramp(a, col(.52, .43, .33), col(.76, .67, .56)), ramp(b, col(.52, .50, .48), col(.84, .83, .80)); m = np.maximum(step(.36, .62, blur(hb, 2.2)), .12)[..., None]
save('marble_floor', c * (1 - m) + d * m, np.clip(.22 * h + .78 * hb * (.35 + .65 * m[..., 0]), 0, 1), 7, np.clip(.94 - .12 * m[..., 0], .8, .97).astype(np.float32), .34, 5)
