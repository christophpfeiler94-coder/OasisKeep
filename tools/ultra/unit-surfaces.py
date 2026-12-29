"""Surface maps of the figures for Ultra Fidelity, made from their own painted atlases.
  python3 tools/ultra/unit-surfaces.py <dir> <kind> ...
Reads <kind>.png/.uv/.idx and <kind>-ao.png (and <kind>-normal.png, if the original came with one), writes <kind>-surface.png (normal x, normal y, roughness, metal).
The paint of these atlases carries the relief (stitching, scales, rings, folds) as light and shade, at 2048 px.
Every material is told apart by its colour and texture, and gets its own depth of relief and its own polish."""
import os, sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
d, kinds = sys.argv[1], sys.argv[2:]
# what the colours of an atlas stand for: grey metal, golden metal, hide of a beast (no cloth weave)
STEEL = dict(swordsman=1, archer=1, spearman=1, crossbowman=.5, halberdier=1, immortal=.9, horsearcher=1, camelknight=1, warelephant=1, drummer=.5, engineer=.5)
GOLD = dict(immortal=1, warelephant=.85, camelknight=.55, swordsman=.6, archer=.5, spearman=.5, halberdier=.55, horsearcher=.7, drummer=.6, dervish=.4)
SKIN = dict(peasant=2048/2304)                           # from here down (HAND_CHART in src/lod-index.js)
# where a figure can wear steel at all (x ahead, y up, z right, in its own units), and how light it is: a dapple grey and an elephant's hide are grey too
PLATES = dict(horsearcher=lambda x, y, z: ((x < .13) & (y > .62) & (x > -.16)) | ((x > .09) & (x < .33) & (y > .42) & (y < .635-.15*(x-.12))),
              camelknight=lambda x, y, z: (y > .66) & (x < .0) & (x > -.19),
              archer=lambda x, y, z: y > .47, spearman=lambda x, y, z: y > .545,
              swordsman=lambda x, y, z: y > .0, halberdier=lambda x, y, z: ((y > .385) | (np.abs(z) > .098) & (y > .29)) & ~((x > .058) & (z > .1)) & ~((x > .004) & (y > .5) & (y < .562) & (np.abs(z) < .026)), engineer=lambda x, y, z: (y > .2) & (y < .42),
              warelephant=lambda x, y, z: (x > .28) & (y > .2) & (y < .97) & (np.abs(z-.035) < np.where((y > .38) & (y < .60), .052, .13)))
# where a figure is bare, though its paint lies in shade (hair and beards are too dark to count), and where brown is cloth and not leather
BARE = dict(slave=lambda x, y, z: (y > .475) | ((np.abs(z) > .083) & (y > .2)), archer=lambda x, y, z: (y > .5) & (x > .02) | (np.abs(z) > .1) & (y < .335) & (y > .2),
            spearman=lambda x, y, z: (y > .49) & (y < .575) & (x > -.03) | (np.abs(z) > .1) & (y < .335) & (y > .2),
            swordsman=lambda x, y, z: (y > .5) & (y < .58) & (x > .02) | (np.abs(z) > .1) & (y < .335) & (y > .2) & (x > -.03), halberdier=lambda x, y, z: (y > .52) & (y < .59) & (x > .004) | (np.abs(z) > .1) & (y < .3) & (y > .2) | (x > .055) & (z > .1),
            engineer=lambda x, y, z: (y > .47) & (y < .56) & (x > .01) | (np.abs(z) > .1) & (y > .18) & ((y < .325) | (y > .385) & (y < .43)) | (y < .035), hakim=lambda x, y, z: (y > .48) & (y < .56) & (x > .01) | (np.abs(z) > .1) & (y < .335) & (y > .18))
WOVEN = dict(slave=lambda x, y, z: (y > .05) & (y < .22) | (y > .53), spearman=lambda x, y, z: (y > .055) & (y < .2), engineer=lambda x, y, z: (y > .035) & (y < .155) | (y > .55),
             hakim=lambda x, y, z: (y > .1) & ~((np.abs(z) > .06) & (y > .2) & (y < .325)))
