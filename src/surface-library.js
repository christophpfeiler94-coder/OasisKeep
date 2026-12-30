// The layer IDs are also used by the offline mesh builder. Keep this table
// independent of Three so that art tools and the game agree on every sample.
export const finishes=Object.freeze({
  limestone:0,sandstone:1,ashlar:2,adobe:3,
  timber:4,oak:5,palm:6,reed:7,
  linen:8,leather:9,brocade:10,cotton:11,
  endgrain:12,wicker:13,steel:14,faience:15,
  fur:16,feather:17,mail:18,lamellar:19,rope:20,rock:21,skin:22,dirt:23,
});
export const layers=Object.keys(finishes).length;
// The workshop mesh format reserves id 16 for individually mapped inlay.
// Keep earlier mesh and shader inputs stable as new layers are added.
export const inlayId=16;
export const finishId=id=>id<inlayId?id:id+1;

// Read separate greyscale panels. This prevents a WebP encoder from
// sacrificing half the resolution of either tangent-space normal channel
// through chroma subsampling, and avoids premultiplied-alpha damage.
export function surfacePixels(width,height,rgba){
  const single=width===4*height,n=width/(single?4:8);
  if(![128,512].includes(n)||height!==(single?n:n*layers/2)||rgba.length!==width*height*4)
    throw Error('Incorrect surface library dimensions');
  const count=single?1:layers,bytes=new Uint8Array(n*n*count*4);
  for(let i=0;i<count;i++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const src=4*(((i>>1)*n+y)*width+(i%2)*4*n+x),dst=4*((i*n+y)*n+x);
    bytes[dst]=rgba[src];bytes[dst+1]=rgba[src+4*n];
    bytes[dst+2]=rgba[src+8*n];bytes[dst+3]=rgba[src+12*n];
  }
  return {bytes,n};
}

// Top row to the bottom, in place.
export function turnOver(bytes,n){
  const w=4*n,row=new Uint8Array(w);
  for(let y=0;y<n>>1;y++){const a=y*w,b=(n-1-y)*w;row.set(bytes.subarray(a,a+w));bytes.copyWithin(a,b,b+w);bytes.set(row,b);}
  return bytes;
}

// Inlay relief is authored in top-down artwork coordinates. Raw GPU
// textures start at the bottom, so flip once when decoding the panels.
export function inlayPixels(width,height,rgba){
  if(![512,2048].includes(height)||width!==4*height||rgba.length!==width*height*4)
    throw Error('Incorrect inlay surface dimensions');
  const bytes=new Uint8Array(4*height*height);
  for(let y=0;y<height;y++)for(let x=0;x<height;x++){
    const src=4*(y*width+x),dst=4*((height-1-y)*height+x);
    for(let k=0;k<4;k++)bytes[dst+k]=rgba[src+k*height*4];
  }
  return bytes;
}
