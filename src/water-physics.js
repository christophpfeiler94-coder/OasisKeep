// This local wave simulation is purely visual. It never advances or consumes
// randomness from the lockstep game, even during a camera pan or replay.
const LIMIT = 4;
const CORNER = Math.SQRT2;

// Approximate signed distance from tile centres to the bank, in tiles.
// Two sweeps measure distances through the 8-connected grid. Treat the world
// boundary as closed so an edge-to-edge river can leave the map cleanly.
export function bankDistances(wet, width, height) {
  function sweep(seed) {
    const d = Float32Array.from(wet, q => !!q === seed ? 0 : LIMIT + .5);
    for (const step of [1,-1]) {
      for (let y=step>0?0:height-1; y>=0 && y<height; y+=step) {
        const above = y-step>=0 && y-step<height;
        for (let x=step>0?0:width-1; x>=0 && x<width; x+=step) {
          const i=y*width+x, up=i-step*width;
          if (!d[i]) continue;
          let v=d[i];
          if (x-step>=0 && x-step<width) v=Math.min(v,d[i-step]+1);
          if (above) {
            v=Math.min(v,d[up]+1);
            if (x) v=Math.min(v,d[up-1]+CORNER);
            if (x+1<width) v=Math.min(v,d[up+1]+CORNER);
          }
          d[i]=v;
        }
      }
    }
    return d;
  }
  const sea=sweep(true), land=sweep(false);
  for (let i=0;i<wet.length;i++) land[i]=wet[i]?land[i]-.5:.5-sea[i];
  return land;
}

export function distanceAt(d,width,height,x,y) {
  const u=Math.max(0,Math.min(width-1,x-.5)), v=Math.max(0,Math.min(height-1,y-.5));
  const i=Math.floor(u),j=Math.floor(v), a=i+j*width;
  const dx=+(i+1<width), dy=j+1<height?width:0;
  return (d[a]*(1-u+i)+d[a+dx]*(u-i))*(1-v+j)
    + (d[a+dy]*(1-u+i)+d[a+dy+dx]*(u-i))*(v-j);
}

