// Online battles on Vercel: the room relay (tools/rooms.mjs) as one web function that speaks WebSocket.
import { createServer } from 'node:http';
import { relay } from '../tools/rooms.mjs';
import { CLOUD_PATH } from '../src/wire.js';

const server=createServer((req,res)=>{res.writeHead(426,{'content-type':'text/plain'});res.end('Rooms speak WebSocket.');});
relay(server,()=>true,{path:CLOUD_PATH,cloud:true});
export default server;
export const config={maxDuration:300};
