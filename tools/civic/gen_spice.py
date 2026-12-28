"""Ground spice, four kinds on one sheet (a quarter each, stores.py picks them): saffron and turmeric gold, sumac red, cinnamon brown and
the burnt orange of the deep sand. A powder has no picture of its own but its grain, so it is made here, not photographed. Colour, normals
and roughness as in gen_stock.py; python3 gen_spice.py, then node ../pack-layers.mjs."""
import os
import numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, 'textures'); N = 1024; os.makedirs(OUT, exist_ok=True); R = np.random.default_rng(5)
def grain(q): a = cv2.GaussianBlur(np.tile(R.standard_normal((N, N)).astype(np.float32), (3, 3)), (0, 0), q)[N:2*N, N:2*N]; return a/a.std()
fine, mid, wide = grain(.9), grain(3.2), grain(26); h = .55*fine+.35*mid+.5*wide
KINDS = [(.90, .55, .10), (.56, .12, .085), (.50, .27, .13), (.83, .34, .07)]
c = np.zeros((N, N, 3), np.float32)
for i, k in enumerate(KINDS): y, x = divmod(i, 2); c[y*512:(y+1)*512, x*512:(x+1)*512] = k
c = c*(1+.075*fine+.05*mid+.06*wide)[..., None]; c[..., 1] *= 1+.05*mid; flake = grain(1.3) > 2.35; c[flake] *= np.array([1.28, 1.22, 1.1], np.float32); c[grain(1.3) > 2.4] *= .6
dx, dy = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*.32, (np.roll(h, -1, 0)-np.roll(h, 1, 0))*.32; n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
for s, a in (('', c*np.array([.92, 1, 1.11], np.float32)), ('_nrm', n*.5+.5), ('_rgh', np.clip(.94+.03*mid, .8, 1))): a = np.clip(a, 0, 1)*255+.5; cv2.imwrite(f'{OUT}/spice{s}.png', (a[..., ::-1] if a.ndim == 3 else a).astype(np.uint8))
