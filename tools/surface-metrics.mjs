// Measure the prepared draw buffers, in world tiles and actual texels.
// Singular values of the triangle's surface-to-UV Jacobian give the two
// directional sampling densities. Count by surface area, not triangle count.
export function surfaceMetrics(geo,width=0,height=width){
  const {position:p,uv,normal,_wcol:w,_finish:finish}=geo.attributes,idx=geo.index;
  const n=idx?idx.count:p.count;
  const metrics={triangles:n/3,vertices:p.count,px:width,mapped:0,flat:0,stretched:0,sparse:0,
    invalid:0,median:0,low:0,high:0,reversed:0};
  const faces=[];
  if(n%3||!n||[normal,uv,w].some(a=>a&&a.count<p.count))metrics.invalid++;
  let area=0,mapped=0,flat=0,stretched=0,reversed=0;
  for(let i=0;i<n;i+=3){
    const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
    if(!(Math.max(a,b,c)<p.count&&Math.min(a,b,c)>=0)){metrics.invalid++;continue;}
    const x=p.getX(a),y=p.getY(a),z=p.getZ(a);
    const ax=p.getX(b)-x,ay=p.getY(b)-y,az=p.getZ(b)-z;
    const bx=p.getX(c)-x,by=p.getY(c)-y,bz=p.getZ(c)-z;
    const X=ay*bz-az*by,Y=az*bx-ax*bz,Z=ax*by-ay*bx;
    const size=Math.sqrt(X*X+Y*Y+Z*Z);
    if(!Number.isFinite(size)){metrics.invalid++;continue;}
    if(size<1e-13)continue;
    const facing=normal&&X*(normal.getX(a)+normal.getX(b)+normal.getX(c))+
      Y*(normal.getY(a)+normal.getY(b)+normal.getY(c))+
      Z*(normal.getZ(a)+normal.getZ(b)+normal.getZ(c));
    if(normal&&!Number.isFinite(facing))metrics.invalid++;
    if(facing<-.9*size)reversed+=size;
    area+=size;
    // The old vertex swatches do not sample a texture. New equipment
    // uses the same channel for a packed workshop layer and roughness.
    const tag=w?.getW(a)||0,gear=tag>=8;
    if(!uv||(!width&&!gear)||(tag>.5&&!gear&&w.getW(b)>.5&&w.getW(c)>.5))continue;
    // Workshop panels use the separate 4K inlay sheet. Their UVs are
    // normalized to the whole sheet, not to the rectangular cut.
    const trim=gear?(Math.floor(tag)-8)%32===16:
      finish?.itemSize===4&&finish.normalized&&Math.round(finish.getX(a)*255)%32===16;
    const W=trim?4096:gear?512:width,H=trim?4096:gear?512:height;
    const u=(uv.getX(b)-uv.getX(a))*W,v=(uv.getY(b)-uv.getY(a))*H;
    const s=(uv.getX(c)-uv.getX(a))*W,t=(uv.getY(c)-uv.getY(a))*H;
    const pixels=Math.abs(u*t-v*s);
    if(!Number.isFinite(pixels)){metrics.invalid++;continue;}
    mapped+=size;
    const x2=ax*ax+ay*ay+az*az,y2=bx*bx+by*by+bz*bz,xy=ax*bx+ay*by+az*bz;
    const tr=(x2*(s*s+t*t)+y2*(u*u+v*v)-2*xy*(u*s+v*t))/(size*size);
    const det=pixels/size;
    const major=Math.sqrt(.5*(tr+Math.sqrt(Math.max(0,tr*tr-4*det*det))));
    const minor=major>0?det/major:0;
    if(pixels<1e-10)flat+=size;
    else if(major>8*minor)stretched+=size;
    faces.push({size,density:Math.sqrt(det),minor});
  }
  const percent=(part,whole)=>whole?Math.round(part/whole*100000)/1000:0;
  metrics.reversed=percent(reversed,area);
  metrics.mapped=percent(mapped,area);
  metrics.flat=percent(flat,mapped);
  metrics.stretched=percent(stretched,mapped);
  if(mapped){
    faces.sort((a,b)=>a.density-b.density);
    function quantile(at){
      let sum=0;
      for(const f of faces)if((sum+=f.size)>=at*mapped)return Math.round(f.density);
    }
    metrics.low=quantile(.05);metrics.median=quantile(.5);metrics.high=quantile(.95);
    let sparse=0;
    for(const f of faces)if(f.minor<.25*metrics.median)sparse+=f.size;
    metrics.sparse=percent(sparse,mapped);
  }
  return metrics;
}
