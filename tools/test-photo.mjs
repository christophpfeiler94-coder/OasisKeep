// The Photograph button from the first press to the saved file, on the real graphics card: node tools/test-photo.mjs (API=webgl without one).
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { openLab } from './fidelity/lab.mjs';
const out=process.env.SHOTS||'artifacts/photo';mkdirSync(out,{recursive:true});
const lab=await openLab({width:1280,height:800,api:process.env.API||'webgpu',quiet:true}),{page}=lab;
page.setDefaultTimeout(240000);
const settings=()=>page.evaluate(()=>{const R=lab.R,d=R._dbg;return [R.shadows,R.profile,R.resolution,R.detail,R.ao,R.fidelity,R.shadowSize,d.atmosphere.globe.intensity.toFixed(4),d.sun.intensity.toFixed(4),d.renderer.domElement.width];});
const says=()=>page.textContent('#photoInfo'),press=id=>page.evaluate(id=>document.getElementById(id).click(),id);
const collecting=()=>page.waitForFunction(()=>/^Collecting light/.test(document.getElementById('photoInfo').textContent));
try{
  await page.evaluate(async()=>{
    lab.view('sliceclose');await lab.settle(6);
    lab.R._dbg.renderer.domElement.style.zIndex=0;lab.app.setSpeed(0);
    lab.app.photo.open();setInterval(()=>lab.R.frame(lab.app.state,0,1/60),30);
  });
  await page.waitForTimeout(3000);
  const before=await settings();
  let got=page.waitForEvent('download');
  await press('photoDevelop');await collecting();
  assert.equal(await page.isDisabled('#photoSave'),true);
  await page.screenshot({path:out+'/button-1-growing.png'});console.log(await says());
  await press('photoDevelop');                                 // Save now
  assert.match((await got).suggestedFilename(),/^OasisKeep-.*\.png$/);
  await page.waitForFunction(()=>!document.getElementById('photoPrint').hidden);
  await page.waitForTimeout(300);await page.screenshot({path:out+'/button-2-saved.png'});console.log(await says());
  await press('photoPrint');await page.waitForTimeout(3000);
  assert.equal(await page.isHidden('#photoPrint'),true);
  assert.deepEqual(await settings(),before,'every setting is as it was');
  assert.equal(await page.isDisabled('#photoSave'),false);
  await page.screenshot({path:out+'/button-3-after.png'});
  await press('photoDevelop');await collecting();
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.getElementById('photoDevelop').textContent==='Photograph');
  assert.equal(await page.evaluate(()=>lab.app.photo.active),false);
  console.log('Photograph: made, saved, put away and given up.');
  if(lab.problems.length)console.log('problems',[...new Set(lab.problems)].slice(0,6).map(x=>x.slice(0,300)));
}finally{await lab.close();}
