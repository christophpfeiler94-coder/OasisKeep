"""What the painted buildings are made of, for guide.py. Each rule names a scanned material of library.json (None keeps the building's own
paint: ornament, cloth, bread), a box it holds in, and colours it holds for. Later rules win.
  box   x0, y0, z0, x1, y1, z1 on a plot from -.5 to .5, y up from the ground; ortho.py draws the building over that grid
  hue (degrees), sat, val   from, to, of the paint        r   x, z, radius of an upright cylinder
  dye     True: the paint's own colour on the grain and relief of the scan, for cloth, carpets, painted doors, tile and emblems.
          Without "to" it dyes whatever the earlier rules laid there
  beside  hue from, to, and the share of the paint round about that must have it: finds the gold in a blue pattern
  grain   'up', or the way a beam lies: 'x' or 'z'; 'drawn' follows the strokes of the painted wood"""
ALL = (-9, -9, -9, 9, 9, 9)
BLUE = dict(dye=True, hue=(175, 265), sat=(.3, 1))
GREEN = dict(to=None, hue=(56, 160), sat=(.35, 1))
TILE = dict(dye=True, beside=(165, 265, .3))
RED = dict(to='linen', dye=True, hue=(340, 360), sat=(.5, 1)), dict(to='linen', dye=True, hue=(0, 13), sat=(.58, 1))
BLOOM = dict(to=None, hue=(325, 355), sat=(.35, 1))
def wood(sat=(.62, 1), val=(0, .68), hue=(12, 33), **k): return dict(to='timber', grain='drawn', sat=sat, val=val, hue=hue, **k)
# Rope and sunlit wood have one colour: both keep the paint.
def cords(sat=(.4, 1), val=(.6, 1), hue=(31, 50), **k): return dict(to='timber', dye=True, grain='drawn', sat=sat, val=val, hue=hue, **k)
BUILDINGS = {
    'well': [
        dict(to='timber'),
        dict(to='terracotta', box=(-.5, .90, -.5, .5, 9, .5)),
        dict(to='timber', grain='x', box=(-.5, .835, .27, .5, .905, .5)), dict(to='timber', grain='x', box=(-.5, .835, -.5, .5, .905, -.27)),
        dict(to='timber', grain='z', box=(-.5, .835, -.27, -.2, .905, .27)), dict(to='timber', grain='z', box=(.3, .835, -.27, .5, .905, .27)),
        dict(to='timber', grain='x', box=(-.2, .49, -.13, .13, .64, .13)),
        dict(to='timber', grain='x', box=(.24, .455, -.2, .4, .52, -.05)),
        dict(to='rope', box=(-.5, .42, -.5, .5, .93, .5), hue=(32.3, 60), val=(.42, 1)), dict(to='rope', box=(-.03, -1, -.04, .02, .5, .04), hue=(28, 60), val=(.3, 1)),
        dict(to='sandstone', box=(-.5, -1, -.5, .5, .168, .5)), dict(to='sandstone', r=(-.03, 0, .30), box=(-.5, -1, -.5, .5, .36, .5)),
        dict(to='iron', box=(-.5, .163, -.5, .5, .218, .5), sat=(0, .62), val=(0, .42), hue=(0, 360)), dict(to='iron', box=(-.3, .355, -.2, .22, .412, .2), val=(0, .45)),
        dict(to='iron', box=(-.3, .46, -.2, .32, .62, .2), sat=(0, .6), val=(0, .36)),
        dict(to='terracotta', box=(.235, .082, -.26, .5, .38, -.035)), dict(to='terracotta', dye=True, box=(.29, .082, -.045, .5, .285, .135)),
        dict(to='timber_dark', box=(.17, .082, .13, .37, .26, .31)), dict(to='timber', box=(.3, .215, -.4, .42, .84, -.24)), dict(to='sandstone', box=(.28, .08, .29, .5, .165, .5)),
        dict(to='linen', dye=True, box=(-.245, .35, .37, -.09, .715, .45)), BLUE],
    'bakery': [
        dict(to='limewash'),
        dict(to='timber', sat=(.62, 1), hue=(14, 36)), dict(to='limewash', box=(-.5, .05, -.5, .2, .64, .11)), dict(to=None, box=(-.5, .47, -.08, .5, .60, .07), val=(0, .5)),
        dict(to='adobe', box=(-.42, .69, -.34, .17, .775, .12), sat=(.55, 1)),
        dict(to='timber', grain='z', box=(-.5, .643, -.48, .3, .694, .5), sat=(.55, 1)), dict(to='timber', grain='x', box=(-.5, .643, .155, .3, .694, .19), sat=(.55, 1)),
        dict(to='limewash', box=(.2, .28, -.5, .5, 1, .02), hue=(0, 40)), dict(to='timber', box=(.2, .643, -.1, .28, .694, .5), sat=(.55, 1)),
        dict(to='brick', dye=True, box=(.18, .27, -.36, .47, .45, .06), val=(0, .5)), dict(to='brick', dye=True, box=(.18, .05, -.40, .5, .215, -.13), val=(0, .42)),
        dict(to='timber', grain='x', box=(.2, .05, -.37, .5, .172, -.14), sat=(.6, 1), val=(.42, 1)),
        dict(to='limewash', box=(.19, .05, -.5, .5, .30, -.10), sat=(0, .6)),
        dict(to='terracotta', box=(-.17, .775, -.3, .13, .856, .08), sat=(.6, 1), hue=(12, 34)),
        dict(to='linen', dye=True, box=(-.19, .925, -.23, .13, 1, .10)), dict(to='rope', box=(-.26, .945, -.3, -.165, 1.1, .2)), dict(to='rope', box=(.11, .945, -.3, .2, 1.1, .2)),
        dict(to='timber', grain='x', box=(-.5, .05, .17, -.03, .5, .5), sat=(.55, 1)),
        dict(to='timber', box=(-.5, .05, .37, -.33, .5, .5), sat=(.55, 1)), dict(to='timber', box=(-.075, .05, .37, 0, .5, .5), sat=(.55, 1)),
        dict(to='adobe', dye=True, box=(-.42, .184, .3, -.045, .245, .5)), dict(to='adobe', dye=True, box=(-.42, .206, .19, -.07, .27, .3)), dict(to='adobe', dye=True, box=(-.42, .312, .19, -.09, .345, .3)), dict(to='linen', dye=True, box=(-.27, .07, .40, -.04, .186, .5)),
        dict(to='linen', dye=True, box=(-.40, .405, .16, -.055, .60, .5), sat=(0, .72)), dict(to='linen', dye=True, box=(-.40, .405, .36, -.055, .47, .46)),
        dict(to='limewash', box=(-.05, .05, .1, .2, .64, .2)),
        dict(to='planks', dye=True, box=(.006, .047, .1, .137, .35, .21)), dict(to='planks', dye=True, box=(.01, .35, .1, .13, .425, .21)), dict(to='linen', dye=True, box=(-.33, .565, .15, -.145, .86, .24)),
        dict(dye=True, box=(-.03, .465, .1, .145, .63, .2), sat=(.62, 1)),
        dict(to='canvas', box=(.29, .05, -.02, .5, .27, .19)), dict(to='canvas', box=(.36, .05, -.12, .5, .23, 0)), dict(to=None, box=(.3, .235, .0, .46, .28, .14), sat=(0, .35)),
        dict(to='bronze', box=(-.06, .33, .16, .01, .425, .26), sat=(.6, 1)), dict(to='bronze', box=(.155, .33, .16, .215, .425, .26), sat=(.6, 1)),
        dict(to='terracotta', dye=True, r=(.255, .1, .062), box=(.2, .05, 0, .32, .19, .2)), dict(to=None, box=(.2, .19, .0, .31, .32, .2)),
        dict(to='paving', box=(-.5, -1, -.5, .5, .052, .5)), dict(to='linen', dye=True, box=(.01, .046, .16, .245, .07, .47)), BLUE, GREEN],
    'bathhouse': [
        dict(to='limewash'), dict(to='sandstone', sat=(.52, 1), val=(.45, .95)), dict(to='limewash', dye=True, box=(-.35, .1, -.25, .37, .58, .15)), dict(to='sandstone', box=(-.5, -1, -.5, .5, .105, .5)),
        wood((.55, 1), (0, .9), (0, 40), box=(-.5, .555, -.5, .5, .64, .5)), wood((.55, 1), (0, .9), (0, 40), box=(.07, .505, -.5, .5, .56, .5)), wood((.6, 1), box=(.42, .33, -.3, .5, .385, .2)),
        cords(box=(-.5, .5, -.5, .5, .64, .5)), dict(to='timber_dark', dye=True, box=(-.5, .34, -.5, .5, .5, .5), val=(0, .5)),
        dict(to='linen', box=(.44, .18, -.3, .5, .36, .2), sat=(0, .5)), dict(to='linen', dye=True, box=(.115, .2, .18, .285, .55, .5)), BLUE, GREEN],
    'chapel': [
        dict(to='sandstone'), dict(to='timber_dark', dye=True, val=(0, .42)), dict(to='bronze', dye=True, box=(.25, .59, -.1, .39, .8, .12), sat=(.5, 1)), wood((.55, 1), box=(.24, .78, -.1, .4, .84, .12)),
        dict(to='bronze', dye=True, r=(.05, -.19, .06), box=(-.5, .86, -.5, .5, 2, .5)), dict(to='bronze', dye=True, box=(.28, .92, -.1, .36, 2, .1)), dict(to='sandstone', dye=True, r=(.05, -.19, .185), box=(-.5, .75, -.5, .5, .87, .5)),
        dict(to='planks', dye=True, box=(-.035, .06, 0, .135, .4, .2), val=(0, .55)), dict(to='linen', dye=True, box=(-.07, .04, .1, .17, .066, .36)), dict(dye=True, box=(-.07, .45, 0, .17, .64, .15), sat=(.62, 1)),
        wood((.6, 1), box=(-.45, .06, -.45, -.27, .5, .02)), dict(to='linen', dye=True, box=(-.46, .35, -.33, -.26, .56, .0), sat=(0, .3)), cords(box=(-.42, .24, .1, -.27, .32, .3)), wood((.55, 1), box=(-.45, .16, .1, -.24, .32, .26)),
        dict(to='terracotta', dye=True, r=(-.19, .1, .075), box=(-.5, .06, -.5, .5, .23, .5)), dict(to='terracotta', dye=True, box=(.38, 0, .1, .5, .28, .35)), dict(to='terracotta', dye=True, r=(-.4, -.27, .065), box=(-.5, .05, -.5, .5, .23, .5)),
        dict(to=None, hue=(30, 60), sat=(.7, 1), val=(.75, 1), box=(-.5, .28, -.5, .5, .5, .5)), BLUE, TILE, GREEN, BLOOM],
    'dungeon': [
        dict(to='sandstone'), wood((.62, 1), box=(.22, .15, .1, .45, .62, .34)), dict(to='sandstone', box=(.2, .04, .1, .4, .2, .5), sat=(.3, 1)), dict(to='planks', dye=True, box=(-.12, .06, -.02, .11, .4, .1), val=(0, .55)),
        dict(to='iron', dye=True, sat=(0, .42), val=(0, .55)), dict(to='iron', dye=True, box=(.31, .2, .15, .47, .4, .34)), dict(to='iron', dye=True, val=(0, .28)), dict(to='linen', dye=True, box=(-.42, .3, -.01, -.265, .61, .1)), wood((.5, 1), (0, 1), (0, 45), box=(-.45, .6, 0, -.24, .68, .06)),
        dict(to=None, box=(-.45, .16, .02, -.2, .27, .2), sat=(.75, 1), val=(.7, 1)), dict(to=None, hue=(38, 62), sat=(.6, 1), val=(.8, 1), box=(-.22, .28, 0, .2, .42, .12)), dict(to='sandstone', dye=True, box=(-.5, .468, -.5, .5, .528, .035)), BLUE],
    'fishinghut': [
        dict(to='limewash'), dict(to='sandrock', box=(-.5, -1, -.5, .5, .065, .06)), dict(to='thatch', box=(-.5, .31, -.5, .16, .66, .08)), dict(to='limewash', box=(-.41, .4, -.49, -.24, 1, -.32), sat=(0, .42)),
        wood((.42, 1), (0, .75), (8, 33)), dict(to='thatch', box=(-.46, .4, -.44, .14, .58, -.16), hue=(30, 60)), cords((.3, 1), (.55, 1), (33, 55), box=(-.5, .06, .02, .3, .46, .5)), cords((.35, 1), (.6, 1), (33, 55), box=(.13, .2, -.5, .5, .4, 0)),
        dict(to='planks', dye=True, box=(-.22, 0, .03, 0, .13, .34)), dict(to='timber', dye=True, grain='drawn', box=(.02, 0, 0, .33, .21, .5)), dict(to='canvas', box=(.1, .19, .15, .27, .39, .44), sat=(0, .42), val=(.55, 1)),
        dict(to='adobe', r=(.33, -.37, .1), box=(.2, .05, -.5, .5, .3, -.2)), dict(to='linen', dye=True, box=(.13, .25, -.43, .31, .36, -.15)), dict(to='timber_dark', dye=True, val=(0, .3)),
        dict(to='linen', dye=True, box=(-.5, .12, -.35, -.42, .37, -.25)), dict(to='planks', dye=True, box=(-.19, .06, -.15, -.04, .34, .05), hue=(160, 215)), BLUE, GREEN],
    'garden': [
        dict(to='sandstone'), wood((.5, 1), (0, .9), (0, 34), box=(-.27, .455, -.5, .25, .56, -.23)), wood((.72, 1), (0, .7), (0, 34), box=(-.27, .13, -.5, .25, .46, -.36)), wood((.5, 1), (0, .9), (0, 40), box=(.28, .1, -.39, .37, .8, -.29)), wood((.5, 1), (0, .9), (0, 45), box=(.23, .57, -.4, .43, .62, -.3)),
        dict(to='linen', dye=True, box=(.25, .29, -.33, .42, .59, -.28)), dict(to='terracotta', dye=True, box=(.2, .17, -.42, .31, .25, -.28)), dict(to='terracotta', dye=True, box=(-.25, .17, -.42, -.165, .25, -.28)), BLUE, TILE,
        dict(to=None, hue=(160, 215), sat=(.3, 1), box=(-.46, .1, -.32, .46, .205, .42)), dict(to=None, r=(0, .05, .075), box=(-.2, .18, -.1, .2, .4, .2), sat=(0, .3)), dict(to=None, val=(0, .36), box=(-.4, .1, -.3, .4, .2, .45)), dict(to=None, hue=(46, 160), sat=(.3, 1)), BLOOM, dict(to=None, hue=(355, 360), sat=(.4, 1)), dict(to=None, hue=(0, 9), sat=(.4, 1))],
    'market': [
        dict(to='terracotta', dye=True), dict(to='limewash', box=(-.25, .05, -.26, .29, .8, .15), sat=(0, .5)), dict(to='limewash', box=(-.36, .4, -.26, .5, .7, .0), sat=(0, .5)), dict(to='limewash', box=(0, 0, -.5, .5, .13, -.2)), wood((.4, 1), (0, .66), (12, 40)), dict(to='terracotta', dye=True, sat=(.5, 1), val=(.5, 1), hue=(18, 45), box=(-.5, .05, -.5, .5, .5, .5)), cords((.35, 1), (.6, 1), (28, 45), box=(-.5, .3, -.5, .5, .95, .5)), dict(to='limewash', box=(-.22, .5, -.25, .28, .8, .14), sat=(0, .45)),
        dict(to='sandstone', box=(-.5, -1, -.5, .5, .058, .5)), dict(to='canvas', box=(-.47, .13, -.25, -.21, .26, .16), sat=(0, .6)), dict(to='linen', dye=True, box=(-.145, .055, 0, .035, .32, .5)), dict(to='linen', dye=True, box=(-.3, .046, .14, .08, .075, .38)),
        dict(to='linen', dye=True, box=(-.5, .36, -.27, -.2, .52, .2), sat=(0, .3)), dict(to='linen', dye=True, box=(.14, .33, -.12, .5, .66, .45), sat=(0, .3)), dict(to='linen', dye=True, box=(-.5, .16, -.4, -.2, .36, -.31)), dict(to='linen', dye=True, box=(.14, .3, -.42, .38, .42, -.3)),
        dict(to='linen', dye=True, box=(-.32, .48, -.13, -.23, .73, .03)), *RED, dict(to='bronze', hue=(32, 48), sat=(.75, 1), val=(.55, 1), box=(-.47, .25, -.1, .2, .43, .4)), dict(dye=True, box=(-.12, .57, .08, .13, .75, .2), sat=(.45, 1)), BLUE, dict(to=None, hue=(40, 160), sat=(.4, 1), box=(-.3, .57, -.5, 0, .85, -.26))],
    'mercpost': [
        dict(to='linen', dye=True), wood((.62, 1), (0, .75), (10, 34)), dict(to='linen', dye=True, val=(0, .4), box=(-.25, .05, -.3, .3, .45, .2)), dict(to='timber', grain='drawn', box=(-.05, .05, .33, .23, .24, .5)),
        dict(to='sandstone', box=(-.5, -1, -.5, .5, .052, .5)), dict(to='iron', dye=True, sat=(0, .4), val=(0, .45), box=(-.5, .05, .3, .5, .24, .5)), dict(to='sandrock', box=(-.45, .05, -.08, -.35, .085, .04)), cords((.5, 1), (.5, 1), (32, 46)),
        dict(to='timber', grain='drawn', box=(-.44, .08, -.06, -.36, .8, .0), sat=(.55, 1)), dict(to='linen', dye=True, box=(-.49, .33, -.04, -.33, .61, .02)), dict(to='timber', grain='drawn', box=(-.5, .605, -.06, -.3, .64, .03)), dict(to='bronze', dye=True, r=(.085, -.08, .06), box=(-.5, .69, -.5, .5, 2, .5)),
        dict(to='linen', dye=True, box=(-.22, .046, .05, 0, .06, .23)), dict(to='bronze', dye=True, hue=(38, 52), sat=(.65, 1), box=(-.33, .05, .08, -.18, .14, .3)), dict(dye=True, box=(-.4, .39, -.45, .45, .435, .3), sat=(.5, 1)), BLUE, GREEN],
    'mill': [
        dict(to='limewash'), dict(to='sandstone', box=(-.5, -1, -.5, .5, .335, .5)), dict(to='adobe', box=(-.35, .93, -.4, .35, 1.3, .18), sat=(.5, 1)), dict(to='linen', box=(-.6, .95, .06, .6, 2, .5), sat=(0, .5)), dict(to='linen', box=(-.6, .4, .165, .6, 2, .5), sat=(0, .6)),
        wood((.55, 1), (0, .75), (10, 36), box=(-.6, .34, -.5, .6, .97, .5)), wood((.45, 1), (0, 1), (10, 40), box=(-.6, .34, .185, .6, 2, .5)), dict(to='limewash', box=(-.28, .42, -.4, .33, .62, .2), sat=(0, .5)), wood((.6, 1), (0, .75), (10, 36), box=(.0, .05, .25, .4, .24, .5)),
        wood((.5, 1), (0, .85), (10, 40), box=(-.48, .05, -.35, -.37, .42, .18)), wood((.5, 1), (0, .85), (10, 40), box=(-.5, .34, -.35, -.25, .45, .18)), wood((.62, 1), (0, .62), box=(-.45, .05, -.17, -.3, .27, .03)), dict(to='limestone', box=(-.19, .06, .2, .02, .3, .34), sat=(0, .55)),
        dict(to='canvas', box=(-.42, .05, .19, -.17, .29, .4), sat=(0, .62)), dict(to='thatch', dye=True, box=(-.41, .05, .27, -.27, .125, .5)), cords((.55, 1), (.7, 1), (30, 45), box=(.0, .2, .25, .4, .28, .5)), dict(to='linen', box=(-.5, .36, -.24, -.27, .44, .12), sat=(0, .45)),
        dict(to='linen', box=(-.4, .86, -.25, -.12, .94, .02), sat=(0, .5)), dict(to='linen', dye=True, box=(-.07, .34, .15, .09, .6, .3)), dict(to=None, hue=(38, 56), sat=(.6, 1), val=(.72, 1)), BLUE, GREEN],
    'siegeworks': [
        wood((0, 1), (0, 1), (0, 360)), dict(to='sandstone', sat=(0, .68), val=(.5, 1), hue=(20, 50), box=(-.5, -1, -.5, .5, .16, .5)), dict(to='sandrock', box=(-.5, -1, -.5, .5, .022, .5)), wood((.6, 1), (0, .8), box=(-.27, .03, -.45, .32, .3, .45)),
        dict(to='iron', dye=True, sat=(0, .38), val=(0, .7)), cords((.45, .8), (.68, 1), (28, 45), box=(-.5, .17, -.5, .5, .6, .5)), dict(to='linen', dye=True, box=(.02, .475, -.4, .36, .6, .17), hue=(34, 60), sat=(.55, 1), val=(.7, 1)), dict(to='linen', dye=True, box=(.33, .2, .3, .42, .42, .5)), BLUE, GREEN],
    'spearmaker': [
        dict(to='sandstone'), wood((.52, 1), (0, .72), (8, 40), box=(-.5, .078, -.5, .5, .85, .5)), dict(to='sandstone', box=(-.36, .68, -.42, .36, .8, -.2), sat=(0, .62)), cords((.5, 1), (.62, 1), (28, 46), box=(-.5, .06, -.12, .5, .85, .5)),
        dict(to='timber', dye=True, grain='drawn', box=(.33, .25, .2, .5, .45, .42)), dict(to='iron', dye=True, sat=(0, .42), val=(0, .55)), dict(to='iron', dye=True, val=(0, .2)), dict(to='linen', box=(-.28, .59, .03, .33, .76, .36), sat=(0, .55)), dict(to='linen', dye=True, box=(-.47, .4, -.0, -.3, .73, .08)),
        dict(to='terracotta', dye=True, r=(-.42, -.24, .075), box=(-.5, .05, -.5, .5, .24, .5)), dict(to=None, box=(-.44, .14, .08, -.29, .2, .24), hue=(180, 240)), dict(to=None, box=(.05, .18, -.2, .3, .34, .1), sat=(.6, 1), val=(.72, 1)), BLUE, TILE, GREEN,
        dict(to=None, box=(-.44, .16, .08, -.29, .2, .24), hue=(180, 240))],
    'stables': [
        dict(to='sandstone'), dict(to='sandrock', box=(-.38, -1, -.2, .38, .03, .37)), wood((.4, 1), (0, .6), (0, 34), box=(-.48, .03, -.47, .48, .46, -.15)), dict(to='roof_planks', box=(-.5, .33, -.5, .5, .47, -.14), sat=(.4, 1), val=(0, .6)), dict(to='timber', dye=True, grain='drawn', box=(.03, .03, .1, .28, .14, .33)),
        dict(to='timber_dark', dye=True, val=(0, .3)), dict(to='bronze', hue=(30, 48), sat=(.3, 1), val=(.7, 1), box=(-.5, .5, -.5, .5, 2, .5)), wood((.4, 1), box=(-.47, .1, -.2, -.42, .6, -.16)), dict(to='linen', dye=True, box=(-.45, .44, -.21, -.24, .6, -.16)),
        dict(to='linen', dye=True, box=(.2, .1, .13, .44, .3, .36)), dict(to='linen', dye=True, box=(-.44, .015, -.07, -.3, .06, .02)), dict(to=None, box=(-.13, .02, -.09, .12, .1, .0), hue=(165, 220)), BLUE, TILE, dict(to=None, hue=(50, 160), sat=(.3, 1))],
    'teafarm': [
        dict(to='sandstone'), dict(to='limewash', box=(0, .06, -.4, .5, .5, .25), sat=(0, .5)), wood((.5, 1), (0, .75), (10, 40), box=(-.41, .055, -.42, -.003, .55, .3)), wood((0, 1), (0, 1), (0, 360), box=(-.41, .44, -.42, -.01, .55, .1)), cords((.35, 1), (.62, 1), (24, 45), box=(-.41, .5, -.42, 0, .56, .1)),
        dict(to='limewash', box=(-.33, .05, -.42, .02, .26, -.3), sat=(0, .58)), wood((.45, 1), (0, .66), box=(.11, .13, .05, .28, .42, .2)), wood((.45, 1), (0, .66), box=(.0, .46, .1, .5, .53, .3)), dict(to='timber', grain='drawn', box=(-.22, .05, .12, .01, .37, .33)), dict(to='iron', dye=True, val=(0, .28), box=(-.22, .05, .12, .01, .37, .33)),
        dict(to='thatch', dye=True, box=(-.5, .055, -.25, -.22, .19, .22)), dict(to='terracotta', dye=True, box=(.28, .055, .18, .5, .245, .4)), dict(to='terracotta', dye=True, r=(-.13, .32, .06), box=(-.5, .055, -.5, .5, .12, .5)), dict(dye=True, r=(.375, -.03, .07), box=(-.5, .65, -.5, .5, 1, .5)), dict(to='linen', dye=True, box=(.3, .24, .17, .455, .515, .25)), BLUE, dict(to=None, hue=(62, 160), sat=(.35, 1))],
    'wheatfarm': [
        dict(to='limewash'), dict(to='sandstone', box=(-.5, -1, -.5, .5, .102, .5)), dict(to='limestone', box=(-.1, .09, 0, .38, .13, .32), sat=(0, .6)), wood((.64, 1), (0, .78), (10, 36), box=(-.5, .04, -.5, .5, .66, .5)), dict(to='adobe', box=(-.35, .5, -.26, -.12, .6, -.02), sat=(.6, 1)),
        dict(to='thatch', box=(-.11, .53, -.45, .43, .62, .0), hue=(24, 60), val=(.45, 1)), dict(to='thatch', dye=True, hue=(32, 58), sat=(.6, 1), val=(.6, 1)), cords((.4, 1), (.66, 1), (24, 42), box=(-.5, .1, .2, -.05, .52, .5)), dict(to='thatch', dye=True, box=(.36, .05, .02, .5, .15, .25)),
        dict(to='canvas', box=(.05, .24, -.3, .18, .31, -.05), sat=(0, .75)), dict(to='linen', dye=True, box=(-.38, .37, .03, -.1, .48, .31), sat=(0, .55)), dict(to='linen', dye=True, box=(.0, .27, -.07, .15, .52, .0)), dict(to='planks', dye=True, box=(-.25, .1, -.05, -.11, .34, .1), hue=(180, 265)),
        dict(to='iron', dye=True, box=(-.09, .04, .3, .07, .16, .45), sat=(0, .5)), dict(to='terracotta', dye=True, box=(-.35, .6, -.25, -.1, .67, -.05)), BLUE, dict(to=None, hue=(46, 160), sat=(.45, 1), box=(-.5, .09, -.5, -.05, 1, .5))],
}
