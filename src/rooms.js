import { ROOM_PATH, PACKET_BYTES } from './wire.js';

export function transport(){
  const local=document.querySelector('meta[name="oasis-rooms"]')?.content;
  if(local==='lan'||local==='local')return local;
  if(window.claude?.use)return 'hosted';
  return typeof BroadcastChannel==='function'?'tabs':'offline';
}
export const transportHint={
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
