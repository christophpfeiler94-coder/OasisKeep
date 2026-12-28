"""The homes in the keep's stone: marble and travertine weather as in wash.py, wood, cloth and leaves as in ../civic/homes_wash.py. LEVEL= says
which home."""
import os, sys
import numpy as np
D = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [D, os.path.join(D, '..', 'civic')]
import wash as stone_, homes_wash
def wash(p, n, mat): return np.where(np.char.startswith(np.asarray(mat).astype(str), 'ark_')[:, None], stone_.wash(p, n, mat), homes_wash.wash(p, n, mat))
