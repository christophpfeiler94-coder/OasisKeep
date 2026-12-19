// The same section is used to lay the pavers and to place feet.
export const span=.5,approach=.35,deck=.245,width=.5;
export function bridgeLevel(dx){
  return deck*Math.max(0,Math.min(1,1-(Math.abs(dx)-span)/approach));
}
