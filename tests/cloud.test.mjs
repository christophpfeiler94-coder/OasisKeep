import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { WebSocket } from 'ws';
import { setTimeout as delay } from 'node:timers/promises';
import { relay } from '../tools/rooms.mjs';
import { cloudChannel } from '../src/rooms.js';
import { CLOUD_PATH } from '../src/wire.js';

// copies of the relay as a web host runs them: none knows of the others' rooms
async function copy(t){
  const server=createServer(),hub=relay(server,()=>true,{path:CLOUD_PATH,cloud:true});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const origin='http://127.0.0.1:'+server.address().port;
  t.after(()=>{hub.close();server.close();});
  return {origin,hub,cut:()=>{for(const room of hub.rooms.values())for(const ws of room.peers.values())ws.terminate();}};
}
function player(code,host,pick,options={}){
  class Client extends WebSocket{constructor(){const {origin}=pick();super(origin.replace('http','ws')+CLOUD_PATH,{origin});}}
  return cloudChannel(code,host,{url:'http://localhost/',Socket:Client,seek:120,...options});
}
async function until(fn,what){for(let i=0;i<600;i++){if(fn())return;await delay(10);}assert.fail('Timed out: '+what);}
const hello=(n,host)=>({v:'abc',n,house:'oasis',t:host?1:2,host:+host});
const packet=f=>({f,D:3,a:{0:f},q:[]});
const other=ch=>ch.peers().find(p=>!p.me);
async function match(t,pickA,pickB,options){
  const a=await player('ABCDE',true,pickA,options);t.after(a.leave);a.put(hello('A',true));
  const b=await player('ABCDE',false,pickB,options);t.after(b.leave);b.put(hello('B',false));
  await until(()=>other(a)?.p.n==='B'&&other(b)?.p.n==='A','both in the lobby');
  const ids=[a,b].map(c=>c.peers().find(p=>p.me).id);
  a.put({lob:{map:'four-wells',mode:'versus',lords:[],speed:1,wonder:true,desert:true,order:ids,go:{seed:5,order:ids,names:['A','B'],houses:['oasis','oasis']}}});
  await until(()=>other(b).p.lob?.go,'the start');
  a.put({g:packet(1)});b.put({g:packet(1)});
  await until(()=>other(a).p.g?.f===1&&other(b).p.g?.f===1,'first turns');
  return {a,b,ids};
}

test('a broken connection comes back with the same player and nothing is lost',async t=>{
  const one=await copy(t),{a,b,ids}=await match(t,()=>one,()=>one);
  one.cut();a.put({g:packet(2)});b.put({g:packet(2)}); // sent into the void
  await until(()=>other(a)?.p.g?.f===2&&other(b)?.p.g?.f===2,'both back');
  assert.deepEqual([a,b].map(c=>c.peers().find(p=>p.me).id),ids);
  assert.ok(a.alive()&&b.alive());
});

test('connections are renewed before they run out, unseen by the others',async t=>{
  const one=await copy(t),{a,b}=await match(t,()=>one,()=>one,{renew:150});
  const seen=()=>[...one.hub.rooms.get('ABCDE').peers.values()],first=seen();
  for(let f=2;f<90;f++){
    a.put({g:packet(f)});b.put({g:packet(f)});await delay(10);
    assert.ok(other(a)&&other(b),'nobody disappears');
  }
  await until(()=>other(a).p.g.f===89&&other(b).p.g.f===89,'the last turn');
  assert.ok(seen().every(ws=>!first.includes(ws)),'both are on new connections');
});

test('after the relay is replaced, friends on two copies of it find each other',async t=>{
  const old=await copy(t),x=await copy(t),y=await copy(t);let gone=false,n=0,m=0;
  const {a,b}=await match(t,()=>gone?(n++%3?y:x):old,()=>gone?(m++%2?x:y):old);
  gone=true;old.cut();a.put({g:packet(7)});b.put({g:packet(8)});
  await until(()=>other(b)?.p.g?.f===7&&other(a)?.p.g?.f===8,'together again');
});

test('an ID cannot be taken without its key, and a closed lobby is closed',async t=>{
  const one=await copy(t),a=await player('QWERT',true,()=>one);a.put(hello('A',true));
  const b=await player('QWERT',false,()=>one);b.put(hello('B',false));t.after(b.leave);
  await until(()=>other(b)?.p.n==='A','lobby');
  const ws=new WebSocket(one.origin.replace('http','ws')+CLOUD_PATH,{origin:one.origin});
  await new Promise(ok=>ws.on('open',ok));
  const got=new Promise(ok=>ws.on('message',m=>ok(JSON.parse(m))));
  ws.send(JSON.stringify(['resume',{code:'QWERT',key:'0'.repeat(48),started:false,state:hello('A',true)}]));
  const [tag,id]=await got;assert.equal(tag,'welcome');assert.notEqual(id,other(b).id);
  assert.equal(one.hub.rooms.get('QWERT').peers.get(id).state.host,0);ws.close();
  a.leave();await until(()=>!b.alive(),'closed');assert.equal(b.reason(),'closed');
  await assert.rejects(player('ZZZZZ',false,()=>one),/missing/);
  const page=new WebSocket(one.origin.replace('http','ws')+CLOUD_PATH,{origin:'https://elsewhere.example'});
  await new Promise(ok=>page.on('error',ok));
});
