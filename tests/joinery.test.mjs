import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { Vector3 } from 'three';
import { readWorkshop } from '../src/workshop.js';
import { finishes } from '../src/surface-library.js';
import { readSheet,unpackRelief } from '../src/material-sheets.js';
import { stock,stockCount } from '../src/joinery.js';
import { finish } from '../tools/meshcraft.mjs';
import { Mill } from '../tools/mill.mjs';

const file=name=>readFile(new URL('../assets/'+name,import.meta.url));
const oak=finish(0xae7444,'oak',.399);
const point=(g,i)=>new Vector3().fromArray(g.pos,i*3);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('sawn timber has one physical grain scale through the side faces and bevels',()=>{
  for(const [x,y,z] of [[1,0,0],[0,1,0],[0,0,1],[.3,.5,-.4]]){
    const g=new Mill(),axis=new Vector3(x,y,z).normalize();
    g.beam([0,0,0],[x,y,z],.05,.061,oak,.004);
    let edges=0,ends=0;
    for(let i=0;i<g.pos.length/3;i++){
      if(g.style[4*i]===finishes.endgrain){
        ends++;
        assert.ok(g.uv[i*2]>0&&g.uv[i*2]<1&&g.uv[i*2+1]>0&&g.uv[i*2+1]<1);
      }
    }
    for(let i=0;i<g.index.length;i+=3){
      const ids=g.index.slice(i,i+3);
      for(const [j,a] of ids.entries()){
        const b=ids[(j+1)%3];
        const d=point(g,b).sub(point(g,a)),run=d.dot(axis);
        if(Math.abs(run)<.1||Math.abs(run)<d.length()-1e-6)continue;
        close(g.uv[2*b+1]-g.uv[2*a+1],run/oak.tile);
        close(g.uv[2*b],g.uv[2*a]);
        edges++;
      }
    }
    assert.equal(edges,16);assert.equal(ends,8);
  }
  const rim=new Mill();
  rim.ring([0,0,0],.1,.009,oak,16,6);
  close(rim.uv[0],rim.uv[4]);
  assert.ok(rim.uv[5]>rim.uv[1]);
  close(rim.uv[65]-rim.uv[1],2);
});

test('each moving part has a four-component wear chart at all three distances',async()=>{
  const models=await readWorkshop(await file('models/engines.bin'));
  const ids=new Set();
  for(const [name,geo] of Object.entries(models)){
    const {position,_edge}=geo.attributes;
    assert.equal(_edge.count,position.count,name);
    assert.ok(_edge.normalized&&_edge.itemSize===4);
    ids.add(name.slice(0,-1));
  }
  for(const id of ids)for(const level of [0,1,2])assert.ok(models[id+level],id);
  for(const id of ['ram','catapult','siegetower','trebuchet','wheel']){
    const a=models[id+'0'].attributes._edge;
    assert.ok(a.array.some((p,i)=>!(i%4)&&p===0));
    assert.ok(a.array.some((p,i)=>!(i%4)&&p===255));
  }
});

test('albedo, relief and metallic coverage stay independent in every layer',async()=>{
  assert.equal(new Set(Object.values(stock)).size,stockCount);
  for(const [suffix,n] of [['-small',256],['',1024]]){
    const asset=kind=>file('materials/joinery'+kind+suffix+'.webp');
    const rgb=sharp(await asset('')),linear=sharp(await asset('-surface'));
    const layout={n,count:stockCount};
    for(const [image,w,h] of [[rgb,n*4,n*2],[linear,n*8,n*4]]){
      const meta=await image.metadata();
      assert.equal(meta.width,w);assert.equal(meta.height,h);
    }
    // Test the production packing and row order on the preview without
    // duplicating the full-size decoder's memory footprint during npm test.
    if(!suffix)continue;
    for(const [image,columns,planar] of [[rgb,4,false],[linear,2,true]]){
      const {data,info}=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true});
      const canvas={getContext:()=>({
        drawImage(el,x,y,w,h){
          const row=w*4;
          this.strip=Buffer.alloc(row*h);
          for(let i=0;i<h;i++){
            const start=4*((i+y)*el.width+x);
            data.copy(this.strip,i*row,start,start+row);
          }
        },
        getImageData(){return {data:this.strip};}
      })};
      const ready=readSheet(info,canvas,{...layout,columns,planar});
      for(const [name,k] of Object.entries(stock)){
        const avg=[0,0,0,0],square=[0,0,0,0],pixels=n*n;
        for(let i=4*pixels*k;i<4*pixels*(k+1);i++){
          const a=ready[i];avg[i%4]+=a/pixels;square[i%4]+=a*a/pixels;
        }
        const dev=j=>Math.sqrt(Math.max(0,square[j]-avg[j]**2));
        if(!planar){
          assert.equal(avg[3],255,name);assert.ok(dev(0)>5,name);
          continue;
        }
        for(const j of [0,1]){
          assert.ok(Math.abs(avg[j]-127.5)<5,name);
          assert.ok(dev(j)>.9,name+' tilt '+dev(j));
        }
        assert.ok(avg[2]>20&&avg[2]<250&&dev(2)>2,name+' roughness '+avg[2]);
        if(name==='brass'||name==='iron')assert.ok(avg[3]>116&&dev(3)>12,name);
        else assert.ok(avg[3]<2,name+' metal '+avg[3]);
      }
    }
  }
  assert.throws(()=>unpackRelief(new Uint8Array(23),1,new Uint8Array(4)));
  assert.throws(()=>unpackRelief(new Uint8Array(16),1,new Uint8Array(2)));
  assert.throws(()=>readSheet({width:8,height:2},null,{n:1,count:8,columns:2,planar:true}));
});
