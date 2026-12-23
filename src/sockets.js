// A baked character no longer exposes the rig at draw time. Follow the
// *same* helmet vertices across keys, even when a quiver crosses the head.
// Work is cached per mesh, independent of army size or frame rate.
import { Vector3, Matrix4, Quaternion } from 'three';

const reference = new WeakMap(), sockets = new WeakMap();
function helmet(base,like=base) {
  let ref=reference.get(base);
  if(ref)return ref;
  const {position:p,_wcol:w}=base.attributes;
  const wide=like.userData.crownWidth||.18; // a unit with a long shaft upright beside his head names a narrower band
  const body=i=>Math.abs(p.getZ(i))<wide && !(w && w.getW(i)>.5);
  let top=0;
  for(let i=0;i<p.count;i++)if(body(i))top=Math.max(top,p.getY(i));
  // Compensate for asymmetrical vertex density at seams and hard edges.
  const ids=[],min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
  const v=new Vector3(),mean=new Vector3();
  for(let i=0;i<p.count;i++){
    if(p.getY(i)<top-.02 || !body(i))continue;
    ids.push(i);
    v.fromBufferAttribute(p,i);
    min.min(v);max.max(v);mean.add(v);
  }
  if(!ids.length)return {ids,mean,offset:new Vector3(0,top,0),taper:0};
  mean.multiplyScalar(1/ids.length);
  const offset=min.add(max).multiplyScalar(.5).setY(top).sub(mean);
  // How far below its tip the helmet is as wide as a fitting's foot: a flat cap at once, a tall spike well down.
  let taper=.075;
  for(let i=0;i<p.count;i++){
    const d=top-p.getY(i);
    if(d<taper&&body(i)&&Math.hypot(p.getX(i)-mean.x-offset.x,p.getZ(i)-mean.z-offset.z)>.026)taper=d;
  }
  ref={ids,mean,offset,taper};
  reference.set(base,ref);
  return ref;
}

// Cross-covariance of the cap in its two widest axes. Orthonormalise
// before interpolation so a nod or turn never stretches the accessory.
function basis(p,q,ids,mean) {
  const x=new Vector3(),z=new Vector3(),v=new Vector3();
  for(const i of ids){
    v.fromBufferAttribute(p,i);
    x.addScaledVector(v,q.getX(i)-mean.x);
    z.addScaledVector(v,q.getZ(i)-mean.z);
  }
  x.normalize();
  const y=new Vector3().crossVectors(z,x).normalize();
  if(y.lengthSq()<.5)return new Quaternion();
  z.crossVectors(x,y);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).normalize();
}
export function crown(geometry,base=geometry,like=base) {
  let socket=sockets.get(geometry);
  if(socket && socket.base===base)return socket;
  let ref=helmet(base,like);
  const {position:p,uv}=geometry.attributes, {position:q,uv:uv0}=base.attributes;
  // Some job and tool variants are separate bakes. Do not mix their indices.
  if(geometry!==base && ref.ids.some(i=>i>=p.count || uv0 && (!uv ||
      Math.abs(uv0.getX(i)-uv.getX(i))+Math.abs(uv0.getY(i)-uv.getY(i))>.0005)))
    return crown(geometry,geometry,base);
  const {ids,mean,offset}=ref;
  const at=new Vector3(),v=new Vector3();
  for(const i of ids)at.add(v.fromBufferAttribute(p,i));
  at.multiplyScalar(1/(ids.length||1));
  ref.rotation ||= basis(q,q,ids,mean).invert();
  const tilt=basis(p,q,ids,mean).multiply(ref.rotation);
  at.add(offset.clone().applyQuaternion(tilt));
  socket={base,at,tilt,taper:ref.taper};
  sockets.set(geometry,socket);
  return socket;
}

// The torso twist, breathing, buckling and body pitch must exactly match
// PoseMaterial and the unit's instance matrix. Shared scratch objects.
const pivot=new Vector3(),turn=new Matrix4(),spin=new Quaternion();
export function headMatrix(out,M,index,a,b,t,twist,knee,sway) {
  spin.slerpQuaternions(a.tilt,b.tilt,t);
  pivot.lerpVectors(a.at,b.at,t);
  turn.makeRotationY(-twist);
  pivot.applyMatrix4(turn);
  pivot.x+=sway-.05*knee;
  pivot.y-=.145*knee;
  out.fromArray(M,16*index).multiply(turn.setPosition(pivot));
  return out.multiply(turn.makeRotationFromQuaternion(spin));
}
