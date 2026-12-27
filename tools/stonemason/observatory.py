# The Observatory's walls come from ../observatory-shell.mjs, face by face, and are laid here in the keep's stone, with a floor of it on the
# roof. Its instruments and the banner stay the game's own (src/observatory.js). Round shafts rise between the bays, and a round tower ends
# the wall on either side of the sighting slot; on the third level those two carry lanterns, and so does the portal.
import json, subprocess
def band_(uv, p, row):
    """A band of the trims sheet on a face whose picture once ran along u."""
    n = len(p); e = lambda axis: max(((p[i] - p[(i + 1) % n]).length for i in range(n) if abs(uv[i][axis] - uv[(i + 1) % n][axis]) > .01), default=.1)
    v0, v1 = rowv(row); k = max(1, round(e(0) * NATURAL[row] / e(1) / 10 * CYCLES[row])) / CYCLES[row]; return [(u * k, v0 + (v1 - v0) * v) for u, v in uv]
def build():
    global DK, UP
    data = json.loads(subprocess.run(['node', os.path.join(MASON, 'survey.mjs')], check=True, capture_output=True, text=True).stdout); DK = data['deck']; UP = DK['height'] * 10
    rows = dict(frieze='stars', flowers='vine', braid='inlay', chain='braid'); same = dict(blocks='blocks', brick='blocks', limestone='limestone', wedge='limestone', graduations='limestone'); mbs = {k: part(k) for k in ('Walls', 'Portal', 'Sextant')}
    for f in data['faces']:
        mb = mbs[f['part']]; p = [V((x * 10, -z * 10, y * 10)) for x, y, z in f['points']]; t, uv = f['tile'], f['tex']
        if t in rows: mb.face(p, 'ark_trims', band_(uv, p, rows[t]))
        elif f['lamp'] < 0: mb.face(p, 'ark_lamp', uv)
        elif t == 'vine' and TIER == 2: mb.face(p, 'field', uv)
        elif t in ('gate', 'screen', 'shutter', 'sun', 'vine', 'field'): mb.face(p, t, uv)
        elif f['part'] == 'Sextant' and t == 'blocks':                     # the wall that carries the rail faces away from it
            c = sum(p, V((0, 0, 0))) / len(p) - V((8.27, 7.95, 0)); d = V((.347, -.938, 0)); q = V((.938, .347, 0)); q *= c.dot(q)
            want = q if q.length > 1 else d * c.dot(d); p = p if newell(p).dot(want) > 0 else p[::-1]; mb.face(p, 'blocks', frame(p))
        else: mb.face(p, same.get(t, t), frame(p))
def at(a, r): return DK['x'] * 10 + r * math.cos(RAD(a)), -DK['z'] * 10 - r * math.sin(RAD(a))
def after():
    # the floor: herringbone within two rings of tile, the medallion where the painted compass was
    b = part('Deck'); R = DK['radius'] * 10; A, B = DK['first'], DK['last']; n = 51; joint = V((5.08, -1.39, UP)); P = lambda i, r, z=0: V((*at(A + (B - A) * i / n, r), UP + z)); rim = [P(i, R) for i in range(n + 1)]
    for i in range(n): b.face_o([joint, rim[i], rim[i + 1]], 'ark_bond', (0, 0, 1), [(q.x, q.y) for q in (joint, rim[i], rim[i + 1])])
    for r0, r1, row in ((12.75, 14.35, 'stars'), (14.5, 15.3, 'inlay')):
        v0, v1 = rowv(row); k = round(RAD(B - A) * r1 * NATURAL[row] / (r1 - r0) / 10 * CYCLES[row]) / CYCLES[row] / n
        for i in range(n): b.face_o([P(i, r0, .02), P(i + 1, r0, .02), P(i + 1, r1, .02), P(i, r1, .02)], 'ark_trims', (0, 0, 1), [(k * i, v0), (k * (i + 1), v0), (k * (i + 1), v1), (k * i, v1)])
    disc(b, -6.7, 3.3, UP + .03, 4.1, 'compass', 36)
    b = part('Mason'); top = UP + 1.91
    for i in (3, 6, 9, 12, 15): tower_(b, *at(20 + 15 * i, 17.42), .5, 0, UP - .75, ((6.75, 'inlay', .5),), 12, .1, .8)
    for i in range(17):                                                    # low merlons, which leave the horizon free
        for q in (-1, 1):
            if (i % 3 == 0 and q < 0 or i % 3 == 2 and q > 0): continue
            a = 27.5 + 15 * i + q * 3.6; x, y = at(a, 17.75); merlon(b, T(x, y, 0) @ rotz(90 - a) @ T(0, 0, top), 1.35, 1.25, .5, False, 8)
    for a, r, z in ((21.5, 17.1, UP + 2.5), (347.2, 18.35, 18.9)):
        x, y = at(a, r); tower_(b, x, y, 1.15, 0, z, ((6.7, 'inlay', .7), (13.4, 'stars', .7)), 18, .2, 1.4)
        if TIER == 3: lantern_(b, x, y, z + .4, 1.15, 2.6, 8, 8)
        else: cupola(b, x, y, z + .75, 1.05, 8, 3, neck=[(1.15, z - .02, 'ashlar'), (1.4, z + .15, 'cable'), (1.4, z + .45, 'ashlar'), (1.05, z + .75, None)])
    if TIER == 3:
        for s in (-1, 1): c = at(80, 17.4); t_ = V((math.sin(RAD(80)), math.cos(RAD(80)), 0)); lantern_(b, c[0] + t_.x * s * 4.75, c[1] + t_.y * s * 4.75, 14.0, .62, 1.6, 6, 8)
