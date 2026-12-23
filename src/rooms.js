import { ROOM_PATH, CLOUD_PATH, PACKET_BYTES, LEFT, DISCARDED } from './wire.js';

export function transport(){
  const local=document.querySelector('meta[name="oasis-rooms"]')?.content;
  if(local==='lan'||local==='local'||local==='cloud')return local;
  if(window.claude?.use)return 'hosted';
  return typeof BroadcastChannel==='function'?'tabs':'offline';
}
export const transportHint={
  cloud:'Share the five-letter code with your friends. They open this same address on any device, anywhere.',
  lan:'Network game. Open this server’s address on each device, then share the five-letter code with your friends.',
  local:'Local game. Open another window at this address. For other devices on your home network, start the game with npm run lan.',
  tabs:'On this copy, open two tabs in the same browser. For other devices on your home network, use the included network launcher.',
  hosted:'Share the five-letter code with another player who has access to this game.',
  offline:'Rooms are unavailable here. Start the included local server to play together.'
};
export function socketChannel(code,host,url=new URL(ROOM_PATH,location.href),Socket=WebSocket){
  url=new URL(url);
  url.protocol=url.protocol==='https:'||url.protocol==='wss:'?'wss:':'ws:';
  return new Promise((resolve,reject)=>{
    const ws=new Socket(url),all=new Map();
    let mine={},me='',reason='',closed=false;
    const timeout=setTimeout(()=>end('offline'),8500);
    function end(why){
      if(closed)return;
      closed=true;reason=why||'offline';clearTimeout(timeout);
      if(!me)reject(Error(reason));
      if(ws.readyState<2)ws.close();
    }
    const api={
      put(patch){
        if(closed)return;
        mine={...mine,...patch};
        const msg=JSON.stringify(['update',patch]);
        if(msg.length>PACKET_BYTES||ws.bufferedAmount>PACKET_BYTES*8){end('offline');return;}
        ws.send(msg);
      },
      peers:()=>[{id:me,p:mine,me:true},...Array.from(all,([id,p])=>({id,p}))],
      alive:()=>!closed,reason:()=>reason,leave:()=>end('left')
    };
    ws.onopen=()=>ws.send(JSON.stringify([host?'open':'join',code]));
    ws.onmessage=e=>{
      try{
        const [tag,id,value]=JSON.parse(e.data);
        if(tag==='welcome'&&!me){
          clearTimeout(timeout);me=id;
          for(const [k,p] of value)all.set(k,p);
          resolve(api);
        }else if(tag==='peer'&&id!==me)all.set(id,{...all.get(id),...value});
        else if(tag==='gone')all.delete(id);
        else if(tag==='error')end(id);
      }catch{end('invalid');}
    };
    ws.onclose=()=>end('offline');
    ws.onerror=()=>end('offline');
  });
}

