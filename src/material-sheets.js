// Colour panels are RGBA. A linear data panel is four side-by-side
// greyscale images, preserving all four channels through WebP and canvas.
import { fetchAgain } from './fetch-again.js';
export function unpackRelief(rgba,n,bytes,offset=0){
  if(rgba.length!==16*n*n||bytes.length<offset+4*n*n)throw Error('Incorrect surface strip');
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=4*(y*4*n+x),b=offset+4*(y*n+x);
    bytes[b]=rgba[a];bytes[b+1]=rgba[a+4*n];
    bytes[b+2]=rgba[a+8*n];bytes[b+3]=rgba[a+12*n];
  }
}

export function readSheet(image,canvas,{n,count,columns,planar}){
  const w=planar?4*n:n;
  if(image.width!==columns*w||image.height!==n*Math.ceil(count/columns))
    throw Error('Incorrect material sheet size');
  canvas.width=w;canvas.height=n;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('No material canvas');
  const bytes=new Uint8Array(4*n*n*count);
  // Only allocate readback memory for one layer at a time.
  for(let i=0;i<count;i++){
    ctx.drawImage(image,i%columns*w,Math.floor(i/columns)*n,w,n,0,0,w,n);
    const pixels=ctx.getImageData(0,0,w,n).data;
    if(planar)unpackRelief(pixels,n,bytes,i*4*n*n);
    else bytes.set(pixels,i*4*n*n);
  }
  canvas.width=canvas.height=1;
  return bytes;
}

// Keep downloads on the main thread for normal HTTP cache semantics.
// A worker handles the large WebP decode and pixel rearrangement, then
// transfers ownership of the GPU input buffer without copying it.
export async function materialSheet(url,n,count,columns,planar=true){
  const response=await fetchAgain(url);
  if(!response.ok)throw Error('Missing material sheet '+url.pathname);
  const blob=await response.blob(),layout={n,count,columns,planar};
  if(n>=512&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
    let worker;
    try{
      worker=new Worker(new URL('./material-worker.js',import.meta.url),{type:'module'});
      const data=await new Promise(resolve=>{
        worker.onmessage=event=>resolve(event.data);
        worker.onerror=e=>{e.preventDefault();resolve(null);};
        worker.onmessageerror=()=>resolve(null);
        worker.postMessage({blob,layout});
      });
      if(data)return data;
    }catch{ /* Worker unavailable under this site's content policy. */ }
    finally{worker?.terminate();}
  }
  const image=new Image(),src=URL.createObjectURL(blob);
  try{
    image.src=src;await image.decode();
    return readSheet(image,document.createElement('canvas'),layout);
  }finally{URL.revokeObjectURL(src);}
}
