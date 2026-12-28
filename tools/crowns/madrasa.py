# The Madrasa: the Registan of Samarkand. A royal gate closes the court, a second screen towers over the first; at the last level golden melon domes, taller
# minarets with galleries and a lit arcade along every roof.
for s in (-1, 1): strike(s * 26 - 9.5, s * 26 + 9.5, 17, 37, S_(29.6, 29.0), 60)
strike(-12, 12, 14, 38, 44.0, 70)
M_ = [(x, y) for x in (-35.7, 35.7) for y in (-35.7, 35.7)]
for x, y in M_: strike(x - 4, x + 4, y - 4, y + 4, S_(44, 28.5), 70)
greatdome(b, 0, 26, 42.6, 11.2, S_(5.0, 8.0), 32, S_('ark_ashlar', 'gold'), 16)
for s in (-1, 1): crowned_wall(s * 26 - 8.6, s * 26 + 8.6, 18.0, 36, 27.4, 29.8, 'inlay', False); greatdome(b, s * 26, 27, 29.8, 8.2, S_(3.6, 6.0), 24, S_('ark_ashlar', 'dome_plain'), 12)
for x, y in M_:
    if TIER == 2: lantern_(b, x, y, 44.4, 2.3, 5.0, 8, 12, mat='ark_ashlar')
    else: solid(b, x - 3.3, x + 3.3, y - 3.3, y + 3.3, [(.15, 28.2, 'ashlar'), (.15, 28.9, 'cable'), (0, 29.2, 'ashlar'), (0, 31.4, 'inlay'), (.1, 32.2, 'cope'), (.3, 32.4, 'ashlar'), (.3, 32.9, 'ashlar'), (-1.6, 33.0, None)]); minaret(b, x, y, 32.8, 40, 2.05, 16, ('stars', 'inlay'))
for s in (-1, 1): arcade_(b, T(s * 37.2, -5, 28.4) @ rotz(90 * s), 52, S_(4.4, 6.4), S_(13, 13), .8, crest=TIER == 3, fill=None)
# the gate of the court, open, on low wings
pishtaq(T(0, -38.6, .6), S_(24, 27), S_(29, 37), d=2.4, a=7.6, spring=S_(12, 15), posts=True, crest=True)
for s in (-1, 1): arcade_(b, T(s * S_(18, 18.9), -37.6, .6), S_(11.4, 10.2), S_(10, 12.5), 3, 1.0, crest=True)