// Rooms on the internet, over a relay whose connections end after five minutes. A new connection is opened before the old one
// runs out, so nobody notices; if one breaks, the player comes back with his key and his whole state. Every packet of the
// battle is complete in itself (lockstep.js), so nothing has to be repeated. If friends end up on two copies of the relay
// they look for each other: a spare connection is opened, and kept if more of them are there.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function cloudChannel(code,host,{url=new URL(CLOUD_PATH,location.href),Socket=WebSocket,renew=240000,seek=4000}={}){
  url=new URL(url);url.protocol=/^(https|wss):$/.test(url.protocol)?'wss:':'ws:';
  let link=null,mine={},me='',key='',reason='',closed=false,started=false,trying=false,known=new Map(),away=new Map(),sent;
  function dial(first){
    return new Promise((resolve,reject)=>{
      const ws=new Socket(url),l={ws,all:null,at:Date.now()};
      const timeout=setTimeout(()=>{reject(Error('offline'));ws.close();},8500);
      ws.onopen=()=>ws.send(JSON.stringify(first));
      ws.onmessage=e=>{
        try{
          const [tag,id,value,own]=JSON.parse(e.data);
          if(tag==='welcome'&&!l.all){clearTimeout(timeout);l.id=id;l.key=own;l.all=new Map(value);resolve(l);}
          else if(tag==='peer'&&id!==l.id)l.all.set(id,{...l.all.get(id),...value});
          else if(tag==='gone'){l.all.delete(id);if(value){known.delete(id);away.delete(id);}}
          else if(tag==='error'){if(!l.all)reject(Error(id));else if(l===link)end(id);}
        }catch{ws.close();}
      };
      ws.onclose=()=>{clearTimeout(timeout);reject(Error('offline'));if(l===link){link=null;if(!trying)revive();}};
      ws.onerror=()=>{};
    });
  }
  const back=()=>{sent=mine;return ['resume',{code,key,started,state:mine}];};
  function adopt(l){
    const old=link;link=l;me=l.id;key=l.key;
    if(old&&old!==l)old.ws.close(DISCARDED);
    if(sent!==mine)l.ws.send(JSON.stringify(['update',mine])); // what changed while the connection was being made
  }
  function end(why){
    if(closed)return;
    closed=true;reason=why;clearInterval(timer);globalThis.removeEventListener?.('pagehide',leave);
    const l=link;link=null;l?.ws.close(LEFT);
  }
  const leave=()=>end('left');
  async function revive(){
    trying=true;
    for(let since=Date.now(),pause=150;!closed;pause=Math.min(3000,pause*1.7)){
      try{const l=await dial(back());if(closed)l.ws.close(LEFT);else adopt(l);break;}
      catch(e){
        if(e.message!=='offline'){end(e.message);break;}
        if(Date.now()-since>45000){end('offline');break;}
        await sleep(pause);
      }
    }
    trying=false;if(!closed&&!link)revive();
  }
  // a second connection beside the first: taken over if nobody is missing there who is here
  async function spare(){
    trying=true;
    try{
      const l=await dial(back());
      if(closed)l.ws.close(LEFT);
      else if(!link||[...link.all.keys()].every(id=>l.all.has(id)))adopt(l);
      else l.ws.close(DISCARDED);
    }catch{/* the old one still stands, or revive() takes over */}
    trying=false;if(!closed&&!link)revive();
  }
  let next=0,wait=seek;
  const timer=setInterval(()=>{
    if(trying||!link)return;
    const now=Date.now();
    for(const [id,p] of link.all){known.set(id,p);away.delete(id);}
    for(const id of known.keys())if(!link.all.has(id)){
      if(!away.has(id))away.set(id,now);
      else if(now-away.get(id)>120000){known.delete(id);away.delete(id);}
    }
    if(!away.size)wait=seek;
    if(now<next)return;
    if(now-link.at>renew){next=now+Math.min(8000,renew);spare();}
    else if([...away.values()].some(t=>now-t>seek/2)){next=now+wait*(.6+Math.random()*.8);wait=Math.min(30000,wait*1.5);spare();}
  },Math.min(500,seek/4));
  for(let i=0;;i++){
    try{adopt(await dial([host?'open':'join',code]));break;}
    catch(e){if(e.message!=='missing'||i>4){end(e.message);throw e;}await sleep(700);} // the host may be on another copy
  }
  sent=mine;globalThis.addEventListener?.('pagehide',leave);
  return {
    put(patch){
      if(closed)return;
      mine={...mine,...patch};if(patch.g||patch.lob?.go)started=true;
      if(!link)return;
      const msg=JSON.stringify(['update',patch]);
      if(msg.length>PACKET_BYTES||link.ws.bufferedAmount>PACKET_BYTES*8){link.ws.close();return;}
      if(link.ws.readyState===1){link.ws.send(msg);if(!trying)sent=mine;}
    },
    peers:()=>[{id:me,p:mine,me:true},...Array.from(link?.all??known,([id,p])=>({id,p}))],
    alive:()=>!closed,reason:()=>reason,leave
  };
}

// Static hosting can still run rooms between tabs. Keep one immutable
// snapshot per tab and remove listeners promptly when leaving a lobby.
export function tabsChannel(code){
  const bc=new BroadcastChannel('ok-'+code);
  const id=Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-');
  const all=new Map();
  let mine={},closed=false;
  const say=()=>{if(!closed)bc.postMessage({id,p:mine});};
  bc.onmessage=({data})=>{
    if(!data||typeof data.id!=='string'||data.id===id)return;
    if(data.bye){all.delete(data.id);return;}
    if(!data.p||typeof data.p!=='object')return;
    if(!all.has(data.id))say();
    all.set(data.id,{id:data.id,p:data.p,at:Date.now()});
  };
  const timer=setInterval(()=>{
    say();
    for(const [k,p] of all)if(Date.now()-p.at>10000)all.delete(k);
  },1000);
  function leave(){
    if(closed)return;
    closed=true;clearInterval(timer);removeEventListener('pagehide',leave);
    bc.postMessage({id,bye:true});bc.close();
  }
  addEventListener('pagehide',leave);
  return {put(patch){mine={...mine,...patch};say();},alive:()=>!closed,
    peers:()=>[{id,p:mine,me:true},...all.values()],leave};
}
