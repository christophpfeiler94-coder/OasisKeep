import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { vec4 } from 'three/tsl';
import { leafSheet, leafLevels, SHEET_W, SHEET_H } from '../src/ultra/flora-leaf.js';
import { STONES, REEDS, ultraStones } from '../src/ultra/flora-stone.js';

test('the leaf sheet is the same every time and its small copies keep their leaves',()=>{
  const a=leafSheet(),b=leafSheet();
  assert.equal(a.length,SHEET_W*SHEET_H*4);assert.deepEqual(a,b);
  const cover=l=>{let n=0;for(let i=3;i<l.data.length;i+=4)n+=l.data[i];return n/(l.data.length/4)/255;};
  const levels=leafLevels(a),first=cover(levels[0]);
  assert.deepEqual([levels[0].width,levels[0].height],[SHEET_W,SHEET_H]);assert.equal(levels.at(-1).width,1);
  for(const l of levels.slice(1,6))assert.ok(cover(l)>first*.8&&cover(l)<first*1.7,`${l.width}: ${cover(l)} of ${first}`);
});
test('only stones and reeds change their surface, and leaving Ultra gives it back',()=>{
  for(const n of ['rock0','stray1','cliff1','bank1','vein2','ruinwall','arch'])assert.ok(STONES.test(n),n);
  for(const n of ['scree0','lotus','palmlog','deadtree','skeleton'])assert.ok(!STONES.test(n)&&!REEDS.test(n),n);
  const old=new THREE.MeshLambertMaterial(),log=new THREE.MeshLambertMaterial();
  const cell=m=>({material:m}),rock={mat:old,cells:new Map([[1,cell(old)]])},wood={mat:log,cells:new Map([[1,cell(log)]])};
  const worn=ultraStones({props:()=>[['palmlog',wood],['rock0',rock]],terrain:{noise:uv=>vec4(uv,0,1)}});
  worn.frame();
  assert.equal(wood.mat,log);assert.notEqual(rock.mat,old);assert.equal(rock.cells.get(1).material,rock.mat);
  rock.cells.set(2,cell(old));worn.frame();assert.equal(rock.cells.get(2).material,rock.mat);
  worn.dispose();assert.equal(rock.mat,old);for(const c of rock.cells.values())assert.equal(c.material,old);
});
