// Where a man on foot can go in and about a building, read from the building's own model: a yard is open ground, its walls, tables
// and jars are not. The plot is cut into small upright columns, and each column remembers in one number at which heights there is
// something. Seen from the first person only; the battle itself goes on treating the plot as closed (woodcraft.js pace).
export const CELL=.04,RISE=.045;               // the width of a column and the height of one step in it, in tiles
const LEVELS=32,CLIMB=4,LOW=5,HEAD=9;          // he steps up CLIMB levels at most; what lies between LOW and HEAD above his feet stops him; above that he stoops
export const BODY=.062;                        // half as wide as he is: doors in this town are narrow

/** positions: x,y,z of every vertex in the building's own frame, middle of the plot at 0. index: triangles, or null. base: the height the columns begin at */
export function columnsOf(positions,index,w,h,into=null,base=0){
  const nx=Math.ceil(w/CELL),nz=Math.ceil(h/CELL),bits=into?.bits||new Uint32Array(nx*nz),n=index?index.length:positions.length/3;
  const at=k=>3*(index?index[k]:k);
  for(let t=0;t<n;t+=3){
    const a=at(t),b=at(t+1),c=at(t+2),ay=positions[a+1]-base,by=positions[b+1]-base,cy=positions[c+1]-base;
    if(Math.min(ay,by,cy)>LEVELS*RISE||base&&Math.max(ay,by,cy)<0)continue;
    const ax=positions[a],az=positions[a+2],ux=positions[b]-ax,uy=by-ay,uz=positions[b+2]-az,vx=positions[c]-ax,vy=cy-ay,vz=positions[c+2]-az;
    const m=Math.max(1,Math.ceil(Math.max(Math.hypot(ux,uy,uz),Math.hypot(vx,vy,vz),Math.hypot(ux-vx,uy-vy,uz-vz))/(CELL*.7)));
    for(let i=0;i<=m;i++)for(let j=0;j<=m-i;j++){
      const p=i/m,q=j/m,y=ay+uy*p+vy*q,l=Math.floor(y/RISE);if(l<0||l>=LEVELS)continue;
      const x=Math.floor((ax+ux*p+vx*q+w/2)/CELL),z=Math.floor((az+uz*p+vz*q+h/2)/CELL);
      if(x>=0&&z>=0&&x<nx&&z<nz)bits[z*nx+x]|=1<<l;
    }
  }
  return into||{bits,nx,nz,w,h};
}
/** The column under a place in the building's own frame, 0 beyond the plot. */
export function columnAt(g,x,z){
  const i=Math.floor((x+g.w/2)/CELL),j=Math.floor((z+g.h/2)/CELL);
  return i<0||j<0||i>=g.nx||j>=g.nz?0:g.bits[j*g.nx+i];
}
/** Standing on level feet, what is he on in this column, and how high is it above him? null: he cannot stand there. */
export function footing(bits,feet){
  const most=Math.min(LEVELS-1,feet+CLIMB);let floor=0;
  for(let l=most;l>0;l--)if(bits>>>l&1){floor=l;break;}
  // the top of a table or a wall is not a step: whatever he climbs must be free above
  for(let l=floor+LOW-1;l<floor+HEAD&&l<LEVELS;l++)if(bits>>>l&1)return null;
  let roof=LEVELS;for(let l=floor+HEAD;l<LEVELS;l++)if(bits>>>l&1){roof=l;break;}
  return {floor,roof};
}
/** The ring of columns his body touches. Answers { floor, roof } in tiles, or null when something is in his way. */
export function standing(g,x,z,feet,body=BODY){
  const from=Math.round(feet/RISE);let floor=-1,roof=LEVELS;
  for(let k=0;k<9;k++){
    const a=k*Math.PI/4,r=k<8?body:0,f=footing(columnAt(g,x+Math.cos(a)*r,z+Math.sin(a)*r),from);
    if(!f)return null;
    if(k===8||f.floor>floor)floor=Math.max(floor,f.floor);roof=Math.min(roof,f.roof);
  }
  return {floor:floor*RISE,roof:roof>=LEVELS?Infinity:roof*RISE};
}

