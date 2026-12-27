import { groveLevel } from './grove.js';

// Only three draw groups per species. A near lane of trees can use
// individual leaflets without pulling in the rest of a twelve-tile cell.
// Keep a margin for off-screen casters and the reflected water camera.
export class GroveBatch {
  constructor(scene,Inst,model){
    this.model=model;
    this.height=model.geo.boundingBox.max.y;
    this.groups=[model.geo,model.mid,model.lo].map((geometry,i)=>
      new Inst(scene,geometry,i===2?model.distant:model.mat,i===0?8:64,
        {color:true,cast:i<2||!model.small,receive:true}));
    this.sites=[];this.high=[];
    this.n=0;this.frameNumber=0;
  }
  // Ultra Fidelity (src/ultra/flora.js) lends the batch other meshes and materials; null hands back its own.
  dress(skin){
    const m=this.model;
    this.own||=this.groups.map(g=>[g.geom,g.mat]);this.skin=skin;
    this.groups.forEach((g,i)=>{
      let geom=this.own[i][0],mat=this.own[i][1];
      if(skin){
        // batches of one kind share the plant but not the list of where it stands
        geom=skin.geo[i].clone();mat=i===2?skin.far:skin.near;
        const a=geom.attributes._grove,cap=g.cap;
        geom.setAttribute('_grove',new a.constructor(new Float32Array(cap*4),4).setUsage(35048));
      }else{
        g.geom.dispose();
        // it may have grown meanwhile
        const a=geom.attributes._grove;
        if(a.count<g.cap)geom.setAttribute('_grove',new a.constructor(new Float32Array(g.cap*4),4).setUsage(35048));
      }
      g.geom=g.mesh.geometry=geom;g.mat=g.mesh.material=mat;
    });
    this.height=m.geo.boundingBox.max.y;
  }
  begin(){this.n=0;}
  next(){return this.n++;}
  put(i,x,y,z,yaw,sx,sy,sz,harvest=1,leanX=0,leanZ=0){
    const p=this.sites[i]||={};
    if(p.x!==x||p.z!==z){
      const k=Math.sin(x*63.9+z*109.3);
      const [r,g,b]=this.tint||[1,1,1];
      p.red=r*(1+.113*k);p.green=g*(1+.04*k);p.blue=b*(1-.14*k);
      p.level=undefined;p.mix=1;
    }
    p.x=x;p.y=y;p.z=z;p.yaw=yaw;p.sx=sx;p.sy=sy;p.sz=sz;
    p.harvest=Math.min(1,Math.max(0,harvest));
    p.leanX=leanX;p.leanZ=leanZ;
  }
  end(){this.sites.length=this.n;}
  get meshes(){return this.groups.map(g=>g.mesh);}
  get count(){return this.n;}
  draw(p,level,fade=0){
    const g=this.groups[level],i=g.next();
    const a=g.geom.attributes._grove.array;
    const crop=this.model.cultivated&&level<2;
    a[i*4]=fade;a[i*4+1]=p.harvest;
    if(this.skin){const k=Math.sin(p.x*12.9898+p.z*78.233)*43758.5453;a[i*4+1]=Math.min(1,p.harvest)+2*Math.floor((k-Math.floor(k))*63.99);}
    a[i*4+2]=crop?p.x:p.leanX;a[i*4+3]=crop?p.z:p.leanZ;
    g.put(i,p.x,p.y,p.z,p.yaw,p.sx,p.sy,p.sz);
    if(this.skin)g.color(i,1,1,1);else g.color(i,p.red,p.green,p.blue);
  }
  show(p,level,dt){
    if(p.lastVisible!==this.frameNumber-1)dt=0;
    p.lastVisible=this.frameNumber;
    if(!dt||p.level===undefined||Math.abs(p.level-level)>1)p.mix=1;
    else if(level!==p.level){
      p.mix=p.mix<1&&level===p.old?1-p.mix:0;
      p.old=p.level;
    }
    p.level=level;
    if(p.mix<1){
      p.mix=Math.min(1,p.mix+dt/.19);
      if(p.mix<1){
        const t=p.mix*p.mix*(3-2*p.mix);
        const finer=Math.min(level,p.old),coverage=finer===level?t:1-t;
        this.draw(p,finer,coverage);this.draw(p,Math.max(level,p.old),-coverage);
        return;
      }
    }
    this.draw(p,level);
  }
  frame(camera,pixels,low,limit,far,dt=0){
    this.frameNumber++;
    // A cut between viewpoints has no visible transition to preserve.
    const eye=camera.position;
    if(!this.lastEye||this.lastEye.distanceToSquared(eye)>1.44)dt=0;
    (this.lastEye||=eye.clone()).copy(eye);
    const {small,geo}=this.model,mat=camera.matrixWorldInverse.elements;
    const ky=Math.tan(camera.fov*Math.PI/360),kx=ky*camera.aspect;
    const scale=pixels/.65,high=this.high;
    const edge=small?.9:4.7,finer=this.skin?.finer||1;
    high.length=0;
    for(const g of this.groups)g.begin();
    let largest=0;
    for(let i=0;i<this.n;i++){
      const p=this.sites[i],{x,z}=p,h=p.sy*this.height,y=p.y+h*.5;
      const d=-(mat[2]*x+mat[6]*y+mat[10]*z+mat[14]);
      if(d>far+edge||d < -edge)continue;
      const side=Math.abs(mat[0]*x+mat[4]*y+mat[8]*z+mat[12])-kx*d;
      if(side>edge)continue;
      const top=Math.abs(mat[1]*x+mat[5]*y+mat[9]*z+mat[13])-ky*d;
      if(top>edge+h)continue;
      const visible=Math.max(top,side)<(small?.53:1.75)*p.sy;
      const size=h*scale/Math.max(.5,d);
      if(small&&size<4)continue;
      if(visible)largest=Math.max(largest,size);
      const level=groveLevel(size*finer,p.level,small,low||!visible);
      if(level===0){p.size=size;high.push(p);}
      else this.show(p,level,visible&&!low?dt:0);
    }
    // Guard even a hand-painted wall of trees at 4K. In an ordinary
    // settlement a small handful of close crowns fits well below this cap.
    const max=Math.max(2,Math.floor(limit*3/(this.skin?.geo[0]||geo).index.count));
    if(high.length>max)high.sort((a,b)=>b.size-a.size);
    for(let i=0;i<high.length;i++)this.show(high[i],i<max?0:1,dt);
    for(const g of this.groups){
      if(g.n)g.geom.attributes._grove.needsUpdate=true;
      g.end();
    }
    if(!low&&largest>(small?92:260)&&
       (this.model.resolution()<4096||this.model.relief()<2048))this.model.refine();
  }
}
