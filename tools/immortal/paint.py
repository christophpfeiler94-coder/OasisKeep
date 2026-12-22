"""The Immortal's colour atlas, painted from arithmetic: no photographs, no generators.

Cloth, scales, mail, wicker, leather and timber are functions of position in each patch.
Colours are sRGB 0..1. The team cloth is the game's navy (blue well above red and green, so
render-assets.teamSwap turns it red for a rival); the Tyrian purple keeps blue below red on
purpose, so the swap leaves it alone.
"""
import numpy as np, cv2
from PIL import Image, ImageDraw

SIZE = 2048
# name: x, y, w, h in the 2048 atlas
RECT = {
    'skirt': (0, 0, 1240, 430), 'cuirass': (0, 440, 1240, 400), 'veil': (0, 850, 820, 250), 'helmet': (0, 1110, 820, 330),
    'sleeve': (0, 1450, 420, 390), 'pauldron': (430, 1450, 420, 220), 'cuff': (430, 1680, 420, 60), 'belt': (0, 1850, 850, 56), 'brow': (0, 1914, 850, 56),
    'shield': (1250, 0, 500, 850), 'shieldback': (1250, 860, 400, 680), 'front': (1760, 0, 280, 480), 'back': (1760, 490, 280, 700),
    'quiver': (830, 850, 410, 330), 'fletch': (830, 1190, 200, 120), 'gold': (1040, 1190, 100, 120), 'steel': (1150, 1190, 90, 120),
    'wood': (830, 1320, 410, 60), 'strap': (830, 1386, 410, 54), 'rim': (0, 1976, 1240, 66), 'boots': (1660, 1200, 380, 380), 'hands': (1660, 1590, 380, 250), 'face': (1250, 1550, 400, 290),
    'sash': (1250, 1850, 790, 90), 'dagger': (1250, 1950, 380, 90), 'purple': (1640, 1950, 200, 90), 'dark': (1850, 1950, 190, 90), 'boss': (860, 1450, 380, 380),
}
PURPLE, SAFFRON, NAVY, GOLD = np.array([84, 30, 68])/255, np.array([206, 148, 56])/255, np.array([18, 34, 80])/255, np.array([196, 150, 80])/255
CRIMSON, IVORY, LEATHER, STRAW = np.array([132, 34, 40])/255, np.array([232, 216, 184])/255, np.array([92, 52, 32])/255, np.array([196, 154, 92])/255
HIDE = np.array([88, 56, 40])/255   # dark tan leather: red is kept for a rival's cloth
TURQ = np.array([44, 140, 138])/255
rng = np.random.default_rng(550)

def noise(h, w, f, tile=True, seed=0):
    r = np.random.default_rng(seed + int(f*131)); n = max(1, int(round(f))); m = max(1, int(round(f*h/w))); g = r.random((m, n)).astype(np.float32)
    g = np.pad(g, ((2, 2), (2, 2)), 'wrap'); k = cv2.resize(g, (int(w*(n+4)/n), int(h*(m+4)/m)), interpolation=cv2.INTER_CUBIC); ox, oy = int(w*2/n), int(h*2/m)
    return k[oy:oy+h, ox:ox+w] - .5
def fbm(h, w, f, o=4, seed=0): return sum(noise(h, w, f*2**i, seed=seed+i)/1.7**i for i in range(o))
def flat(h, w, c): return np.ones((h, w, 3)) * c
def grid(h, w): return np.meshgrid((np.arange(w)+.5)/w, (np.arange(h)+.5)/h)
def mix(a, b, t): t = np.clip(t, 0, 1)[..., None]; return a*(1-t) + b*t
def step(e0, e1, x): t = np.clip((x-e0)/(e1-e0), 0, 1); return t*t*(3-2*t)
def cloth(h, w, c, seed=0, pitch=5):
    X, Y = np.meshgrid(np.arange(w), np.arange(h)); wv = .5 + .25*np.sin(X*2*np.pi/pitch)*np.sign(np.sin(Y*np.pi/pitch)) + .25*np.sin(Y*2*np.pi/pitch)
    return flat(h, w, c) * (1 + .16*(wv-.5) + .26*fbm(h, w, 7, 5, seed))[..., None]
