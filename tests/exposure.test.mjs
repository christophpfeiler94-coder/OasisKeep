import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraEffects, risingHeat, skyAt, motionPrefs, setWeatherFx, shutterMode, mirageMode } from '../src/fxprefs.js';

test('sharp default, quality limit and photo export bypass gameplay refraction and motion blur',()=>{
  const off={heat:false,blur:0};
  assert.equal(shutterMode(),'Off');
  assert.equal(mirageMode(),'Auto');
  assert.deepEqual(cameraEffects('High',false,false),off);
  assert.deepEqual(cameraEffects('Ultra',false,false),{heat:true,blur:0});
  try{
    motionPrefs('Cinema','On');
    assert.deepEqual(cameraEffects('Medium',false,false),{heat:true,blur:.5});
    assert.deepEqual(cameraEffects('Cinematic',true,false),off);
    assert.deepEqual(cameraEffects('Cinematic',false,true),off);
    setWeatherFx(false);
    assert.deepEqual(cameraEffects('Ultra',false,false),{heat:false,blur:.5});
    motionPrefs('Subtle','Off');
    motionPrefs('invalid','invalid');
    assert.deepEqual(cameraEffects('Ultra',false,false),{heat:false,blur:.22});
  }finally{setWeatherFx(true);motionPrefs('Off','Auto');}
});

test('mirages follow sun, season, moisture, clouds, sandstorms and snow',()=>{
  const noon=skyAt(0,'Daylight');
  assert.equal(risingHeat(noon,1,0,0,0,0),1);
  assert.ok(risingHeat(noon,3,0,0,0,0)<.2);
  assert.equal(risingHeat(skyAt(0,'Moonlight'),1,0,0,0,0),0);
  assert.equal(risingHeat(skyAt(0,'Sunset'),1,0,0,0,0),0);
  for(let i=0;i<4;i++){
    const factors=[0,0,0,0];factors[i]=1;
    assert.equal(risingHeat(noon,1,...factors),0);
  }
});
