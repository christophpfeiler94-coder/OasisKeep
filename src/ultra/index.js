// Ultra Fidelity, as one bundle that comes and goes. render.js makes it when the player chooses the mode and calls stop() when
// they go back; everything made here is released again, and the game's own materials are never written to.
import { ultraUnits } from './units.js';
import { ultraBuildings } from './buildings.js';
import { ultraMaterials, scan } from './materials.js';
import { groundCover } from './ground-cover.js';
import { ultraFlora } from './flora.js';
import { ultraStones } from './flora-stone.js';
import { ultraEffects } from './effects.js';
import { ultraLook, dials } from './look.js';
import { sap } from '../foliage.js';
import { billow } from '../render-vfx.js';
import { waterTone } from '../render-water.js';

// Shared dials of the game's own shaders. Each goes back to where it stood.
const TONES=[[waterTone.deep,[.010,.050,.058]],[waterTone.shoal,[.050,.158,.128]],[waterTone.zenith,[.17,.36,.58]],[waterTone.clear,[1.95,1.16,1.22]]];
export function createUltra(ctx,options){
  const scans=ultraMaterials(ctx),units=ultraUnits(ctx),buildings=ultraBuildings(ctx),cover=groundCover(ctx,options.vegetation),flora=ultraFlora(ctx,options.vegetation),stones=ultraStones(ctx),effects=ultraEffects(ctx,options.effects);
  const kept=TONES.map(([u])=>u.value.clone()),leaf=sap.value;
  for(const [u,v] of TONES)u.value.set(...v);
  sap.value=2.7;billow.value=options.effects==='high'?1:0;ctx.terrain.setUltra(true,scan);
  // After the hour has set the lights: a stronger sun and less fill, so that form comes from light and not from paint.
  function light(sun,sky,globe,hour){
    const day=hour?.day??1;
    sun.intensity*=1+.34*day;
    sky.intensity*=1-.26*day;
    dials.contact.value=.2+.34*day;
    // After dusk the film curve would press lamplight into the dark: softer contrast, more of the colour of the flames.
    dials.contrast.value=1.03+.10*day;dials.exposure.value=1.34-.18*day;dials.colour.value=1-.1*day;
  }
  function frame(state,cam,camera,lod,records,walls,engines){
    buildings.frame(records,walls,engines);
    cover.frame(state,cam,camera,lod);flora.frame();stones.frame();effects.frame(state,cam);
  }
  return {units,buildings,cover,scans,light,frame,look:ultraLook({sun:ctx.sun,effects:options.effects}),dials,
    stop(){
      units.dispose();buildings.dispose();cover.dispose();flora.dispose();stones.dispose();effects.dispose();ctx.terrain.setUltra(false);scans.dispose();
      TONES.forEach(([u],i)=>u.value.copy(kept[i]));sap.value=leaf;billow.value=0;
    }};
}
