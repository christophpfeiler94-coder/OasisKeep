// The cloud and some remote desktops expose a software Dawn adapter that
// can render offscreen yet cannot present a swap chain. Prefer the browser's
// WebGL path in that case. No user agent checks or vendor allow lists.
export async function webGLFirst(gpu,preference) {
  if(preference==='webgl'||!gpu)return true;
  if(preference==='webgpu')return false;
  try {
    const adapter=await gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adapter)return true;
    const info=adapter.info||{};
    return !!(info.isFallbackAdapter || adapter.isFallbackAdapter ||
      /swiftshader|llvmpipe|lavapipe|software rasterizer/i.test((info.architecture||'')+' '+(info.description||'')));
  }catch{return true;}
}
// Surfaces of the game use up to the sixteen pictures a shader may count on. A photograph (src/darkroom.js) lays one more over each, so
// ask for as many as the card has. Nothing changes where it has no more.
export async function roomyLimits(gpu){
  try{
    const most=(await gpu.requestAdapter({powerPreference:'high-performance'}))?.limits?.maxSampledTexturesPerShaderStage;
    return most>16?{maxSampledTexturesPerShaderStage:Math.min(most,32)}:{};
  }catch{return {};}
}
export const graphicsChoice=()=>{
  try{return localStorage.getItem('oasiskeep.gpu')||'auto';}catch{return 'auto';}
};
export const graphicsLabel=v=>({webgl:'WebGL 2',webgpu:'WebGPU',auto:'Auto'})[v]||'Auto';

export async function graphicsRecovery(app) {
  const recover='oasiskeep.resumeGraphics';
  // A reload can restore a local match. Keep the ordinary save slots intact.
  let slot;
  try{slot=sessionStorage.getItem(recover);sessionStorage.removeItem(recover);}catch{}
  if(slot && /^graphics-\d+$/.test(slot)){
    try{
      await app.load(slot);app.setSpeed(0);
      const {deleteSave}=await import('./save.js');
      await deleteSave(slot);
    }catch(e){console.warn('Could not restore a saved battle after the renderer stopped.',e);}
  }
  app.R.deviceLost.then(async info=>{
    app.photo.close();app.woodcutter?.close();
    if(!app.net.playing)app.setSpeed(0);
    const dialog=document.createElement('dialog');
    dialog.className='pnl graphicsRecovery';
    const title=document.createElement('h2'),body=document.createElement('p'),reload=document.createElement('button');
    title.textContent='Graphics connection lost';
    const resume=app.canSave(),next=app.R.backend==='WebGPU'?'webgl':'auto';
    body.textContent=resume?'The battle is paused. You can save it and reopen the game with '+graphicsLabel(next)+'.':
      app.net.playing?'Reloading will leave the online battle.':'Reopen the game to restore the picture.';
    reload.textContent=resume?'Save and reopen':'Reopen';
    reload.className='menubtn';
    reload.onclick=async()=>{
      reload.disabled=true;
      try{
        localStorage.setItem('oasiskeep.gpu',next);
        if(resume){
          const key='graphics-'+Date.now();
          if(!await app.save(key))throw new Error('No active save');
          sessionStorage.setItem(recover,key);
        }
        location.reload();
      }catch(e){
        reload.disabled=false;
        body.textContent='Storage is unavailable. The game has stayed open so you can retry.';
      }
    };
    dialog.append(title,body,reload);
    document.body.append(dialog);dialog.showModal();
    console.warn('Graphics stopped',info?.api,info?.reason);
  });
}
