import test from 'node:test';
import assert from 'node:assert/strict';
import { HONOURS, RECORD_LIMIT } from '../src/honours.js';
import { elapsed } from '../src/ui-honours.js';

const key='oasiskeep.campaign.blue-banner.v2';
let serial=0;
function storage(entries={}){
  return {
    entries,
    getItem:k=>entries[k]??null,
    setItem:(k,v)=>{entries[k]=v;}
  };
}
async function campaign(t,store=storage()){
  const prop=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:store});
  t.after(()=>{
    if(prop)Object.defineProperty(globalThis,'localStorage',prop);
    else delete globalThis.localStorage;
  });
  return import('../src/campaign.js?record='+serial++);
}

test('existing campaign records survive upgrades and unlock earned standards only',async t=>{
  const c=await campaign(t,storage({[key]:JSON.stringify({
    done:{m1:{t:19},m2:{t:100,stars:2},m3:{t:-1},p1:{t:3,stars:3}},
    unlockAll:'yes',standard:'solar'
  })}));
  assert.deepEqual(c.progress().done,{m1:{t:19,stars:1},m2:{t:100,stars:2}});
  assert.equal(c.unlocked('m3'),true);assert.equal(c.unlocked('m4'),false);
  assert.equal(c.unlockAll(),false);assert.equal(c.standardId(),null);
  assert.deepEqual(c.campaignRecord().unlocked,['palm']);
  assert.throws(()=>c.chooseStandard('lotus'));
  assert.equal(elapsed(59.6),'1:00');assert.equal(elapsed(120.3),'2:00');
});

test('titles follow real scores across campaigns, only once, independent of unlock settings',async t=>{
  const c=await campaign(t);
  c.setUnlockAll(true);
  assert.equal(c.unlocked('p8'),true);
  assert.deepEqual(c.campaignRecord().unlocked,[]);
  assert.deepEqual(c.markDone('m1',55,3),{saved:true,earned:['palm','lotus']});
  assert.deepEqual(c.markDone('m1',20,1),{saved:true,earned:[]});
  assert.deepEqual(c.progress().done.m1,{t:20,stars:3});
  for(let i=2;i<=3;i++)c.markDone('m'+i,25,3);
  assert.deepEqual(c.markDone('m4',23,3).earned,['caravan']);
  for(let i=5;i<=6;i++)c.markDone('m'+i,30,3);
  assert.deepEqual(c.markDone('m7',33,3).earned,['fortress']);
  for(let i=1;i<=7;i++)c.markDone('p'+i,25,3);
  assert.deepEqual(c.markDone('p8',90,1).earned,['cypress']);
  assert.deepEqual(c.markDone('p8',111,3).earned,['solar']);
  const r=c.campaignRecord();
  assert.equal(r.wins,15);assert.equal(r.total,45);assert.equal(r.stars,45);assert.equal(r.perfect,15);
  assert.deepEqual(r.unlocked,HONOURS.map(h=>h.id));
  c.chooseStandard('solar');assert.ok(c.exportRecord().length<RECORD_LIMIT);
  assert.ok(c.resetProgress());assert.equal(c.standardId(),null);assert.equal(c.unlockAll(),true);
  assert.deepEqual(c.campaignRecord().unlocked,[]);
});

test('the record file merges the fastest run and most stars without importing options',async t=>{
  const c=await campaign(t);
  c.setUnlockAll(true);c.markDone('m1',105,3);c.markDone('m2',50,1);c.markDone('p1',14,2);
  c.chooseStandard('lotus');const text=c.exportRecord();
  assert.ok(!text.includes('unlockAll'));c.resetProgress();
  c.selectCampaign('persia');c.setUnlockAll(false);c.markDone('m1',59,1);c.markDone('m2',80,3);
  c.markDone('m7',50,2);
  assert.deepEqual(c.importRecord(text),{wins:1,improved:2,saved:true});
  assert.equal(c.CAMPAIGN.id,'persia');assert.equal(c.unlockAll(),false);
  assert.deepEqual(c.progress().done,{p1:{t:14,stars:2}});
  c.selectCampaign('blue-banner');
  assert.deepEqual(c.progress().done,{m1:{t:59,stars:3},m2:{t:50,stars:3},m7:{t:50,stars:2}});
  assert.equal(c.standardId(),'lotus');c.chooseStandard('palm');
  assert.deepEqual(c.importRecord(text),{wins:0,improved:0,saved:true});
  assert.equal(c.standardId(),'palm');
});

test('invalid battle records are rejected as a whole before any local score changes',async t=>{
  const store=storage(),c=await campaign(t,store);
  c.markDone('m2',5,1);
  const old=c.exportRecord(),disk=JSON.stringify(store.entries);
  for(const entry of [null,[],{t:-1,stars:1},{t:2.5,stars:2},{t:8},{t:'9',stars:2},
    {t:14,stars:2.5},{t:1,stars:0},{t:0,stars:4},{stars:3,t:80,bonus:3}]){
    const src=JSON.parse(old);src.chapters['blue-banner'].m1={t:60,stars:3};
    src.chapters.persia.p1=entry;
    assert.throws(()=>c.importRecord(JSON.stringify(src)));
  }
  for(const text of ['{}',null,'',' '.repeat(RECORD_LIMIT)+old,old.replace('null','"lotus"'),
    old.replace('"m2"','"__proto__"'),old.replace('"m2"','"p1"'),old.replace('"m2"','"m8"'),
    old.replace('"persia"','"other"'),old.replace('"format"','"unlockAll":true,"format"')]){
    assert.throws(()=>c.importRecord(text));
  }
  for(const args of [['test',1],['m1',NaN],['p1',2,6],['p2',-1,2],['m3',Infinity]]){
    assert.equal(c.markDone(...args),undefined);
  }
  assert.equal(c.exportRecord(),old);assert.equal(JSON.stringify(store.entries),disk);
});

test('blocked storage keeps scores and cosmetic choices in memory and allows export',async t=>{
  const denied=()=>{throw Error('Storage disabled')};
  const c=await campaign(t,{getItem:denied,setItem:denied});
  assert.equal(c.markDone('p1',52,2).saved,false);
  assert.equal(c.chooseStandard('palm'),false);
  const data=c.exportRecord();assert.equal(c.resetProgress(),false);
  assert.deepEqual(c.importRecord(data),{wins:1,improved:0,saved:false});
  assert.equal(c.standardId(),'palm');assert.equal(c.exportRecord(),data);
});

test('a banner stays equipped across browser sessions and disappears after a reset',async t=>{
  const db=storage(),c=await campaign(t,db);
  c.markDone('p1',32,3); c.chooseStandard('lotus');
  const next=await campaign(t,db);
  assert.equal(next.standardId(),'lotus');
  assert.equal(next.campaignRecord().stars,3);
  next.resetProgress();const cleared=await campaign(t,db);
  assert.equal(cleared.standardId(),null);
  assert.equal(cleared.campaignRecord().stars,0);
});