/** The same high up, on a deck whose columns begin at base: beyond its edge there is nothing to stand on. Heights from base. */
export function aloft(g,x,z,feet,body=BODY){
  const from=Math.round(feet/RISE);let floor=0,roof=LEVELS;
  for(let k=0;k<9;k++){
    const a=k*Math.PI/4,r=k<8?body:0,f=footing(columnAt(g,x+Math.cos(a)*r,z+Math.sin(a)*r),from);
    if(!f||f.floor<1||f.floor<from-CLIMB-1)return null;
    floor=Math.max(floor,f.floor);roof=Math.min(roof,f.roof);
  }
  return {floor:floor*RISE,roof:roof>=LEVELS?Infinity:roof*RISE};
}

/** A model that is walked at every height is read in layers, each LAYER above the last. gridAt(base): the columns from there up, or null while they are being read.
 *  Answers { hit: there is something at this place, h, roof: when he can stand there }. */
export const LAYER=.45;
export function layered(gridAt,x,z,feet,hop=0){
  const i=Math.max(0,Math.floor((feet+.02)/LAYER)-1),base=i*LAYER,g=gridAt(base);if(!g)return {hit:true};
  const bits=columnAt(g,x,z);if(!bits)return {hit:false};const f=footing(bits,Math.round((feet+hop-base)/RISE));if(!f||!f.floor&&i)return {hit:true};
  return f.floor?{hit:true,h:base+f.floor*RISE,roof:f.roof>=LEVELS?Infinity:base+f.roof*RISE}:{hit:false};
}

/** The longest step that is looked at as one: about a third of the way from before the thinnest wall to behind it. When a picture takes long he has further
 *  to go than that, and would come down on the far side of the wall (ui-woodcutter.js frame). */
export const STRIDE=.045;
export const strides=way=>Math.max(1,Math.ceil(way/STRIDE-1e-6));

// ---------- a building's own frame ----------
export const intoHouse=(b,x,y)=>{const c=Math.cos((b.rot||0)*Math.PI/2),s=Math.sin((b.rot||0)*Math.PI/2),dx=x-b.x-b.w/2,dz=y-b.y-b.h/2;return [dx*c-dz*s,dx*s+dz*c];};
export const outOfHouse=(b,x,z)=>{const c=Math.cos((b.rot||0)*Math.PI/2),s=Math.sin((b.rot||0)*Math.PI/2);return [b.x+b.w/2+x*c+z*s,b.y+b.h/2-x*s+z*c];};

// ---------- the room ----------
/** plan: { room:{x0,x1,z0,z1}, doors:[{at:[x,z],face,half,deep}] , boxes:[[x0,z0,x1,z1]] } in the building's own frame. face: the way out, in quarter turns from +z. */
export const outward=face=>[Math.round(Math.sin(face*Math.PI/2)),Math.round(Math.cos(face*Math.PI/2))];
/** A place seen from a door: [to the side, out of the house], 0,0 on the threshold. */
export function fromDoor(d,x,z){const [nx,nz]=outward(d.face),dx=x-d.at[0],dz=z-d.at[1];return [dx*nz-dz*nx,dx*nx+dz*nz];}
export const inRoom=(r,x,z,slack=0)=>x>r.x0-slack&&x<r.x1+slack&&z>r.z0-slack&&z<r.z1+slack;
/** Is he past a threshold: in the room or in the depth of a doorway? */
export function indoors(plan,x,z){
  if(inRoom(plan.room,x,z))return true;
  return plan.doors.some(d=>{const [u,v]=fromDoor(d,x,z);return Math.abs(u)<=d.half&&v<=0&&v>-d.deep-.02;});
}
/** May his body stand here inside? open: how far each door stands open, 0 to 1. */
export function roomFree(plan,x,z,open=()=>1,body=BODY){
  const r=plan.room,way=plan.doors.some((d,i)=>{const [u,v]=fromDoor(d,x,z);return open(i)>.55&&Math.abs(u)<=Math.max(.012,d.half-body)&&v>-d.deep-body-.01&&v<.3;});
  if(!way&&!inRoom(r,x,z,-body))return false;
  return !(plan.boxes||[]).some(([x0,z0,x1,z1])=>x>x0-body&&x<x1+body&&z>z0-body&&z<z1+body);
}