# where grey or faded brown is leather
HIDE = dict(halberdier=lambda x, y, z: (y < .385) & ~((np.abs(z) > .098) & (y > .29)), engineer=lambda x, y, z: (x > .035) & (np.abs(z) < .1) & (y > .15) & (y < .4))
# black armour is grey steel too, however dark: how strong its colours may be
BLACK = dict(halberdier=(.12, .06))
LIGHT = dict(warelephant=(.34, .44), horsearcher=(.07, .15), camelknight=(.07, .15), swordsman=(.05, .11), halberdier=(.0, .01))
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def blur(x, s, w):                                        # a blur that reads only from painted charts
    return nd.gaussian_filter(x*w, s)/np.maximum(nd.gaussian_filter(w, s), 1e-3)
for kind in kinds:
    im = Image.open(f'{d}/{kind}.png').convert('RGB'); W, H = im.size
    c = np.asarray(im, 'f4')/255; r, g, b = c[..., 0], c[..., 1], c[..., 2]
    uv = np.fromfile(f'{d}/{kind}.uv', '<f4').reshape(-1, 2)*[W, H]; idx = np.fromfile(f'{d}/{kind}.idx', '<u4').reshape(-1, 3)
    if os.path.exists(f'{d}/{kind}.wcol'):              # what he carries has colours of its own, not the atlas
        idx = idx[np.fromfile(f'{d}/{kind}.wcol', '<f4').reshape(-1, 4)[idx[:, 0], 3] < .5]
    m, e = Image.new('L', (W, H)), Image.new('L', (W, H)); dm, de = ImageDraw.Draw(m), ImageDraw.Draw(e)
    seen = {}
    for t in idx.tolist():
        dm.polygon([tuple(uv[i]) for i in t], fill=255)
        for i, j in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            k = (i, j) if i < j else (j, i); seen[k] = seen.get(k, 0)+1
    for (i, j), n in seen.items():
        if n == 1: de.line([tuple(uv[i]), tuple(uv[j])], fill=255)
    inside = np.asarray(m) > 0; seam = nd.distance_transform_edt(np.asarray(e) == 0)
    w = np.where(inside, 1., .02).astype('f4')
    hi, lo = c.max(-1), c.min(-1); sat = (hi-lo)/np.maximum(hi, .02); lum = c @ np.array([.3, .59, .11], 'f4')
    hue = np.degrees(np.arctan2(np.sqrt(3)*(g-b), 2*r-g-b)) % 360
    fine = blur(lum, .7, w)-blur(lum, 2.4, w); mid = blur(lum, 2, w)-blur(lum, 7, w); broad = blur(lum, 6, w)-blur(lum, 26, w)
    busy = np.sqrt(blur(fine*fine, 7, w))
    cloth = sm(196, 208, hue)*sm(265, 250, hue)*sm(.1, .18, blur(sat, 2, w))   # the blue of the livery, however grey its light
    neutral = sm(.36, .16, blur(sat, 2, w))*sm(.1, .2, blur(lum, 4, w))*(1-blur(cloth.astype('f4'), 3, w))
    if kind in BLACK: neutral = sm(*BLACK[kind], blur(hi-lo, 3, w))*(1-blur(cloth.astype('f4'), 3, w))*sm(.64, .52, blur(lum, 9, w))
    steel = neutral*sm(.004, .02, busy)*sm(.7, .56, blur(lum, 9, w))*sm(.8, .62, blur(lum, 1.6, w))*sm(.07, .15, blur(lum, 1.6, w))*STEEL.get(kind, 0)
    def where(rule):                                     # the charts of the triangles a rule names
        p = np.fromfile(f'{d}/{kind}.pos', '<f4').reshape(-1, 3)[idx].mean(1); on = Image.new('L', (W, H)); do = ImageDraw.Draw(on)
        for t in idx[rule(*p.T)].tolist(): do.polygon([tuple(uv[i]) for i in t], fill=255)
        return np.asarray(on) > 0
    if kind in PLATES:
        on = where(PLATES[kind])
        if kind in LIGHT: steel = neutral*sm(*LIGHT[kind], blur(lum, 5, w))*STEEL[kind]
        steel = steel*on
        warm = sm(.08, .15, blur((r-b)/np.maximum(hi, .05), 2.5, w))
        steel = steel*(1-warm*(sm(.2, .32, blur(lum, 4, w)) if kind in BLACK else 1))    # undyed cloth is as light as steel, but warmer
    gold = sm(24, 31, hue)*sm(56, 47, hue)*sm(.48, .66, sat)*sm(.48, .68, hi)*GOLD.get(kind, 0)
    if kind == 'immortal': gold = sm(24, 30, hue)*sm(62, 52, hue)*sm(.3, .4, sat)*sm(.3, .42, hi)*sm(.12, .2, blur(lum, 5, w))
    gold = np.clip(blur(gold, 1.1, w)*1.15, 0, 1)
    skin = sm(6, 11, hue)*sm(27, 21, hue)*sm(.3, .4, sat)*sm(.7, .58, sat)*sm(.42, .6, hi)*sm(.03, .012, busy)*(1-gold)
    if kind in BARE: skin = np.maximum(skin, where(BARE[kind])*sm(5, 10, hue)*sm(36, 29, hue)*sm(.2, .3, sat)*sm(.24, .36, blur(hi, 3, w))*(1-steel))
    if kind in SKIN: skin[int(H*SKIN[kind]):] = 1           # a strip of nothing but skin, also where it lies in shade
    leather = sm(44, 34, hue)*sm(.3, .46, sat)*sm(.6, .42, hi)*(1-gold)*(1-steel)*(1-skin)
    if kind in HIDE: leather = np.maximum(leather, where(HIDE[kind])*np.maximum(neutral, sm(48, 40, hue)*sm(.08, .16, sat))*sm(.45, .3, blur(lum, 4, w))*(1-cloth)*(1-skin))
    if kind in WOVEN: leather = leather*~where(WOVEN[kind])
    metal = np.clip(steel+gold, 0, 1)
    # Dark paint is a hollow. Cloth and skin fold broadly, rings and scales are crisp, and printed colour is not relief.
    print_ = sm(.05, .16, np.abs(blur(sat, 1, w)-blur(sat, 6, w)))
    h = fine*(1.15+1.5*metal+.35*leather-.8*skin)+mid*(1.05+.55*metal+.4*leather-.5*skin)+broad*(.7-.2*metal)
    h *= 1-.6*print_*(1-metal)
    relief = 5.4*(W/2048)
    k = sm(1.2, 4.2, seam)*inside
    nx, ny = -nd.sobel(h, 1)/8*relief*k*2, -nd.sobel(h, 0)/8*relief*k*2
    if os.path.exists(f'{d}/{kind}-normal.png'):        # the sculpted relief of a Tripo original, laid under that of the paint (1.7: bodyRelief in src/ultra/units.js)
        t = np.asarray(Image.open(f'{d}/{kind}-normal.png').convert('RGB').resize((W, H), Image.BOX), 'f4')/127.5-1
        nx, ny = nx*.55+t[..., 0]/1.7*inside, ny*.55-t[..., 1]/1.7*inside
    q = np.sqrt(nx*nx+ny*ny); lim = np.tanh(q/.8)*.8/np.maximum(q, 1e-5); nx *= lim; ny *= lim
    wear = np.clip(fine*7+mid*3, -.18, .18)              # rubbed bright on the ridges, dull in the hollows
    rough = .9-.05*sm(0, .2, sat)
    for part, v in ((leather, .6), (skin, .52), (steel, .4), (gold, .36)): rough = rough*(1-part)+v*part
    rough = np.clip(rough-wear*(.35+.8*metal+.4*leather)+(1-metal)*np.clip(busy*1.2, 0, .06), .2, .97)
    out = np.stack([nx*.5+.5, ny*.5+.5, rough, metal], -1)
    Image.fromarray((np.clip(out, 0, 1)*255+.5).astype('u1'), 'RGBA').save(f'{d}/{kind}-surface.png')
    # self-shadow, skin and leather share a smaller map; the bake leaves hidden charts black, so those lift to a floor
    ao = np.asarray(Image.open(f'{d}/{kind}-ao.png').convert('L').resize((1024, 1024), Image.BILINEAR), 'f4')/255
    small = lambda x: np.asarray(Image.fromarray((np.clip(x, 0, 1)*255).astype('u1')).resize((1024, 1024), Image.BOX), 'f4')/255
    known = (small(inside.astype('f4')) > .5) & (ao > .02); near = nd.distance_transform_edt(~known, return_distances=False, return_indices=True)
    ao = np.maximum(nd.gaussian_filter(ao[tuple(near)], 1.2), .3)
    Image.fromarray((np.stack([ao, small(skin), small(leather)], -1)*255+.5).astype('u1')).save(f'{d}/{kind}-mask.png')
    print(kind, W, H, 'steel %.3f gold %.3f leather %.3f skin %.3f' % tuple(float((x*inside).sum()/inside.sum()) for x in (steel, gold, leather, skin)), flush=True)
