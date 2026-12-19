import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { setTimeout as delay } from 'node:timers/promises';
import { hostGame } from '../tools/serve.mjs';
import { socketChannel } from '../src/rooms.js';
import { ROOM_PATH, validPacket } from '../src/wire.js';
import { createLockstep } from '../src/lockstep.js';

async function server(t){
  const game=await hostGame({port:0});
  t.after(()=>game.close());
  const address=new URL(ROOM_PATH,game.url);
  class Client extends WebSocket{
    constructor(url){super(url,{origin:game.url});}
  }
  return {...game,open:(code,host=false)=>socketChannel(code,host,address,Client)};
}
async function waitFor(fn){
  for(let i=0;i<200;i++){
    if(fn())return;
    await delay(5);
  }
  assert.fail('Timed out waiting for the local server');
}
const hello=(name,host=false)=>({n:name,host:+host,v:'abc',t:1,house:'samanid'});
const sample={f:3,D:3,a:{1:2},q:[[2,[['tax',1],['signal',1,5,'attack']]]]};

test('loopback serves game assets and offline imports, without exposing tools or project files',async t=>{
  const g=await server(t),get=path=>fetch(g.url+path);
  for(const path of ['/tools/serve.mjs','/package.json','/.git/config','/node_modules/ws/index.js','/assets/%2e%2e%2ftools/serve.mjs']){
    assert.equal((await get(path)).status,404);
  }
  for(const path of ['/','/src/building-worker.js','/src/render-assets.js']){
    const page=await (await get(path)).text();
    assert.doesNotMatch(page,/cdn\.jsdelivr/);
    assert.match(page,/\/vendor\//);
  }
  for(const path of ['/vendor/meshoptimizer/meshopt_simplifier.js','/vendor/three/build/three.webgpu.js']){
    const res=await fetch(g.url+path,{method:'HEAD'});
    assert.equal(res.status,200);assert.ok(+res.headers.get('Content-Length')>1000);
  }
  const vid=await fetch(g.url+'/assets/video/hero-banner.webm',{headers:{Range:'bytes=100-199'}});
  assert.equal(vid.status,206);assert.equal((await vid.arrayBuffer()).byteLength,100);
});

test('same-origin private rooms enforce host, seat count, identity, code and lifecycle',async t=>{
  const g=await server(t);
  const external=new WebSocket(g.url.replace('http:','ws:')+ROOM_PATH,{origin:'https://example.invalid'});
  await new Promise(resolve=>external.on('error',e=>{assert.match(e.message,/403/);resolve();}));
  await assert.rejects(g.open('ABCDE'),/missing/);
  const host=await g.open('ABCDE',true);
  host.put(hello('A',true));
  await assert.rejects(g.open('ABCDE',true),/busy/);
  const players=await Promise.all(['B','C','D'].map(async name=>{
    const p=await g.open('ABCDE');p.put({...hello(name,true),lob:{map:'frontier'}});return p;
  }));
  await waitFor(()=>host.peers().filter(p=>p.p.n).length===4);
  const roster=host.peers();
  assert.equal(new Set(roster.map(p=>p.id)).size,4);
  for(const {p} of roster.slice(1)){assert.equal(p.host,0);assert.equal(p.lob,undefined);}
  await assert.rejects(g.open('ABCDE'),/full/);
  host.leave();await waitFor(()=>players.every(p=>!p.alive()));
  assert.equal(g.hub.rooms.size,0);
});

test('only the host starts a game and later updates can only control the sender’s seat',async t=>{
  const g=await server(t);
  const a=await g.open('TESTS',true);a.put(hello('A',true));
  const b=await g.open('TESTS');b.put(hello('B'));
  await waitFor(()=>a.peers().some(x=>x.p.n==='B'));
  const order=a.peers().map(x=>x.id);
  const go={seed:31,order,names:['A','B'],houses:['seljuk','samanid']};
  a.put({lob:{map:'four-wells',mode:'coop',lords:['normal'],order,go}});
  a.put({g:sample});
  await waitFor(()=>b.peers().some(x=>x.p.g));
  assert.deepEqual(b.peers().find(x=>!x.me).p.lob.go,go);
  await assert.rejects(g.open('TESTS'),/full/);
  b.put({n:'X',g:{...sample,q:[[1,[['unsupported']]]]}});
  await waitFor(()=>!b.alive());
  assert.equal(b.reason(),'invalid');
  assert.equal(a.alive(),true);a.leave();
});

test('lockstep ignores malformed updates, out-of-range turn numbers and unsupported orders',()=>{
  const ls=createLockstep({seat:0,seats:[0,1],put:()=>{},now:()=>1,
    run:()=>{},hash:()=>0,onDesync:()=>assert.fail()});
  assert.equal(validPacket(sample),true);
  for(const bad of [{q:{}},{d:[null]},{d:[[5,1,[]]]},{h:[1,-1]},{a:{cost:5}},
    {q:[[1,[['signal',128,1,'gather']]]]},{m:{1:[1,42]}},{m:{1:[1,[[1,[null]]]]}}]){
    assert.equal(validPacket({...sample,...bad}),false);ls.recv(1,{...sample,...bad});
  }
  ls.recv(1,{...sample,f:50000});
  assert.equal(ls.ready(),false);
  ls.recv(1,sample);assert.ok(ls.ready());
});

test('four clients recover the same ordered turns through delayed and skipped presence updates',()=>{
  let now=0,departed=false;
  const seats=[0,1,2,3],out=[],tapes=seats.map(()=>[]),hash=seats.map(()=>37);
  const clients=seats.map(seat=>createLockstep({
    seat,seats,put:g=>{assert.ok(validPacket(g));out[seat]=structuredClone(g);},now:()=>now,
    run(turn,list){
      tapes[seat].push([turn,list]);
      for(const x of JSON.stringify(list))hash[seat]=(Math.imul(hash[seat],31)+x.charCodeAt(0))>>>0;
    },
    hash:()=>hash[seat],onDesync(){assert.fail('Different turns');}
  }));
  function pulse(i){
    now+=17;
    for(const seat of seats){
      const c=clients[seat];
      if(c.left||departed&&seat===3)continue;
      for(const j of seats)if(j!==seat&&(i+seat+j)%6===1)c.recv(j,out[j]);
      if(c.ready()&&c.turn<220){
        if(c.turn%7===seat)c.push(['tax',seat-1]);
        if(c.turn===102&&seat===3){c.bye();departed=true;continue;}
        c.exec();c.next();
      }
    }
  }
  for(let i=0;i<2500&&clients.slice(0,3).some(c=>c.turn<220);i++)pulse(i);
  assert.equal(clients[0].turn,220);
  assert.deepEqual(tapes[0],tapes[1]);assert.deepEqual(tapes[0],tapes[2]);
  assert.equal(tapes[0].flatMap(t=>t[1]).filter(x=>x[1][0]==='bye').length,1);
});
