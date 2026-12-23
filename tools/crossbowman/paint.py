"""The crossbowman's colour atlas, with the brushes of tools/immortal/paint.py. Navy is team cloth, as there: the leather stays
a yellow-brown so that a rival's red cloth is never mistaken for it."""
import numpy as np, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'immortal'))
from paint import *
RECT = {
    'tunic': (0, 0, 1240, 300), 'coat': (0, 310, 1240, 520), 'aventail': (0, 840, 820, 240), 'cap': (0, 1090, 820, 250), 'turban': (0, 1350, 820, 170),
    'sleeve': (0, 1530, 420, 300), 'pauldron': (430, 1530, 420, 250), 'bracer': (0, 1840, 420, 150), 'trouser': (430, 1790, 420, 200), 'belt': (0, 2000, 850, 44),
    'quiver': (830, 840, 400, 320), 'fletch': (830, 1170, 190, 100), 'gold': (1030, 1170, 95, 100), 'steel': (1135, 1170, 95, 100), 'wood': (830, 1280, 410, 130), 'horn': (830, 1420, 410, 110), 'string': (860, 1540, 380, 40),
    'strap': (860, 1590, 380, 50), 'dark': (860, 1650, 180, 90), 'purple': (1050, 1650, 190, 90), 'sash': (860, 1750, 380, 110), 'boots': (1250, 0, 380, 380), 'hands': (1640, 0, 380, 250), 'face': (1250, 390, 400, 290), 'boss': (1660, 260, 200, 200),
}
TAN, OCHRE, BONE, OLIVE = np.array([134, 92, 50])/255, np.array([168, 122, 66])/255, np.array([214, 196, 158])/255, np.array([92, 84, 58])/255
def lames(h, w, rows, cols, c=TAN, seed=0):
    """Upright leather lames, laced side by side in rows that lap downwards: one row is one step of the mesh."""
    X, Y = np.meshgrid(np.arange(w)+.5, np.arange(h)+.5); H, W = h/rows, w/cols; j = np.floor(Y/H); fy = Y/H-j; u = (X/W+.5*(j % 2)) % 1; i = np.floor(X/W+.5*(j % 2)) % cols
    r = np.random.default_rng(seed); t = 1+.34*(r.random((rows+1, cols+1))-.5); g = r.random((rows+1, cols+1)); J, I_ = j.astype(int), i.astype(int); img = leather(h, w, c, seed+3)*t[J, I_][..., None]; img = mix(img, img*np.array([1.16, 1.05, .82]), (g[J, I_] > .7)*.7)
    d = np.minimum(u, 1-u)*W; shade = 1-.62*step(3.2, .4, d)+.20*np.exp(-((u-.34)/.13)**2)-.10*step(.6, 1, u); shade *= 1-.50*np.exp(-fy/.13); shade *= 1+.18*step(.80, .93, fy); shade *= 1-.72*step(.985, 1., fy)
    img = img*shade[..., None]
    lace = lambda y0, k=.045: step(k, k*.5, abs(fy-y0+.018*np.sin(u*2*np.pi)))*step(.44, .36, abs(((u*2) % 1)-.5)); img = emboss(img, np.clip(lace(.34)+lace(.70), 0, 1), BONE*.92, .3, 1.)
    hole = step(.30, .18, np.hypot(((u*2) % 1-.5)*W/2, (abs(fy-.52)-.05)*H)/5.); return img*(1-.55*hole)[..., None]
