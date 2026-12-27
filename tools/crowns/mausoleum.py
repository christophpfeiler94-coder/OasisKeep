# The Mausoleum: from the cube of the Samanids to the dome of Oljaitu at Soltaniyeh: a lit gallery round the roof, a screen at every door, and in the end a
# glazed dome ringed by eight minarets.
strike(-19, 19, -19, 19, 26.8, 45)
for k in range(4): pishtaq(rotz(90 * k) @ T(0, -20.1, 1.6), 15, S_(25.0, 27.6), d=1.7, a=5.9, spring=S_(10.6, 11.6), posts=TIER == 3, crest=False, look='ashlar')
crowned_wall(-18.2, 18.2, -18.2, 18.2, 25.2, 27.4, S_('inlay', 'stars'), False)
if TIER == 2:
    t = drum(0, 0, 27.4, 14.2, 6.6, 16, 'inlay'); cupola(b, 0, 0, t + .6, 13.2, 24, 4, 'ark_ashlar', .9, neck=[(14.2, t, 'ashlar'), (13.2, t + .6, None)])
    for x in (-15.6, 15.6):
        for y in (-15.6, 15.6): q = drum(x, y, 27.4, 2.3, 3.6, 8); cone(x, y, q, 2.5, 4.2, 8, 'ark_ashlar')
else:
    for k in range(8):                                                      # the gallery: an octagon of open arches
        N = rotz(45 * k) @ T(0, -15.4, 27.4); arcade_(b, N, 12.6, 7.4, 3, 1.0, crest=False)
    turnp(b, rotz(22.5), [(16.8, 35.5, 'ashlar'), (16.8, 35.9, 'ashlar'), (11, 36, None)], 0, 360, 8)
    for i in range(8): p = rotz(45 * i + 22.5) @ V((0, -15.9, 0)); minaret(b, p.x, p.y, 27.4, 26, 1.35, 12)
    greatdome(b, 0, 0, 29, 12.4, 8.0, 40, windows=24)
