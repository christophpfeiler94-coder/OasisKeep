"""Bedded, jointed rock as a mesh: beds of unequal thickness lie on a slope, joints break each bed into blocks, the weather rounds their
edges and eats the soft beds back under the hard ones. Worked out as a solid on a grid, so blocks lean on each other without gaps and
anything may be dug out of it, then thinned until only the corners the shape needs are left. Used by ironmine.py.
    rock = Bedrock(beds, dip, height, bounds); rock.dig(fn); faces = rock.mesh(12000)
beds: [(thickness, recess, block length, block depth, name), ...] from the foot up; dip: (rise along x, rise along y) of the beds;
height(x, y): how high the hill stands, given numpy arrays; dig(fn): fn(X, Y, Z) is negative where the rock is taken away.
mesh(n) gives [(three corners, name of the bed, number of the block, the surface's direction, the direction at each corner), ...]; the
last are read from the solid itself, so light runs over the thinned mesh as it would over the full one."""
import bpy, bmesh
import numpy as np
from scipy import ndimage as ndi
from mathutils import Vector

def smax(a, b, k):
    h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)

class Bedrock:
    def __init__(s, beds, dip, height, bounds, step=.13, turn=18.0, seed=1, wear=1.0, base=-.6):
        s.rng = np.random.default_rng(seed); s.h, s.dip, s.beds = step, dip, beds; x0, x1, y0, y1, z1 = bounds
        s.o = np.array((x0 - .4, y0 - .4, base)); s.x, s.y, s.z = (np.arange(a, b, step, np.float32) for a, b in ((x0 - .4, x1 + .4), (y0 - .4, y1 + .4), (base, z1 + .5)))
        s.X, s.Y = np.meshgrid(s.x, s.y, indexing='ij'); shape = (len(s.x), len(s.y), len(s.z)); s.tilt = s.X * dip[0] + s.Y * dip[1]
        s.vol = np.full(shape, 1.0, np.float32); s.bump = .11 * wear * s.noise(shape, 1.5) + .075 * wear * s.noise(shape, .55); s.grid = []
        t = np.radians(turn); c, d = np.cos(t), np.sin(t); w = base - 1.5; edge = [x0, x1, y0, y1]; count = 0; L = []
        warp = [.22 * s.noise(shape[:2], 1.8), .22 * s.noise(shape[:2], 1.8)]
        for k, (thick, recess, l, m, name) in enumerate(beds):
            q = s.rng.uniform(-.5, .5, 2); a = t + s.rng.normal(0, .10); c, d = np.cos(a), np.sin(a); n = int(34 / min(l, m)) + 3; I, J = np.meshgrid(np.arange(-n, n), np.arange(-n, n), indexing='ij'); I, J = I.ravel(), J.ravel()
            u = (I + q[0] + s.rng.uniform(-.5, .5, 4 * n)[J + n] + s.rng.uniform(-.30, .30, I.shape)) * l; v = (J + q[1] + s.rng.uniform(-.13, .13, I.shape)) * m; px, py = u * c - v * d, u * d + v * c
            keep = (px > x0 - 1) & (px < x1 + 1) & (py > y0 - 1) & (py < y1 + 1); px, py = px[keep], py[keep]; N = len(px); P = np.stack([px, py], 1).astype(np.float32)
            G = np.stack([s.X + warp[0], s.Y + warp[1]], -1).reshape(-1, 2); d2 = ((G[:, None] - P[None]) ** 2).sum(-1); own = d2.argmin(1); near = d2[np.arange(len(G)), own]
            gap = np.sqrt(((P[:, None] - P[None]) ** 2).sum(-1)); gap[np.arange(N), np.arange(N)] = 1e9; e = (d2 - near[:, None]) / (2 * gap[own]); e[np.arange(len(G)), own] = 1e9; e = e.min(1).reshape(s.X.shape); own = own.reshape(s.X.shape)
            wt = w + thick; zc = wt - thick * .5 - (px * dip[0] + py * dip[1])
            inside = (px > x0 + .30 * l) & (px < x1 - .30 * l) & (py > y0 + .30 * m) & (py < y1 - .30 * m); there = (height(px, py) + s.rng.normal(0, .22, N) > zc) & inside
            cut = [(s.rng.uniform(0, 6.283, N), s.rng.uniform(-.1, 1.1, N), s.rng.uniform(.84, 1.2, N)) for _ in range(6)]; L.append((w, wt, thick, recess, l, m, c, d, px, py, zc, there, inside, own, e, cut, s.rng.random((3, N)), s.rng.normal(0, 1, (3, N)))); s.grid.append((w, wt, name, own.astype(np.int32), count)); count += N; w = wt
        over = np.zeros(s.X.shape, bool); on_ = [None] * len(L)
        for k in reversed(range(len(L))):                             # what carries a block above it stands, however low the hill is there
            own, there = L[k][13], L[k][11]; n = np.bincount(own.ravel(), minlength=len(there)); there |= (np.bincount(own.ravel(), over.ravel(), len(there)) > .42 * n) & L[k][12]; there |= (np.bincount(own.ravel(), ndi.binary_fill_holes(there[own]).ravel(), len(there)) > .5 * n) & L[k][12]; on_[k] = there[own]; over = over | on_[k]
        for k, (w, wt, thick, recess, l, m, c, d, px, py, zc, there, inside, own, e, cut, rnd, nrm) in enumerate(L):
            on = on_[k]
            if not on.any(): continue
            sd = lambda a: ndi.gaussian_filter(((ndi.distance_transform_edt(a) - ndi.distance_transform_edt(~a)) * step).astype(np.float32), 1.0)
            out = sd(on); e = ndi.gaussian_filter(e.astype(np.float32), .8); deep = np.minimum(out, sd(on_[k + 1]) if k + 1 < len(L) and on_[k + 1].any() else -9)
            side = np.maximum(np.where(on & (deep < .7), .035 + .05 * rnd[0][own] - e, -out), recess + .10 * rnd[1][own] - out)
            tx, ty = nrm[:2] * .035; lift = nrm[2] * .05 * min(1, thick); top = wt + lift[own] + tx[own] * (s.X - px[own]) + ty[own] * (s.Y - py[own]) - s.tilt; bot = w - .10 - s.tilt
            side = np.maximum(side, np.maximum(np.maximum(edge[0] - s.X, s.X - edge[1]), np.maximum(edge[2] - s.Y, s.Y - edge[3])) + .12 * warp[0])
            i0, i1 = np.searchsorted(s.z, (float(bot.min()) - .4, float(top.max()) + .4)); Z = s.z[i0:i1][None, None]
            b = smax(np.maximum(Z - top[..., None], bot[..., None] - Z), side[..., None], .19 * min(1, thick))
            for th, el, far in cut:                                   # corners broken off
                nx, ny, nz_ = np.cos(th) * np.cos(el), np.sin(th) * np.cos(el), np.sin(el); r = (np.abs(nx * c + ny * d) * l * .5 + np.abs(ny * c - nx * d) * m * .5 + np.abs(nz_) * thick * .5) * far
                b = smax(b, np.where(deep < .4, nx[own] * (s.X - px[own]) + ny[own] * (s.Y - py[own]) - r[own], -9)[..., None] + nz_[own][..., None] * (Z - zc[own][..., None]), .07 * min(1, thick))
            s.vol[..., i0:i1] = np.minimum(s.vol[..., i0:i1], b)
        s.foot(3.7); s.vol += s.bump
    def foot(s, reach):
        """What hangs less than `reach` over the ground is carried down to it, so that the hill grows out of the land."""
        k = int(np.searchsorted(s.z, 0)); solid = s.vol[..., k:] < 0; low = solid.argmax(-1) * s.h; under = solid.any(-1) & (low < reach); sd = (ndi.distance_transform_edt(under) - ndi.distance_transform_edt(~under)) * s.h
        s.vol = np.minimum(s.vol, np.maximum(.25 - ndi.gaussian_filter(sd.astype(np.float32), 1.5)[..., None], s.z[None, None] - low[..., None] - .3)).astype(np.float32)
    def noise(s, shape, size):
        """Soft noise, about -1..1, with features `size` units wide."""
        k = [max(4, int(n * s.h / size) + 4) for n in shape]; a = s.rng.normal(0, .8, k).astype(np.float32); return ndi.map_coordinates(a, np.meshgrid(*[np.linspace(1, m - 2.01, n, dtype=np.float32) for m, n in zip(k, shape)], indexing='ij'), order=3, mode='nearest').astype(np.float32)
    def dig(s, fn, rough=.10):
        d = fn(s.X[..., None], s.Y[..., None], s.z[None, None]); s.vol = smax(s.vol, -(d + rough * s.bump / .11 * .5), .12).astype(np.float32)
    def fill(s, fn): s.vol = -smax(-s.vol, -fn(s.X[..., None], s.Y[..., None], s.z[None, None]), .12).astype(np.float32)
    def bed(s, p):
        """The bed and the block a point lies in."""
        w = p[2] + p[0] * s.dip[0] + p[1] * s.dip[1]; i, j = (int(np.clip(round((p[k] - s.o[k]) / s.h), 0, n - 1)) for k, n in ((0, len(s.x)), (1, len(s.y))))
        for a, b, name, own, first in s.grid:
            if w < b: return name, first + int(own[i, j])
        return name, first + int(own[i, j])
    def solid(s, p):
        """Whether the point lies in the rock."""
        return float(ndi.map_coordinates(s.vol, ((np.array(p) - s.o) / s.h)[:, None], order=1, mode='nearest')[0]) < 0
    def floor(s, x, y, z=99.0):
        """The highest rock at (x, y) below z."""
        i, j = (int(np.clip(round((v - s.o[k]) / s.h), 0, n - 1)) for k, v, n in ((0, x, len(s.x)), (1, y, len(s.y)))); c = s.vol[i, j]; k = min(len(s.z) - 1, int((z - s.o[2]) / s.h))
        while k > 0 and c[k] > 0: k -= 1
        if c[k] > 0: return 0.0
        return float(s.z[k] + (s.h * c[k] / (c[k] - c[k + 1]) if k + 1 < len(c) and c[k + 1] > 0 else 0))
    def mesh(s, n, low=-.12, smooth=2, clean=()):
        from skimage.measure import marching_cubes
        V_, F, _, _ = marching_cubes(np.pad(s.vol, 1, constant_values=1.0), 0.0); V_ = (V_ - 1) * s.h + s.o; me = bpy.data.meshes.new('rock'); me.from_pydata(V_.tolist(), [], F[:, ::-1].tolist())
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(v.co.z for v in f.verts) < low - .15], context='FACES')
        seen_ = set(); isles = []                                             # crumbs left hanging by the digging
        for f in bm.faces:
            if f in seen_: continue
            todo, isle = [f], []; seen_.add(f)
            while todo:
                g = todo.pop(); isle.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h not in seen_: seen_.add(h); todo.append(h)
            isles.append(isle)
        bmesh.ops.delete(bm, geom=[f for i in isles if len(i) < 600 for f in i], context='FACES'); bm.to_mesh(me); full = len(bm.faces); bm.free()
        o = bpy.data.objects.new('rock', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / full); m.use_collapse_triangulate = True
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); bm = bmesh.new(); bm.from_mesh(e)
        for k, (a, b_, name, own, first) in enumerate(s.grid):                # where a bed named in `clean` meets the rock the contact is a clean line, not the teeth of the mesh
            if name not in clean: continue
            a += .24; s.grid[k] = (a, b_, name, own, first); s.grid[k - 1] = (s.grid[k - 1][0], a, *s.grid[k - 1][2:])     # and lies clear of the uneven tops below it
            [bmesh.ops.triangulate(bm, faces=[f for f in bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, w), plane_no=(s.dip[0], s.dip[1], 1), dist=.02)['geom'] if isinstance(f, bmesh.types.BMFace) and len(f.verts) > 3]) for w in (a, b_)]
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); bm.faces.ensure_lookup_table()
        area = [f.calc_area() for f in bm.faces]; N = [f.normal.copy() for f in bm.faces]; near = [[h.index for ed in f.edges for h in ed.link_faces if h is not f and h.normal.dot(f.normal) > .75] for f in bm.faces]; N1 = N
        for _ in range(smooth): N1 = [(N1[i] * area[i] + sum((N1[j] * min(area[j], 3 * area[i] + .02) for j in near[i]), Vector((0, 0, 0)))).normalized() for i in range(len(N))]
        soft = ndi.gaussian_filter(s.vol, .9); P = np.array([v.co for v in bm.verts]); q = ((P - s.o) / s.h).T; bm.verts.index_update()
        slope = np.stack([ndi.map_coordinates(ndi.sobel(soft, k), q, order=1, mode='nearest') for k in range(3)], 1); slope /= np.maximum(np.linalg.norm(slope, axis=1), 1e-9)[:, None]
        mean = np.array([v.normal for v in bm.verts]); lean = (slope * mean).sum(1) > .35; slope = np.where(lean[:, None], slope + .5 * mean, mean); slope /= np.linalg.norm(slope, axis=1)[:, None]; out = []
        for f in bm.faces:
            c = f.calc_center_median() - f.normal * .04; name, b = s.bed(c); out.append(([v.co.copy() for v in f.verts], name, b, N1[f.index], slope[[v.index for v in f.verts]].tolist()))
        bm.free(); o.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); print('rock', full, '->', len(out)); return out
