// Which buildings one can walk into, where their doors are and how large the room behind is. Everything in the building's own frame:
// tiles from the middle of the plot, y up, the front looks along +z (face: quarter turns from there). Measured on the models themselves.
//   door   x, z of the middle of its outer face, half its width, sill and lintel, arch: round-headed, leaf: z of the boards that swing
//          (null: an open passage), pair: two leaves, fresh: the boards are new ones, because the modelled ones sit deep in the wall
//   room   x0, x1, z0, z1; h: how high the ceiling is above the floor; kind: how it is furnished (interior-rooms.js)
//   court  how far before its plot the model itself is walked on, at every height (a citadel with open stairs and courts)
//   up     what lies above: floors { y, rects, holes, rails, h }, stairs, ladders, the hatch in the roof and how high the roof is to walk on (storeys.js)
import { outward } from './house-walk.js';
import { ladder, stair } from './storeys.js';

const door=(x,z,half,y0,y1,leaf,more={})=>({x,z,half,y0,y1,leaf,face:0,...more}),arch={arch:true};
const plan=(name,kind,doors,room,h)=>({name,kind,doors:[].concat(doors),room,h});
/** A house with more than one floor. floors: { y, h, rects, rails: the open edges [x0,z0,x1,z1] }; every stair and ladder makes its hole in the floor it leads to. */
const high=(p,{floors,stairs=[],ladders=[],deck=null,disc=null,gallery=false})=>{
  const roof=ladders.find(l=>l.y1===deck)||null,all=floors.map(f=>({rails:[],...f,holes:[...stairs.filter(q=>q.y1===f.y).map(q=>q.hole),...ladders.filter(q=>q.y1===f.y).map(q=>q.hole)]}));
  if(roof){const [ox,oz]=outward(roof.way),m=roof.lean||0;roof.hatch=[roof.x+ox*m-roof.half,roof.x+ox*m+roof.half,roof.z+oz*m-roof.half,roof.z+oz*m+roof.half];}
  return {...p,up:{floors:all,stairs,ladders,deck,disc,gallery,hatch:roof&&{x:(roof.hatch[0]+roof.hatch[1])/2,z:(roof.hatch[2]+roof.hatch[3])/2,half:roof.half,y:deck}}};
};
const armoury=plan('the armoury','armoury',door(0,.39,.185,.09,.77,.135,{...arch,pair:true}),[-.80,.80,-.86,.04],1.12);
const barracks=plan('the barracks','barracks',door(0,-.065,.165,.1,.72,-.11,{...arch,pair:true}),[-1.24,1.24,-1.30,-.20],1.02);
const university=high(plan('the university','library',door(0,.12,.175,.13,.79,.07,{...arch,pair:true}),[-1.50,1.60,-1.62,-.04],1.85),{gallery:true,deck:2.112,
  floors:[{y:.93,rects:[[-1.50,-.95,-1.62,-.04],[1.05,1.60,-1.62,-.04],[-.95,1.05,-1.62,-1.08],[-.95,1.05,-.56,-.04]],rails:[[-.95,-1.08,-.95,-.56],[1.05,-1.08,1.05,-.56],[-.95,-1.08,1.05,-1.08],[-.95,-.56,1.05,-.56]]}],
  stairs:[stair(.30,1.42,-.32,-.04,1,.13,.93)],ladders:[{...ladder(-.05,-.14,0,.93,2.112,.09),lean:.14}]});
const bakery=plan('the bakery','bakery',door(.04,-.205,.115,.06,.475,-.27,arch),[-.88,.44,-.94,-.36],.72);
const observatory=high(plan('the observatory','observatory',door(.24,1.76,.225,.13,.80,1.655,{...arch,pair:true}),[-1.22,1.30,-1.30,1.32],1.97),{gallery:true,deck:2.187,disc:[-.059816,-.062927,1.50,20,275],
  floors:[{y:.99,rects:[[-1.22,-.60,-1.30,1.32],[.68,1.30,-1.30,1.32],[-.60,.68,-1.30,-.63],[-.60,.68,.65,1.32]],rails:[[-.60,-.63,-.60,.65],[.68,-.63,.68,.65],[-.60,-.63,.68,-.63],[-.60,.65,.68,.65]]}],
  stairs:[stair(-1.05,-.03,1.04,1.32,3,.13,.99)],ladders:[ladder(-.75,.82,2,.99,2.187,.10)]});