// Centre a finite-difference patch on the visible shoreline. The solver is
// independent of frame rate. With c*dt/dx=.56, it stays under the 2D CFL
// limit (1/sqrt(2)). Water reflects at dry cells, the outer edge absorbs.
export function createRipples(size=192, density=12) {
  const count=size*size, side=size/density, step=1/45;
  let height=new Float32Array(count), old=new Float32Array(count);
  const wet=new Uint8Array(count), damping=new Float32Array(count);
  const pixels=new Uint8Array(count*4);
  let cx=0, cz=0, field, lag=0, life=0, drops=0, seed=1801, dirty=true;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function centre(x,z,d,width,rows) {
    if(field===d && Math.abs(x-cx)<side*.16 && Math.abs(z-cz)<side*.16) return;
    const nx=Math.round(x), nz=Math.round(z);
    const dx=Math.round((nx-cx)*density), dy=Math.round((nz-cz)*density);
    const h=new Float32Array(count), b=new Float32Array(count);
    for(let j=1;j<size-1;j++) for(let i=1;i<size-1;i++){
      const n=j*size+i, q=(j+dy)*size+i+dx;
      const u=nx+(i+.5)/density-side/2, v=nz+(j+.5)/density-side/2;
      wet[n]=+(u>=0 && v>=0 && u<width && v<rows && distanceAt(d,width,rows,u,v)>0);
      if(field && wet[n] && i+dx>=0 && i+dx<size && q>=0 && q<count){
        h[n]=height[q];b[n]=old[q];
      }
      const border=Math.min(i,j,size-1-i,size-1-j);
      damping[n]=.957 - .48*Math.max(0,1-border/9)**2;
    }
    height=h;old=b;cx=nx;cz=nz;field=d;dirty=true;
  }
  function splash(x,z,amount=.05,radius=1.35) {
    if(!field || !Number.isFinite(x+z+amount+radius)) return false;
    const u=(x-cx+side/2)*density-.5, v=(z-cz+side/2)*density-.5;
    const i=Math.round(u), j=Math.round(v);
    if(i<1 || j<1 || i>=size-1 || j>=size-1 || !wet[j*size+i]) return false;
    const r=Math.max(.6,Math.min(5,radius)), e=Math.ceil(r*2);
    for(let y=Math.max(1,j-e);y<=Math.min(size-2,j+e);y++){
      for(let x=Math.max(1,i-e);x<=Math.min(size-2,i+e);x++){
        const n=y*size+x;
        if(!wet[n]) continue;
        const t=((x-u)**2+(y-v)**2)/(r*r);
        // The small surrounding lift balances the dimple's displacement.
        const impulse=amount*(1-t)*Math.exp(-t);
        height[n]=Math.max(-.15,Math.min(.15,height[n]-impulse));
      }
    }
    life=3.5;dirty=true;return true;
  }
  function integrate() {
    for(let n=size+1;n<count-size-1;n++) {
      if(!wet[n]) continue;
      const h=height[n];
      const lap=(wet[n-1]?height[n-1]-h:0)+(wet[n+1]?height[n+1]-h:0)
        +(wet[n-size]?height[n-size]-h:0)+(wet[n+size]?height[n+size]-h:0);
      old[n]=h+((h-old[n])+.56*.56*lap)*damping[n];
    }
    const tmp=height;height=old;old=tmp;
    if((life-=step)<=0) {height.fill(0);old.fill(0);}
    dirty=true;
  }
  function encode() {
    const scale=127*density;
    for(let n=0;n<count;n++){
      const p=4*n,h=height[n];
      let dx=0, dz=0;
      if(wet[n]){
        dx=(wet[n-1]?height[n-1]:h)-(wet[n+1]?height[n+1]:h);
        dz=(wet[n-size]?height[n-size]:h)-(wet[n+size]?height[n+size]:h);
      }
      pixels[p]=Math.min(255,Math.max(1,Math.round(128+dx*scale)));
      pixels[p+1]=Math.min(255,Math.max(1,Math.round(128+dz*scale)));
      pixels[p+2]=Math.min(255,Math.max(1,Math.round(128+h*1380)));
      pixels[p+3]=Math.min(255,Math.round(Math.abs(h-old[n])*2400));
    }
    dirty=false;
  }
  function advance(dt,rain=0) {
    lag+=Math.max(0,Math.min(.2,dt));
    while(lag+1e-10>=step){
      lag-=step;
      if(rain>0) {
        drops+=rain*side*side*1.7*step;
        while(drops>=1) {drops--;splash(cx+(random()-.5)*side,cz+(random()-.5)*side,.006+random()*.008,.79);}
      }
      if(life>0) integrate();
    }
    if(!dirty) return false;
    encode();return true;
  }
  function clear(){field=null;lag=life=drops=0;seed=1801;wet.fill(0);height.fill(0);old.fill(0);dirty=true;}
  return { centre, advance, splash, clear, pixels, side, size, get x(){return cx;},get z(){return cz;},
    get height(){return height;},get active(){return life>0;} };
}

// Map a prevailing current onto the local coastline. A central difference
// alone is zero at the centre of a one-tile canal, so sample its cross
// section as well. A closed pond is still and a canal follows its axis.
// Returns two signed components in tiles per second at each wet tile.
export function currents(distances,w,h) {
  const values=new Float32Array(2*w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const n=y*w+x,d=distances[n];
    if(d<=0)continue;
    const west=x?distances[n-1]:d,east=x+1<w?distances[n+1]:d;
    const north=y?distances[n-w]:d,south=y+1<h?distances[n+w]:d;
    const dx=east-west,dy=south-north;
    const len=Math.hypot(dx,dy),depth=Math.min(1,d*.4);
    let u=.045+.017*depth,v=.023;
    if(len>1e-5){
      const cross=(u*dx+v*dy)/(len*len)*(1-depth*.55);
      u-=dx*cross;v-=dy*cross;
    }
    const blockedX=west<=0 && east<=0,blockedY=north<=0 && south<=0;
    if(blockedX)u=0;
    if(blockedY)v=0;
    if(blockedX && !blockedY)v=.108;
    if(blockedY && !blockedX)u=.108;
    values[2*n]=u;values[2*n+1]=v;
  }
  return values;
}
