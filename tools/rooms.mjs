// Ephemeral rooms. The relay owns peer IDs and the lobby. Each browser runs the simulation, including its own AI.
// On a home network a lost connection is a lost player. As a web function (cloud: api/rooms.js) a connection lives for five
// minutes at most, and the next one may reach another copy of the relay that has never heard of the room. So there a player
// keeps a secret key; his ID is its hash, which any copy can check. He brings his own state along and the room forms again.
import { WebSocket, WebSocketServer } from 'ws';
import { createHash, randomBytes } from 'node:crypto';
import { validCode, validPacket, ROOM_PATH, PACKET_BYTES, LEFT, DISCARDED } from '../src/wire.js';
import { cleanName, lobbyRules, slots } from '../src/matches.js';
import { houseId } from '../src/civilizations.js';

function send(ws,value){
  if(ws.readyState!==WebSocket.OPEN)return;
  if(ws.bufferedAmount>PACKET_BYTES*8){ws.terminate();return;}
  ws.send(JSON.stringify(value));
}
function reject(ws,reason){
  send(ws,['error',reason]);
  ws.close(1008,reason);
}
function lobby(ws,value){
  const room=ws.room,rules=lobbyRules(value),ids=value?.order;
  if(!rules||!Array.isArray(ids)||ids[0]!==ws.id||ids.length>slots(rules.map)||
    new Set(ids).size!==ids.length||ids.some(id=>!room.peers.has(id)))return null;
  rules.lords=rules.lords.slice(0,slots(rules.map)-ids.length);
  const lob={...rules,order:ids};
  if(value.go){
    const go=value.go,seat=i=>room.peers.get(ids[i]).state;
    if(ids.length<2||!Number.isSafeInteger(go.seed)||!Array.isArray(go.order)||
      go.order.length!==ids.length||go.order.some((v,i)=>v!==ids[i])||
      (rules.mode==='coop'&&!rules.lords.length)||
      ids.some((_,i)=>seat(i).v!==ws.state.v||!seat(i).n))return null;
    // Freeze exactly the roster the host saw. A last-millisecond change
    // of dynasty must never give the two machines different starting units.
    lob.go={seed:go.seed>>>0,order:ids,names:ids.map((_,i)=>cleanName(go.names?.[i])),
      houses:ids.map((_,i)=>houseId(go.houses?.[i]))};
    room.started=true;
    for(const peer of room.peers.values())if(!ids.includes(peer.id))reject(peer,'full');
  }
  return lob;
}

const idOf=key=>createHash('sha256').update(key).digest('hex').slice(0,24);
const HOLD=8000; // a player whose connection broke keeps his place this long

