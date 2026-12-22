// Small position-based cloth simulation in banner-local coordinates.
// The hoist is held by the pole. Warp, weft and diagonal links resist
// stretch and shear, with softer two-cell links resisting sharp folds.
export function silk(width=1.13,height=.68,cols=16,rows=9){
  const pitch=cols+1,dx=width/cols,dy=height/rows;
  const points=new Float32Array(pitch*(rows+1)*3),prev=points.slice(),links=[];
  function link(x,y,X,Y,k){
    if(X<0||Y<0)return;
    const i=3*(y*pitch+x),j=3*(Y*pitch+X);
    links.push(i,j,Math.hypot((x-X)*dx,(y-Y)*dy),X?k*.5:k,X?k*.5:0);
  }
  for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
    const i=3*(y*pitch+x),u=x/cols;
    points[i]=dx*x*.986;points[i+1]=-dy*y-u*u*.063;
    points[i+2]=.04*u*Math.sin(6*u+.32*y);
    if(!x)continue;
    link(x,y,x-1,y,.94);link(x,y,x,y-1,.93);
    link(x,y,x-1,y-1,.61);
    if(y<rows)link(x,y,x-1,y+1,.61);
    link(x,y,x-2,y,.19);link(x,y,x,y-2,.16);
  }
  prev.set(points);
  const con=Float32Array.from(links),tick=1/60;
  let time=0,acc=0;
  function step(wind,phase){
    time+=tick;
    const gust=time*4.8+phase,component=Math.min(3,Math.max(0,wind));
    for(let y=0;y<=rows;y++)for(let x=1;x<=cols;x++){
      const i=3*(y*pitch+x),u=x/cols,v=y/rows;
      const front=gust-u*7+v*.54;
      const pressure=component*(.84+.23*Math.sin(gust*.49-u*1.1));
      const flutter=(4.8*Math.sin(front)+2.05*Math.cos(gust*2.08-u*16.1+v*1.74))*(.45+.73*u);
      const ax=pressure*11,ay=-3.9+.69*pressure*Math.cos(front+v),az=pressure*flutter;
      for(let d=0;d<3;d++){
        const j=i+d,now=points[j];
        points[j]+=(now-prev[j])*.97+tick*tick*(d===0?ax:d===1?ay:az);
        prev[j]=now;
      }
    }
    for(let pass=0;pass<5;pass++)for(let k=0;k<con.length;k+=5){
      const a=con[k],b=con[k+1],x=points[a]-points[b],y=points[a+1]-points[b+1],z=points[a+2]-points[b+2];
      const f=1-con[k+2]/Math.max(.0000001,Math.sqrt(x*x+y*y+z*z));
      const g=f*con[k+3],h=f*con[k+4];
      points[a]-=g*x;points[a+1]-=g*y;points[a+2]-=g*z;
      if(h){points[b]+=h*x;points[b+1]+=h*y;points[b+2]+=h*z;}
    }
    // A final sweep from the pole bounds elastic stretch under a strong gust.
    for(let y=0;y<=rows;y++)for(let x=1;x<=cols;x++){
      const i=3*(y*pitch+x),a=points[i]-points[i-3],b=points[i+1]-points[i-2],c=points[i+2]-points[i-1];
      const d=Math.sqrt(a*a+b*b+c*c);
      if(d>1.065*dx){
        const scale=1.065*dx/d;
        points[i]=points[i-3]+a*scale;points[i+1]=points[i-2]+b*scale;points[i+2]=points[i-1]+c*scale;
      }
    }
  }
  function advance(dt,wind=1,phase=0){
    acc+=Math.max(0,Math.min(.1,dt));
    let dirty=false;
    while(acc>=tick-1e-8){
      step(wind,phase);acc-=tick;dirty=true;
    }
    return dirty;
  }
  return {advance,points,cols,rows,dx,dy};
}

// A small pennant held at x = 0: a wave runs out from the pole and grows towards the fly. For markers too small for silk().
export function flutter(geo,t){
  const p=geo.attributes.position,rest=geo.userData.rest||=p.array.slice();
  for(let i=0;i<p.count;i++){
    const x=rest[3*i],y=rest[3*i+1],w=x/.42;
    p.setXYZ(i,x*(.97+.02*Math.cos(6*t-9*x)),y-.035*w*w+.012*w*Math.sin(4.3*t-7*x),
      w*(.055*Math.sin(7.1*t-11*x+2*y)+.02*Math.sin(3.7*t-5*x)));
  }
  p.needsUpdate=true;geo.computeVertexNormals();
}
