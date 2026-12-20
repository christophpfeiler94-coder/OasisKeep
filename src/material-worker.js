import { readSheet } from './material-sheets.js';

self.onmessage=async({data:{blob,layout}})=>{
  let image;
  try{
    image=await createImageBitmap(blob);
    const bytes=readSheet(image,new OffscreenCanvas(1,1),layout);
    self.postMessage(bytes,[bytes.buffer]);
  }catch{
    // The main thread can decode using an HTML image instead.
    self.postMessage(null);
  }finally{image?.close();}
};
