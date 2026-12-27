// Wheel contacts belong to the drawn axle. The worker can be a whole
// stride behind it, and each siege chassis has a different track width.
import { rigPlans, wheelRadius } from './engines.js';
import { wagonTrack, wagonWheel } from './wagon.js';
import { surface } from './acoustics.js';
import { weatherFx } from './fxprefs.js';

const wagon = {axles:[0],track:wagonTrack};
const spacing = .15; // successive impressions overlap on the terrain texture

export function wheelEffects(cam, scale, tracks, fx) {
  const cart = {range:Infinity}, engine = {range:Infinity};

  // The operators walk out of step. On a slow frame the engine may have
  // travelled several steps since we drew the last pair of boot prints.
  function crewStep(state, base, dir, phase, distance, gait, audio) {
    if (!(gait>0 && distance>0) || !Number.isFinite(distance)) return;
    const last=Math.floor(phase*2+1e-9);
    const first=Math.floor((phase-distance/gait)*2+1e-9);
    if (last<=first || cam.dist>=24 || (base.x-cam.x)**2+(base.z-cam.y)**2>14*14) return;
    const cs=Math.cos(dir),sn=Math.sin(dir);
    for(let beat=last; beat>first; beat--){
      const d=(phase-beat*.5)*gait;
      const x=base.x-cs*d, z=base.z-sn*d;
      tracks.contact(state,x,z,dir,beat&1,'boot');
      if(beat===last)audio?.footstep(state,x,base.y,z,false,.52);
    }
  }

  function roll(state, r, kind, distance, x, h, z, load=0) {
    const heavy = kind !== 'wagon', rig = heavy ? rigPlans[kind] : wagon;
    if (!rig?.axles || !(distance>0) || !Number.isFinite(distance)) return; // a deployed trebuchet has no wheels

    // A cart rattles once per turn. The heavier frame shifts its weight
    // twice per turn. Count travel even off screen, without queuing sounds.
    const radius = scale * (heavy ? wheelRadius : wagonWheel);
    const interval = (heavy ? 1 : 2) * Math.PI * radius;
    const run = (r.hubTravel ?? interval-.055) + distance;
    const stamp = (r.rutTravel ?? 0) + distance;
    // At 24 fps a sum can land a few ulps shy of the exact boundary.
    const beats = Math.floor((run+1e-9)/interval);
    const steps = Math.floor((stamp+1e-9)/spacing);
    r.hubTravel = Math.max(0,run-beats*interval);
    r.rutTravel = Math.max(0,stamp-steps*spacing);
    if (cam.dist>=30 || !(beats||steps)) return;
    if ((x-cam.x)**2 + (z-cam.y)**2 > 15*15) return;
    const cs = Math.cos(r.dir), sn = Math.sin(r.dir);
    const rear = rig.axles[0]*scale, width = rig.track*scale;
    if (beats) {
      // The axle may have crossed a road edge since the last knock.
      const source = heavy ? engine : cart;
      const d=rear-r.hubTravel, ax=x+cs*d, az=z+sn*d;
      const range=(ax-cam.x)**2 + (az-cam.y)**2;
      if (range<=14*14 && range<source.range) {
        source.range=range;
        source.x=ax; source.y=h+radius; source.z=az;
        source.ground=surface(state,ax,az,weatherFx());
        source.load=load;
      }
    }

    if (cam.dist>=24 || !steps) return;
    // Backfill the ruts on a slow frame, but only kick up dirt once per
    // wheel. Sample the two sides independently along the edge of a road.
    for (let side=-1;side<=1;side+=2) {
      const ax=x-sn*width*side, az=z+cs*width*side;
      for (let i=0;i<steps;i++) {
        const d=r.rutTravel+i*spacing;
        const px=ax+cs*(rear-d), pz=az+sn*(rear-d);
        const ground=surface(state,px,pz,weatherFx());
        tracks.rut(px,pz,cs,sn,ground);
        if (!i) fx.wheel(ground,px,pz,cs,sn,side,heavy);
      }
    }
  }
  // Keep the nearest of each class when a whole column starts in step.
  function flush(audio) {
    if (engine.range<Infinity) audio?.wheel(engine,true);
    if (cart.range<Infinity) audio?.wheel(cart,false);
    cart.range=engine.range=Infinity;
  }
  return {roll,crewStep,flush};
}
