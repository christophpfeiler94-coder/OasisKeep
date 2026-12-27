# The Sultan Han at Aksaray: the Seljuk caravanserai with its portal like a carved carpet and pointed stone roofs over the kiosk mosque and the hall.
strike(-6.4, 6.4, -17, -4.6, 18.2, 26); strike(-9, 9, 11, 28, 21.6, 32)
def tomb(x, y, z, r, h, c, n, mat):
    """A kumbet: a many-sided drum of lit windows under a pointed roof."""
    t = drum(x, y, z, r, h, n, S_('inlay', 'stars')); return cone(x, y, t, r * 1.14, c, n, mat)
tomb(0, -10.8, 17.6, 4.6, S_(4.6, 7.0), S_(7, 11), 8, S_('ark_ashlar', 'ark_dome'))
tomb(0, 19.4, 21, S_(7.4, 8.2), S_(6.4, 10.5), S_(11, 17), 12, S_('ark_ashlar', 'ark_dome'))
pishtaq(T(0, -35.8, .5), S_(20, 22), S_(33, 42), d=1.8, a=4.9, spring=S_(12.5, 15), posts=True, crest=TIER == 3); pishtaq(T(0, 6.8, .5), S_(18, 19), S_(29, 35), d=1.4, a=5.6, spring=S_(11, 13), posts=TIER == 3, crest=TIER == 3)
for s in (-1, 1):
    for y, h in ((-32.4, S_(24, 31)), (0, S_(21, 26)), (32.4, S_(26, 33))):
        x = s * 32.4; turnp(b, T(x, y, 0), [(3.4, .5, 'ashlar'), (3.2, 3, 'cable'), (3.0, 3.4, 'bond'), (2.8, h * .6, 'cable'), (2.9, h * .6 + .4, 'stars'), (2.9, h * .6 + 1.8, 'ashlar'), (2.8, h * .6 + 2, 'bond'), (2.7, h - 1.4, 'ashlar'), (3.2, h - .8, 'inlay'), (3.2, h, 'cope'), (3.4, h + .2, 'ashlar'), (3.4, h + .7, None)], 0, 360, 16); cone(x, y, h + .7, 3.5, S_(5.5, 9), 10, S_('ark_ashlar', 'ark_dome'))
    if TIER == 3: lantern_(b, s * 8.6, -34.4, 43.4, 1.2, 3.0, 6, 10, mat='gold')
for s in (-1, 1): arcade_(b, T(s * 20.4, -35.3, .5), 20, S_(13, 16), 4, .7, fill='ark_window', crest=TIER == 3)