const mosque=(deck,up)=>high(plan('the great mosque','temple',door(0,1.32,.205,.24,.84,1.255,{pair:true}),[-1.75,1.75,-2.30,1.12],2.3),{gallery:true,deck,
  floors:[{y:1.26,rects:[[-1.75,-.70,-2.30,1.12],[.70,1.75,-2.30,1.12],[-.70,.70,-.72,1.12]],rails:[[-.70,-2.30,-.70,-.72],[.70,-2.30,.70,-.72],[-.70,-.72,.70,-.72]]}],
  stairs:[stair(-1.55,-.30,.82,1.12,3,.24,1.26)],ladders:[up]});
const tall=mosque(2.66,ladder(-1.30,-1.20,3,1.26,2.66,.09)); // its greater dome covers the terrace: there he comes out on the ridge of the western roof
export const PLANS=Object.freeze({
  hovel:plan('a poor man\'s house','hovel',door(-.295,-.095,.09,.05,.495,-.125),[-.86,.30,-.90,-.21],.68),
  hovel2:plan('a craftsman\'s house','house',door(-.30,-.145,.10,.045,.49,-.20),[-.86,.78,-.92,-.27],.78),
  hovel3:plan('a merchant\'s house','villa',door(-.30,.07,.125,.05,.62,.01,{...arch,pair:true}),[-.88,.62,-.92,-.08],.95),
  woodcutter:plan('the woodcutter\'s hut','woodcutter',door(-.56,-.19,.13,.05,.61,-.25,arch),[-.90,.16,-.93,-.33],.80),
  bakery:plan('the bakery','bakery',door(.07,-.215,.085,.04,.48,-.24),[-.90,.44,-.94,-.32],.70),bakery2:bakery,bakery3:bakery,
  fletcher:plan('the fletcher\'s workshop','fletcher',door(.03,-.43,.095,.06,.54,-.455,{fresh:true}),[-.84,.84,-.97,-.50],.80),
  granary:plan('the granary','granary',door(-.375,-.43,.125,.05,.55,-.46,{fresh:true}),[-.92,.92,-.97,-.50],.84),
  armoury,armoury2:armoury,armoury3:armoury,
  spearmaker:plan('the spearmaker\'s store','spears',door(.365,-.18,.088,.05,.60,-.215,{fresh:true}),[.06,.95,-.93,-.29],.80),
  chapel:plan('the house of prayer','chapel',door(.10,.14,.155,.17,.77,.075,{...arch,pair:true}),[-.62,.88,-.92,-.02],.98),
  bathhouse:plan('the bathhouse','bath',[door(-.12,.59,.165,.095,.765,null,arch),door(-.165,-.68,.14,.095,.72,null,{...arch,face:2})],[-.73,.73,-.56,.47],.90),
  dungeon:plan('the dungeon','dungeon',door(0,.035,.165,.1,.71,-.045,arch),[-.78,.78,-.90,-.14],.84),
  keep:high(plan('your keep','hall',door(0,.60,.165,.04,.60,.55,{...arch,pair:true}),[-.98,.98,-1.02,.44],.80),{deck:1.726,
    floors:[{y:.90,h:.77,rects:[[-.98,.98,-1.02,.44]]}],stairs:[stair(-.98,-.73,-.84,.36,2,.04,.90)],ladders:[ladder(.80,-.50,2,.90,1.726)]}),
  keep2:high(plan('your castle','hall',door(0,1.985,.155,.22,.76,1.93,{...arch,pair:true}),[-1.75,1.75,-1.95,1.80],1.50),{gallery:true,deck:1.8,
    floors:[{y:1.02,rects:[[-1.75,-.93,-1.95,1.80],[.93,1.75,-1.95,1.80],[-.93,.93,.98,1.80]],rails:[[-.93,-1.95,-.93,.98],[.93,-1.95,.93,.98],[-.93,.98,.93,.98]]}],
    stairs:[stair(-1.55,-.32,1.51,1.80,3,.22,1.02)],ladders:[ladder(1.30,1.58,2,1.02,1.8)]}),
  // The citadel stands open: its own gate, stair, court and battlements are walked as they are built; the room is the palace behind the throne.
  arkkeep:{...high(plan('the citadel\'s palace','palace',door(0,-1.60,.20,1.62,2.34,-1.638,{...arch,pair:true}),[-1.38,1.38,-2.30,-1.72],1.24),{deck:2.96,floors:[],ladders:[ladder(.95,-1.84,0,1.62,2.96,.10)]}),court:.75},
  barracks,barracks2:barracks,barracks3:barracks,
  chaikhana:plan('the teahouse','teahouse',door(-.26,-.935,.165,.20,.82,-1.04,{...arch,pair:true}),[-.92,1.66,-1.88,-1.14],.92),
  university,university2:university,university3:university,observatory,observatory2:observatory,observatory3:observatory,
  cathedral:mosque(2.81,ladder(-.42,-.45,1,1.26,2.81,.09)),'crown-cathedral2':tall,'crown-cathedral3':tall,
  goatfarm:plan('the dairy','dairy',door(.67,-.515,.12,.05,.72,-.58),[.16,1.42,-1.42,-.66],.84),
  teafarm:plan('the tea house of the garden','tea',door(.365,.30,.115,.29,.79,.255,arch),[-.66,.74,-.66,.17],.80),
  fishinghut:plan('the fisherman\'s hut','fisher',door(-.225,-.285,.12,.1,.60,-.31,{...arch,fresh:true}),[-.88,.52,-.93,-.40],.76),
});
// ---------- the towers of the wall ----------
// Their doors depend on what stands about them: one below, out to the open ground, and one on the wall-walk wherever a wall comes up.
// outer: how far out the face of the tower is, below and at the wall-walk; own: the door the model has.
const TOWERS={
  tower:{name:'the tower',sill:.05,outer:.93,upper:.665,room:.56,floors:[1.03],side:.28,windows:true},
  watchtower:{name:'the watchtower',sill:.04,outer:.60,upper:.50,room:.33,floors:[1.03,2.18,3.33],side:.17,own:door(0,.56,.115,.03,.62,.44,arch)},
  bastion:{name:'the round bastion',sill:.04,outer:1.30,upper:1.1,room:.66,floors:[],side:0,own:door(0,1.13,.165,.04,.66,1.03,arch)},
};
export const TOWER_DOOR=1.03;
const made=new Map();
/** The plan of a tower. deck: how high its roof is; below: the face with the lower door (0..3 in its own frame); comers: [{ face, along }] walls that come up, along: across that face */
export function towerPlan(type,deck,below,comers){
  const key=[type,deck.toFixed(3),below,...comers.map(c=>c.face+':'+c.along.toFixed(2))].join('/');let p=made.get(key);if(p)return p;
  const t=TOWERS[type],r=t.room,turn=(face,a,out,half,y0,y1,more={})=>{const [ox,oz]=outward(face);return {x:ox*out+oz*a,z:oz*out-ox*a,half,y0,y1,face,...more};};
  const doors=[below===0&&t.own?t.own:turn(below,0,t.outer,.135,t.sill,.64,{...arch,fresh:true})],levels=t.floors.map((y,i)=>({y,h:(t.floors[i+1]??deck)-y-.07-(i<t.floors.length-1?0:.03),rects:[[-r,r,-r,r]]}));
  if(t.floors.length)for(const c of comers)if(doors.length<5&&!doors.some(d=>d.up&&d.face===c.face&&Math.abs(d.a-c.along)<.3))doors.push(turn(c.face,c.along,t.upper,.105,TOWER_DOOR,TOWER_DOOR+.60,{...arch,fresh:true,up:true,a:c.along}));
  const steps=[t.sill,...t.floors,deck],ladders=steps.slice(1).map((y,i)=>{const q=i%2?-1:1;return ladder(t.side*q,type==='bastion'?0:.09*q,i%2?0:2,steps[i],y,type==='watchtower'?.10:.11);}); // one up to the north, the next to the south: where he steps off he stands before it
  p=high(plan(t.name,'tower',doors,[-r,r,-r,r],(t.floors[0]??deck-.03)-t.sill-.06),{floors:levels,ladders,deck});p.tower=type;made.set(key,p);return p;
}
export const isTower=type=>type in TOWERS;
/** Across a face: where a place in the tower's own frame lies on it. */
export const across=(face,x,z)=>{const [ox,oz]=outward(face);return x*oz-z*ox;};

/** How far a door lies in the open and how deep its way through the wall is. */
export const depthOf=(p,d)=>{const [x0,x1,z0,z1]=p.room,[ox,oz]=outward(d.face);return Math.max(.02,ox?ox*d.x-(ox>0?x1:-x0):oz*d.z-(oz>0?z1:-z0));};
/** The ways out of the room as walking wants them: at on the threshold in the outer face, deep to the room's own wall (house-walk.js). */
export function walkPlan(p){
  const [x0,x1,z0,z1]=p.room;
  return {room:{x0,x1,z0,z1},floor:p.doors[0].y0,top:p.up?p.up.deck-.03:undefined,up:p.up||null,doors:p.doors.map(d=>({at:[d.x,d.z],face:d.face,half:d.half,deep:depthOf(p,d),y:d.y0,roof:d.y1})),boxes:[]};
}
