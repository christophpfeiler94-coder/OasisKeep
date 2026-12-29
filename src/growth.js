// What grows in High Fidelity from the preset High on: the meadow blade by blade, dry tufts and pebbles, and the palms, acacias and
// scrub of Ultra Fidelity (src/ultra/ground-cover.js, flora.js). Fetched when first needed; the lighter presets keep the painted
// meadow and the plants of render-grove.js. Purely a picture.
export const GROWTH={High:'medium',Ultra:'high',Cinematic:'high'};
export function createGrowth(ctx){
  let level=null,now=null,asked=0;
  function stop(){now?.cover.dispose();now?.flora.dispose();now=null;}
  return {
    // null: nothing of this
    want(next){
      if(next===level)return;
      level=next;stop();const turn=++asked;
      if(!next)return;
      Promise.all([import('./ultra/ground-cover.js'),import('./ultra/flora.js')]).then(([a,b])=>{
        if(turn===asked)now={cover:a.groundCover(ctx,next),flora:b.ultraFlora(ctx,next)};
      },e=>console.warn('Keeping the painted meadow.',e));
    },
    frame(state,cam,camera,lod){if(now){now.cover.frame(state,cam,camera,lod);now.flora.frame();}},
    get on(){return !!now;},get wanted(){return !!level;},
  };
}
