// What a pass need not draw because nobody could see it there. Nothing here changes the picture, only the number of draw calls.
// - The lake shows a mirrored scene, but only where there is water. An object whose mirror image falls beside every visible piece of
//   water is left out of that pass: from above that is most of a city. (Shadows are drawn by the sun's own cameras and keep everything.)
// - Copies of one model share a mesh and one sphere around all of them. Two bakeries at both ends of a city have a sphere that covers
//   everything in between; for a few copies it is cheaper to ask each one.
// - Each of the two shadow maps of Ultra Fidelity is looked up in one stretch of the view. What throws its shadow elsewhere is left out.
import { StandardDrawingPipeline, Sphere, Vector3, Frustum, Matrix4 } from 'three/webgpu';

export const FEW=48;                                            // copies asked one by one
const COLS=48,ROWS=32,NEAR=.05;

// The cells of the screen, as the mirrored camera sees them, that visible water covers. margin: how far waves bend the image.
export function waterMask(margin=.08){
  const cells=new Uint8Array(COLS*ROWS),v=[],p=[];let every=false,any=false,sx=1,sy=1;
  const col=x=>Math.min(COLS-1,Math.max(0,Math.floor((x*.5+.5)*COLS))),row=y=>Math.min(ROWS-1,Math.max(0,Math.floor((y*.5+.5)*ROWS)));
  return {
    // view, projection: elements of the mirrored camera's matrices
    begin(view,projection){cells.fill(0);every=any=false;for(let i=0;i<16;i++){v[i]=view[i];p[i]=projection[i];}sx=Math.abs(p[0]);sy=Math.abs(p[5]);},
    // a flat piece of water
    add(x0,z0,x1,z1,y){
      let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;any=true;
      for(let k=0;k<4;k++){
        const x=k&1?x1:x0,z=k&2?z1:z0,w=-(v[2]*x+v[6]*y+v[10]*z+v[14]);
        if(w<NEAR){every=true;return;}
        const u=(v[0]*x+v[4]*y+v[8]*z+v[12])*p[0]/w,t=(v[1]*x+v[5]*y+v[9]*z+v[13])*p[5]/w;
        a=Math.min(a,u);c=Math.max(c,u);b=Math.min(b,t);d=Math.max(d,t);
      }
      const m=margin*2;a-=m;b-=m;c+=m;d+=m;
      if(c<-1||a>1||d<-1||b>1)return;
      for(let j=row(b),e=row(d);j<=e;j++)cells.fill(1,j*COLS+col(a),j*COLS+col(c)+1);
    },
    // Could any part of this sphere be mirrored in it?
    shows(x,y,z,r){
      if(every)return true;if(!any)return false;
      const w=-(v[2]*x+v[6]*y+v[10]*z+v[14]);
      if(w-r<NEAR)return w+r>0;                                  // around the eye: keep it. Behind it: gone
      const cx=(v[0]*x+v[4]*y+v[8]*z+v[12])*(p[0]<0?-1:1),cy=(v[1]*x+v[5]*y+v[9]*z+v[13])*(p[5]<0?-1:1);
      const near=w-r,far=w+r,lo=(c,s)=>s*(c-r)/(c-r<0?near:far),hi=(c,s)=>s*(c+r)/(c+r<0?far:near);
      const a=lo(cx,sx),b=hi(cx,sx),c=lo(cy,sy),d=hi(cy,sy);
      if(b<-1||a>1||d<-1||c>1)return false;
      for(let j=row(c),e=row(d);j<=e;j++)for(let i=col(a),o=j*COLS,n=col(b);i<=n;i++)if(cells[o+i])return true;
      return false;
    },
  };
}

// Calls test with the sphere of each copy until one passes. matrix: the mesh's own place, usually none.
const at=new Vector3();
export function anyCopy(mesh,test){
  const g=mesh.geometry,s=g.boundingSphere,M=mesh.instanceMatrix.array,W=mesh.matrixWorld,k=W.getMaxScaleOnAxis(),own=s.center.length()+s.radius;
  for(let i=0,o=0;i<mesh.count;i++,o+=16){
    const size=Math.max(Math.hypot(M[o],M[o+1],M[o+2]),Math.hypot(M[o+4],M[o+5],M[o+6]),Math.hypot(M[o+8],M[o+9],M[o+10]));
    at.set(M[o+12],M[o+13],M[o+14]).applyMatrix4(W);
    if(test(at,own*size*k))return true;
  }
  return false;
}

