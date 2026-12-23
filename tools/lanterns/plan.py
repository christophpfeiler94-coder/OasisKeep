"""Measures of the two lanterns, shared by shape.py (the meshes) and paint.py (their texture sheet). Tiles, z up.
A profile lists (radius, height, coarsest level that keeps the point: 0 near only, 1 middle, 2 every level)."""
import math
TAU = math.tau
SHEET = 1024

STREET = dict(
    sides=8, z0=.5555, z1=.669, apothem=.0655, flame=.6055,
    foot=[(.0740, .0440, 2), (.0740, .0565, 1), (.0695, .0600, 0), (.0585, .0675, 1), (.0535, .0775, 2), (.0545, .0850, 0), (.0545, .0920, 1), (.0490, .0955, 2), (.0300, .0957, 2)],
    shoe=[(.0455, .0945, 2), (.0455, .1000, 1), (.0400, .1035, 0), (.0372, .1060, 1), (.0362, .1330, 1), (.0385, .1350, 0), (.0385, .1400, 2), (.0300, .1425, 2)],
    hoop=[(.0275, .2830, 1), (.0312, .2845, 1), (.0312, .2985, 1), (.0275, .3000, 1)],
    collar=[(.0255, .4400, 2), (.0308, .4425, 1), (.0308, .4485, 0), (.0275, .4515, 1), (.0270, .4690, 0), (.0312, .4740, 1), (.0332, .4800, 2), (.0312, .4860, 0), (.0262, .4910, 1), (.0180, .5030, 2)],
    pan=[(.0160, .5000, 2), (.0240, .5030, 0), (.0300, .5115, 1), (.0420, .5165, 0), (.0610, .5262, 1), (.0765, .5400, 2), (.0815, .5455, 0), (.0815, .5515, 2), (.0775, .5545, 0), (.0725, .5555, 2), (.0100, .5555, 2)],
    cornice=[(.0100, .6688, 2), (.0700, .6688, 2), (.0755, .6705, 0), (.0785, .6765, 1), (.0868, .6812, 0), (.0890, .6858, 2), (.0890, .6905, 1), (.0845, .6945, 0), (.0735, .6965, 2)],
    dome=[(.0735, .6955, 2), (.0688, .7000, 0), (.0700, .7055, 1), (.0728, .7125, 0), (.0728, .7205, 2), (.0692, .7290, 1), (.0612, .7375, 2), (.0480, .7460, 0), (.0340, .7530, 1), (.0215, .7600, 0), (.0128, .7680, 2), (.0088, .7745, 1)],
    finial=[(.0085, .7720, 2), (.0145, .7752, 1), (.0145, .7785, 0), (.0085, .7815, 1), (.0070, .7850, 0), (.0118, .7915, 2), (.0085, .7985, 0), (.0042, .8030, 1), (.0026, .8110, 0), (.0000, .8200, 2)],
    cup=[(.0125, .5555, 1), (.0075, .5600, 0), (.0080, .5650, 1), (.0165, .5740, 1), (.0168, .5790, 1), (.0145, .5790, 0), (.0120, .5762, 1), (.0000, .5755, 1)],
    rod=[(.0058, .5555, 2), (.0058, .5615, 0), (.0036, .5645, 1), (.0036, .6600, 1), (.0058, .6630, 0), (.0058, .6690, 2)],
    arch=dict(half=.0205, foot=.0075, spring=.066, top=.1055), pitch=.0180, bar=.00165)
HAND = dict(
    sides=6, z0=.0275, z1=.1075, apothem=.0455, flame=.0640,
    pan=[(.0060, .0100, 2), (.0400, .0100, 1), (.0535, .0155, 2), (.0575, .0205, 0), (.0575, .0250, 2), (.0540, .0275, 1), (.0100, .0275, 2)],
    cornice=[(.0100, .1073, 2), (.0510, .1073, 2), (.0565, .1090, 0), (.0612, .1130, 2), (.0612, .1165, 0), (.0560, .1195, 1), (.0500, .1205, 2)],
    dome=[(.0500, .1200, 2), (.0482, .1245, 0), (.0505, .1305, 1), (.0492, .1375, 2), (.0425, .1445, 1), (.0300, .1505, 2), (.0180, .1560, 0), (.0105, .1625, 1), (.0085, .1665, 2)],
    finial=[(.0080, .1640, 1), (.0112, .1662, 1), (.0112, .1690, 0), (.0060, .1718, 1), (.0052, .1755, 1), (.0000, .1765, 1)],
    cup=[(.0100, .0275, 1), (.0062, .0310, 0), (.0068, .0350, 1), (.0135, .0410, 1), (.0135, .0445, 1), (.0100, .0425, 1), (.0000, .0420, 1)],
    rod=[(.0046, .0275, 2), (.0046, .0315, 0), (.0029, .0340, 1), (.0029, .1010, 1), (.0046, .1035, 0), (.0046, .1075, 2)],
    arch=dict(half=.0195, foot=.0060, spring=.047, top=.0745), pitch=.0165, bar=.00150)
