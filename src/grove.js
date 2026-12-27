// The offline Blender exporter writes an indexed, y-up mesh with a small
// palette per vertex. Every climate shares one set of UV coordinates.
export const GROVE=['palm','palm2','palmcluster','acacia','shrub','shrub2','scrubpatch','datepalm','cypress'];
export const isBush=name=>name==='shrub'||name==='shrub2'||name==='scrubpatch';
export async function decodeGrove(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer=await new Response(stream).arrayBuffer(),raw=new Uint8Array(buffer);
  const view=new DataView(buffer),reader=new TextDecoder();
  const fail=()=>{throw Error('Invalid grove mesh');};
  if(reader.decode(raw.subarray(0,4))!=='OGV1'||view.getUint16(4,true)!==3*GROVE.length)fail();
  const parts=Object.create(null);
  let p=6;
  for(let i=0;i<3*GROVE.length;i++){
    const name=GROVE[Math.floor(i/3)]+i%3;
    if(reader.decode(raw.subarray(p,p+16)).split('\0')[0]!==name)fail();
    const n=view.getUint32(p+16,true),k=view.getUint32(p+20,true);
    p+=24;
    if(n===0||n>65535||k===0||k%3||k>n*9||p+18*n+k*2>raw.length)fail();
    const pos=new Float32Array(3*n),uv=new Float32Array(2*n);
    const tint=new Uint8Array(3*n),rig=new Uint8Array(4*n);
    for(let j=0;j<n;j++,p+=18){
      for(let d=0;d<3;d++){
        pos[3*j+d]=view.getInt16(p+2*d,true)/8192;
        tint[3*j+d]=raw[p+10+d];
      }
      uv[2*j]=view.getUint16(p+6,true)/65535;
      uv[2*j+1]=view.getUint16(p+8,true)/65535;
      for(let d=0;d<4;d++)rig[4*j+d]=raw[p+13+d];
    }
    const index=new Uint16Array(buffer,p,k);
    for(let j=0;j<k;j++)if(index[j]>=n)fail();
    parts[name]={pos,uv,tint,rig,index};
    p+=k*2;
  }
  if(p!==raw.length)fail();
  return parts;
}

// Decide in projected pixels. Keep a dead band at each boundary so
// dynamic resolution and small movements don't rattle the crown.
export function groveLevel(pixels,previous,small,low=false){
  if(!low&&pixels>(small?(previous===0?78:106):(previous===0?317:416)))return 0;
  if(pixels>(small?(previous===2?24:17):(previous===2?97:72)))return 1;
  return 2;
}

// Lean only the crown away from neighbouring buildings. The woodcutter
// and the cut stump both depend on an invariant trunk position.
export function treeSite(x,y,w,h,occupied,oasis,c){
  let dx=0,dz=0,walls=0;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    if(x+i<0||y+j<0||x+i>=w||y+j>=h||(!i&&!j))continue;
    if(occupied[(y+j)*w+x+i]){
      dx-=i;dz-=j;walls++;
    }
  }
  const kind=walls?'palm':!oasis&&c<.19?'acacia':!oasis&&c<.42?'palm2':
    c>.8?'palmcluster':c>.5?'palm2':'palm';
  return {kind,leanX:Math.sign(dx)*.192,leanZ:Math.sign(dz)*.192,
    width:walls?(!dx&&!dz?.55:.72):1};
}

// The cypresses in the planters of the two brick monuments and of the garden: where each
// stands from the middle of the plot, how high its soil lies and how tall
// it is, all in tiles. tools/timurid and tools/civic/garden.py build the
// planters to match.
export const COURT_TREES={
  kalyan:[[-.3,2.46,.07,.93],[1.46,2.46,.07,.87],[-2.64,-.24,.07,.89]],
  shahizinda:[[-2.26,2.06,.074,.94],[2.26,2.06,.074,.88],[2.64,2.38,.074,.74],
    [-2.62,2.42,.074,.78],[-2.64,-1.26,.79,.7],[2.68,-1.69,1.29,.68]],
  garden:[[-.775,-.77,.285,.98],[.775,-.77,.285,.92],[-.81,.81,.05,.62],[.81,.81,.05,.58]]
};
export function courtTrees(b){
  const a=(b.rot||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
  return (COURT_TREES[b.type]||[]).map(([x,z,y,h],i)=>({y,h,yaw:i*2.4+a,
    x:b.x+b.w/2+x*c+z*s,z:b.y+b.h/2-x*s+z*c}));
}
