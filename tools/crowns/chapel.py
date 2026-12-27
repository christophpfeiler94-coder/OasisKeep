# The Chapel: the churches of the Armenian road (Akhtamar, Ani, Haghpat). A tall many-sided drum under a pointed stone roof over four steep gables;
# the old belfry keeps its place and its bell.
strike(-6, 6.4, -1.6, 10, 12.3, 20); strike(-6, 3.6, -1.6, 1.3, 11.6, 15)
def gable(M, w, z, h, d, fill='ark_window'):
    """A steep gable of a church arm: wall, coping, a lit window; it runs back d deep under a stone roof."""
    a = w / 2; b.face_o([M @ V(p) for p in ((-a, 0, z), (a, 0, z), (0, 0, z + h))], 'ark_ashlar', dirv(M, (0, -1, 0)))
    for s in (-1, 1): b.face_o([M @ V(p) for p in ((s * (a + .35), -.35, z - .3), (0, -.35, z + h + .2), (0, d, z + h + .2), (s * (a + .35), d, z - .3))], S_('ark_ashlar', 'roofglaze'), dirv(M, (s * h, 0, a))); b.face_o([M @ V(p) for p in ((s * (a + .35), -.35, z - .3), (0, -.35, z + h + .2), (0, -.35, z + h - .4), (s * (a - .1), -.35, z - .3))], 'ark_ashlar', dirv(M, (0, -1, 0)))
    q = a * .3; pts = [(q, .3)] + arch_pts(q, h * .3, 4) + [(-q, .3)]; b.face_o([M @ V((x, -.05, z + c)) for x, c in pts], fill, dirv(M, (0, -1, 0)), pts); voussoirs(b, M @ T(0, 0, z), q, h * .3, .25, .2, 'ark_ashlar', 5, legs=h * .3 - .2)
X, Y, Z = .4, 4.2, 12.3
gable(T(-.8, -1.45, 0), 8.4, Z - .2, 4.6, 6.5); gable(T(.4, 9.5, 0) @ rotz(180), 9, Z - .2, 4.6, 6.5); gable(T(-5.6, 4.6, 0) @ rotz(-90), 8, Z - .2, 4.4, 6.5); gable(T(9.3, 5.2, 0) @ rotz(90), 7.2, Z - .2, 4.2, 9)
R = S_(3.7, 3.9); H_ = S_(6.0, 9.4); t = drum(X, Y, Z + 2.6, R, H_, S_(8, 12), S_('inlay', 'stars')); cone(X, Y, t, R * 1.12, S_(5.6, 8.2), S_(8, 12), S_('ark_ashlar', 'ark_dome'))
for i in range(S_(8, 12)): turnp(b, T(X, Y, 0) @ rotz((i + .5) * 360 / S_(8, 12)) @ T(0, -R - .1, 0), [(.3, Z + 3.1, 'ashlar'), (.2, Z + 3.4, 'ashlar'), (.2, t - 1.8, 'ashlar'), (.34, t - 1.4, None)], 0, 360, 6)
# walls: blind arches of Ani at the back and the sides
arcade_(b, T(1.6, 9.65, .9) @ rotz(180), 14.6, 10.6, 5, .5, fill=S_('ark_bond', 'ark_window'), crest=False); arcade_(b, T(9.65, 4.6, .9) @ rotz(90), 9.6, 10.0, 3, .5, fill='ark_window', crest=False)
for x, y in ((9.3, 9.3), (-5.5, 9.3)): turnp(b, T(x, y, 0), [(1.0, .5, 'ashlar'), (1.0, 2, 'cable'), (.8, 2.3, 'bond'), (.75, S_(13, 16), 'ashlar'), (1.05, S_(13.4, 16.4), 'inlay'), (1.05, S_(14.2, 17.2), 'ashlar'), (1.2, S_(14.4, 17.4), None)], 0, 360, 10); cone(x, y, S_(14.4, 17.4), 1.2, S_(2.6, 3.6), 8, S_('ark_ashlar', 'ark_dome'))
if TIER == 3:
    pishtaq(T(-.9, -2.5, .9), 7.2, 13.4, d=1.0, a=2.5, spring=6.0, posts=True, crest=False)
    for s in (-1, 1): solid(b, 6.15 + s * 2.75 - .55, 6.15 + s * 2.75 + .55, -.9, 1.5, [(.1, 11.2, 'ashlar'), (0, 11.8, 'bond'), (0, 17.6, 'inlay'), (0, 18.2, 'cope'), (.2, 18.5, 'ashlar'), (.2, 18.8, None)])
    lid(3.0, 9.3, -.9, 1.5, 18.8); crowned_wall(3.2, 9.1, -1.0, 1.6, 18.8, 20.4, 'inlay', False); cone(6.15, .3, 20.4, 2.2, 5.0, 8, 'ark_dome')
else: cone(6.15, .3, 18.5, 1.5, 3.2, 8, 'ark_ashlar')
