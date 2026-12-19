// Render the same real impulse in several listening environments and
// compare the decoded channels. No microphone or speakers required.
import assert from 'node:assert/strict';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const game=await hostGame({port:0}),b=await browser();
try{
  const {page,errors}=await testPage(await b.newContext(),game.url);
  await page.evaluate(()=>app.menu.show('opts','menu'));
  await page.click('#optTabs button[data-t=sound]');
  await page.selectOption('#oSpace','Headphones');
  await page.click('#oListen');
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/sound-panel.png'});
  assert.equal(await page.evaluate(()=>app.audio.spatial),'Headphones');
  await page.evaluate(()=>{
    const a=app.audio,c={x:64,y:64,yaw:0,pitch:.7,dist:5},s=app.state;
    a.frame(s,c,1);a.footstep(s,65,0,65,true);
    a.flyby(s,63,.73,64,16,.21,0,false);a.impact(62,64,.1);
    a.handleEvents(s,[{type:'arrow',from:[64,66]},{type:'hit',x:62,y:65}]);
    a.frame(s,c,0);
  });
  const result=await page.evaluate(async()=>{
    const {acousticField}=await import('./src/sound-field.js');
    const sr=44100;
    async function render(room,side,loss=0,mode='Speakers'){
      const ctx=new OfflineAudioContext(2,sr,sr);
      const fx=acousticField(ctx,ctx.destination);
      const s=ctx.createBufferSource(),impulse=ctx.createBuffer(1,440,sr);
      impulse.getChannelData(0)[0]=1;s.buffer=impulse;
      fx.connect(s,{mode,position:[side*4,0,-1.7],room,loss,cutoff:loss?970:16500,pan:side*.8},.05,true);
      s.start(.05);
      const b=await ctx.startRendering();
      return [0,1].map(i=>{
        const data=b.getChannelData(i);
        const energy=(a,z)=>data.subarray(a*sr,z*sr).reduce((sum,x)=>sum+x*x,0);
        return {dry:energy(.049,.062),early:energy(.062,.16),late:energy(.16,1)};
      });
    }
    return {desert:await render(0,-1),court:await render(1,-1),right:await render(1,1),
      wall:await render(1,-1,.88),simple:await render(1,-1,0,'Simple'),
      binaural:await render(1,-1,0,'Headphones')};
  });
  console.table(Object.entries(result).map(([name,[l,r]])=>({name,left:l.dry,right:r.dry,tail:l.late})));
  assert.ok(result.court[0].dry>result.court[1].dry*4);
  assert.ok(result.right[1].dry>result.right[0].dry*4);
  assert.ok(result.wall[0].dry<result.court[0].dry*.2);
  assert.ok(result.court[0].late>.00005&&result.court[0].late>result.desert[0].late*5);
  assert.ok(result.simple[0].late<1e-8);
  assert.ok(result.binaural[0].dry>result.binaural[1].dry*2);
  await page.selectOption('#oSpace','Simple');await page.click('#oSndReset');
  assert.equal(await page.evaluate(()=>app.audio.spatial),'Speakers');
  assert.deepEqual(errors,[]);
}finally{await b.close();await game.close();}
