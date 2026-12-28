// Imported before anything of the game, this turns the Ramlak and spice on for one test file, whatever src/config.js says.
import { DECLINED } from '../src/config.js';

DECLINED.units = DECLINED.units.filter((id) => id !== 'sandworm');
DECLINED.goods = DECLINED.goods.filter((id) => id !== 'spice');
