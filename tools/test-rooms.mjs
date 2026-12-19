// End-to-end play between separate browser contexts. Neither WebSocket
// nor game orders are mocked. --tabs exercises static hosting instead.
import assert from 'node:assert/strict';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
const tabs=process.argv.includes('--tabs');
const shots=process.env.SHOTS;
const game=await hostGame({port:0});
const b=await browser();
const context=await b.newContext();
const players=[],errors=[];
try{
  for(const [i,nick,house] of [[0,'Nisa','seljuk'],[1,'Balkh','samanid']]){
    const ctx=i===0||tabs?context:await b.newContext();
    const {page,errors:issues}=await testPage(ctx,game.url,{tabs});
    errors.push(issues);players.push(page);
    await page.evaluate(()=>app.menu.show('mp','menu'));
    await page.fill('#mpName',nick);await page.selectOption('#mpHouse',house);
    if(!i){
      await page.click('#mpOpen');
      await page.waitForFunction(()=>app.net.lobby?.players?.length);
      assert.equal(await page.evaluate(()=>app.net.transport),tabs?'tabs':'local');
      if(shots)await page.screenshot({path:shots+'/open-room.png'});
    }else{
      const code=await players[0].textContent('#mpShow');
      await page.fill('#mpCode',code);await page.click('#mpJoin');
    }
  }
  const both=fn=>Promise.all(players.map(fn)),[host,guest]=players;
  await both(p=>p.waitForFunction(()=>app.net.lobby?.players.length===2));
  if(shots)await guest.screenshot({path:shots+'/joined-room.png'});
  await host.selectOption('#mpMap','dry-river');
  await host.selectOption('#mpLords','2');
  await guest.waitForFunction(()=>app.net.lobby.cfg.lords.length===2);
  if(shots)await host.screenshot({path:shots+'/room.png'});
  await host.click('#mpStart');
  await both(p=>p.waitForFunction(()=>app.net.playing));
  const houses=await both(p=>p.evaluate(()=>app.state.lords.map(l=>l.house)));
  assert.deepEqual(houses,[['seljuk','samanid','oasis','oasis'],['seljuk','samanid','oasis','oasis']]);
  await both((p,i)=>p.evaluate(async i=>{
    const op=await import('/src/orders.js'),s=app.state;
    const {checksum}=await import('/src/battle.js');
    window.hash=()=>checksum(app.state);
    op.setTax(s,i?1:-1);op.setRations(s,i?2:1);
    const {canPlace}=await import('/src/core.js'),k=s.lords[i];
    for(let dx=-7;dx<=7;dx++)for(let dy=-7;dy<=7;dy++){
      const x=k.x+dx,y=k.y+dy;
      if(!canPlace(s,'mercpost',x,y,i).ok)continue;
      op.placeBuilding(s,'mercpost',x,y,i);
      op.recruit(s,'archer','merc');
      op.recruit(s,'archer','merc');
      return;
    }
    throw Error('No mercenary post site');
  },i));
  await advance(10);
  await both((p,i)=>p.evaluate(async i=>{
    const op=await import('/src/orders.js'),s=app.state;
    const k=s.lords[i],ids=[...s.units.values()].filter(u=>u.owner===i&&u.kind!=='peasant').map(u=>u.id);
    if(ids.length!==2)throw Error('Missing archers at seat '+i);
    window.startPos=ids.map(id=>{const u=s.units.get(id);return [id,u.x,u.y];});
    op.orderMove(s,ids,k.x+4,k.y+3,{formation:'square'});
    op.queueOrder(s,ids,['move',k.x+11,k.y+5,{formation:'line',face:i?1:0,width:4}]);
    op.queueOrder(s,ids,['amove',k.x+1,k.y+6]);
  },i));
  await host.locator('#minimap').click({modifiers:['Alt','Shift'],position:{x:42,y:40}});
  async function advance(to){
    const reports=await both(p=>p.evaluate(async target=>{
      const g=app.net.battle,start=performance.now();
      while(g.ls.turn<target&&!g.dead&&!g.over&&performance.now()-start<120000){
        // Drive exactly one simulation quantum at a time without overshooting.
        const dt=Math.max(.0001,.05000001-g.acc);
        app.net.frame(dt);
        if(g.stallT||g.sub===0)await new Promise(r=>setTimeout(r,g.stallT?8:65));
      }
      return {turn:g.ls.turn,sub:g.sub,dead:g.dead,hash:hash(),simErrors:app.state.simErrors,
        signals:g.signals.map(p=>[p.k,p.type]),commands:app.state.journal.orders.length,
        paused:g.paused,time:app.state.time};
    },to));
    console.log(tabs?'tabs':'sockets',reports.map(r=>[r.turn,r.hash,r.time,r.dead]));
    for(const r of reports){
      assert.ok(!r.simErrors&&!r.dead);assert.equal(r.turn,to);assert.equal(r.sub,0);
    }
    assert.deepEqual(reports[0],reports[1]);return reports[0];
  }
  await advance(17);
  for(const owners of await both(p=>p.evaluate(()=>app.state.mil.pendingOrders.map(j=>j.owner))))
    assert.deepEqual([...new Set(owners)].sort(),[0,1]);
  const first=await advance(45);
  assert.deepEqual(first.signals,[[0,'attack']]);assert.equal(first.commands,16);
  for(const moved of await both(p=>p.evaluate(()=>startPos.some(([id,x,y])=>{
    const u=app.state.units.get(id);return u&&Math.hypot(u.x-x,u.y-y)>1;
  }))))assert.ok(moved,'Archers should have left the post');
  await guest.evaluate(()=>app.net.setSpeed(0));
  const paused=await advance(65);
  assert.equal(paused.paused,true);
  await host.evaluate(()=>app.net.setSpeed(1));
  const last=await advance(185);
  assert.ok(last.time>30);assert.equal(last.paused,false);
  await both(p=>p.evaluate(async()=>{
    const {playback,exportReplay}=await import('/src/replay.js');
    const raw=await exportReplay(app.state).text();
    const viewer=playback(raw);
    viewer.seek(viewer.duration);
    if(!viewer.verified||raw.includes('Nisa')||raw.includes('Balkh'))throw Error('Incorrect export');
  }));
  await guest.evaluate(()=>app.quitOnline());
  await host.evaluate(async()=>{
    const g=app.net.battle,start=performance.now();
    while(!g.gone.has(1)&&!g.dead&&performance.now()-start<6000){
      app.net.frame(.05);await new Promise(r=>setTimeout(r,20));
    }
    if(!g.gone.has(1)||app.state.buildings.has(app.state.keepId[1]))throw Error('No departure');
    app.quitOnline();
  });
  assert.deepEqual(errors.flat(),[]);
  console.log('Co-op, signals, synchronized commands, pause, replay and departure passed.');
}finally{
  await b.close();await game.close();
}
