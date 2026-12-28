# The pieces of a yard of joined stockpiles: the galleries, the towers of the corners and the gate of stockpile.py. Every side runs the whole length
# of a plot and stands 25 units further out, so that the game can tell them apart and lay them round a yard of any size (src/yard-model.js).
YARD = True; exec(compile(open(os.path.join(HERE_, 'stockpile.py')).read(), 'stockpile.py', 'exec'), globals()); CUTS_.clear()
