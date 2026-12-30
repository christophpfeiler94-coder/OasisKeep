import { Color } from 'three';
import { select, float, vec3 } from 'three/tsl';
import { civicNames } from './civic-names.js';
import { civicLayerAt } from './civic-materials.js';

// The gold of the instruments on the Observatory's roof (tools/instrument-kit.mjs, `gold`): the same colour, metal and roughness, for the
// finials, domes and fittings of the buildings named here. All others keep the painted gold and brass of the shared layers, which are paler.
const GILDED=new Set(['cathedral']);
export const GOLD={hex:0xf1bd62,metal:.81,rough:.285};
// A building's crowns (crowns.js) are gilded with it.
export const gildedType=type=>GILDED.has(String(type).replace(/^crown-(\w+?)[23]$/,'$1'));
const {r,g,b}=new Color(GOLD.hex),colour=vec3(r,g,b),gold=civicNames.indexOf('gold'),brass=civicNames.indexOf('brass');
const here=select(civicLayerAt.equal(gold).or(civicLayerAt.equal(brass)),float(1),float(0));
// null for a building that keeps its own gold, else { on: 1 where it is gilded, rgb, metal, rough }
export const gilding=type=>gildedType(type)?{on:here,rgb:colour,metal:float(GOLD.metal),rough:float(GOLD.rough)}:null;
