// How a turban is wound: long cloths laid one over the other around the helmet, crossing at the brow and at the nape. The art
// tool (tools/bake-insignia.mjs) paints its picture and relief from this; regalia.js cuts the mesh from the very same numbers.
// a: bearing from the brow. q: 0 at the upper edge of the turban, 1 at the lower one, even along its bulging outline.
const TAU=Math.PI*2;
// c: where the cloth runs, w: half its width, rise: how far it climbs on one side and falls on the other, turn: its bearing,
// dye, silk or cotton, hem: a border of woven gold
const lay=(c,w,rise,turn,dye,hem=0)=>({c,w,rise,turn,dye,hem});
const crimson=0x7d2620,madder=0x6b211c,wine=0x541c1a,indigo=0x21385c,midnight=0x192a47,bone=0xb8a987,flax=0xa3936f;
export const turbans={
  samanid:{silk:true,top:.0245,bottom:.0625,thick:.0205,windings:[                 // crimson raw silk with a gold border
    lay(.12,.2,.02,.4,wine),lay(.5,.3,.03,2,madder),lay(.88,.2,-.02,1,wine),
    lay(.2,.13,.05,.3,madder),lay(.8,.14,.04,2.6,madder),
    lay(.36,.15,.1,.2,crimson,1),lay(.66,.16,-.11,.1,madder),
    lay(.3,.125,-.12,.05,crimson),lay(.72,.14,.13,-.1,crimson,1),lay(.5,.15,-.17,0,crimson,1),
  ]},
  timurid:{silk:false,top:.0225,bottom:.0635,thick:.0215,windings:[                // undyed linen and indigo cotton, by turns
    lay(.12,.2,.02,.6,midnight),lay(.5,.3,.03,2,flax),lay(.88,.2,-.02,1.2,midnight),
    lay(.17,.12,.05,.5,indigo),lay(.84,.13,.05,2.8,indigo),
    lay(.33,.13,.1,.15,bone),lay(.68,.14,-.12,.05,bone),
    lay(.27,.11,-.12,-.1,indigo),lay(.76,.12,.12,.1,indigo),lay(.52,.145,.17,0,bone),
  ]},
};
const hem=(l,a,t)=>l.c+l.rise*Math.sin(a-l.turn)+.012*Math.sin(2*a+9*l.c)+t*l.w*(.86+.14*Math.cos(2*(a-l.turn))+.05*Math.sin(3*a+20*l.c));
// The cloth that lies uppermost at a point: which winding, where across it (-1 to 1), and the height of the pile, 0 to 1.
export function wound(turban,a,q){
  let h=0,on=0,across=0;
  turban.windings.forEach((l,k)=>{
    const mid=hem(l,a,0),t=(q-mid)/(hem(l,a,1)-mid);
    if(k&&Math.abs(t)>=1)return;
    const swell=(1-Math.min(1,Math.abs(t))**3.2)**.6;                              // a soft, rolled edge
    h=h*.55+.1+.35*swell;on=k;across=Math.max(-1,Math.min(1,t));
  });
  return {h,on,across};
}
export const PILE=.0088;                                                          // metres from the lowest cloth to the uppermost
// The outline before the folds: how deep below the tip and how far off the helmet.
export function outline(turban,a,q){
  const {top,bottom,thick}=turban,s=Math.sin(Math.PI*q),c=Math.cos(Math.PI*q);
  const mid=(top+bottom)/2+.0035*Math.cos(a)*-1,half=(bottom-top)/2;               // it sits a little higher over the brow
  return {depth:mid-half*c,out:(thick-PILE*.6)*(.92-.08*Math.cos(a))*Math.max(0,s)**.8,lean:[s,c]};
}
export const seamAt=u=>u*TAU+Math.PI;                                             // the picture begins and ends at the nape
