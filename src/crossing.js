// The same section is used to lay the pavers and to place feet.
export const span=.5,approach=.35,deck=.245,width=.5;
export function bridgeLevel(dx){
  return deck*Math.max(0,Math.min(1,1-(Math.abs(dx)-span)/approach));
}

// The bridges of the royal roads (tools/stonemason/bridge.py, whose `level` this is): as wide as the road, with one soft curve over the water.
// A lord's bridges are of the level of his roads, one more than his study of RESEARCH.roads.
export const stoneDeck=.30,stoneReach=.45,SPANS=[1,2,3],LANES=[1,2];
export function stoneLevel(d,long){                                         // d from the middle of a bridge over `long` tiles
  const flat=long/2-.25,t=Math.min(1,Math.max(0,(Math.abs(d)-flat)/(.25+stoneReach)));
  return stoneDeck*.5*(1+Math.cos(Math.PI*t))+(t<1?.01:0);
}
export const bridgeModel=(level,long,wide)=>`bridge${level}-${long}x${wide}`;
// Which models make up a bridge over len tiles of water, wid tiles wide: { long, wide, at: how far beside its middle, stretch }.
export function bridgeSpans(len,wid){
  const long=Math.min(len,SPANS.at(-1)),out=[];
  for(let x=0;x<wid;){const wide=Math.min(LANES.at(-1),wid-x);out.push({long,wide,at:x+wide/2-wid/2,stretch:(len/2+stoneReach)/(long/2+stoneReach)});x+=wide;}
  return out;
}
