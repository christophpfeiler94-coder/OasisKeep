"""The archer, spearman and slave of the game: python3 tools/foot/build.py <unit> <unpacked dir> <out dir> (see make.sh)

Writes <unit>.glb with every pose for tools/immortal/pack.mjs and <unit>-hands.json for hands.mjs. The slave's file also holds
him running with a torch, as frames named torch_<frame>.
"""
import sys, os, io, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(1, os.path.join(HERE, '..', 'immortal'))
import numpy as np
from PIL import Image
from rig_foot import *
from poses import POSES
import importlib.util
_s = importlib.util.spec_from_file_location('immortal', os.path.join(HERE, '..', 'immortal', 'build.py')); IM = importlib.util.module_from_spec(_s); _s.loader.exec_module(IM)
Image.MAX_IMAGE_PIXELS = None
SIZE = 2048
CENTRE = {'archer': dict(x=-.040, z=-.02, hip=.47), 'spearman': dict(x=0, z=0, hip=.47), 'slave': dict(x=0, z=0, hip=.47), 'torch': dict(x=0, z=-.01, hip=.47),
          'swordsman': dict(x=0, z=-.02, hip=.49), 'halberdier': dict(x=0, z=-.04, hip=.49), 'engineer': dict(x=0, z=-.008, hip=.49), 'hakim': dict(x=.01, z=0, hip=.49)}   # hips of the former models at rest
T = json.load(open(os.path.join(HERE, 'tracks.json')))
LANDING = {'slave': {'Rwalk2': .045, 'Lwalk6': .045}}   # the foot about to land is still in the air, or its heel seems to slide (tests/gait.test.mjs)
def frames(form, body, names=None):
    t = T[form]
    t['lift'] = LANDING.get(form, {})
    t['old'] = {**CENTRE[form], 'feet': {S: t['pts'][S+'Foot'] for S in 'LR'}}; tr = Tracks(t); out = {}
    for n in names or t['names']:
        o = dict(t.get('hands', {}).get(n, {}))
        if o: o['Lz'], o['Rz'] = (o[S][2]-t['hands']['idle'][S][2] for S in 'LR')
        if form == 'torch': o['tip'] = t['tip'][n]
        out[n] = Frame(body, tr, n); POSES[form](out[n], n, o, tr)
    return out
def record(form, f):
    r = f.record()
    if hasattr(f, 'tool'): r['T'] = f.tool.tolist()       # what he holds: grip, the way it points, its side
    if form == 'spearman': R, _ = f.B['Chest']; r['B'] = np.r_[f.at('Chest', np.array([0, .625, -.088])), R @ -Z, R @ X].tolist()   # the shield on his back
    if form == 'swordsman': r['B'] = f.back.tolist()      # the shield on his forearm
    if hasattr(f, 'bar'): r['G'] = np.r_[tuple(f.bar[S]-[0, f.floor, 0] for S in 'RL' if S in f.bar)].tolist()   # what the engineer's fists are closed on: a push bar or a crank
    return {k: [round(float(q), 4 if k == 'G' else 3) for q in v] for k, v in r.items()}
def main(kind, src, out):
    b = Body(kind, src); hands, names, Vs = {}, [], []
    for form in ('slave', 'torch') if kind == 'slave' else (kind,):
        fr = frames(form, b); hands['slave@torch' if form == 'torch' else form] = {n: record(form, f) for n, f in fr.items()}
        for n, f in fr.items(): names.append(('torch_' if form == 'torch' else '')+n); Vs.append(f.pose())
        far = {n: {S: round(g*1000) for S, g in f.gap.items() if g > .002} for n, f in fr.items()}; print(form, 'hands short of the grip (thousandths of his height):', {n: g for n, g in far.items() if g} or 'none')
    im = Image.open(f'{src}/{kind}-color.jpg').convert('RGB').resize((SIZE, SIZE), Image.LANCZOS); png = io.BytesIO(); im.save(png, 'PNG')
    IM.write(f'{out}/{kind}.glb', names, Vs, [IM.normals(V, b.F, b.part, b.V) for V in Vs], b.F, b.UV, np.zeros(len(b.V)), png.getvalue()); json.dump(hands, open(f'{out}/{kind}-hands.json', 'w')); print(kind, len(b.V), 'vertices', len(b.F), 'triangles', len(names), 'frames')
if __name__ == '__main__': main(*sys.argv[1:])
