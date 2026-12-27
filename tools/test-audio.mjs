// Render the same real impulse in several listening environments and
// compare the decoded channels. No microphone or speakers required.
import assert from 'node:assert/strict';
import { hostGame } from './serve.mjs';
import { browser, testPage } from './browser.mjs';
import { FOLEY } from '../assets/audio/foley.js';
const game=await hostGame({port:0}),b=await browser();
try{
  const context=await b.newContext(),requests=[];
  context.on('request',req=>{
    const file=new URL(req.url()).pathname.match(/\/audio\/(\w+)\.mp3$/);
    if(file)requests.push(file[1]);
  });
  const {page,errors}=await testPage(context,game.url);
  await page.evaluate(()=>app.menu.show('opts','menu'));
  assert.deepEqual(requests,[],'no foley downloads before a gesture');
  await page.click('#optTabs button[data-t=sound]');
  await page.selectOption('#oSpace','Headphones');
  await page.click('#oListen');
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/sound-panel.png'});
  assert.equal(await page.evaluate(()=>app.audio.spatial),'Headphones');
  assert.deepEqual(requests.sort(),Object.keys(FOLEY).sort());
  const passed=await page.evaluate(()=>{
    const a=app.audio,c={x:64,y:64,yaw:0,pitch:.7,dist:5},s=app.state;
    a.frame(s,c,1);a.footstep(s,65,0,65,'horsearcher');
    const heard=a.flyby(s,63,.73,64,16,.21,0,false);
    a.impact(62,64,.1);
    a.handleEvents(s,[{type:'arrow',from:[64,66]},{type:'hit',x:62,y:65}]);
    a.frame(s,c,0);
    return heard;
  });
  assert.equal(passed,true,'the mixer acknowledges an audible pass');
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
  // Two bars of the war drum beaten by six men at once: one stroke is heard per beat, never six, and it stays below full scale.
  const drum=await page.evaluate(async()=>{
    const {createSfx}=await import('./src/sfx.js'),{DRUM}=await import('./src/defs.js');
    const sr=44100,ctx=new OfflineAudioContext(1,sr*4,sr);let t=0,played=0;
    Object.defineProperty(ctx,'state',{get:()=>'running'});Object.defineProperty(ctx,'currentTime',{get:()=>t});
    const fx=createSfx(ctx,ctx.destination);
    for(let k=0;k<8;k++)for(let man=0;man<6;man++){t=k*DRUM.beat;if(fx.play('drum',[1,.62,.84,.62][k%4],0,{mode:'Simple',pan:0,stroke:k%4}))played++;}
    const d=(await ctx.startRendering()).getChannelData(0),peak=(a,b)=>d.subarray(a*sr,b*sr).reduce((m,x)=>Math.max(m,Math.abs(x)),0);
    return {played,strokes:Array.from({length:8},(_,k)=>+peak(k*DRUM.beat,k*DRUM.beat+.12).toFixed(3)),rest:+peak(3.7,4).toFixed(4)};
  });
  console.log('War drum',drum);
  assert.equal(drum.played,8);assert.ok(drum.strokes.every(p=>p>.1&&p<.98));assert.ok(drum.strokes[0]>drum.strokes[1]);assert.ok(drum.rest<.01);
  const expected=Object.values(FOLEY).flatMap(bank=>Object.values(bank).flat()).length;
  for(const sr of [44100,48000]){
    const report=await page.evaluate(async sr=>{
      const {loadFoley}=await import('./src/foley.js'),{createSfx}=await import('./src/sfx.js');
      const ctx=new OfflineAudioContext(2,sr*5,sr),fx=createSfx(ctx,ctx.destination);
      let t=0;
      Object.defineProperty(ctx,'state',{get:()=>'running'});
      Object.defineProperty(ctx,'currentTime',{get:()=>t});
      await loadFoley(ctx,fx.takes);
      let count=0,peak=0,jump=0;
      for(const [name,clips] of Object.entries(fx.takes))for(const b of clips){
        const d=b.getChannelData(0);
        const power=d.reduce((sum,x)=>sum+x*x,0)/d.length;
        if(!(power>.0001)||b.sampleRate!==sr)throw Error('Missing audio in '+name);
        peak=d.reduce((p,x)=>Math.max(p,Math.abs(x)),peak);
        jump=Math.max(jump,Math.abs(d[0]-d.at(-1)));
        count++;
      }
      const sources=[],make=ctx.createBufferSource.bind(ctx);
      ctx.createBufferSource=()=>{const s=make();sources.push(s);return s;};
      const first=fx.play('parry',.75,-.8),duplicate=fx.play('parry');
      t=.68;fx.play('parry',.75,.8);
      const varied=sources.length===2&&sources[0].buffer!==sources[1].buffer;
      t=1.32;fx.play('hoof',.65,0,{mode:'Simple',pan:0,ground:'sand',mount:'horsearcher'});
      t=1.44;fx.play('hoof',.65,0,{mode:'Simple',pan:0,ground:'sand',mount:'camelknight'});
      const mounts=fx.takes.clop.includes(sources[2].buffer)&&fx.takes.pad.includes(sources[3].buffer);
      t=1.5;fx.setRain(1);t=1.7;fx.setRain(.8);
      t=2.28;fx.setRain(0);
      // One passing stone sweeps across both ears during the same take.
      t=3.1;fx.play('flyby',.68,-.9,{mode:'Speakers',pan:-.9,send:false,
        flight:{heavy:true,fromRate:1.04,toRate:.93,pan:.9,duration:.32}});
      t=3.76;fx.play('sling',.7);
      const siege=fx.takes.rush.includes(sources[5].buffer)&&fx.takes.sling.includes(sources[6].buffer);
      const audio=await ctx.startRendering();
      const energy=(ch,a,b)=>audio.getChannelData(ch).subarray(a*sr,b*sr).reduce((sum,x)=>sum+x*x,0);
      return {count,peak,jump,first,duplicate,varied,mounts,sources:sources.length,
        left:energy(0,0,.6)>energy(1,0,.6)*4,right:energy(1,.8,1.3)>energy(0,.8,1.3)*4,
        rain:energy(0,1.9,2.2),rest:energy(0,2.7,3),siege,
        moving:energy(0,3.10,3.23)>energy(1,3.10,3.23)&&energy(1,3.33,3.45)>energy(0,3.33,3.45)};
    },sr);
    console.log('Foley',sr,report);
    assert.equal(report.count,expected);
    assert.ok(report.peak<.98&&report.jump<.01);
    assert.ok(report.first&&!report.duplicate&&report.varied&&report.left&&report.right);
    assert.ok(report.rain>.01&&report.rest<1e-8);
    assert.ok(report.mounts);
    assert.ok(report.siege&&report.moving);
    assert.equal(report.sources,7,'two strikes, two steps, one rain loop, a flyby and a release');
  }
  const weather=await page.evaluate(async()=>{
    const {createSfx}=await import('./src/sfx.js');
    const sr=48000,ctx=new OfflineAudioContext(1,sr*4,sr);
    let t=0,sources=0,modulators=0,stops=0;
    Object.defineProperty(ctx,'currentTime',{get:()=>t});
    for(const method of ['createBufferSource','createOscillator']){
      const make=ctx[method].bind(ctx);
      ctx[method]=()=>{
        if(method==='createBufferSource')sources++;else modulators++;
        const node=make(),stop=node.stop.bind(node);
        node.stop=when=>{stops++;stop(when);};
        return node;
      };
    }
    const fx=createSfx(ctx,ctx.destination);
    const play=(time,on)=>{
      t=time;
      fx.setWind(on?.5:0);fx.setRain(on?.75:0);
    };
    play(0,true);play(.12,true);
    // Load while the temporary layers play. A constant test signal
    // exposes any step in the gain envelope on a pause or fast resume.
    const signal=ctx.createBuffer(1,sr,sr);signal.getChannelData(0).fill(.2);
    await fx.load({},{wind:.52});
    fx.takes.wind=fx.takes.shower=[signal];
    play(.37,true);play(.87,false);
    play(1.35,true);play(1.4,false);play(1.45,true);
    play(2.2,false);play(2.35,false);
    const weather={sources,modulators,stops};
    // Recorded water and leaves share the field with a procedural street.
    // Every stop must be scheduled even when browser timers are suspended.
    const axis=[1,0,0,0];
    t=3;fx.takes.spring=fx.takes.fronds=[signal];
    fx.field({yaw:0,pitch:.6},{water:axis,leaves:axis,street:axis},{water:1,leaves:1,street:0});
    t=3.4;fx.field(null,null);
    const scheduled=stops===sources+modulators;
    const data=(await ctx.startRendering()).getChannelData(0);
    let jump=0;
    for(let i=Math.round(sr*.7);i<sr*3;i++)jump=Math.max(jump,Math.abs(data[i]-data[i-1]));
    const quiet=(a,b)=>data.subarray(a*sr,b*sr).every(x=>x===0);
    return {...weather,jump,steady:data[Math.round(.85*sr)],silent:quiet(1.2,1.34)&&quiet(2.5,3),
      field:scheduled&&!quiet(3.1,3.4)&&quiet(3.7,4)};
  });
  console.log('Weather',weather);
  assert.equal(weather.sources,8);
  assert.equal(weather.modulators,1,'only the temporary wind needs a modulator');
  assert.equal(weather.stops,weather.sources+weather.modulators);
  assert.ok(weather.jump<.0001&&Math.abs(weather.steady-.115)<.001&&weather.silent);
  assert.ok(weather.field,'ambient sources fade out and stop on the audio clock');
  const fallback=await page.evaluate(async()=>{
    const {createSfx}=await import('./src/sfx.js'),{CUES}=await import('./src/foley.js');
    const ctx=new OfflineAudioContext(1,44100,44100);
    Object.defineProperty(ctx,'state',{get:()=>'running'});
    // No files loaded. Every new cue must still have a playable recipe.
    const missing=Object.keys(CUES).filter(name=>!createSfx(ctx,ctx.destination).play(name,.05));
    const mix=createSfx(ctx,ctx.destination);
    // Flood the detail slots, then common ones, then the foreground.
    let time=0;
    Object.defineProperty(ctx,'currentTime',{get:()=>time});
    const fill=name=>{
      let count=0;
      for(let i=0;i<24;i++){time+=.3;if(mix.play(name,.1))count++;}
      return count;
    };
    const slots=['step','shield','ram','order'].map(fill);
    const data=(await ctx.startRendering()).getChannelData(0);
    return {missing,slots,peak:data.reduce((p,x)=>Math.max(p,Math.abs(x)),0)};
  });
  assert.deepEqual(fallback.missing,[]);
  assert.deepEqual(fallback.slots,[12,4,4,2]);
  assert.ok(fallback.peak>.01&&Number.isFinite(fallback.peak));
  await page.selectOption('#oSpace','Simple');await page.click('#oSndReset');
  assert.equal(await page.evaluate(()=>app.audio.spatial),'Speakers');
  // Observe the live mix. A muted effect must neither start a source
  // nor consume the next audible take's cooldown.
  const starts=await page.evaluate(()=>{
    const a=app.audio,heard=[],start=AudioBufferSourceNode.prototype.start;
    a.frame(app.state,{x:64,y:64,yaw:0,pitch:.7,dist:5},1);
    const roll=(heavy,ground)=>a.wheel({x:64,y:.2,z:64,ground,load:3},heavy);
    AudioBufferSourceNode.prototype.start=function(...args){
      heard.push(Math.round(this.buffer.duration*1000));
      return start.apply(this,args);
    };
    try{
      a.setChannel('work',{on:false});
      roll(false,'sand');roll(true,'stone');
      a.setChannel('battle',{on:false});
      a.setChannel('work',{on:true});
      roll(true,'mud');roll(false,'sand');roll(false,'stone');
      a.setChannel('battle',{on:true});
      roll(true,'mud');
      const water=()=>{
        a.handleEvents(app.state,['scoop','splash','doused'].map(type=>({type,x:64,y:64,bucket:true})));
        a.quench(64,64,.8);
      };
      a.setChannel('nature',{on:false});
      water();a.impact(64,64,.1,'water',1,false);
      a.setChannel('battle',{on:false});
      a.setChannel('nature',{on:true});
      water();
      a.setChannel('battle',{on:true});
      return heard;
    }finally{AudioBufferSourceNode.prototype.start=start;}
  });
  const cues=['engineRoad','cartEarth','cartRoad','engineEarth','splash','scoop','castWater','quench'];
  assert.equal(starts.length,cues.length);
  cues.forEach((name,i)=>assert.ok((FOLEY.town[name]||FOLEY.arsenal[name]).some(([,ms])=>ms===starts[i]),name));
  assert.deepEqual(errors,[]);
}finally{await b.close();await game.close();}
