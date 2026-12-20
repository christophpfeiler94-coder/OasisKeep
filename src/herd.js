// The dairy yard, animal attachment points and trough share coordinates.
// Animals face local +Z, on a packed-earth floor just above the field.
export const drinkRate=.697;
export const yard=.031;
export const trough=[-.666,.186,.629,.504,.244];
export const herd=[
  {x:-.666,z:.267,yaw:0,size:1,coat:0,drink:true},
  {x:.491,z:.754,yaw:.91,size:1.074,coat:2},
  {x:-.893,z:-.737,yaw:.43,size:.97,coat:1},
  {x:.034,z:-.034,yaw:-.75,size:.689,coat:3},
  {x:.898,z:.049,yaw:-.68,size:.936,coat:4},
];
export const withers=[0,.265,.123];
export function collar({x,z,yaw,size}){
  const reach=withers[2]*size;
  return [x+Math.sin(yaw)*reach,yard+size*withers[1],z+Math.cos(yaw)*reach];
}
const smooth=x=>x*x*(3-2*x);
const sat=x=>Math.min(1,Math.max(0,x));
// The muzzle describes an arc about the shoulder. Drinker and grazers
// have different stops. Stagger the pauses, ear turns and chewing beats.
export function graze(rotation,index,time){
  const {drink,yaw}=herd[index];
  const phase=time*(drinkRate+.041*index)+index*4.62;
  const down=smooth(sat(.66+Math.cos(phase)*1.77));
  const chew=Math.sin(9.53*time+index*.93);
  const aim=drink?.765:1.406;
  const ease=(1-down)*(.037*Math.sin(phase*3.1)+.022*chew);
  const pitch=down*(aim+.026*chew)+ease;
  const turn=.32*Math.sin(phase*1.6)+.14*Math.sin(phase*4.5);
  rotation.set(pitch,yaw+turn*(1-down*.87),.054*Math.sin(phase*2.7),'YXZ');
}
