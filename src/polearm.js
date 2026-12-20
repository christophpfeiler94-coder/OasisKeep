// Held-tool constraints in the source skeleton's world coordinates. Project
// the whole handle into both arms' reach, keeping its length, orientation
// and grip separation. Clamping the arms independently misses the leading
// hand as soon as the soldier lunges.
import { Vector3 } from 'three';
const P=(x,y,z)=>new Vector3(x,y,z);

export function fitHandle(bone,reach,aim,goal,axis,spacing){
  const dir=axis.clone().normalize();
  const arm=(side,sign,slide)=>{
    const start=bone(side+'Arm'),elbow=bone(side+'ForeArm'),hand=bone(side+'Hand');
    const finger=bone(side+'HandMiddle1');
    const palm=.6*hand.distanceTo(finger);
    const length=start.distanceTo(elbow)+elbow.distanceTo(hand);
    return {start,palm,side,sign,slide,max:.968*length+palm};
  };
  const arms=[arm('Right',-1,0)];
  if(spacing)arms.push(arm('Left',1,spacing));
  const grip=goal.clone();
  for(let i=0;i<8;i++){
    for(const {start,slide,max} of arms){
      const offset=grip.clone().addScaledVector(dir,slide).sub(start);
      const delta=max-offset.length();
      if(delta<0)grip.addScaledVector(offset.normalize(),delta);
    }
  }
  for(const {start,palm,side,sign,slide} of arms){
    const target=grip.clone().addScaledVector(dir,slide);
    const along=target.clone().sub(start).normalize();
    reach(side,target.addScaledVector(along,-palm),P(sign*.74,-1,-.27));
    aim(side+'Hand',side+'HandMiddle1',along);
  }
  return dir;
}

// Right hand centre relative to the shoulders (metres), tool angle from
// upright through forward, then waist inclination and turn. Impact keys
// agree with attackPhase() in combat.js.
export const smithStrike=[
  [-.271,-.156,.289,.27,.11,-.22],
  [-.242,.212,.147,-.972,-.095,-.37],
  [-.206,.126,.393,.18,.074,-.1],
  [-.047,-.147,.475,1.66,.274,.32],
  [-.007,-.323,.313,2.38,.337,.43],
  [-.198,-.325,.251,1.07,.126,.044]
];
export const smithWork=[
  [-.095,-.276,.324,.74,.233,-.016],
  [-.134,-.177,.36,.225,.153,-.065],
  [-.144,-.037,.361,-.042,.05,-.136],
  [-.116,.123,.343,-.33,-.03,-.174],
  [-.091,.192,.276,-.701,-.113,-.18],
  [-.073,.203,.27,-.931,-.119,-.197],
  [-.081,.148,.329,-.438,-.07,-.127],
  [-.058,-.079,.414,.552,.216,.001],
  [-.057,-.283,.34,1.932,.55,.084],
  [-.057,-.283,.34,1.932,.55,.084],
  [-.063,-.248,.313,1.648,.5,.067],
  [-.082,-.265,.343,1.18,.353,.04]
];
