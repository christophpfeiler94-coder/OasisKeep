// Camera-local vegetation response. Carry overlapping texels on a pan.
// Animation time alone advances the recovery, so photo mode freezes it.
export function brushField(size=128,density=6) {
  const count=size*size, side=size/density, pixels=new Uint8Array(4*count);
  let current=new Float32Array(count*3),scratch=new Float32Array(count*3);
  let x=0,z=0,age=0,changed=false;
  function clear(){
    current.fill(0);scratch.fill(0);age=0;changed=true;
  }
  function frame(cx,cz,dt){
    if(Math.abs(cx-x)>side*.14||Math.abs(cz-z)>side*.14){
      const nx=Math.round(cx),nz=Math.round(cz);
      const sx=(nx-x)*density,sz=(nz-z)*density;
      if(age){
        scratch.fill(0);
        const first=Math.max(0,-sx),last=Math.min(size,size-sx);
        if(first<last)for(let y=Math.max(0,-sz);y<Math.min(size,size-sz);y++){
          const base=(y+sz)*size+sx;
          scratch.set(current.subarray((base+first)*3,(base+last)*3),(y*size+first)*3);
        }
        const t=current;current=scratch;scratch=t;changed=true;
      }
      x=nx;z=nz;
    }
    if(!age || dt<=0)return;
    age=Math.max(0,age-dt);
    const bend=Math.exp(-dt*5.7),spring=Math.exp(-dt*2.35);
    if(!age)current.fill(0);
    else for(let j=0;j<current.length;j+=3){
      current[j]*=bend;current[j+1]*=bend;current[j+2]*=spring;
    }
    changed=true;
  }
  function step(px,pz,yaw,radius) {
    const a=px-x,b=pz-z;
    if(Math.abs(a)>side*.48||Math.abs(b)>side*.48)return;
    const u=a*density+size*.5-.5,v=b*density+size*.5-.5,r=radius*density+.5;
    const vx=Math.cos(yaw),vz=Math.sin(yaw);
    for(let j=Math.max(1,Math.ceil(v-r));j<=Math.min(size-2,v+r);j++)
      for(let i=Math.max(1,Math.ceil(u-r));i<=Math.min(size-2,u+r);i++){
        const dx=(i-u)/r,dz=(j-v)/r;
        const w=1-dx*dx-dz*dz;
        if(w<=0)continue;
        const n=(j*size+i)*3;
        const power=.35+.65*w;
        current[n]=current[n]*(1-w)+(dx*1.65+vx*.49)*w*power;
        current[n+1]=current[n+1]*(1-w)+(dz*1.65+vz*.49)*w*power;
        current[n+2]=Math.max(current[n+2],w*w);
      }
    age=2.7;changed=true;
  }
  function encode(){
    if(!changed)return false;
    changed=false;
    for(let i=0;i<count;i++){
      pixels[i*4]=Math.round(128+Math.max(-1,Math.min(1,current[i*3]))*127);
      pixels[i*4+1]=Math.round(128+Math.max(-1,Math.min(1,current[i*3+1]))*127);
      pixels[i*4+2]=Math.round(current[i*3+2]*255);
    }
    return true;
  }
  clear();encode();
  return {size,side,pixels,clear,frame,step,encode,get x(){return x;},get z(){return z;}};
}
