// Which buildings one can walk into, where their doors are and how large the room behind is. Everything in the building's own frame:
// tiles from the middle of the plot, y up, the front looks along +z (face: quarter turns from there). Measured on the models themselves.
//   door   x, z of the middle of its outer face, half its width, sill and lintel, arch: round-headed, leaf: z of the boards that swing
//          (null: an open passage), pair: two leaves, fresh: the boards are new ones, because the modelled ones sit deep in the wall
//   room   x0, x1, z0, z1; h: how high the ceiling is above the floor; kind: how it is furnished (interior-rooms.js)
const door=(x,z,half,y0,y1,leaf,more={})=>({x,z,half,y0,y1,leaf,face:0,...more}),arch={arch:true};
const plan=(name,kind,doors,room,h)=>({name,kind,doors:[].concat(doors),room,h});
const armoury=plan('the armoury','armoury',door(0,.39,.185,.09,.77,.135,{...arch,pair:true}),[-.80,.80,-.86,.04],1.12);
const barracks=plan('the barracks','barracks',door(0,-.065,.165,.1,.72,-.11,{...arch,pair:true}),[-1.24,1.24,-1.30,-.20],1.02);
const university=plan('the university','library',door(0,.12,.175,.13,.79,.07,{...arch,pair:true}),[-1.50,1.60,-1.62,-.04],1.5);
const bakery=plan('the bakery','bakery',door(.04,-.205,.115,.06,.475,-.27,arch),[-.88,.44,-.94,-.36],.72);
const observatory=plan('the observatory','observatory',door(.24,1.76,.225,.13,.80,1.655,{...arch,pair:true}),[-1.22,1.30,-1.30,1.32],1.35);
export const PLANS=Object.freeze({
  hovel:plan('a poor man\'s house','hovel',door(-.295,-.095,.09,.05,.495,-.125),[-.86,.30,-.90,-.21],.68),
  hovel2:plan('a craftsman\'s house','house',door(-.30,-.145,.10,.045,.49,-.20),[-.86,.78,-.92,-.27],.78),
  hovel3:plan('a merchant\'s house','villa',door(-.30,.07,.125,.05,.62,.01,{...arch,pair:true}),[-.88,.62,-.92,-.08],.95),
  woodcutter:plan('the woodcutter\'s hut','woodcutter',door(-.56,-.19,.13,.05,.61,-.25,arch),[-.90,.16,-.93,-.33],.80),
  bakery:plan('the bakery','bakery',door(.07,-.215,.085,.04,.48,-.24),[-.90,.44,-.94,-.32],.70),bakery2:bakery,bakery3:bakery,
  fletcher:plan('the fletcher\'s workshop','fletcher',door(.03,-.43,.095,.06,.54,-.455,{fresh:true}),[-.84,.84,-.97,-.50],.80),
  granary:plan('the granary','granary',door(-.375,-.43,.125,.05,.55,-.46,{fresh:true}),[-.92,.92,-.97,-.50],.84),
  armoury,armoury2:armoury,armoury3:armoury,
  spearmaker:plan('the spearmaker\'s store','spears',door(.365,-.18,.085,.05,.60,-.225),[.06,.95,-.93,-.29],.80),
  chapel:plan('the house of prayer','chapel',door(.10,.14,.155,.17,.77,.075,{...arch,pair:true}),[-.62,.88,-.92,-.02],.98),
  bathhouse:plan('the bathhouse','bath',[door(-.12,.44,.115,.16,.80,null,arch),door(-.165,-.62,.10,.16,.78,null,{...arch,face:2})],[-.84,.88,-.54,.34],.95),
  mercpost:plan('the mercenaries\' tent','tent',door(-.27,0,.12,.03,.52,null,{cloth:true}),[-.80,.70,-.94,-.36],.92),
  dungeon:plan('the dungeon','dungeon',door(0,.035,.165,.1,.71,-.045,arch),[-.78,.78,-.90,-.14],.84),
  keep:plan('your keep','hall',door(0,.60,.165,.04,.60,.55,{...arch,pair:true}),[-.98,.98,-1.02,.44],1.30),
  keep2:plan('your castle','hall',door(0,1.985,.155,.22,.76,1.93,{...arch,pair:true}),[-1.75,1.75,-1.95,1.80],1.9),
  arkkeep:plan('the Ark citadel','hall',door(0,2.42,.205,.30,1.06,2.36,{...arch,pair:true}),[-2.2,2.2,-2.3,2.22],2.3),
  barracks,barracks2:barracks,barracks3:barracks,
  chaikhana:plan('the teahouse','teahouse',door(-.26,-.935,.165,.20,.82,-1.04,{...arch,pair:true}),[-.92,1.66,-1.88,-1.14],.92),
  university,university2:university,university3:university,observatory,observatory2:observatory,observatory3:observatory,
  cathedral:plan('the great mosque','temple',door(0,1.32,.205,.24,.84,1.255,{pair:true}),[-1.75,1.75,-2.30,1.12],2.3),
  goatfarm:plan('the dairy','dairy',door(.67,-.515,.12,.05,.72,-.58),[.16,1.42,-1.42,-.66],.84),
  teafarm:plan('the tea house of the garden','tea',door(.365,.30,.115,.29,.79,.255,arch),[-.66,.74,-.66,.17],.80),
  fishinghut:plan('the fisherman\'s hut','fisher',door(-.225,-.285,.12,.1,.60,-.325,arch),[-.88,.52,-.93,-.40],.76),
});
/** The ways out of the room as walking wants them: at on the threshold in the outer face, deep to the room's own wall (house-walk.js). */
export function walkPlan(p){
  const [x0,x1,z0,z1]=p.room;
  return {room:{x0,x1,z0,z1},floor:p.doors[0].y0,doors:p.doors.map(d=>{const out=d.face===2?-1:1,own=d.face===2?z0:z1;return {at:[d.x,d.z],face:d.face,half:d.half,deep:Math.max(.02,(d.z-own)*out),roof:d.y1};}),boxes:[]};
}
