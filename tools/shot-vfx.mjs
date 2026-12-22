import {spawnSync} from 'node:child_process';
const r=spawnSync('timeout',['590','node','tools/shot-vfx.mjs'],{cwd:'/home/claude/wt-vfx-base',stdio:'inherit',env:{...process.env,SHOTS:'/home/claude/shots-vfx/before',LIMIT:'540'}});process.exit(r.status||0);
