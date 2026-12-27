// Chromium touch dispatch exercises the real canvas and toolbar listeners.
// The battle clock stays still to make order and cost checks unambiguous.
import assert from 'node:assert/strict';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const host=await hostGame({port:0}),b=await browser();
const ctx=await b.newContext({hasTouch:true,isMobile:true});
try{
  const {page,errors}=await testPage(ctx,host.url,{viewport:{width:960,height:680}});
  page.setDefaultTimeout(10000);
  const cdp=await ctx.newCDPSession(page);
  const dispatch=(type,points,timestamp)=>cdp.send('Input.dispatchTouchEvent',{
    type:'touch'+type,timestamp,touchPoints:points.map(([x,y],id)=>({x,y,id:id+1}))
  });
  const touch=(type,...points)=>dispatch(type,points);
  const drag=async(a,b)=>{
    // Sample one quick swipe. Waiting for the renderer to acknowledge
    // each event can otherwise turn a pan into a long press on slow GPUs.
    const t=Date.now()/1000;
    await dispatch('Start',[a],t);
    await dispatch('Move',[b],t+.032);
    await dispatch('End',[],t+.064);
  };
  const button=action=>page.locator('#touchBar [data-action="'+action+'"]');
  const use=action=>button(action).tap();
  const tap=([x,y])=>page.touchscreen.tap(x,y);
  const state=()=>page.evaluate(()=>{
    app.input.frame(.016);
    app.input.drawRoutes();
    return {selected:[...app.sel.units],orders:s.journal.orders.map(o=>o[2]),wood:s.res.wood,cues:window.cues,
      mode:app.mode.kind,cam:{...app.R.cam},preview:document.getElementById('hint').textContent};
  });
  const setup=await page.evaluate(async()=>{
    const {spawnUnit}=await import('./src/core.js'),{TERRAIN}=await import('./src/defs.js');
    const {Vector3}=await import('three');
    app.start();
    const s=window.s=app.state,R=app.R;
    // Observe the actual commands sent by the touch UI to the mixer.
    const ui=app.audio.ui;
    window.cues=[];
    app.audio.ui=(name,...args)=>{window.cues.push(name);return ui(name,...args);};
    s.units.clear();s.map.terrain.fill(TERRAIN.SAND);s.map.trees.fill(0);s.mapVersion++;s.navVersion++;
    const army=[spawnUnit(s,'archer',0,62,64),spawnUnit(s,'archer',0,63.4,64),spawnUnit(s,'spearman',0,65.1,64)];
    const foe=spawnUnit(s,'swordsman',1,67,64);
    Object.assign(R.cam,{x:64,y:64,yaw:0,pitch:.93,dist:20});
    R.resize();app.ui.update();R.frame(s,0,.01);app.input.frame(.016);
    const screen=window.screenPoint=(x,y,h=.3)=>{
      const p=new Vector3(x,h,y).project(R._dbg.camera);
      const rect=document.getElementById('view').getBoundingClientRect();
      return [rect.left+rect.width*(.5+.5*p.x),rect.top+rect.height*(.5-.5*p.y)].map(Math.round);
    };
    return {touch:app.input.touch,ids:army.map(u=>u.id),archer:screen(62,64),foe:screen(67,64),enemy:foe.id};
  });
  assert.equal(setup.touch,true);
  // Finish the software renderer's first frame before the timed double tap.
  await page.screenshot();
  await tap(setup.archer);
  const first=await state();
  assert.deepEqual(first.selected,setup.ids.slice(0,1));
  assert.ok(first.cues.includes('equip'));
  // The first HUD rebuild can exceed the double-tap window on a software
  // renderer under load. Dispatch the pair back to back with the HUD ready.
  await page.screenshot();
  await tap(setup.archer);await tap(setup.archer);
  assert.deepEqual((await state()).selected,setup.ids.slice(0,2));
  await use('box');
  await drag([318,273],[596,396]);
  assert.deepEqual((await state()).selected,setup.ids);
  await tap([529,188]);
  const move=await state();
  assert.equal(move.orders.length,1);
  assert.equal(move.orders[0][0],'move');
  assert.equal(move.cues.filter(name=>name==='order').length,1);
  await tap(setup.foe);
  const attack=await state();
  assert.equal(attack.orders.at(-1)[0],'attack');
  assert.equal(attack.orders.at(-1)[2],setup.enemy);
  assert.equal(attack.cues.filter(name=>name==='attackOrder').length,1);
  await use('line');
  await drag([325,182],[565,226]);
  const formed=await state();
  assert.equal(formed.orders.at(-1)[0],'move');
  assert.ok(formed.orders.at(-1).at(-1).width>3);
  assert.equal(formed.orders.length,3);
  await use('follow');
  assert.equal((await state()).mode,'follow');
  await use('camera');
  assert.equal((await state()).mode,'select');
  assert.equal(await page.evaluate(()=>app.input.following),true);
  await drag([570,325],[483,280]);
  assert.equal(await page.evaluate(()=>app.input.following),false);
  assert.ok((await state()).cam.x>64);
  await use('clear');
  console.log('Selection, attack, formation, follow and command sounds tested');
  await page.evaluate(()=>app.setMode({kind:'build',type:'hovel'}));
  await tap([420,203]);
  const afterTap=await state();
  assert.equal(afterTap.wood,formed.wood);
  assert.ok(await button('place').isEnabled(),afterTap.preview);
  await use('rotate');await use('place');
  const built=await state();
  assert.ok(built.wood<formed.wood);
  assert.equal(built.orders.length,4);
  const [name,type,[x,y],rot]=built.orders.at(-1);
  assert.deepEqual([name,type,rot],['place','hovel',1]);
  assert.ok(await button('place').isDisabled());
  await use('cancel');
  await page.evaluate(()=>app.setMode({kind:'demolish'}));
  const site=await page.evaluate(([x,y])=>screenPoint(x+1,y+1,.63),[x,y]);
  await tap(site);
  assert.equal((await state()).orders.length,4);
  await use('remove');
  assert.equal((await state()).orders.at(-1)[0],'raze');
  await use('cancel');
  await page.evaluate(()=>app.setMode({kind:'build',type:'road'}));
  await drag([343,225],[639,225]);
  const route=await state();
  assert.equal(route.orders.length,5);
  assert.ok(await button('place').isEnabled(),route.preview);
  await use('place');
  const roads=await state();
  assert.ok(roads.orders.length>7);
  assert.ok(roads.orders.slice(5).every(o=>o[0]==='place'&&o[1]==='road'));
  console.log('Preview, rotation, confirmation, demolition and road placement tested');
  await touch('Start',[390,290]);
  await touch('Move',[415,290]);
  await touch('Start',[415,290],[553,290]);
  await touch('Move',[336,255],[656,335]);
  await touch('End');
  const pinched=await state();
  assert.equal(pinched.orders.length,roads.orders.length);
  assert.ok(pinched.cam.dist<roads.cam.dist-.25);
  assert.ok(pinched.cam.yaw>roads.cam.yaw+.1);
  assert.ok(await button('place').isDisabled(),pinched.preview);
  await touch('Start',[424,320]);await touch('Cancel');
  assert.ok(await button('place').isDisabled());
  await use('cancel');
  await use('hide');
  assert.ok(await page.locator('#build').isHidden());
  await use('show');
  assert.ok(await page.locator('#build').isVisible());
  console.log('Pan, pinch, twist, cancellation and HUD controls tested');
  await page.locator('#photoBtn').tap();
  const initial=await page.evaluate(()=>({...app.photo.eye}));
  await drag([535,151],[588,186]);
  const look=await page.evaluate(()=>({...app.photo.eye}));
  assert.ok(look.yaw<initial.yaw&&look.pitch>initial.pitch);
  await touch('Start',[390,169],[545,170]);
  await touch('Move',[338,192],[616,185]);await touch('End');
  const flown=await page.evaluate(()=>({...app.photo.eye}));
  assert.ok(Math.abs(flown.h-look.h)>.2);
  await tap([500,171]);await tap([501,170]);
  assert.ok(await page.locator('#photoTools').isHidden());
  await tap([500,171]);await tap([501,170]);
  await page.locator('#closePhoto').tap();
  assert.equal(await page.evaluate(()=>app.photo.active),false);
  assert.equal((await state()).orders.length,roads.orders.length);
  await page.evaluate(()=>{
    app.select([...s.units.keys()].slice(0,3),0);
    Object.assign(app.R.cam,{x:64,y:64,yaw:0,pitch:.93,dist:20});
    app.R.frame(s,0,.01);
  });
  await state();
  await use('queue');
  await tap([541,176]);
  await use('line');
  await drag([290,219],[503,278]);
  const queued=await state();
  assert.deepEqual(queued.orders.slice(-2).map(o=>[o[0],o[2][0]]),[['queue','move'],['queue','move']]);
  assert.ok(queued.orders.at(-1)[2][3].width>2,JSON.stringify(queued.orders.at(-1)));
  assert.equal(await button('queue').getAttribute('aria-pressed'),'true');
  assert.deepEqual(await page.locator('#orderRoute text:visible').allTextContents(),['1','2']);
  await use('queue');
  assert.equal(await button('queue').getAttribute('aria-pressed'),'false');
  for(const [width,height] of [[390,844],[844,390],[335,620],[1024,768]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{app.ui.update();app.input.frame(.016);});
    for(const tab of ['Army','Stance','Formation','Orders']){
      const current=page.getByRole('button',{name:tab,exact:true}).and(page.locator('.battleTabs button'));
      await current.tap();
      await page.waitForFunction(t=>document.querySelector('.battleTabs [aria-pressed=true]')?.textContent===t,tab);
      // Wait until the browser has resized the scaled HUD and run its
      // ResizeObserver before measuring a change of device orientation.
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const bounds=await page.evaluate(()=>{
        const r=id=>document.querySelector(id).getBoundingClientRect();
        const bar=r('#touchBar'),orders=r('#combat'),top=r('#top');
        return [bar.top>top.bottom,orders.bottom<=innerHeight+1,bar.bottom<=orders.top+.5,
          orders.right<=innerWidth+1,document.documentElement.scrollWidth===innerWidth];
      });
      assert.ok(bounds.every(Boolean),`${width} ${tab} layout ${bounds}`);
    }
  }
  await page.getByRole('button',{name:'Clear route',exact:true}).tap();
  assert.equal((await state()).orders.at(-1)[0],'unqueue');
  assert.ok(await page.locator('#orderRoute').isHidden());
  await page.setViewportSize({width:1120,height:760});
  await page.evaluate(()=>{app.R.resize();app.R.frame(s,0,.01);});
  await page.keyboard.down('Shift');
  await page.mouse.click(395,185,{button:'right'});
  await page.mouse.move(473,212);await page.mouse.down({button:'right'});
  await page.mouse.move(630,210,{steps:5});await page.mouse.up({button:'right'});
  await page.keyboard.press('g');await page.keyboard.up('Shift');
  await page.mouse.click(708,296,{button:'right'});
  const desktop=await state();
  assert.deepEqual(desktop.orders.slice(-3).map(o=>[o[0],o[2]?.[0]]),
    [['queue','move'],['queue','move'],['queue','amove']]);
  assert.ok(await page.locator('#orderRoute').isVisible());
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/orders.png'});
  await page.keyboard.press('Backspace');
  assert.equal((await state()).orders.at(-1)[0],'unqueue');
  assert.ok(await page.locator('#orderRoute').isHidden());
  console.log('Touch and mouse waypoint controls, overlays, attack-move and clearing tested');
  assert.deepEqual(errors,[]);
  console.log('Photo controls and all four combat tabs tested in four viewport sizes');
}finally{await b.close();await host.close();}
