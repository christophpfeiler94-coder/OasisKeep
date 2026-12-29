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

export function posArray(g) {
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

// The same for a figure whose hands have a chart of their own (hand(i): is vertex i painted from it?). Fingers are thinner than
// the error a far body may have, and would wear down to claws. They get their own share of triangles and a finer measure.
export const HAND_CHART=2048/2304; // the peasant's: a strip below his old artwork (tools/peasant/paint.py)
export function simplifyFigure(S,g,ratio,err,minTris,hand,{share=240,fine=.0026}={}) {
  const all=g.index.array,skin=[],rest=[];
  for(let t=0;t<all.length;t+=3)(hand(all[t])&&hand(all[t+1])&&hand(all[t+2])?skin:rest).push(all[t],all[t+1],all[t+2]);
  if(!skin.length)return simplifyIndex(S,g,ratio,err,minTris);
  const body=simplifyIndex(S,{index:{array:rest},attributes:g.attributes},ratio,err,minTris);
  if(!body)return null;
  const [light]=S.simplify(Uint32Array.from(skin),posArray(g),3,share*3,fine,['LockBorder']);
  const out=new Uint32Array(body.length+light.length);out.set(body);out.set(light,body.length);
  return out;
}

// Two lighter bodies of a figure from plain arrays: {index, position, uv or color, hand: 1 for every corner of a hand painted from its own
// chart}. lo for far off, about a fifth of the triangles; mid for the few steps where he is large on the screen but not looked at
// closely: there no point strays by more than about a pixel. Either is null where it would not save enough.
export function figureBodies(S,{index,position,uv,color,hand}) {
  const of=(array,k)=>({count:array.length/k,array,getX:i=>array[i*k],getY:i=>array[i*k+1],getZ:i=>array[i*k+2]});
  const g={index:{array:index},attributes:{position:of(position,3),uv:uv&&of(uv,2),color:color&&of(color,3)}};
  const body=(ratio,err,least,fingers)=>hand?simplifyFigure(S,g,ratio,err,least,i=>hand[i],fingers):simplifyIndex(S,g,ratio,err,least);
  let lo=body(.22,.0125,1400);
  const mid=lo&&body(.45,.004,3600,{share:700,fine:.0012});
  if(mid&&mid.length<=lo.length)lo=mid;                         // much sewn mail: the far body came out heavier than this one
  return {lo,mid};
}
