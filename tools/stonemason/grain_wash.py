"""The mill, the bakery and the wheat farm in the keep's stone: marble and travertine weather as in wash.py, wood, clay, cloth and soot as in
../civic/grain_wash.py. The farm's glaze is green where the town's is turquoise. SITE= and LEVEL= say which."""
import importlib.util, os, sys
import numpy as np
D = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [D, os.path.join(D, '..', 'civic')]
import wash as stone_
_s = importlib.util.spec_from_file_location('civic_grain', os.path.join(D, '..', 'civic', 'grain_wash.py')); civic = importlib.util.module_from_spec(_s); _s.loader.exec_module(civic)
def wash(p, n, mat):
    mat = np.asarray(mat).astype(str); own = np.char.startswith(mat, 'ark_')[:, None]; c = civic.wash(p, n, mat); out = np.where(own, stone_.wash(p, n, mat) * (np.minimum(1, c / .9) if civic.SITE == 'bakery' else 1), c)
    if civic.SITE == 'wheatfarm': out[mat == 'roofglaze'] *= (1.55, .53, .47); out[mat == 'ark_dome'] *= (1.05, .78, .42)
    return np.clip(out, .04, 1.25).astype(np.float32)
