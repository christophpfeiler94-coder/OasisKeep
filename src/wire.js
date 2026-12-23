// The same envelope is checked at the relay and on receipt by a browser.
// Most game packets are under 200 bytes. A bulk move can reach several KiB.
import { validOrder } from './commands.js';
export const ROOM_PATH='/play/rooms';
export const CLOUD_PATH='/api/rooms'; // the same relay as a web function (api/rooms.js)
export const LEFT=4000, DISCARDED=4001; // close codes of the cloud channel: the player left; a spare connection he does not need
export const PACKET_BYTES=64*1024;
export const CODE='ABCDEFGHJKLMNPQRSTUVWXYZ';
export const codeOf=s=>String(s||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,5);
export const validCode=s=>typeof s==='string' && /^[A-Z]{5}$/.test(s);
export const point=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0&&x<128&&y<128;
const turn=n=>Number.isSafeInteger(n)&&n>=0&&n<=0x3fffffff;
const seat=k=>Number.isInteger(k)&&k>=0&&k<4;
const record=o=>o && typeof o==='object'&&!Array.isArray(o);
const dict=(o,check)=>!!record(o)&&Object.keys(o).every(k=>/^[0-3]$/.test(k)&&check(o[k]));
const pair=o=>Array.isArray(o)&&o.length===2;
function playable(o){
  if(!Array.isArray(o))return false;
  switch(o[0]){
    case 'pause':return pair(o)&&(o[1]===0||o[1]===1);
    case 'speed':return pair(o)&&(o[1]===1||o[1]===2);
    case 'signal':return o.length===4&&point(o[1],o[2])&&['gather','attack','defend'].includes(o[3]);
  }
  return validOrder(o);
}
function queue(list){
  return Array.isArray(list)&&list.length<=64&&list.every(row=>
    pair(row)&&turn(row[0])&&Array.isArray(row[1])&&row[1].length<=256&&row[1].every(playable));
}
export function validPacket(g){
  return !!record(g)&&turn(g.f)&&turn(g.D)&&g.D<=12&&dict(g.a,turn)&&queue(g.q)&&
    (g.h===undefined||pair(g.h)&&turn(g.h[0])&&Number.isInteger(g.h[1])&&g.h[1]>=0&&g.h[1]<=0xffffffff)&&
    (g.m===undefined||dict(g.m,v=>pair(v)&&turn(v[0])&&queue(v[1])))&&
    (g.d===undefined||Array.isArray(g.d)&&g.d.length<=3&&g.d.every(row=>
      Array.isArray(row)&&row.length===3&&seat(row[0])&&turn(row[1])&&queue(row[2])));
}
