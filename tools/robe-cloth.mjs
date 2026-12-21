// Local sewing patterns in the rest coordinates of the source figures.
// Use the same coordinates on both sides of a UV seam. The apron, tools,
// belt hardware, silk sash and brocade are separate from the linen panels.
const sat=x=>Math.max(0,Math.min(1,x));
const tau=2*Math.PI;
function smooth(a,b,v){
  const u=sat((v-a)/(b-a));
  return u*u*(3-2*u);
}
const mix=(x,y,w)=>x+w*(y-x);
const thread=x=>Math.sin(tau*x);

export function robe(kind,x,y,z,r,g,b){
  const cloth=panel(kind,x,y,z,r,g,b);
  // The team shader identifies blue in display space. In shadow, the
  // original near-black indigo fell either side of its threshold. Leave
  // room for filtering and WebP subsampling, including on the sash ends.
  if(kind==='engineer'&&y>-.2&&y<.7&&Math.abs(x)<.31){
    const [red,green,blue]=cloth;
    if(blue>red+6&&blue>green+4)cloth[2]=Math.max(blue,red+39,green+31);
  }
  return cloth;
}

function panel(kind,x,y,z,r,g,b){
  const ax=Math.abs(x),a=Math.atan2(x,-z),v=y+.003*Math.cos(8*a);
  const yarn=thread(36*a/tau+.8*y)*thread(87*v);
  const fold=thread(13*a/tau+y*.32)+.37*thread(27*a/tau-.3*y);
  const noise=thread(217*x+11*y)*thread(175*y-29*z);
  if(kind==='horse'||kind==='camel'){
    // Amber slivers in the knight's dark cloak came from the flanks of
    // the camel. Work behind the saddle and above the embroidered edge.
    const camel=kind==='camel';
    if(camel&&y>.163&&y<.741&&z<-.38+.19*y&&ax<.266-.14*y){
      const dye=smooth(-4,14,b-r);
      const silk=1+.101*thread(19*x+1.6*y)+.06*thread(33*x+3*z)+.045*noise;
      const shade=mix(.72,1.08,smooth(-.562,-.29,z));
      return [23,31,57].map((c,i)=>mix(c*shade*silk,[r,g,b][i],dye*.87));
    }
    // A few polygons on the legs picked up the harness. Keep the
    // tail, hooves and the subtle darker hair around the knees.
    const leg=camel?y<-.282&&y>-.907&&z>-.678:y<-.39&&y>-.896&&z>-.632;
    if(leg){
      const ink=Math.max(smooth(-10,6,b-r),smooth(camel?114:69,37,r),
        camel?0:smooth(43,76,r-b)*smooth(-.66,-.74,y));
      const coat=camel?[205,154,103]:[178,154,131];
      const fur=1+.067*noise+.04*thread(67*x+13*y)*thread(63*z+13*y)+.028*fold;
      return [r,g,b].map((c,i)=>mix(c,coat[i]*fur,ink));
    }
  }
  if(kind==='engineer'){
    // The gold piping follows both edges of the diagonal strap. Work
    // inside it, leaving the edge, front emblem and tassels alone.
    const diagonal=y>.282&&y<.465&&Math.abs(x-.58*(y-.345))<.064;
    const belt=y>.226&&y<=.282&&ax<.149;
    if(z<-.081&&(diagonal||belt)){
      const clean=smooth(2,18,b-r);
      const blue=[17,22,44],shade=1+.088*fold+.041*noise;
      return blue.map((c,i)=>mix(c*shade,[r,g,b][i],clean*.88));
    }
    const under=y+.024*Math.cos(2*a)+.006*Math.cos(a*4);
    // Traces of the tool roll and skin ended up on the back of the coat.
    // Replace them with woven flax and two narrow runs of binding.
    const hem=under>-.451&&under<-.377&&(z<=.062||ax>.206||y<-.405);
    const cloak=under>-.452&&y<.092&&ax<.328&&z<-.031;
    const flap=z>-.04&&z<.085&&ax>.163&&ax<.314&&y>-.424&&y<.068;
    const sash=x>.197&&z>-.049&&y>-.232;
    if((cloak||flap||hem)&&!sash){
      const light=r*.27+g*.64+b*.09;
      const clean=smooth(127,168,light)*smooth(11,42,b+76-r);
      const strength=cloak||hem?1:smooth(.081,.014,z);
      const sun=1-Math.max(0,y+.151)*.25;
      const fleck=1+(.043*fold+.012*yarn+.021*noise);
      const fresh=(.68+.32*mix(1,light/181,clean))*sun*fleck;
      const tint=[211,181,148].map((c,k)=>mix(c*fresh,[r,g,b][k],clean*.29));
      if(hem){
        const dist=under+.408;
        const line=smooth(.0051,.0024,Math.abs(Math.abs(dist)-.013));
        const repeat=thread(54*a/tau);
        const stitches=smooth(.0027,.0002,Math.abs(dist-.006*repeat));
        const stripe=Math.max(line*.83,stitches*.81);
        for(let i=0;i<3;i++)tint[i]=mix(tint[i],[126,78,38][i]*fresh,stripe);
      }
      return tint.map((c,i)=>mix([r,g,b][i],c,strength));
    }
    // Keep the original shadows in the trousers, replacing only flecks
    // of skin, black and the light canvas of the neighbouring coat.
    if(y<-.505&&y>-.692&&ax<.32){
      const faded=Math.max(smooth(143,165,r),smooth(80,45,r),smooth(109,127,g));
      const shade=1+.038*thread(19*x+2*z)+.045*fold+.055*noise;
      return [r,g,b].map((c,i)=>mix(c,[111,86,63][i]*shade,faded));
    }
    if(z>.112&&y<-.161&&y>-.34&&ax<.19&&r>139){
      const worn=smooth(139,183,r)*smooth(64,101,g);
      return [r,g,b].map((c,i)=>mix(c,[96,54,23][i]*(1+.1*noise),worn));
    }
  }
  if(kind==='hakim'){
    // In a deep cast the inside folds ride over the front of the robe.
    // Match their lining to the outer panel. The brocade around the
    // opening sits further forward than these folds.
    const opening=.101-.141*y+.012*Math.sign(x);
    const centre=z>0&&z<.127&&ax<opening;
    if(centre&&y<-.355&&y>-.519){
      const shade=1+.028*fold+.017*noise;
      return [231,201,168].map((c,i)=>mix(c*shade,[r,g,b][i],smooth(147,204,r)));
    }
    // The border rises at the hips. Continue the upper gold thread over
    // the chart breaks and keep the original flowers below that line.
    const back=smooth(.139,-.04,z);
    const hem=y+mix(.565,.523,back)-.432*x*x;
    const rear=z<-.069&&y<.126;
    const side=y<-.151&&(ax>opening||z<=0)&&z<(y<-.265?.18:.144);
    if((rear||side)&&hem>-.001){
      const shape=1+.088*fold+.098*yarn+.05*noise;
      const silk=smooth(4,17,b-r)*smooth(89,52,r);
      const keepBag=(x<-.175&&y>-.13&&z>-.16)||(x>.21&&y>-.09&&z>-.135);
      if(!keepBag){
        const coat=[14,23,49],cloth=[r,g,b];
        const line=smooth(.005,.002,Math.abs(hem-.004))*smooth(.14,.158,Math.hypot(x,z));
        for(let i=0;i<3;i++){
          coat[i]=mix(coat[i]*shape,cloth[i],.8*silk);
          coat[i]=mix(coat[i],[205,154,84][i]*(1+.07*yarn),line);
        }
        return coat;
      }
    }
  }
  return [r,g,b];
}