def draw(h, w, fn, ss=3):  # antialiased mask from vector shapes; fn(draw, scale)
    im = Image.new('L', (w*ss, h*ss)); fn(ImageDraw.Draw(im), ss); return np.asarray(im.resize((w, h), Image.LANCZOS), float)/255
def emboss(img, m, c, lift=.35, r=1.2):  # stitched or gilded ornament: colour, lit from the upper left, with a dark outline
    g = cv2.GaussianBlur(m, (0, 0), r); gx, gy = np.gradient(g)[1], np.gradient(g)[0]; lit = np.clip(-(gx+gy)*2.2, -1, 1)
    out = cv2.GaussianBlur(m, (0, 0), 2.2) * (1-m); img = img * (1-.55*np.clip(out*1.6, 0, 1))[..., None]
    return mix(img, np.asarray(c) * (1 + lift*lit)[..., None], m)

def rosettes(h, w, px, seed=0):  # staggered eight-petalled rosettes, the pattern of the Susa guards' robes
    X, Y = np.meshgrid(np.arange(w), np.arange(h)); n = max(1, round(w/px)); pw = w/n; ph = pw*.95
    j = np.floor(Y/ph); u = ((X/pw + .5*(j % 2)) % 1 - .5)*pw; v = (Y/ph % 1 - .5)*ph; r = np.hypot(u, v)/pw; a = np.arctan2(v, u)
    petal = step(.02, -.02, r - (.23 + .07*np.cos(8*a))) * step(.085, .115, r); eye = step(.075, .05, r); ring = step(.018, .008, abs(r-.36)); return petal, eye, ring
def border(h, w, n, cols=(PURPLE*.75, SAFFRON, NAVY), seed=0):  # lotus-and-triangle band, h px tall
    X, Y = np.meshgrid(np.arange(w), np.arange(h)); u = X*n/w % 1; v = (Y+.5)/h; img = cloth(h, w, SAFFRON, seed, 4)
    edge = (v < .13) | (v > .87); tri = step(.03, -.03, abs(u-.5) - .44*(1-(v-.2)/.62)) * (v > .2) * (v < .82); tri2 = step(.03, -.03, abs(u-.5) - .25*(1-(v-.34)/.42)) * (v > .34) * (v < .76)
    img = mix(img, cloth(h, w, cols[0], seed+1), tri); img = mix(img, cloth(h, w, IVORY, seed+2), tri2*.95)
    dots = step(.10, .05, np.hypot(((u+.5) % 1)-.5, (v-.36)*h*n/w)); img = mix(img, flat(h, w, CRIMSON), dots); img = mix(img, cloth(h, w, cols[0], seed+3), edge*1.)
    line = step(.03, .0, abs(v-.155)) + step(.03, .0, abs(v-.845)); return mix(img, flat(h, w, GOLD), line)

def scales(h, w, rows, cols, c=GOLD, seed=0, over=.42, var=.2):
    X, Y = np.meshgrid(np.arange(w)+.5, np.arange(h)+.5); H, W = h/rows, w/cols; j = np.floor(Y/H)
    def lip(row): u = (X/W + .5*(row % 2)) % 1 - .5; return u, over*np.sqrt(np.clip(1-(2*u)**2, 0, 1))
    ua, la = lip(j-1); fy = Y/H - j; up = fy < la; row = np.where(up, j-1, j); u = (X/W + .5*(row % 2)) % 1 - .5; ci = np.floor(X/W + .5*(row % 2)) % cols
    low = np.where(up, la - fy, 1 + over*np.sqrt(np.clip(1-(2*u)**2, 0, 1)) - fy)  # distance down to this scale's own lip
    r = np.random.default_rng(seed); tone = 1 + var*(r.random((rows+3, cols+1))-.5)*2; hue = r.random((rows+3, cols+1)); t = tone[(row+1).astype(int), ci.astype(int)]; q = hue[(row+1).astype(int), ci.astype(int)]
    shade = .98 - .16*abs(2*u)**2.5 + .12*step(.30, .02, low) ; shade += .13*np.exp(-((u+.13)/.09)**2)  # rib highlight
    shade *= 1 - .62*np.where(up, 0, np.exp(-np.clip(fy-la, 0, 9)/.13)); shade *= 1 - .75*step(.055, .0, low); shade *= 1-.5*step(.46, .5, abs(u))
    rivet = step(.10, .05, np.hypot(u*W/H, np.where(up, 9, fy-la-.3))); img = flat(h, w, c)*(t*shade)[..., None]
    img = mix(img, img*np.array([1.02, .86, .62]), (q > .8)*.8); img = img*(1+.35*rivet[..., None]); return img * (1+.12*fbm(h, w, 9, 4, seed+5))[..., None]
