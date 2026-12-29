import { PHOTO_SIZES } from './flight.js';

// Capture the rendered canvas immediately after post-processing. The
// asynchronous encoder receives a snapshot, so the regular drawing buffer
// and projection can be restored in the same frame on both backends.
export function photographer(renderer,camera,terrain,terrainReady,buildings=null){
  let pending=null;
  function cancel(){
    if(!pending)return;
    pending.reject(new DOMException('Photo mode closed','AbortError'));
    pending=null;
  }
  async function prepare(shot) {
    await terrainReady;
    if(pending!==shot)return;
    if(shot.size)await Promise.all([terrain.materials.prefetch(),buildings?.()]);
    if(pending===shot)shot.ready=true;
  }
  function capture(size) {
    if(pending || !Object.hasOwn(PHOTO_SIZES,size))return Promise.reject(new Error('Invalid capture request'));
    return new Promise((resolve,reject)=>{
      const shot=pending={size:PHOTO_SIZES[size],resolve,reject,ready:false};
      prepare(shot).catch(e=>{if(pending===shot){pending=null;reject(e);}});
    });
  }
  function draw(renderFrame,w,h,ratio){
    const shot=pending;
    if(!shot?.ready) {renderFrame();return;}
    pending=null;
    const saved=camera.aspect;
    try {
      if(shot.size) {
        const [width,height]=shot.size;
        renderer.setDrawingBufferSize(width,height,1);
        camera.aspect=width/height;
        camera.updateProjectionMatrix();
      }
      renderFrame();
      renderer.domElement.toBlob(blob=>{
        if(blob?.size)shot.resolve(blob);
        else shot.reject(new Error('The image could not be encoded.'));
      },'image/png');
    }catch(error){shot.reject(error);}
    finally{
      if(shot.size) {
        renderer.setDrawingBufferSize(w,h,ratio);
        camera.aspect=saved;camera.updateProjectionMatrix();
      }
    }
  }
  // Every texture and model at its best, for a picture that takes its time (render.js, develop).
  const gather=()=>Promise.all([terrainReady.then(()=>terrain.materials.prefetch()),buildings?.()]);
  return {capture,draw,cancel,gather,get pending(){return !!pending;}};
}