POST = dict(z=(.105, .478), r=(.0318, .0246))

def run(profile):
    """Length along a profile up to each of its points. Sooty floors and ceilings get little of the sheet."""
    s = [0.0]
    for (r0, z0, _), (r1, z1, _) in zip(profile, profile[1:]): s.append(s[-1] + math.hypot(r1 - r0, z1 - z0) * (.2 if abs(z1 - z0) < 1e-4 and min(r0, r1) < .012 else 1))
    return s
def panel(L): return 2 * L['apothem'] * math.tan(math.pi / L['sides']), L['z1'] - L['z0']
def arch(L, level=0):
    """Outline of the window in its panel, from the lower left upwards and round."""
    a = L['arch']; h, s, t = a['half'], a['spring'], a['top']; rise = t - s
    side = [(h, s), (h * .955, s + rise * .30), (h * .77, s + rise * .575), (h * .47, s + rise * .79), (h * .20, s + rise * .925)]
    if level: side = [side[0], side[2]]
    return [(-h, a['foot']), (h, a['foot'])] + side + [(0, t)] + [(-x, y) for x, y in reversed(side)]

# name: (wide, high in tiles, share of the common sharpness, how often it goes round)
CHARTS = {}
def chart(name, w, h, k=1.0): CHARTS[name] = dict(w=w, h=h, k=k)
def lathe(name, profile, k, fold): chart(name, TAU * max(r for r, *_ in profile) * .86 / fold, run(profile)[-1], k); CHARTS[name].update(profile=profile, fold=fold)
chart('block', .176, .076, .72); chart('slab', .176, .176, .62)
lathe('foot', STREET['foot'], .8, 1)
chart('wood', .179, POST['z'][1] - POST['z'][0], .88)
lathe('shoe', STREET['shoe'], .9, 2); lathe('hoop', STREET['hoop'], .9, 1); lathe('collar', STREET['collar'], .95, 1)
chart('strap', .178, .030, .9)
for tag, L in (('', STREET), ('h_', HAND)):
    lathe(tag + 'pan', L['pan'], 1, 2); lathe(tag + 'cornice', L['cornice'], 1, 2); lathe(tag + 'dome', L['dome'], 1.05, 2)
    lathe(tag + 'finial', L['finial'], 1, 1); lathe(tag + 'cup', L['cup'], .7, 1); lathe(tag + 'rod', L['rod'], 1, 1)
    w, h = panel(L)
    for v in 'ab': chart(tag + 'frame_' + v, w, h, 1.08)
    for v in ('ab' if not tag else 'abc'): chart(tag + 'pane_' + v, w, h, 1.08); chart(tag + 'grille_' + v, w, h, 1.08)
chart('bar', .060, .008, 1.1); chart('chain', .045, .012, 1.0)

def pack(gap=5):
    """Lay the charts out on the sheet as large as they will go."""
    def fit(d):
        x = y = tall = 0; at = {}
        for n, c in sorted(CHARTS.items(), key=lambda q: -q[1]['h'] * q[1]['k']):
            w, h = math.ceil(c['w'] * c['k'] * d) + 2 * gap, math.ceil(c['h'] * c['k'] * d) + 2 * gap
            if w > SHEET: return None
            spot = None
            for s in shelves:                                   # an open shelf this chart fits on, or into the gap above a lower one
                if s[0] + w <= SHEET and h <= s[2]: spot = (s[0], s[1]); s[0] += w; break
                for g in s[3]:
                    if g[0] + w <= g[1] and h <= g[3]: spot = (g[0], g[2]); g[0] += w; break
                if spot: break
            if not spot:
                y = shelves[-1][1] + shelves[-1][2] if shelves else 0
                if y + h > SHEET: return None
                shelves.append([w, y, h, []]); spot = (0, y)
            else:
                for s in shelves:
                    if s[1] == spot[1] and s[2] - h > 12: s[3].append([spot[0], spot[0] + w, spot[1] + h, s[2] - h])
            at[n] = (spot[0] + gap, spot[1] + gap)
        return at
    lo, hi = 300, 6000
    for _ in range(30):
        shelves = []; mid = (lo + hi) / 2
        if fit(mid): lo = mid
        else: hi = mid
    shelves = []; at = fit(lo)
    for n, c in CHARTS.items(): c.update(x=at[n][0], y=at[n][1], d=lo * c['k'])
    return lo
SHARP = pack()
def uv(name, u, v): c = CHARTS[name]; return (c['x'] + u * c['d']) / SHEET, (c['y'] + v * c['d']) / SHEET
if __name__ == '__main__':
    print('pixels per tile', round(SHARP), 'filled', round(sum(c['w'] * c['h'] * c['d'] ** 2 for c in CHARTS.values()) / SHEET ** 2, 2))
