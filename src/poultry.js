// The poultry of the yards (tools/living/chickens.py): three birds about a doorstep, each on a small ring of its own. A few steps
// along it, a stop to peck or to look about, on again; now and then the rooster crows.
import { tileHash } from './core.js';

export const STRIDE={hen:.0854,rooster:.1063}; // tiles one walk0-7 covers at size 1; chickens.py prints it
const STEPS=2, GO=1.75;                        // whole strides in one go, and the seconds they take
const RING=.13, APART=.33;                     // each ring, and how far its middle lies from the middle of the tile
export const flocks=[
  [{kind:'hen',coat:0,size:1},{kind:'hen',coat:1,size:.95},{kind:'rooster',coat:0,size:1}],
  [{kind:'hen',coat:1,size:1.02},{kind:'hen',coat:0,size:.94},{kind:'hen',coat:0,size:1}],
  [{kind:'rooster',coat:0,size:.97},{kind:'hen',coat:0,size:1.03},{kind:'hen',coat:1,size:.97}],
];
const walk=['idle'];
for(let i=1;i<STEPS*8;i++)walk.push('walk'+i%8);
walk.push('idle');
const peck=['idle','stoop0','stoop1','stoop2','peck0','peck1','peck0','peck1','peck1','peck1','peck0','peck1','peck0','stoop2','stoop1','stoop0','idle'];
const look=['idle','look0','look0','look0','look2','look2','look1','look1','look1','idle'];
const crow=['idle','crow0','crow1','crow1','crow1','crow1','crow1','crow0','idle'];
const sat=x=>Math.min(1,Math.max(0,x));
function along(key,path,t){
  const at=sat(t)*(path.length-1),i=Math.min(path.length-2,Math.floor(at));
  key.from=path[i];key.to=path[i+1];key.mix=at-i;
}
// An even walk that sets off and stops within a tenth of its time.
const paced=u=>{const r=.1,v=1/(1-r);return u<r?v*u*u/(2*r):u>1-r?1-v*(1-u)**2/(2*r):v*(u-r/2);};
// Bird i of a flock at time t. out: where it stands on the tile and which way it faces; key: its pose
export function birdAt(out,key,{kind,size},i,t){
  const T=4.6+.83*i,f=t/T+i*.37,n=Math.floor(f),s=(f-n)*T,go=paced(sat(s/GO));
  const way=i&1?-1:1,a=(n+go)*way*STEPS*STRIDE[kind]*size/RING,at=Math.PI*(.5+i*2/3);
  out.dx=APART*Math.cos(at)+RING*Math.cos(a);out.dz=APART*Math.sin(at)+RING*Math.sin(a);out.dir=a+way*Math.PI/2;
  if(s<GO)along(key,walk,go);
  else{
    const mood=tileHash(n&1023,i+53);
    along(key,mood<.6?peck:kind==='rooster'&&mood>.8?crow:look,(s-GO)/(T-GO-.15));
  }
  return out;
}