def atlas(extra):
    A = np.zeros((SIZE, SIZE, 3))+TAN*.5
    def put(n, img): x, y, w, h = RECT[n]; A[y:y+h, x:x+w] = img
    wh = lambda n: (RECT[n][3], RECT[n][2])
    h, w = wh('tunic'); X, Y = grid(h, w); img = cloth(h, w, NAVY*1.2, 1, 4); p, e, r = rosettes(h, w, 70); img = emboss(img, (p+e)*.8, GOLD*.9, .25, .9); img[h-60:h-12] = border(48, w, 40, (NAVY*.9, SAFFRON, NAVY), 3); img[h-12:] = cloth(12, w, GOLD*.8, 9); img *= (1+.18*np.cos(X*2*np.pi*14+1.1*np.sin(X*2*np.pi*5)))[..., None]*(1-.4*step(.25, 0, Y))[..., None]; put('tunic', img)
    h, w = wh('coat'); X, Y = grid(h, w); img = lames(h, w, 11, 40, TAN, 5); put('coat', img)
    h, w = wh('aventail'); put('aventail', lames(h, w, 4, 34, TAN*.94, 15))
    h, w = wh('pauldron'); img = lames(h, w, 5, 15, TAN*1.04, 25); img[-16:] = leather(16, w, OCHRE, 7); put('pauldron', img)
    h, w = wh('cap'); X, Y = grid(h, w); img = leather(h, w, TAN*1.05, 31); seam = step(.05, .02, abs((X*8) % 1-.5)); img = img*(1-.25*np.cos(X*16*np.pi)**8)[..., None]; img = emboss(img, seam*step(.02, .05, Y), OCHRE*1.05, .4); st = step(.30, .15, np.hypot(((X*8) % 1-.5-.085)*w/8, (((Y*22) % 1)-.5)*h/22)/6)+step(.30, .15, np.hypot(((X*8) % 1-.5+.085)*w/8, (((Y*22) % 1)-.5)*h/22)/6); img = emboss(img, np.clip(st, 0, 1), BONE, .3, .8); put('cap', img)
    h, w = wh('turban'); X, Y = grid(h, w); q = X*8+Y*2.2; k = q % 1; img = cloth(h, w, NAVY*1.5, 13, 4); img = np.where((np.floor(q) % 4 == 0)[..., None], cloth(h, w, BONE*1.05, 14, 4), img); img *= (.6+.52*np.sin(np.pi*k)**.6)[..., None]; img = emboss(img, step(.05, .03, abs(k-.5))*(np.floor(q) % 4 != 0), GOLD); put('turban', img)
    h, w = wh('sleeve'); X, Y = grid(h, w); img = cloth(h, w, BONE*.98, 15, 4); img = mix(img, cloth(h, w, NAVY*1.4, 2, 4), step(.13, .10, abs((X*10) % 1-.5))*.8); img *= (1+.16*np.sin(Y*2*np.pi*6.3+1.7*np.sin(X*2*np.pi*2+1)))[..., None]; put('sleeve', img)
    h, w = wh('bracer'); X, Y = grid(h, w); img = leather(h, w, TAN*.82, 41); u = abs(((X*1) % 1)-.5); img = emboss(img, step(.035, .02, abs(((Y*7) % 1-.5)*.5+(u-.5)*3)*(u > .43)+(u <= .43)), BONE, .3); img = emboss(img, step(.05, .025, abs(Y-.10))+step(.05, .025, abs(Y-.90)), OCHRE*1.05, .4); p = step(.02, -.02, np.hypot(((X*6) % 1-.5)*w/6/h, Y-.5)-.15); img = emboss(img, p*(u < .4), GOLD, .5); put('bracer', img)
    h, w = wh('trouser'); X, Y = grid(h, w); put('trouser', cloth(h, w, OLIVE*1.1, 19, 4)*(1+.2*np.sin(X*2*np.pi*7+2*np.sin(Y*5)))[..., None])
    h, w = wh('belt'); X, Y = grid(h, w); img = leather(h, w, LEATHER*.95, 4); img = emboss(img, step(.02, -.02, np.hypot(((X*20) % 1-.5)*w/20/h, Y-.5)-.26), GOLD*1.05, .6); put('belt', img)
    h, w = wh('sash'); X, Y = grid(h, w); put('sash', cloth(h, w, NAVY*1.45, 21, 4)*(1+.3*np.sin(Y*2*np.pi*2.5+1.5*np.sin(X*9)))[..., None])
    h, w = wh('quiver'); X, Y = grid(h, w); img = leather(h, w, TAN*.9, 51); z = abs(((X*6) % 1)-.5); img = emboss(img, step(.035, .018, abs((Y-.5)-(z-.25)*.55))+step(.035, .018, abs((Y-.5)+(z-.25)*.55)), OCHRE*1.1, .4); img = np.where((abs(Y-.10) < .07)[..., None] | (abs(Y-.93) < .05)[..., None], leather(h, w, LEATHER*.8, 6), img); img = emboss(img, step(.3, .15, np.hypot(((X*14) % 1-.5)*w/14, (Y-.10)*h)/12), GOLD, .6); put('quiver', img)
    h, w = wh('fletch'); X, Y = grid(h, w); put('fletch', flat(h, w, BONE)*(1+.25*np.sin((Y*20+X*9)*2*np.pi))[..., None])
    put('gold', metal(*wh('gold'), GOLD*1.08, 17)); put('steel', metal(*wh('steel'), np.array([150, 154, 158])/255, 18)); put('dark', flat(*wh('dark'), LEATHER*.25)); put('purple', cloth(*wh('purple'), BONE*.6, 4))
    # tiller: walnut with bone inlay along its length (u); horn: the composite prod, bound with sinew
    h, w = wh('wood'); X, Y = grid(h, w); img = wood(h, w, np.array([116, 66, 36])/255, 19); img = emboss(img, step(.05, .03, abs(((Y*4) % 1)-.5))*step(.3, .25, abs(((X*9) % 1)-.5)), BONE*1.02, .3, .9); put('wood', img)
    h, w = wh('horn'); X, Y = grid(h, w); img = leather(h, w, np.array([70, 50, 34])/255, 27); img = mix(img, cloth(h, w, NAVY*1.5, 28, 4), step(.20, .19, abs(abs(X-.5)-.25))*1.); img = emboss(img, step(.012, .006, abs(abs(abs(X-.5)-.25)-.19)), GOLD*1.1); img = np.where((abs(X-.5) < .045)[..., None], cloth(h, w, BONE*.8, 29, 5), img); d = step(.3, .2, abs(((X*22) % 1)-.5)+abs(((Y*3) % 1)-.5)); img = emboss(img, d*(abs(abs(X-.5)-.25) < .17), GOLD, .3, .8); put('horn', img)
    h, w = wh('string'); X, Y = grid(h, w); put('string', flat(h, w, BONE*1.06)*(1-.3*(np.sin((X*60+Y*3)*2*np.pi) > .4))[..., None])
    h, w = wh('strap'); X, Y = grid(h, w); img = leather(h, w, LEATHER*1.1, 20); put('strap', emboss(img, step(.05, .02, abs(Y-.15))+step(.05, .02, abs(Y-.85)), OCHRE, .3)); put('boss', metal(*wh('boss'), GOLD, 25))
    g = A.mean(2, keepdims=True); A = np.clip(g+(A-g)*.92, 0, 1); A *= 1+.14*fbm(SIZE, SIZE, 9, 5, 61)[..., None]; A = np.clip(A*1.12, 0, 1); extra(A)
    return (np.clip(A, 0, 1)*255).astype(np.uint8)
