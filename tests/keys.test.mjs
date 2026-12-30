import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage={getItem:()=>null,setItem(){}};globalThis.document={querySelectorAll:()=>[]};
const { bind, keyOf, refuse, resetKeys, unbind }=await import('../src/keys.js');

test('the woodcutter\'s action key cannot take his jump, his axe or his way out',()=>{
  for(const key of [' ','c','C','n','m','Tab','Backspace'])assert.ok(refuse({key,code:''},'act'),key);
  assert.equal(refuse({key:'c',code:'KeyC'},'follow'),'');assert.equal(refuse({key:'y',code:'KeyY'},'act'),'');
  assert.equal(keyOf('act'),keyOf('stop')); // never both at once
  unbind('stop');bind('up','c');bind('up','t');assert.equal(keyOf('up'),'t');assert.equal(keyOf('act'),'','not handed the key he chops with');
  resetKeys();assert.equal(keyOf('act'),'t');
});
