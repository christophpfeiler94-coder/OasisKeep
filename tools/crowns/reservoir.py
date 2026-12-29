# The Reservoir: the cistern of the six windcatchers at Yazd (Shesh Badgir). Tall slotted towers grow out of the four corners of a blind
# arcade. A cistern has no door: people take water from a spout over a trough in the middle of the front (src/render-civic.js pours it).
# On the third level a domed kiosk stands in the middle of the basin, as at the Hasht Behesht. The water stays in sight.
for x in (-8.33, 8.33):
    for y in (-8.33, 8.33):
        windcatcher(b, T(x, y, 0), 3.5, S_(20.5, 25.0), 0, 3, cap=TIER == 3)
        if TIER == 2: cupola(b, x, y, 21.9, 1.0, 10, 2, 'ark_ashlar', neck=[(1.3, 21.4, 'ashlar'), (1.3, 21.75, 'ashlar'), (1.0, 21.9, None)])
for k in range(4):                                                          # the rim between them: a gallery of small arches on the old wall
    N = rotz(90 * k) @ T(0, -10.35, 0); arcade_(b, N, 13.3, S_(9.2, 9.4), S_(5, 5), .75, fill=S_('ark_ashlar', 'ark_window'), crest=False)
N = T(0, -10.35, 0); box(b, -.62, .62, .0, .5, 2.7, 4.5, 'ark_ashlar', N, bottom=True); box(b, -.24, .24, -.42, .1, 3.3, 3.62, 'ark_ashlar', N, bottom=True)
for x in (-1.17, 1.17): box(b, x - .13, x + .13, -.82, .1, 0, 1.3, 'ark_ashlar', N)
box(b, -1.04, 1.04, -.82, -.62, 0, 1.3, 'ark_ashlar', N); box(b, -1.04, 1.04, -.62, .1, 0, .5, 'ark_ashlar', N)
if TIER == 3:
    r = 3.5; F_, w = facets(r, 8)
    for i in range(8): marble_column(b, rotz(45 * i + 22.5) @ T(0, -r, 0), 4.6, 12.2, .24, 8)
    for N in F_: arch_panel(b, w, 2.3, w / 2 - .22, .5, .35, N @ T(0, 0, 11.0), front='ark_ashlar', reveal='ark_ashlar', back='ark_ashlar', n=5, back_face=True, top=False)
    turnp(b, rotz(22.5), [(r + .1, 13.2, 'ashlar'), (r + .3, 13.4, 'stars'), (r + .3, 14.3, 'ashlar'), (r + .7, 14.5, 'cope'), (r + .7, 14.9, 'ashlar'), (0, 14.95, None)], 0, 360, 8); b.face_o([V((r * math.cos(TAU * i / 8), r * math.sin(TAU * i / 8), 13.25)) for i in range(8)], 'ark_ashlar', (0, 0, -1))
    greatdome(b, 0, 0, 14.9, 3.3, 1.5, 16, windows=8); hanging_lamp(b, 0, 0, 13.2, 1.6, 1.0)
