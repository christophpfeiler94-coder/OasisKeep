// Fire, dust and blown sand of Ultra Fidelity. The flames of render-fire.js are lent another gas and more embers, the particles
// catch the light of the fires near them, feet and stones raise more of the ground (vfx-recipes.js, `rich`), and sand creeps
// over the open desert. All of it goes back when Ultra is left.
import { ultraFlames } from './effects-fire.js';
import { sandStreams } from './effects-sand.js';
import { reducedMotion } from '../feedback.js';

export function ultraEffects({scene,terrain,plumes,vfx,ground,sun,sky},level='high'){
  if(level!=='high')return {frame(){},dispose(){}};
  plumes.dress(ultraFlames(terrain.noise));
  const sand=sandStreams({scene,terrain,ground,sun,sky});
  vfx.fx.eye.rich=1;
  return {sand,
    frame(state,cam){vfx.particles.setFires(plumes.burning);sand.frame(state,cam,reducedMotion());},
    dispose(){plumes.dress(null);sand.dispose();vfx.fx.eye.rich=0;vfx.particles.setFires(null);}};
}
