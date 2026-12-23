// Measurements of the goods wagon, shared by its model (tools/wagon.mjs) and the renderer. +X is the way it rolls, the
// origin lies on the ground under the axle, one unit is one tile before the figures' scale.
import { wagonGrip } from './porter.js';
const MAN=.6;                                                // the peasant's height (render-assets.js UNIT_SPECS)
export const wagonWheel=.165;                                // radius
export const wagonTrack=.196;                                // from the middle to each wheel
export const wagonBar=[-.36,wagonGrip.height*MAN];           // the push bar
export const wagonAhead=wagonGrip.forward*MAN+.015-wagonBar[0]; // the axle, ahead of the man at the bar
export const wagonFloor=.205;                                // top of the boards the goods stand on
export const wagonBed={back:-.215,front:.235,half:.142};
// where the loads stand on it, one after the other: x, z, turn, size, height. Blocks and bundles are stacked, the rest stands
// side by side.
const stacked=[[.125,.004,.12,.78],[-.105,-.012,-.22,.78],[.012,.01,1.5,.72,.085]],beside=[[.14,-.05,.2,.68],[.015,.056,-.4,.68],[-.115,-.05,.9,.68]];
const STACK=new Set(['stone','wood','wheat','iron']);
export const wagonLoads=res=>STACK.has(res)?stacked:beside;
