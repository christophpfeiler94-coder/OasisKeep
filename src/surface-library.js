// The layer IDs are also used by the offline mesh builder. Keep this table
// independent of Three so that art tools and the game agree on every sample.
export const finishes=Object.freeze({
  limestone:0,sandstone:1,ashlar:2,adobe:3,
  timber:4,oak:5,palm:6,reed:7,
  linen:8,leather:9,brocade:10,cotton:11,
  endgrain:12,wicker:13,steel:14,faience:15,
});
export const layers=Object.keys(finishes).length;

// Read separate greyscale panels. This prevents a WebP encoder from
// sacrificing half the resolution of either tangent-space normal channel
// through chroma subsampling, and avoids premultiplied-alpha damage.
export function surfacePixels(width,height,rgba){
  const n=width/4;
  if(![128,512].includes(n)||![n,n*layers].includes(height)||rgba.length!==width*height*4)
    throw Error('Incorrect surface library dimensions');
  const bytes=new Uint8Array(n*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<n;x++){
    const src=4*(y*width+x),dst=4*(y*n+x);
    bytes[dst]=rgba[src];bytes[dst+1]=rgba[src+4*n];
    bytes[dst+2]=rgba[src+8*n];bytes[dst+3]=rgba[src+12*n];
  }
  return {bytes,n};
}
