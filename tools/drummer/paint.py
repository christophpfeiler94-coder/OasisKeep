"""The war drummer's colour atlas, with the brushes of tools/immortal/paint.py. Navy is team cloth, as there."""
import numpy as np, cv2, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'immortal'))
from paint import *
RECT = {
    'tunic': (0, 0, 1240, 330), 'coat': (0, 340, 1240, 420), 'scarf': (0, 770, 820, 230), 'turban': (0, 1010, 820, 230), 'sleeve': (0, 1250, 420, 390), 'cap': (430, 1250, 420, 170),
    'trouser': (430, 1430, 420, 210), 'belt': (0, 1650, 850, 60), 'sash': (0, 1720, 1240, 90), 'gold': (0, 1820, 120, 120), 'wood': (130, 1820, 410, 60), 'felt': (550, 1820, 200, 120), 'strap': (130, 1886, 410, 54), 'dark': (760, 1820, 120, 120),
    'purple': (890, 1820, 200, 120), 'shell': (1250, 0, 790, 560), 'skin': (1250, 570, 420, 420), 'feather': (1680, 570, 180, 420), 'boots': (1250, 1000, 380, 380), 'hands': (1640, 1000, 380, 250), 'face': (1250, 1390, 400, 290), 'boss': (1660, 1260, 200, 200),
}
CREAM, TEAL, HENNA = np.array([206, 188, 152])/255, np.array([38, 104, 104])/255, np.array([150, 84, 44])/255
def atlas(extra):
    A = np.zeros((SIZE, SIZE, 3)) + CREAM*.5
    def put(n, img): x, y, w, h = RECT[n]; A[y:y+h, x:x+w] = img
    wh = lambda n: (RECT[n][3], RECT[n][2])
    stripes = lambda X, n: step(.13, .10, abs((X*n) % 1-.5))
    h, w = wh('tunic'); X, Y = grid(h, w); img = cloth(h, w, CREAM, 1, 4); img = mix(img, cloth(h, w, SAFFRON*.92, 2, 4), stripes(X, 40)*.75); img = mix(img, cloth(h, w, TEAL, 3, 4), step(.03, .02, abs((X*40+.5) % 1-.5))*.8)
    img[h-66:h-12] = border(54, w, 40, (TEAL*.8, SAFFRON, NAVY), 3); img[h-12:] = cloth(12, w, TEAL*.8, 9); img[h-74:h-66] *= .55; img *= (1+.16*np.cos(X*2*np.pi*14+1.1*np.sin(X*2*np.pi*5)))[..., None]*(1-.4*step(.2, 0, Y))[..., None]; put('tunic', img)
    h, w = wh('coat'); X, Y = grid(h, w); img = cloth(h, w, NAVY*1.12, 5, 4); p, e, r = rosettes(h, w, 62); img = emboss(img, p*.95, GOLD, .3, .9); img = mix(img, flat(h, w, TEAL), e)
    f = abs(((X+.5) % 1)-.5)*w  # the coat meets in front at u 0/1.. and hangs open below the belt
    img = np.where((f < 26)[..., None], cloth(h, w, SAFFRON, 6, 4), img); img = emboss(img, step(3.5, 1.5, abs(f-26)), GOLD*1.1); img = emboss(img, step(.32, .24, abs((Y*24) % 1-.5)+f/26*.25)*(f < 22), NAVY, .3)
    b = border(46, w, 46, (NAVY*.9, SAFFRON, NAVY), 7); img[h-58:h-12] = b; img[h-12:] = cloth(12, w, GOLD*.8, 9); img *= (1-.35*step(.10, 0, Y)-.25*step(.09, 0, abs(Y-.60)))[..., None]; put('coat', img)
    h, w = wh('scarf'); X, Y = grid(h, w); img = cloth(h, w, CREAM*1.05, 11, 4); img *= (1+.24*np.sin(Y*2*np.pi*5+1.6*np.sin(X*2*np.pi*3)))[..., None]; img = np.where((Y > .93)[..., None], cloth(h, w, TEAL, 3), img); put('scarf', img)
    h, w = wh('turban'); X, Y = grid(h, w); k = (X*9+Y*2.4) % 1; img = cloth(h, w, CREAM*1.12, 13, 4); img = np.where((np.floor(X*9+Y*2.4) % 3 == 0)[..., None], cloth(h, w, NAVY*1.35, 14, 4), img); img *= (.62+.5*np.sin(np.pi*k)**.6)[..., None]; img = emboss(img, step(.05, .03, abs(k-.5))*(np.floor(X*9+Y*2.4) % 3 == 0), GOLD*1.1); put('turban', img)
    h, w = wh('sleeve'); X, Y = grid(h, w); img = cloth(h, w, CREAM, 15, 4); img = mix(img, cloth(h, w, SAFFRON*.92, 2, 4), stripes(X, 14)*.75); img[h-58:h-14] = border(44, w, 12, (TEAL*.8, SAFFRON, NAVY), 13); img[h-14:] = cloth(14, w, TEAL*.8, 5); img *= (1+.15*np.sin(Y*2*np.pi*6.3+1.7*np.sin(X*2*np.pi*2+1)))[..., None]; put('sleeve', img)
    h, w = wh('cap'); X, Y = grid(h, w); img = cloth(h, w, NAVY*1.12, 17, 4); p, e, r = rosettes(h, w, 60); img = emboss(img, p, GOLD, .3, .9); img[h-34:h-6] = border(28, w, 16, (NAVY*.9, SAFFRON, NAVY), 3); put('cap', img)
    h, w = wh('trouser'); X, Y = grid(h, w); img = cloth(h, w, HENNA, 19, 4)*(1+.2*np.sin(X*2*np.pi*7+2*np.sin(Y*5)))[..., None]; put('trouser', img)
    h, w = wh('belt'); X, Y = grid(h, w); img = leather(h, w, LEATHER, 4); u = X*16 % 1; img = emboss(img, step(.02, -.02, np.hypot((u-.5)*w/16/h, Y-.5)-.3), GOLD*1.05, .6); img = emboss(img, step(.05, .02, abs(Y-.08))+step(.05, .02, abs(Y-.92)), GOLD); put('belt', img)
    h, w = wh('sash'); X, Y = grid(h, w); img = cloth(h, w, SAFFRON, 21, 4)*(1+.3*np.sin(Y*2*np.pi*2.5+1.5*np.sin(X*9)))[..., None]; put('sash', img)
    put('gold', metal(*wh('gold'), GOLD*1.08, 17)); put('wood', wood(*wh('wood'), np.array([104, 58, 34])/255, 19)); put('dark', flat(*wh('dark'), LEATHER*.25)); put('purple', cloth(*wh('purple'), CREAM*.6, 4)); h, w = wh('felt'); X, Y = grid(h, w); put('felt', cloth(h, w, IVORY*.94, 25, 6)*(1-.3*step(.5, 1, Y))[..., None])
    h, w = wh('strap'); X, Y = grid(h, w); img = leather(h, w, LEATHER*1.1, 20); img = emboss(img, step(.05, .02, abs(Y-.15))+step(.05, .02, abs(Y-.85)), SAFFRON*.85, .3); img = emboss(img, step(.02, -.02, np.hypot(((X*12) % 1-.5)*w/12/h, Y-.5)-.17), GOLD, .6); put('strap', img)
    # the drum: v runs from skin to skin. Lacquered staves, zigzag cords, and a lapis cloth with a gold border and palmettes round the middle
    h, w = wh('shell'); X, Y = grid(h, w); img = wood(h, w, np.array([128, 70, 38])/255, 27); img *= (1-.35*step(.47, .5, abs((X*22) % 1-.5)))[..., None]
    mid = step(.262, .256, abs(Y-.5)); lap = cloth(h, w, np.array([24, 48, 116])/255, 29, 4); img = img*(1-.5*step(.30, .26, abs(Y-.5))*(1-mid))[..., None]; img = mix(img, lap, mid); v = abs(Y-.5); img = mix(img, cloth(h, w, SAFFRON, 30, 4), step(.258, .252, v)*step(.205, .211, v)); img = emboss(img, step(.007, .003, abs(v-.208))+step(.007, .003, abs(v-.255)), GOLD*1.1)
    u = X*22 % 1; img = emboss(img, step(.30, .22, abs(u-.5)*1.4+abs(v-.232)/.026*.4)*(abs(v-.232) < .024), NAVY, .3)
    m = np.zeros((h, w)); 
    for k in range(6): m = np.maximum(m, draw(w, h, lambda d, s: palm(d, s, h*.5, w*(k+.5)/6, 56)).T)
    img = emboss(img, m, GOLD*1.12, r=1.5); st = draw(h, w, lambda d, s: [d.regular_polygon(((w*k/6 % w)*s, h*.5*s, 15*s), 4, fill=255) for k in range(7)]); img = emboss(img, st, SAFFRON*1.05)
    z = abs(((X*11) % 1)-.5)*2; img = emboss(img, step(.020, .011, abs((Y-.03)-z*.94))+step(.020, .011, abs((.97-Y)-z*.94)), IVORY*.92, .5, 1.6)*1.; img = np.where((np.minimum(Y, 1-Y) < .045)[..., None], metal(h, w, GOLD, 31), img); img = emboss(img, step(.3, .2, abs(((X*44) % 1)-.5)+abs(np.minimum(Y, 1-Y)-.022)*12), GOLD*1.2, .6)*1.; put('shell', img)
    h, w = wh('skin'); X, Y = grid(h, w); r = np.hypot(X-.5, Y-.5)*2; a = np.arctan2(Y-.5, X-.5); img = flat(h, w, np.array([222, 196, 150])/255)*(1+.30*fbm(h, w, 7, 5, 33)-.22*step(.5, 1, r))[..., None]; img = mix(img, flat(h, w, HENNA*.8), step(.03, 0, abs(r-.80))*.9+step(.02, 0, abs(r-.74))*.7); img = mix(img, flat(h, w, HENNA*.85), step(.02, -.02, r-(.44+.16*np.cos(8*a)))*step(.26, .30, r)*.85)
    img = img*(1-.25*step(.30, .05, r))[..., None]; img = np.where((r > .93)[..., None], metal(h, w, GOLD, 34), img); put('skin', img)
    h, w = wh('feather'); X, Y = grid(h, w); barb = 1+.25*np.sin((Y*46+abs(X-.5)*16)*2*np.pi); img = mix(flat(h, w, IVORY*1.02), flat(h, w, SAFFRON*1.02), step(.45, .15, Y))*barb[..., None]; img = np.where((abs(X-.5) < .05)[..., None], CREAM*.6, img); put('feather', img)
    h, w = wh('boss'); X, Y = grid(h, w); r = np.hypot(X-.5, Y-.5)*2; img = metal(h, w, GOLD, 25); img = emboss(img, step(.55, .48, r), TEAL*1.3, .6, 3); put('boss', img)
    g = A.mean(2, keepdims=True); A = np.clip(g+(A-g)*.86, 0, 1); A *= 1+.16*fbm(SIZE, SIZE, 9, 5, 61)[..., None]; A = np.clip(A*1.05, 0, 1); extra(A)
    return (np.clip(A, 0, 1)*255).astype(np.uint8)
