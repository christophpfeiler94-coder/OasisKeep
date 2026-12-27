import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));

test('the web build takes the folders under src along, and every local import is there',()=>{
  const out=mkdtempSync(join(tmpdir(),'oasis-build-'));
  try{
    execFileSync(process.execPath,[join(root,'tools/build-web.mjs'),out]);
    const files=readdirSync(join(root,'src'),{recursive:true}).filter(f=>f.endsWith('.js'));
    assert.ok(files.some(f=>f.includes('ultra')));
    for(const f of files){
      const path=join(out,'src',f),text=readFileSync(path,'utf8');
      assert.doesNotMatch(text,/cdn\.jsdelivr\.net\/npm\//,f);
      for(const [,to] of text.matchAll(/^import[^'"]*['"](\.[^'"]+)['"]/gm)){
        const at=resolve(dirname(path),to);assert.ok(existsSync(at)||existsSync(at.replace(/\.js$/,'.glb')),f+' > '+to);
      }
    }
    assert.ok(existsSync(join(out,'assets/ultra/units/swordsman.ktx2'))&&existsSync(join(out,'assets/ultra/materials')));
  }finally{rmSync(out,{recursive:true,force:true});}
});
