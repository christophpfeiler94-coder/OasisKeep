# The University's portal gets a round shaft at either corner with a lantern on it. The third level raises two minarets behind the reading hall.
def before(src): return src
def after():
    b = part('Mason'); up = 0 if TIER == 2 else 1.6
    for s in (-1, 1):
        tower_(b, s * 5.75, PY - .05, .78, F, PH + .9 + up, ((F + 6.2, 'inlay', .7), (PH - 5.4, 'stars', .8)), 16, .1, 1.5); lantern_(b, s * 5.75, PY - .05, PH + 1.3 + up, .85, 2.3, 6, 8)
    if TIER == 2: return
    for x in (HX0 + .4, HX1 - .4): tower_(b, x, HY1 - .4, 1.25, F - .3, HZ + 9.5, ((F + 5.6, 'inlay', .75), (HZ - .95, 'stars', .9), (HZ + 5.6, 'inlay', .75)), 20, .22); lantern_(b, x, HY1 - .4, HZ + 9.9, 1.3, 2.9, 8, 8)
