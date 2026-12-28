# The Sultan Han at Aksaray: the Seljuk caravanserai with its portal like a carved carpet and pointed stone roofs over the kiosk mosque and the hall.
strike(-6.4, 6.4, -17, -4.6, 18.2, 26); strike(-9, 9, 11, 28, 21.6, 32)
def tomb(x, y, z, r, h, c, n, mat):
    """A kumbet: a many-sided drum of lit windows under a pointed roof."""
    t = drum(x, y, z, r, h, n, S_('inlay', 'stars')); return cone(x, y, t, r * 1.14, c, n, mat)
tomb(0, -10.8, 17.6, 4.6, S_(4.6, 7.0), S_(7, 11), 8, S_('ark_ashlar', 'ark_dome'))
tomb(0, 19.4, 21, S_(7.4, 8.2), S_(7.4, 14.0), S_(12, 20), 12, S_('ark_ashlar', 'ark_dome'))
pishtaq(T(0, -35.0, .5), S_(20, 22), S_(33, 42), d=1.8, a=4.9, spring=S_(12.5, 15), posts=True, crest=TIER == 3, look='carved'); pishtaq(T(0, 6.8, .5), S_(18, 19), S_(29, 35), d=1.4, a=5.6, spring=S_(11, 13), posts=TIER == 3, crest=TIER == 3, look='ashlar')
for s in (-1, 1):
    for y, h in ((-32.4, S_(24, 31)), (0, S_(21, 26)), (32.4, S_(26, 33))):
        x = s * 32.4; turnp(b, T(x, y, 0), [(3.4, .5, 'ashlar'), (3.2, 3, 'cable'), (3.0, 3.4, 'bond'), (2.8, h * .6, 'cable'), (2.9, h * .6 + .4, 'stars'), (2.9, h * .6 + 1.8, 'ashlar'), (2.8, h * .6 + 2, 'bond'), (2.7, h - 1.4, 'ashlar'), (3.2, h - .8, 'inlay'), (3.2, h, 'cope'), (3.4, h + .2, 'ashlar'), (3.4, h + .7, None)], 0, 360, 16); cone(x, y, h + .7, 3.5, S_(5.5, 9), 10, S_('ark_ashlar', 'ark_dome'))
    if TIER == 3: lantern_(b, s * 8.6, -33.8, 43.4, 1.2, 3.0, 6, 10, mat='gold')
for s in (-1, 1): arcade_(b, T(s * 20.4, -35.3, .5), 20, S_(13, 16), 4, .7, fill='ark_window', crest=TIER == 3)
# the great hall behind: ribs over its vaults, a coped and crenellated wall, blind arches and round buttresses at the back
for x in (-25.2, -14.4, 14.4, 25.2):
    for i in range(6):
        y = 10.4 + 4.5 * i; P = [(x + 5.0 * math.cos(t), 17.9 + 3.6 * math.sin(t)) for t in (math.pi * j / 8 for j in range(9))]
        for (p, u), (q, v) in zip(P, P[1:]): beam(b, (p, y, u), (q, y, v), .8, 'limestone', .55)
N = T(0, 35.0, 0) @ rotz(180); arcade_(b, N @ T(0, 0, .5), 58, S_(14.5, 16.0), 9, .7, fill=S_('ark_bond', 'ark_window'), crest=False); merlons(b, N @ T(0, 0, 0), 60, S_(20.6, 20.6), 1.6, 2.2, .7); run(b, N, -30, 30, [(-.6, 18.6, 'ashlar'), (0, 18.9, S_('inlay', 'stars')), (0, 20.1, 'cope'), (.3, 20.3, 'ashlar'), (.3, 20.65, 'ashlar'), (-1.2, 20.7, None)])
for s in (-1, 1):
    N = T(s * 35.0, 21.6, 0) @ rotz(90 * s); merlons(b, N, 21, 20.6, 1.6, 2.2, .7); run(b, N, -10.5, 10.5, [(-.6, 18.6, 'ashlar'), (0, 18.9, S_('inlay', 'stars')), (0, 20.1, 'cope'), (.3, 20.3, 'ashlar'), (.3, 20.65, 'ashlar'), (-1.2, 20.7, None)]); arcade_(b, N @ T(0, 0, .5), 20, S_(14.5, 16.0), 3, .6, fill=S_('ark_bond', 'ark_window'), crest=False)
for x in (-16.0, 0, 16.0): h = S_(21, 24); turnp(b, T(x, 33.9, 0), [(2.1, .5, 'ashlar'), (2.0, 3, 'cable'), (1.8, 3.4, 'bond'), (1.6, h - 1.6, 'ashlar'), (1.9, h - 1.2, 'inlay'), (1.9, h - .4, 'cope'), (2.1, h - .2, 'ashlar'), (2.1, h + .2, None)], 0, 360, 12); cone(x, 33.9, h + .2, 2.1, S_(3.4, 5.4), 8, S_('ark_ashlar', 'ark_dome'))
