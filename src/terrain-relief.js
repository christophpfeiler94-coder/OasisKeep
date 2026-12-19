import { Fn, If, Loop, Break, cameraPosition, positionWorld, vec2, vec3, float, int,
  mix, smoothstep, step, dot, clamp, normalize, dFdx, dFdy } from 'three/tsl';

// Each vertex of an infinite triangular grid owns a random UV origin.
// Neighbours share all samples along their common edge. Explicit gradients
// come from the continuous coordinates, so a change of origin cannot pull
// in a blurry mip. Corresponding material channels reuse the same offsets.
export function terrainPattern(p) {
  const skew=vec2(p.x.sub(p.y.mul(.57735027)),p.y.mul(1.15470054)).mul(.327);
  const cell=skew.floor(),a=skew.fract(),sum=a.x.add(a.y);
  const upper=step(1,sum);
  const w=vec3(sum.oneMinus().abs(),mix(a.x,a.y.oneMinus(),upper),mix(a.y,a.x.oneMinus(),upper));
  const w3=w.mul(w).mul(w);
  const weight=w3.div(dot(w3,vec3(1)).max(.0001));
  // Keep the outlines of discrete features such as clover and flowers.
  // Narrow the crossfade rather than blending two pale spots at half opacity.
  const w6=w3.mul(w3),tight=w6.div(dot(w6,vec3(1)).max(.0001));
  const hash=v=>{
    const f=vec3(v.x,v.y,v.x).mul(vec3(.1031,.103,.0973)).fract();
    const r=f.add(dot(f,f.yzx.add(33.33)));
    return r.xx.add(r.yz).mul(r.zy).fract();
  };
  const ua=hash(cell.add(upper)),ub=hash(cell.add(vec2(1,0))),uc=hash(cell.add(vec2(0,1)));
  const dominant=mix(mix(ua,ub,step(weight.x,weight.y)),uc,step(weight.x.max(weight.y),weight.z));
  const influence=smoothstep(.57,.84,weight.x.max(weight.y).max(weight.z));
  const x=dFdx(p),y=dFdy(p);
  function paint(sample,scale,shift,clover=false) {
    const weights=clover===true?tight:clover===false?weight:clover.select(tight,weight);
    const uv=(shift?p.add(shift):p).div(scale);
    const dx=x.div(scale),dy=y.div(scale);
    const tap=(q,k)=>sample(uv.add(q)).grad(dx,dy).mul(k);
    return tap(ua,weights.x).add(tap(ub,weights.y)).add(tap(uc,weights.z));
  }

  // Trace the eye ray in a thin relief layer. Fade out at grid intersections,
  // grazing angles and distant mips. The final secant step avoids stair-steps.
  function relief(materials,id,scale,strength) {
    const start=p.div(scale).add(dominant),dx=x.div(scale),dy=y.div(scale);
    const V=normalize(cameraPosition.sub(positionWorld));
    const opacity=strength.mul(influence).mul(smoothstep(.08,.27,V.y));
    const path=V.xz.mul(float(.016).div(V.y.max(.23))).mul(opacity);
    return Fn(()=>{
      const result=vec2(0).toVar();
      If(opacity.greaterThan(.025),()=>{
        const above=float(.5).toVar(),previous=float(1).toVar();
        const coord=path.div(scale);
        Loop(9,({i})=>{
          const level=float(i).mul(-.125).add(.5);
          const h=materials.height(int(id),start.add(coord.mul(level)),dx,dy);
          const diff=level.add(.5).sub(h);
          If(diff.lessThanEqual(0),()=>{
            const f=clamp(previous.div(previous.sub(diff).max(.001)),0,1);
            result.assign(path.mul(mix(above,level,f)));
            Break();
          });
          above.assign(level);previous.assign(diff);
        });
      });
      return result;
    })();
  }
  return {paint,relief};
}