// The stretch of the view between two depths. reaches(): could the shadow of this sphere fall in there? The shadow is followed from the
// sphere down the light to below the ground. slack: how far a figure or the camera may move before the map is drawn again, and how far
// above the picture something can stand that only the lake shows.
const FLOOR=-2,all=new Matrix4();
export function shadeReach(slack=4){
  const f=new Frustum(),d=new Vector3();let from=0,to=Infinity,v=null;
  return {
    set(camera,light,near,far){
      f.setFromProjectionMatrix(all.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
      v=camera.matrixWorldInverse.elements;d.copy(light).normalize();from=near;to=far;
    },
    reaches(x,y,z,r){
      if(!v||d.y>-.02)return true;                               // no sun to follow
      const t=Math.max(0,(y+r-FLOOR)/-d.y),X=x+d.x*t,Y=y+d.y*t,Z=z+d.z*t,m=-(r+slack);
      const a=-(v[2]*x+v[6]*y+v[10]*z+v[14]),b=-(v[2]*X+v[6]*Y+v[10]*Z+v[14]);
      if(Math.max(a,b)<from+m||Math.min(a,b)>to-m)return false;
      for(let i=0;i<4;i++){const {normal:n,constant:c}=f.planes[i];if(n.x*x+n.y*y+n.z*z+c<m&&n.x*X+n.y*Y+n.z*Z+c<m)return false;}
      return true;
    },
  };
}

export class SightPipeline extends StandardDrawingPipeline{
  constructor(){super();this.mirror=null;this.mask=null;this.shades=new Map();this.on=true;this.one=new Sphere();}
  // cascades: null, or the shadow maps with the depth at which each one ends
  follow(cascades,camera,light){
    if(!cascades?.camera){this.shades.clear();return;}
    camera.updateMatrixWorld();
    if(this.shades.size!==cascades.lights.length||!this.shades.has(cascades.lights[0].shadow.camera)){
      this.shades.clear();for(const l of cascades.lights)this.shades.set(l.shadow.camera,shadeReach());
    }
    const last=cascades.lights.length-1;                         // neighbours fade into each other: some of both sides
    cascades.lights.forEach((l,i)=>this.shades.get(l.shadow.camera).set(camera,light,i?cascades.planes[i-1]*.8-2:0,i<last?cascades.planes[i]*1.2+2:Infinity));
  }
  isCulled(object,camera){
    if(super.isCulled(object,camera))return true;
    if(!this.on||!object.frustumCulled||!object.isMesh)return false;
    const mask=camera===this.mirror?this.mask:null,shade=mask?null:this.shades.get(camera),copies=object.isInstancedMesh&&object.count<=FEW&&object.geometry.boundingSphere;
    if(!copies){
      if(!mask&&!shade)return false;
      const s=this.one.copy(object.boundingSphere||object.geometry.boundingSphere).applyMatrix4(object.matrixWorld);
      return !(mask?mask.shows(s.center.x,s.center.y,s.center.z,s.radius):shade.reaches(s.center.x,s.center.y,s.center.z,s.radius));
    }
    if(object.count<2&&!mask&&!shade)return false;                       // the common sphere was the answer already
    const f=this._frustum,one=this.one;
    return !anyCopy(object,(p,r)=>{one.center.copy(p);one.radius=r;return (!f||f.intersectsSphere(one))&&(!mask||mask.shows(p.x,p.y,p.z,r))&&(!shade||shade.reaches(p.x,p.y,p.z,r));});
  }
}

// The engine writes every changed value of a small block on its own: camera, sun and fog are five writes per shader and pass.
// Each write has a fixed price, so a small block goes over as a whole.
// Tables are written again by every shader in every pass even when nothing in them changed, such as the depths at which the shadow
// maps end. What the card already has stays there.
export function wholeBlocks(backend,most=1024){
  const send=backend.updateBinding;if(!send||!backend.isWebGPUBackend)return;
  const there=new WeakMap();
  backend.updateBinding=function(b){
    if(b.isUniformsGroup){if(b.updateRanges.length>1&&b.byteLength<=most)b.clearUpdateRanges();}
    else if(!b.updateRanges?.length&&b.buffer?.byteLength<=65536&&!news(there,this.get(b).buffer,b.buffer))return;
    return send.call(this,b);
  };
}
// Remembers what a buffer on the card was given. False: it has exactly that already.
export function news(there,buffer,data){
  if(!buffer)return true;
  const now=new Uint32Array(data.buffer||data,data.byteOffset||0,data.byteLength>>2),old=there.get(buffer);
  if(old&&old.length===now.length){let i=0;while(i<now.length&&now[i]===old[i])i++;if(i===now.length)return false;old.set(now);}
  else there.set(buffer,now.slice());
  return true;
}
// WebGPU promises 16 pictures to a shader and 16 values from corner to pixel, and only as many as were asked for may be used. The richest
// surfaces of Ultra Fidelity take 17 pictures, and with the motion that TAA and TAAU need some surfaces hand over 17 values.
// Asked for is what the card has, up to 32; where it has no more than 16, everything stays as it was.
export async function roomForShaders(backend,gpu=globalThis.navigator?.gpu,most=32){
  const p=backend?.parameters;if(!gpu||!p)return;
  try{
    const adapter=await gpu.requestAdapter({powerPreference:p.powerPreference,featureLevel:'compatibility'}),ask={};
    for(const k of ['maxSampledTexturesPerShaderStage','maxInterStageShaderVariables']){const n=Math.min(most,adapter?.limits[k]||0);if(n>16)ask[k]=n;}
    p.requiredLimits={...p.requiredLimits,...ask};
  }catch{/* without a card the renderer finds its own way */}
}