def mail(h, w, px, c, seed=0):
    X, Y = np.meshgrid(np.arange(w)+.5, np.arange(h)+.5); n = round(w/px); p = w/n; q = p*.62; img = np.zeros((h, w)); j = np.floor(Y/q)
    for d in (0, 1):
        row = j-d; u = ((X/p + .5*(row % 2)) % 1 - .5)*p; v = Y - (row+.5+d*.0)*q - q*.35; r = np.hypot(u, v)/p; ring = np.exp(-((r-.40)/.105)**2); img = np.maximum(img, ring*(1-.35*d)*(1 - .45*v/p))
    return flat(h, w, c)*(.13 + 1.05*img)[..., None]*(1+.3*fbm(h, w, 6, 4, seed))[..., None]
def metal(h, w, c, seed=0): X, Y = grid(h, w); return flat(h, w, c)*(1 + .10*noise(h, w, 90, seed=seed) + .24*fbm(h, w, 5, 5, seed+3))[..., None]
def leather(h, w, c, seed=0): n = fbm(h, w, 26, 4, seed); return flat(h, w, c)*(1 + .32*n + .3*fbm(h, w, 4, 3, seed+9) - .25*step(.12, .3, -noise(h, w, 60, seed=seed+4)))[..., None]
def wood(h, w, c, seed=0): X, Y = grid(h, w); s = noise(max(8, h), 8, 8, seed=seed); g = cv2.resize(rng.random((h, 14)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)-.5; return flat(h, w, c)*(1 + .4*g + .2*fbm(h, w, 6, 3, seed))[..., None]
def wicker(h, w, nx, ny, c, seed=0):  # upright osiers wrapped by split cane
    X, Y = np.meshgrid(np.arange(w)+.5, np.arange(h)+.5); a, b = X*nx/w, Y*ny/h; i, j = np.floor(a), np.floor(b); fy = b-j-.5; over = np.sin(np.pi*(a + j)); r = np.random.default_rng(seed); t = 1+.36*(r.random((ny+1, nx+1))-.5)
    s = (.50 + .50*np.sqrt(np.clip(1-(2*fy)**2, 0, 1)))*(.70+.34*over) ; fine = 1+.10*np.sin(b*2*np.pi*3); img = flat(h, w, c)*(s*t[j.astype(int), i.astype(int)]*fine)[..., None]
    return img*(1+.3*fbm(h, w, 5, 4, seed+2))[..., None]

def palm(d, s, cx, cy, r):  # the house emblem: a date palm over a battlement
    W = lambda *p: [(x*s, y*s) for x, y in p]
    d.polygon(W((cx-.055*r, cy+.62*r), (cx+.055*r, cy+.62*r), (cx+.035*r, cy-.28*r), (cx-.035*r, cy-.28*r)), fill=255)
    for a in (-168, -140, -112, -90, -68, -40, -12, 14, 166):
        a = np.radians(a); L = r*(.66 if abs(np.cos(a)) < .95 else .6); pts, back = [], []
        for t in np.linspace(0, 1, 12):
            x = cx + np.cos(a)*L*t; y = cy - .28*r + np.sin(a)*L*t + .34*r*t*t; wd = r*.085*np.sin(np.pi*min(1, t*1.02+.06))**.7; nx, ny = -np.sin(a), np.cos(a); pts.append((x+nx*wd, y+ny*wd)); back.append((x-nx*wd*.7, y-ny*wd*.7))
        d.polygon(W(*(pts+back[::-1])), fill=255)
    d.rectangle(W((cx-.62*r, cy+.70*r), (cx+.62*r, cy+.95*r)), fill=255)
    for k in range(5): x = cx-.62*r + k*.27*r; d.rectangle(W((x, cy+.56*r), (x+.16*r, cy+.71*r)), fill=255)
def winged(d, s, cx, cy, r):  # winged disc round the boss, after the reliefs at Persepolis
    W = lambda *p: [(x*s, y*s) for x, y in p]
    for sg in (-1, 1):
        for lay, (y0, y1, x1, n) in enumerate([(-.42, -.12, 1.0, 9), (-.10, .20, .86, 8), (.22, .50, .66, 6)]):
            for k in range(n):
                a, b = k/n, (k+.82)/n; X0, X1 = r*(.34+(x1*1.3)*a), r*(.34+(x1*1.3)*b); curve = lambda t: -.16*r*np.sin(t*np.pi*.75)
                d.polygon(W((cx+sg*X0, cy+y0*r+curve(a)), (cx+sg*X1, cy+y0*r+curve(b)), (cx+sg*X1, cy+(y1+.05*b)*r+curve(b)), (cx+sg*X0, cy+(y1+.05*a)*r+curve(a))), fill=255)
    for k in range(-3, 4): x = cx+k*.12*r; d.polygon(W((x-.045*r, cy+.5*r), (x+.045*r, cy+.5*r), (x*1+(k*.05+.055)*r, cy+1.12*r), (x+(k*.05-.055)*r, cy+1.12*r)), fill=255)

def shield(h, w):
    X, Y = grid(h, w); img = wicker(h, w, 22, 62, STRAW*1.22, 3); a = h/w
    # dyed cane worked into the wicker: purple and saffron zigzags above and below the painted hide
    for y0, c0, c1 in ((.084, PURPLE, SAFFRON), (.916, PURPLE, SAFFRON)):
        z = abs(((X*7) % 1)-.5)*.040; v = Y-y0; lum = img.mean(2, keepdims=True)/.45
        img = np.where((abs(v-z+.010) < .024)[..., None], c0*lum*1.25, img); img = np.where((abs(v-z+.010) < .008)[..., None], c1*lum, img)
    # painted hide field
    fx, fy = abs(X-.5)/.405, abs(Y-.5)/.365; f = np.maximum(fx, fy); q = np.maximum(f, (fx+fy)/1.72); field = step(1.004, .996, q); hide = leather(h, w, np.array([30, 58, 132])/255, 8)
    img = img*(1-.55*step(1.09, 1.0, q)*(1-field))[..., None]; img = mix(img, hide, field)
    img = emboss(img, step(.026, .017, abs(q-.950)), GOLD*1.08); img = emboss(img, step(.012, .007, abs(q-.885)), SAFFRON)
    img = emboss(img, draw(h, w, lambda d, s: winged(d, s, w/2, h/2, w*.245)), GOLD*1.12, r=1.6)
    pet, eye, ring = rosettes(60, 60, 60)
    for cy in (.225, .775):
        r = 26; m = draw(h, w, lambda d, s: [d.polygon([((w/2+np.cos(t)*rr)*s, (h*cy+np.sin(t)*rr)*s) for t, rr in ((k*np.pi/8, r if k % 2 == 0 else r*.45) for k in range(16))], fill=255)]); img = emboss(img, m, GOLD)
    for i in range(26):  # stitches along the hide
        pass
    # leather binding with gilt studs
    bx, by = np.minimum(X, 1-X)*w, np.minimum(Y, 1-Y)*h; b = np.minimum(bx, by); rim = step(33, 31, b); lea = leather(h, w, HIDE*1.05, 5); lea *= (1-.45*step(9, 0, b)-.35*step(24, 31, b))[..., None]
    img = img*(1-.5*step(46, 32, b)*(1-rim))[..., None]; img = mix(img, lea, rim)
    st = draw(h, w, lambda d, s: [d.ellipse([(x-6)*s, (y-6)*s, (x+6)*s, (y+6)*s], fill=255) for x, y in [(16, 16+k*(h-32)/18) for k in range(19)]+[(w-16, 16+k*(h-32)/18) for k in range(19)]+[(16+k*(w-32)/10, yy) for k in range(1, 10) for yy in (16, h-16)]]); img = emboss(img, st, GOLD*1.1, .5)
    scuff = step(.18, .42, fbm(h, w, 14, 5, 77)); return img*(1-.22*scuff[..., None]*step(.45, 1, Y)[..., None])*(1+.10*(.5-Y))[..., None]
def shieldback(h, w):
    X, Y = grid(h, w); img = wicker(h, w, 22, 62, STRAW*.78, 4); 
    for x in (.24, .5, .76): m = step(.034, .028, abs(X-x)); img = img*(1-.5*step(.06, .03, abs(X-x))*(1-m))[..., None]; img = mix(img, wood(h, w, LEATHER*1.35, 6), m)
    b = np.minimum(np.minimum(X, 1-X)*w, np.minimum(Y, 1-Y)*h); return mix(img, leather(h, w, HIDE*.9, 5), step(26, 24, b))*.92
def team_cloth(h, w, bw=.085, emblem=None, point=0.):  # navy panel, embroidered gold border, pointed foot
    X, Y = grid(h, w); img = cloth(h, w, NAVY, 21, 4); a = h/w; edge = np.minimum(X, 1-X); foot = (1-Y)*a - point*abs(X-.5)*2; e = np.minimum(edge, foot)
    img = mix(img, cloth(h, w, SAFFRON*.95, 31, 4), step(bw+.006, bw-.006, e)); u = (np.where(edge < foot, Y*a, X)*9) % 1; dia = step(.30, .22, abs(u-.5)*1.0 + abs(e-bw/2)/bw*.8)
    img = mix(img, cloth(h, w, PURPLE*.9, 33), dia*(e < bw)); img = emboss(img, step(.008, .003, abs(e-bw)), GOLD*1.05); img = emboss(img, step(.010, .004, abs(e-.008)), GOLD*.9)
    X8, Y8 = X*w, Y*h; 
    if emblem: img = emboss(img, draw(h, w, lambda d, s: palm(d, s, w/2, h*emblem[0], w*emblem[1])), GOLD*1.05, r=1.5)
    return img

def atlas(source=None, extra=None):
    A = np.zeros((SIZE, SIZE, 3)) + PURPLE*.5
    def put(n, img): x, y, w, h = RECT[n]; assert img.shape[:2] == (h, w), (n, img.shape); A[y:y+h, x:x+w] = img
    wh = lambda n: (RECT[n][3], RECT[n][2])
    # long robe: Tyrian purple with saffron rosettes, three embroidered bands at the hem
    h, w = wh('skirt'); X, Y = grid(h, w); base = cloth(h, w, PURPLE, 1, 4); p, e, r = rosettes(h, w, 52); img = emboss(base, p, SAFFRON, .3, .9); img = mix(img, flat(h, w, CRIMSON), e); img = mix(img, flat(h, w, SAFFRON*.8), r*.5)
    b1 = border(64, w, 34, seed=3); img[h-78:h-14] = b1; img[h-14:] = cloth(14, w, SAFFRON*.8, 9); img[h-90:h-78] = cloth(12, w, SAFFRON, 8); img[h-96:h-90] *= .5; b2 = border(30, w, 62, seed=5); img[h-148:h-118] = b2; img[h-118:h-114] *= .55
    fold = np.cos(X*2*np.pi*14 + 1.1*np.sin(X*2*np.pi*5)); img *= (1 + .17*fold*step(0, .5, Y))[..., None]; img *= (1 - .45*step(.16, .0, Y) - .16*step(.8, 1, Y)*fbm(h, w, 12, 4, 3) - .12*step(.7, 1, Y))[..., None]; put('skirt', img)
    h, w = wh('cuirass'); img = scales(h, w, 9, 36, GOLD*.98, 2); put('cuirass', img)
    h, w = wh('pauldron'); X, Y = grid(h, w); img = scales(h, w, 7, 20, GOLD*.98, 7); img = np.where((Y > .93)[..., None], leather(h, w, PURPLE*1.15, 3), img); put('pauldron', img)
    h, w = wh('veil'); X, Y = grid(h, w); img = mail(h, w, 9.2, np.array([196, 178, 142])/255, 2); g = mail(h, w, 9.2, GOLD*1.12, 3); zig = abs((X*18 % 1)-.5)*.16; img = np.where((Y > .80+zig)[..., None], g, img); img = np.where((Y > .97)[..., None], metal(h, w, GOLD*.8), img); img = np.where((Y < .05)[..., None], metal(h, w, GOLD*.9), img); put('veil', img*(1-.35*step(.16, .04, Y))[..., None])
    # helmet: gilded, fluted, chased with a palmette collar
    h, w = wh('helmet'); X, Y = grid(h, w); img = metal(h, w, GOLD*1.0, 4); n = 16; u = X*n % 1; img *= (.84 + .30*np.sin(np.pi*u)**.8)[..., None]; img *= (1-.55*np.exp(-(np.minimum(u, 1-u)/.05)**2))[..., None]
    v = (Y-.70)/.17; pal = step(.02, -.03, np.hypot((u-.5)*1.0, (v-.6)*.62) - .30)*(v > .1)*(v < 1.2); img = emboss(img, np.clip(pal, 0, 1), GOLD*1.12, .5); core = step(.02, -.03, np.hypot((u-.5)*1.3, (v-.62)*.9)-.15); img = mix(img, metal(h, w, TURQ, 6), core)
    line = step(.012, .004, abs(Y-.71)) + step(.012, .004, abs(Y-.92)); img = emboss(img, np.clip(line, 0, 1), GOLD*1.15, .4); img *= (1-.25*step(.2, .0, Y))[..., None]; put('helmet', img)
    h, w = wh('brow'); X, Y = grid(h, w); img = metal(h, w, GOLD*.92, 8); u = X*24 % 1; gem = step(.02, -.02, np.hypot((u-.5)*w/24/h, Y-.5)-.21); alt = np.floor(X*24) % 2; img = emboss(img, gem, np.where(alt[..., None] > 0, TURQ, CRIMSON*1.1), .6); img = emboss(img, np.clip(step(.05, .02, abs(Y-.12))+step(.05, .02, abs(Y-.88)), 0, 1), GOLD*1.15); put('brow', img)
    h, w = wh('sleeve'); X, Y = grid(h, w); base = cloth(h, w, PURPLE, 11, 4); p, e, r = rosettes(h, w, 52.5); img = emboss(base, p, SAFFRON, .3, .9); img = mix(img, flat(h, w, CRIMSON), e); img = mix(img, flat(h, w, SAFFRON*.8), r*.5); img[h-62:h-14] = border(48, w, 12, seed=13); img[h-14:] = cloth(14, w, SAFFRON*.75, 5)
    img *= (1 + .13*np.sin(Y*2*np.pi*6.3+1.7*np.sin(X*2*np.pi*2+1)) - .10*fbm(h, w, 6, 3, 8))[..., None]; put('sleeve', img)
    h, w = wh('cuff'); X, Y = grid(h, w); img = metal(h, w, GOLD, 14)*(.8+.35*np.sin(np.pi*Y))[..., None]; img = emboss(img, step(.3, .2, abs((X*20 % 1)-.5)+abs(Y-.5)*.8), GOLD*1.2, .6); put('cuff', img)
    h, w = wh('belt'); X, Y = grid(h, w); img = leather(h, w, PURPLE*1.2, 4); u = X*20 % 1; m = step(.02, -.02, np.maximum(abs(u-.5)*1.5, abs(Y-.5)*1.25)-.42); img = emboss(img, m, metal(h, w, GOLD, 5)*1.05, .5); g = step(.02, -.02, np.hypot((u-.5)*w/20/h, Y-.5)-.15); img = emboss(img, g, TURQ, .4); img = emboss(img, np.clip(step(.05, .02, abs(Y-.06))+step(.05, .02, abs(Y-.94)), 0, 1), GOLD*.95); put('belt', img)
    h, w = wh('sash'); X, Y = grid(h, w); img = cloth(h, w, NAVY*1.12, 41, 4); img *= (1+.3*np.sin(Y*2*np.pi*2.5+1.5*np.sin(X*9)))[..., None]; put('sash', img)
    put('shield', shield(*wh('shield'))); put('shieldback', shieldback(*wh('shieldback')))
    put('front', team_cloth(*wh('front'), .085, (.40, .40), .42)); h, w = wh('front'); put('back', team_cloth(*wh('back'), .085, (.64, .42), .42))
    h, w = wh('quiver'); X, Y = grid(h, w); img = leather(h, w, LEATHER*1.25, 15); dia = (abs(((X*8) % 1)-.5)+abs(((Y*5) % 1)-.5)); img = emboss(img, step(.05, .02, abs(dia-.5))*(abs(Y-.5) < .30), SAFFRON*.85, .4)
    for y in (.09, .19, .81, .93): img = emboss(img, step(.034, .026, abs(Y-y)), metal(h, w, GOLD, 16), .5)
    img = np.where(((Y > .115) & (Y < .165))[..., None], cloth(h, w, PURPLE, 3), img); img = np.where(((Y > .84) & (Y < .90))[..., None], cloth(h, w, PURPLE, 3), img); put('quiver', img)
    h, w = wh('fletch'); X, Y = grid(h, w); barb = 1+.22*np.sin((X*30+abs(Y-.5)*14)*2*np.pi); img = flat(h, w, IVORY)*barb[..., None]; img = np.where((X > .66)[..., None], CRIMSON*1.15*barb[..., None], img); img = np.where((abs(Y-.5) < .06)[..., None], LEATHER*1.4, img); put('fletch', img)
    put('gold', metal(*wh('gold'), GOLD*1.08, 17)); put('steel', metal(*wh('steel'), np.array([188, 190, 196])/255, 18)); h, w = wh('wood'); X, Y = grid(h, w); img = wood(h, w, np.array([112, 50, 34])/255, 19)
    put('wood', img); h, w = wh('strap'); X, Y = grid(h, w); img = leather(h, w, LEATHER*1.05, 20); img = emboss(img, step(.04, .015, abs(Y-.14))+step(.04, .015, abs(Y-.86)), SAFFRON*.8, .3); img = emboss(img, step(.02, -.02, np.hypot(((X*12) % 1-.5)*w/12/h, Y-.5)-.17), GOLD, .6); put('strap', img)
    h, w = wh('rim'); put('rim', leather(h, w, HIDE, 22)); put('dark', flat(*wh('dark'), LEATHER*.25)); put('purple', cloth(*wh('purple'), PURPLE, 4)*.55)
    h, w = wh('dagger'); X, Y = grid(h, w); img = metal(h, w, GOLD*.98, 23); img = np.where(((X > .36) & (X < .88))[..., None], leather(h, w, PURPLE*1.2, 24), img); img = emboss(img, step(.05, .03, abs((X*9 % 1)-.5)*(1.)+0*Y)*((X > .36) & (X < .88)), GOLD, .5); put('dagger', img)
    h, w = wh('boss'); X, Y = grid(h, w); r = np.hypot(X-.5, Y-.5)*2; a = np.arctan2(Y-.5, X-.5); img = metal(h, w, GOLD, 25); pet = step(.03, -.03, r-(.62+.13*np.cos(12*a)))*step(.26, .34, r); img = emboss(img, pet, GOLD*1.12, .6, 2.4); img = emboss(img, step(.26, .23, r), TURQ, .6, 3); img = emboss(img, step(.035, .02, abs(r-.86)), GOLD*1.2, .6, 2); put('boss', img)
    # weather and unify: colour pulled toward its own grey, dust in the hollows, long uneven fading
    g = A.mean(2, keepdims=True); A = np.clip(g+(A-g)*.84, 0, 1); A *= 1+.16*fbm(SIZE, SIZE, 9, 5, 61)[..., None]; A = np.clip(A*1.07, 0, 1)
    if extra: extra(A)
    return (np.clip(A, 0, 1)*255).astype(np.uint8)
if __name__ == '__main__': Image.fromarray(atlas()).save('/home/claude/imm-work/atlas.png')