export function relay(server,hosts,{path=ROOM_PATH,cloud=false}={}){
  const rooms=new Map();
  const sockets=new WebSocketServer({noServer:true,maxPayload:PACKET_BYTES,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{
    const {origin}=req.headers,host=cloud&&req.headers['x-forwarded-host']||req.headers.host;
    if(req.url.split('?')[0]!==path||!hosts(req)||origin!=='http://'+host&&!(cloud&&origin==='https://'+host)||sockets.clients.size>=64){
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;
    }
    sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws,req));
  });
  const heartbeat=setInterval(()=>{
    for(const ws of sockets.clients){
      if(!ws.fresh){ws.terminate();continue;}
      ws.fresh=false;ws.ping();
    }
  },15000);
  heartbeat.unref();
  sockets.on('connection',ws=>{
    ws.key=randomBytes(24).toString('hex');ws.id=idOf(ws.key);
    ws.fresh=true;
    ws.on('pong',()=>{ws.fresh=true;});
    ws.on('error',()=>ws.terminate());
    function notify(msg){
      for(const peer of ws.room.peers.values())if(peer!==ws)send(peer,msg);
    }
    let credit=96,then=Date.now();
    const greeting=setTimeout(()=>{if(!ws.room)ws.terminate();},8000);
    greeting.unref();
    ws.on('message',(data,binary)=>{
      if(ws.readyState!==WebSocket.OPEN)return;
      const now=Date.now();
      credit=Math.min(96,credit+(now-then)*.04)-1-data.length/4096;then=now;
      if(binary||credit<0)return reject(ws,'invalid');
      let msg;
      try{msg=JSON.parse(data.toString());}catch{return reject(ws,'invalid');}
      if(!Array.isArray(msg)||msg.length!==2)return reject(ws,'invalid');
      const [tag,value]=msg;
      if(cloud&&!ws.room&&tag==='resume')return resume(value);
      if(!ws.room){
        if(!validCode(value)||!['open','join'].includes(tag))return reject(ws,'invalid');
        let room=rooms.get(value);
        if(tag==='open'){
          if(room)return reject(ws,'busy');
          room={code:value,host:ws.id,started:false,peers:new Map()};
          rooms.set(value,room);
        }
        if(!room)return reject(ws,'missing');
        if(room.started||room.peers.size>=4)return reject(ws,'full');
        ws.room=room;
        clearTimeout(greeting);
        ws.state={host:ws.id===room.host?1:0,t:Date.now()};
        send(ws,['welcome',ws.id,Array.from(room.peers,([id,p])=>[id,p.state]),...cloud?[ws.key]:[]]);
        room.peers.set(ws.id,ws);
        return;
      }
      if(tag!=='update'||!value||typeof value!=='object'||Array.isArray(value))
        return reject(ws,'invalid');
      const patch={};
      if(!ws.room.started){
        if(!ws.state.v&&typeof value.v==='string'&&/^[a-z0-9]{1,16}$/.test(value.v)){
          Object.assign(patch,{...ws.state,v:value.v,n:cleanName(value.n),house:houseId(value.house)});
        }
        if(value.lob&&ws.id===ws.room.host){
          const l=lobby(ws,value.lob);
          if(!l){
            if(value.lob.go)return reject(ws,'changed');
            return; // a departing player may still appear in the host's last poll
          }
          patch.lob=l;
        }
      }
      if(value.g!=null){
        if(!ws.room.started||!validPacket(value.g))return reject(ws,'invalid');
        patch.g=value.g;
      }
      if(Object.keys(patch).length){
        Object.assign(ws.state,patch);notify(['peer',ws.id,patch]);
      }
    });
    function resume(value){
      const {code,key,started,state}=value||{};
      if(!validCode(code)||!/^[a-f0-9]{48}$/.test(key)||!state||typeof state!=='object'||
        !/^[a-z0-9]{1,16}$/.test(state.v)||state.g!=null&&!validPacket(state.g))return reject(ws,'invalid');
      ws.id=idOf(key);ws.key=key;
      let room=rooms.get(code);
      if(!room)rooms.set(code,room={code,host:'',started:false,peers:new Map()});
      const old=room.peers.get(ws.id);
      if(!old&&(room.peers.size>=4||room.started&&!started))return reject(ws,'full');
      room.started||=started===true;
      if(!room.host&&state.host)room.host=ws.id;
      ws.room=room;clearTimeout(greeting);
      ws.state={...old?.state,host:room.host===ws.id?1:0,t:Number.isSafeInteger(state.t)?state.t:Date.now(),
        v:state.v,n:cleanName(state.n),house:houseId(state.house)};
      if(room.started&&state.g!=null)ws.state.g=state.g;
      send(ws,['welcome',ws.id,Array.from(room.peers).filter(([id])=>id!==ws.id).map(([id,p])=>[id,p.state]),key]);
      room.peers.set(ws.id,ws);clearTimeout(old?.held);old?.close(DISCARDED);
      notify(['peer',ws.id,ws.state]);
    }
    function depart(left){
      const room=ws.room;
      if(room.peers.get(ws.id)!==ws)return; // he is back on another connection
      room.peers.delete(ws.id);
      if(!room.peers.size||left&&room.host===ws.id&&!room.started){
        if(rooms.get(room.code)===room)rooms.delete(room.code);
        for(const peer of room.peers.values())reject(peer,'closed');
      }else notify(['gone',ws.id,...cloud&&left?[1]:[]]);
    }
    ws.on('close',code=>{
      clearTimeout(greeting);
      if(!ws.room)return;
      if(!cloud||code===LEFT)depart(true);
      else if(code===DISCARDED)depart(false);
      else ws.held=setTimeout(()=>depart(false),HOLD);
    });
  });
  return {rooms,close(){
    clearInterval(heartbeat);
    for(const ws of sockets.clients)ws.terminate();
    sockets.close();
  }};
}
