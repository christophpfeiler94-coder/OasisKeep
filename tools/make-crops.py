"""The cut-outs of the fields: python3 tools/make-crops.py wheat.jpg tea.jpg -> assets/materials/crops.webp and yard.webp.
wheat.jpg: eight ripe stalks side by side on black; tea.jpg: three rows of three sprigs on black (both from Nano Banana Pro, 1344x756).
Third argument: Poly Haven's dirt_floor (CC0), the yard round the farmhouse. Prints the boxes that src/crops.js reads."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
W, H = 2048, 1024
def cut(path):
    a = np.asarray(Image.open(path).convert('RGB'), np.float32) / 255; m = a.max(2); t = np.clip((m - .045) / .12, 0, 1); al = t * t * (3 - 2 * t)
    lab, n = nd.label(nd.binary_dilation(al > .3, iterations=6)); return a, al, lab, [(s, k + 1) for k, s in enumerate(nd.find_objects(lab)) if (s[0].stop - s[0].start) * (s[1].stop - s[1].start) > 12000]
sheet = np.zeros((H, W, 4), np.float32); boxes = {}
def put(name, a, al, lab, s, k, x, y):
    c, m = a[s], al[s] * (lab[s] == k); h, w = m.shape
    solid = m > .85; i = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True); c = np.where(solid[..., None], c, c[i[0], i[1]])    # the edge takes the colour of the plant beside it, not of the black
    sheet[y:y + h, x:x + w, :3] = c; sheet[y:y + h, x:x + w, 3] = m; boxes.setdefault(name, []).append([x, y, w, h])
a, al, lab, obj = cut(sys.argv[1]); x = 6
for s, k in sorted(obj, key=lambda o: o[0][1].start): put('wheat', a, al, lab, s, k, x, 6); x += s[1].stop - s[1].start + 14
x0 = x
a, al, lab, obj = cut(sys.argv[2]); x, y = 6, 740
for n, (s, k) in enumerate(sorted(obj, key=lambda o: (o[0][0].start // 200, o[0][1].start))):
    w, h = s[1].stop - s[1].start, s[0].stop - s[0].start
    if x + w > W - 6: x, y = x0 + 6, 6 if y == 740 else 380
    put('tea', a, al, lab, s, k, x, y); x += w + 14
gone = sheet[..., 3] == 0; i = nd.distance_transform_edt(gone, return_distances=False, return_indices=True); sheet[..., :3] = sheet[i[0], i[1], :3]
Image.fromarray((sheet * 255 + .5).astype(np.uint8)).save('assets/materials/crops.webp', quality=90, method=6, exact=True)
Image.open(sys.argv[3]).convert('RGB').resize((768, 768), Image.LANCZOS).save('assets/materials/yard.webp', quality=86, method=6)
print({k: v for k, v in boxes.items()})
