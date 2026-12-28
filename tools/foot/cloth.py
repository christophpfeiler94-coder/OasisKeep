"""The woven cloth of the figures (src/cloth.js), made from two scans of Poly Haven (CC0): python3 tools/foot/cloth.py [folder of downloads]
A layer a cloth, 512 px, each a strip of four grey pictures: normal x, normal y, roughness, and the light and dark of the threads."""
import hashlib, io, os, sys, urllib.request, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); N = 512
CLOTH = {'poly_wool_herringbone': 1.0, 'rough_linen': 1.0}       # dyed wool, plain linen; what the relief is multiplied by
SHA = {'poly_wool_herringbone-diff': 'fd889a46f617efd3', 'poly_wool_herringbone-nor_gl': '314ac7c1b7c101a4', 'poly_wool_herringbone-arm': 'f565985fe68d42b6',
       'rough_linen-diff': '04897d7611d7390d', 'rough_linen-nor_gl': 'e2402166d1a489f7', 'rough_linen-arm': 'e1ca6b51ed628340'}
def get(name, k, cache):
    f = f'{cache}/{name}-{k}.jpg'
    if not os.path.exists(f):
        q = urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{name}/{name}_{k}_1k.jpg', headers={'user-agent': 'material-builder'})
        os.makedirs(cache, exist_ok=True); open(f, 'wb').write(urllib.request.urlopen(q).read())
    data = open(f, 'rb').read(); h = hashlib.sha256(data).hexdigest()[:16]
    if SHA.get(f'{name}-{k}') != h: raise SystemExit(f'{f} is not the file this was made from: {h}')
    return np.asarray(Image.open(io.BytesIO(data)).convert('RGB').resize((N, N), Image.LANCZOS), 'f4')/255
def even(x, span=.5):                                           # no stain or fold of the scan may show as it repeats
    low = np.fft.fft2(x); f = np.hypot(np.fft.fftfreq(N)*N, (np.fft.fftfreq(N)*N)[:, None]); low[(f > 0) & (f < 6)] *= .3
    x = np.fft.ifft2(low).real; x = x-x.mean(); return np.clip(.5+x/(np.percentile(np.abs(x), 98)*2)*span*2, 0, 1)
out = Image.new('L', (4*N, len(CLOTH)*N))
for i, (name, k) in enumerate(CLOTH.items()):
    c, n, a = (get(name, m, sys.argv[1] if len(sys.argv) > 1 else '/tmp/cloth') for m in ('diff', 'nor_gl', 'arm'))
    xy = n[..., :2]-n[..., :2].mean((0, 1)); xy *= .3*k/np.percentile(np.abs(xy), 98)
    tone = even(c @ np.array([.3, .59, .11], 'f4')*(.6+.4*a[..., 0]))
    for j, ch in enumerate((xy[..., 0]+.5, xy[..., 1]+.5, np.clip(even(a[..., 1], .35), 0, 1), tone)):
        out.paste(Image.fromarray((np.clip(ch, 0, 1)*255+.5).astype('u1')), (j*N, i*N))
out.save(f'{HERE}/../../assets/materials/cloth-surface.webp', quality=62, method=6)
