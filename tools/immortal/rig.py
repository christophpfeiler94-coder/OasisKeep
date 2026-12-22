"""The halberdier's skeleton (Mixamo names) and his bare parts, posed in numpy.

Reads a plain GLB (tools/immortal/source.mjs writes it). Everything comes out in the
unit's own space: metres-like units with the man 1.0 tall, +Y up, facing +Z, feet at 0.
"""
import json, struct, numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def quat_mat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                     [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def norm(v): return np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
def rot_between(a, b):
    a, b = norm(a), norm(b); v = np.cross(a, b); c = a @ b
    if c < -.99999: v = np.cross(a, [1, 0, 0] if abs(a[0]) < .9 else [0, 1, 0]); return axis_mat(v, np.pi)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def axis_mat(ax, a):
    ax = norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

class Rig:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = s.g = json.loads(b[20:20+n]); s.bin = b[28+n:]
        s.names = [x.get('name', '').replace('mixamorig:', '').replace('mixamorig', '') for x in g['nodes']]; s.id = {k: i for i, k in enumerate(s.names)}
        s.parent = [-1] * len(g['nodes'])
        for i, x in enumerate(g['nodes']):
            for c in x.get('children', []): s.parent[c] = i
        s.order = []; todo = [i for i, p in enumerate(s.parent) if p < 0]
        while todo: i = todo.pop(0); s.order.append(i); todo += g['nodes'][i].get('children', [])
        s.T0 = np.array([x.get('translation', [0, 0, 0]) for x in g['nodes']], float); s.S0 = np.array([x.get('scale', [1, 1, 1]) for x in g['nodes']], float)
        s.Q0 = np.array([x.get('rotation', [0, 0, 0, 1]) for x in g['nodes']], float)
        mn = next(i for i, x in enumerate(g['nodes']) if 'mesh' in x and 'skin' in x); s.meshnode = mn
        sk = g['skins'][g['nodes'][mn]['skin']]; s.joints = sk['joints']; s.ibm = s.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        p = g['meshes'][g['nodes'][mn]['mesh']]['primitives'][0]; A = p['attributes']
        s.P, s.UV = s.acc(A['POSITION']).astype(float), s.acc(A['TEXCOORD_0']).astype(float)
        s.J, W = s.acc(A['JOINTS_0']).astype(int), s.acc(A['WEIGHTS_0']).astype(float); s.W = W / W.sum(1, keepdims=True); s.F = s.acc(p['indices']).reshape(-1, 3).astype(int)
        s.anim = {a['name']: a for a in g['animations']}
        s.k, s.o = 1., np.zeros(3); s.rest()
        V = s.skin(); s.k = 1 / (V[:, 1].max() - V[:, 1].min()); s.o = -np.array([(V[:, 0].max()+V[:, 0].min())/2, V[:, 1].min(), (V[:, 2].max()+V[:, 2].min())/2]) * s.k
        s.names_j = [s.names[j] for j in s.joints]
    def acc(s, i):
        a = s.g['accessors'][i]; v = s.g['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        st = v.get('byteStride', 0) or c * np.dtype(t).itemsize
        r = np.ndarray((a['count'], c), t, s.bin, o, (st, np.dtype(t).itemsize)).copy()
        return r.astype(float) / np.iinfo(t).max if a.get('normalized') else r
    def rest(s): s.R = np.array([quat_mat(q) for q in s.Q0]); s.T = s.T0.copy(); s.update()
    def play(s, name, t):  # sample a clip, hips kept in place
        s.rest(); a = s.anim[name]
        for c in a['channels']:
            sm = a['samplers'][c['sampler']]; tt = s.acc(sm['input'])[:, 0]; v = s.acc(sm['output']); i = min(len(tt)-2, max(0, np.searchsorted(tt, t) - 1)); f = np.clip((t-tt[i])/(tt[i+1]-tt[i]), 0, 1)
            n, p = c['target']['node'], c['target']['path']; x, y = v[i], v[i+1]
            if p == 'rotation':
                if x @ y < 0: y = -y
                q = x*(1-f)+y*f; s.R[n] = quat_mat(q/np.linalg.norm(q))
            elif p == 'translation': s.T[n] = x*(1-f)+y*f
        h = s.id['Hips']; s.T[h][[0, 2]] = s.T0[h][[0, 2]]; s.update()
    def update(s):
        s.M = np.zeros((len(s.names), 4, 4))
        for i in s.order:
            m = np.eye(4); m[:3, :3] = s.R[i] * s.S0[i]; m[:3, 3] = s.T[i]; s.M[i] = m if s.parent[i] < 0 else s.M[s.parent[i]] @ m
    def at(s, n): return s.M[s.id[n]][:3, 3] * s.k + s.o
    def rot(s, n): m = s.M[s.id[n]][:3, :3]; return m / np.linalg.norm(m, axis=0)
    def turn(s, n, R):  # rotate a bone about its joint, R in world space
        i = s.id[n]; p = s.M[s.parent[i]][:3, :3]; p = p / np.linalg.norm(p, axis=0); s.R[i] = p.T @ R @ p @ s.R[i]; s.update()
    def aim(s, n, child, d): s.turn(n, rot_between(s.at(child) - s.at(n), d))
    def reach(s, side, target, pole):  # two-bone IK
        S = s.at(side+'Arm'); a = np.linalg.norm(s.at(side+'ForeArm')-S); b = np.linalg.norm(s.at(side+'Hand')-s.at(side+'ForeArm')); to = np.asarray(target)-S
        D = np.clip(np.linalg.norm(to), abs(a-b)+1e-4, a+b-1e-4); u = norm(to); ca = (a*a+D*D-b*b)/(2*a*D); sa = np.sqrt(max(0, 1-ca*ca)); p = np.asarray(pole, float); p = norm(p-u*(p@u))
        s.aim(side+'Arm', side+'ForeArm', u*ca+p*sa); s.aim(side+'ForeArm', side+'Hand', S+u*D-s.at(side+'ForeArm')); return np.linalg.norm(to)-(a+b)
    def skin(s, ids=None):
        M = np.einsum('nij,njk->nik', s.M[s.joints], s.ibm); P = s.P if ids is None else s.P[ids]; J = s.J if ids is None else s.J[ids]; W = s.W if ids is None else s.W[ids]
        A = np.einsum('vk,vkij->vij', W, M[J]); return (np.einsum('vij,vj->vi', A[:, :3, :3], P) + A[:, :3, 3]) * s.k + s.o
