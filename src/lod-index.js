// 2 = preserve the discontinuity, but allow a collapse along its edge.
// Flag every copy in a stack, even the ones sharing the first vertex’s UV.
export function textureSeams(weld,at) {
  const locks=new Uint8Array(weld.length);
  for(let i=0;i<weld.length;i++){
    const j=weld[i];
    if(j!==i&&Math.abs(at[2*j]-at[2*i])+Math.abs(at[2*j+1]-at[2*i+1])>1/2048)
      locks[j]=2;
  }
  for(let i=0;i<weld.length;i++)locks[i]=locks[weld[i]];
  return locks;
}

function posArray(g) {
  const p=g.attributes.position;
  if(!p.isInterleavedBufferAttribute&&p.array instanceof Float32Array)return p.array;
  const data=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    data[i*3]=p.getX(i);data[i*3+1]=p.getY(i);data[i*3+2]=p.getZ(i);
  }
  return data;
}

// index buffer of a simplified copy of g (same vertices), or null when it would not save enough
export function simplifyIndex(S, g, ratio, err, minTris) {
  const src = new Uint32Array(g.index.array), tris = src.length / 3;
  if (tris < minTris * 1.6) return null;
  const target = Math.max(minTris, Math.round(tris * ratio)) * 3, pos = posArray(g);
  // Preserve UV islands even on the first pass. Faces can be coplanar
  // on the mesh while crossing completely different regions in the atlas.
  const {uv,color}=g.attributes;
  const attr=uv||color;
  let out;
  if(attr){
    const k=uv?2:3,at=new Float32Array(attr.count*k);
    for(let i=0;i<attr.count;i++){
      at[i*k]=attr.getX(i);at[i*k+1]=attr.getY(i);
      if(!uv)at[i*k+2]=attr.getZ(i);
    }
    [out]=S.simplifyWithAttributes(src,pos,3,at,k,uv?[1,1]:[.5,.5,.5],null,
      target,err,uv?['PreserveFolds']:['Permissive']);
    if(uv&&out.length>src.length*.5){
      // Let the simplifier remove duplicated hard normals. Flag true
      // UV boundaries (including coincident splits) as protected seams.
      const locks=textureSeams(S.generatePositionRemap(pos,3),at);
      [out]=S.simplifyWithAttributes(src,pos,3,at,k,[.75,.75],locks,target,
        err*1.95,['Permissive','PreserveFolds','Prune']);
    }
  }else [out]=S.simplify(src,pos,3,target,err,[]);
  return out.length < src.length * 0.75 ? out : null;
}
