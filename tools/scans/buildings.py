"""What the painted buildings are made of, for guide.py. Each rule names a scanned material of library.json (None keeps the building's own
paint: ornament, cloth, bread), a box it holds in, and colours it holds for. Later rules win.
  box   x0, y0, z0, x1, y1, z1 on a plot from -.5 to .5, y up from the ground; ortho.py draws the building over that grid
  hue (degrees), sat, val   from, to, of the paint        r   x, z, radius of an upright cylinder
  dye     True: the paint's own colour on the grain and relief of the scan, for cloth, carpets, painted doors, tile and emblems.
          Without "to" it dyes whatever the earlier rules laid there
  grain   'up', or the way a beam lies: 'x' or 'z'"""
ALL = (-9, -9, -9, 9, 9, 9)
BLUE = dict(dye=True, hue=(175, 265), sat=(.3, 1))
GREEN = dict(to=None, hue=(56, 160), sat=(.35, 1))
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
}
