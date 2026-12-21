// The dervish was scanned in a long skirt with his cuffs down at his
// sides. A few sleeve vertices are bound to the waist, and parts of the
// hem follow an ankle. Re-fit those groups on a temporary skin at load.
// All clips, bind data and the mesh in the source file stay intact.
import { Float32BufferAttribute, Vector3 } from 'three';

function smooth(a,b,x){
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

// Join UV splits for connectivity only. Below the armpits and the inner
// lining the hands and shoes are separate islands even where they overlap
// the garment in projection. Propagate a label up from the extremities.
function limbs(geo,rest){
  const {position:p}=geo.attributes,ix=geo.index.array;
  const labels=new Uint8Array(p.count),root=new Map(),edges=[];
  const id=new Uint32Array(p.count),stack=[];
  for(let i=0;i<p.count;i++){
    const {x,y}=rest[i];
    if(y>=.642)continue;
    const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
    if(!root.has(key)){
      root.set(key,i);edges[i]=[];
      if(y<.05)labels[i]=1;
      if(y>.43&&y<.51&&Math.abs(x)>.23)labels[i]=2;
      if(labels[i])stack.push(i);
    }
    id[i]=root.get(key);
  }
  for(let f=0;f<ix.length;f+=3)for(let k=0;k<3;k++){
    const a=ix[f+k],b=ix[f+(k+1)%3];
    if(rest[a].y>=.642||rest[b].y>=.642)continue;
    edges[id[a]].push(id[b]);edges[id[b]].push(id[a]);
  }
  while(stack.length){
    const i=stack.pop(),label=labels[i];
    for(const j of edges[i]){
      if(labels[j]||(label===1?rest[j].y>=.14:rest[j].y<.4))continue;
      labels[j]=label;stack.push(j);
    }
  }
  for(let i=0;i<p.count;i++)if(rest[i].y<.642)labels[i]=labels[id[i]];
  return labels;
}

export function fitDervish(mesh){
  const sk=mesh.clone(false),geo=sk.geometry=mesh.geometry.clone();
  const {position:p,skinIndex:j,skinWeight:w}=geo.attributes;
  const ids={};
  mesh.skeleton.bones.forEach((b,i)=>{ids[b.name.replace(/^mixamorig:?/,'')]=i;});
  const rest=Array.from({length:p.count},(_,i)=>
    mesh.applyBoneTransform(i,new Vector3().fromBufferAttribute(p,i)).applyMatrix4(mesh.matrixWorld));
  const group=limbs(geo,rest);
  const weights=new Float32BufferAttribute(new Float32Array(p.count*4),4);
  geo.setAttribute('skinWeight',weights);
  const set=(i,a,b,s,c='Hips',t=0)=>{
    j.setXYZW(i,ids[a],ids[b],ids[c],0);
    weights.setXYZW(i,1-s-t,s,t,0);
  };
  for(let i=0;i<p.count;i++){
    const {x,y,z}=rest[i],ax=Math.abs(x),az=Math.abs(z),side=x>0?'Left':'Right';
    if(group[i]===1){
      // A soft ankle and a short transition inside the dark lining.
      const fixed=smooth(.076,.14,y);
      set(i,side+'Foot',side+'Leg',smooth(.04,.081,y)*(1-fixed),'Hips',fixed);
    }else if(group[i]===2){
      const hand=smooth(.564,.508,y);
      set(i,side+'Arm',side+'ForeArm',smooth(.645,.565,y)*(1-hand),side+'Hand',hand);
    }else if(y<.5){
      // Blend neighbouring skirt panels by angle, easing in toward the
      // waist. Leave the lining deep inside the skirt with the hips.
      const cloth=smooth(.065,.156,Math.hypot(x,z))*smooth(.491,.26,y)*.84;
      const front=cloth*az/Math.max(1e-5,ax+az);
      set(i,'Hips',x>0?'SkirtL':'SkirtR',cloth-front,z>0?'SkirtF':'SkirtB',front);
    }else if(y<.642){
      set(i,'Hips','Spine1',smooth(.52,.632,y));
    }else if(y<.768&&ax>.048){
      set(i,'Spine2',side+'Arm',smooth(.067,.142,ax));
    }else weights.setXYZW(i,w.getX(i),w.getY(i),w.getZ(i),w.getW(i));
  }
  return {skin:sk,grip:staffGrip(rest,group,mesh.skeleton.bones[ids.RightHand])};
}

// The source hand is open, with no finger rig. Use the spread across
// the knuckles for the shaft axis. Bend the fingertips around the haft
// and keep the thumb on the other side. The bracelet stays on the wrist.
function staffGrip(rest,group,hand){
  const wrist=new Vector3().setFromMatrixPosition(hand.matrixWorld);
  const along=new Vector3(-.59,-.76,.268).normalize();
  const thick=along.clone().cross(new Vector3(-.75,.65,.29)).normalize();
  const across=thick.clone().cross(along);
  const palm=[],reach=.056,radius=.020;
  for(let i=0;i<rest.length;i++){
    if(group[i]!==2||rest[i].x>0)continue;
    const d=rest[i].clone().sub(wrist),s=d.dot(along);
    if(s<=.033)continue;
    const a=d.dot(across),depth=d.dot(thick);
    // Keep the hanging tassel and its knot separate from the fingers.
    if(a<-.021||depth>.025)continue;
    const angle=Math.max(0,s-reach)/radius;
    const thumb=smooth(.013,.029,a)*smooth(.011,-.007,depth);
    const r=radius+depth+.005;
    const x=Math.min(s,reach)+Math.sin(angle)*r;
    const z=Math.cos(angle)*r-radius;
    palm.push({i,x:x*(1-thumb)+(.042+depth*.36)*thumb,
      y:a,z:z*(1-thumb)+(.037-.85*s)*thumb,blend:smooth(.033,.06,s)});
  }
  return (pos,dy,shaft,elbow,grip)=>{
    wrist.setFromMatrixPosition(hand.matrixWorld);wrist.y+=dy;
    const forward=wrist.clone().sub(elbow);
    forward.addScaledVector(shaft,-forward.dot(shaft)).normalize();
    const out=forward.clone().cross(shaft);
    grip.copy(wrist).addScaledVector(forward,reach).addScaledVector(out,-radius);
    const point=new Vector3(),target=new Vector3();
    for(const {i,x,y,z,blend} of palm){
      target.copy(wrist).addScaledVector(forward,x).addScaledVector(shaft,y).addScaledVector(out,z);
      point.fromArray(pos,i*3).lerp(target,blend).toArray(pos,i*3);
    }
  };
}

// The original root track crosses the quaternion seam at the half turn.
// Keep rotation on the instance so the staff and hem follow true arcs
// between stored keys, even when frames are dropped.
export const whirlAngle=(elapsed,duration)=>elapsed*(2*Math.PI/duration);
