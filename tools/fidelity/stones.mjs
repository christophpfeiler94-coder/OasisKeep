// The stones of the map in both modes from the same camera: node tools/fidelity/stones.mjs [view ...]
// SHOTS=dir, MODES=high,ultra, SIZE=1600x1000. A view: [map, kind of ground, distance, yaw, pitch, light].
import { mkdirSync } from 'node:fs';
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'1600x1000').split('x').map(Number),out=E.SHOTS||'artifacts/stones';
const V={
  rock:['twin-oases','rock',12,.6,.62,'Daylight'],close:['twin-oases','rock',5.5,.6,.5,'Daylight'],far:['twin-oases','rock',30,.6,.9,'Daylight'],low:['twin-oases','rock',9,2.4,.35,'Sunset'],
  cliff:['canyon','cliff',19,.6,.62,'Daylight'],cliffclose:['canyon','cliff',9,2,.5,'Daylight'],clifffar:['canyon','cliff',42,.6,.95,'Daylight'],
  shore:['salt-lake','bank',4.5,.6,.5,'Daylight'],scree:['twin-oases','scree',4.5,.6,.5,'Daylight'],pebbles:['twin-oases','scree',1.8,.6,.5,'Daylight'],marble:['twin-oases','marble',8,.6,.55,'Daylight'],night:['twin-oases','rock',12,.6,.62,'Moonlight'],
};
const views=process.argv.slice(2);if(!views.length)views.push(...Object.keys(V));
mkdirSync(out,{recursive:true});
await Promise.all((E.MODES||'high,ultra').split(',').map(async mode=>{
  const lab=await openLab({width,height,mode,profile:'High'});
  try{
    for(const v of views){
      const row=await lab.page.evaluate(async([map,kind,...cam])=>{
        const {app,defs,R}=window.lab,{TERRAIN:T,MAP_W:W,MAP_H:H}=defs;
        if(app.state?.mapId!==map||window.stonesOn!==map+(kind==='marble')){app.setSkirmish({map},1234);app.start();window.stonesOn=map+(kind==='marble');}
        const s=app.state,m=s.map,t=m.terrain,at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:t[y*W+x];
        const share=(x,y,r,f)=>{let n=0,a=0;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){a++;if(f(at(x+i,y+j),(y+j)*W+x+i))n++;}return n/a;},dune=(x,y)=>share(x,y,5,(k,i)=>m.dune?.h[i]>8);
        const score={rock:(x,y)=>at(x,y)===T.ROCK&&!m.ore[y*W+x]?share(x,y,3,(k,i)=>k===T.ROCK&&!m.ore[i])-share(x,y,5,k=>k===T.WATER)-dune(x,y):-1,cliff:(x,y)=>at(x,y)===T.ROCK?share(x,y,8,k=>k===T.ROCK):-1,
          bank:(x,y)=>at(x,y)===T.WATER?1-Math.abs(share(x,y,3,k=>k===T.WATER)-.5)-share(x,y,4,k=>k===T.PALM):-1,
          scree:(x,y)=>at(x,y)===T.SAND?share(x,y,3,k=>k===T.ROCK)>.12?1-Math.abs(share(x,y,3,k=>k===T.ROCK)-.25)-dune(x,y):0:-1,marble:()=>0}[kind];
        let best=[64,64],n=-9;for(let y=9;y<H-9;y++)for(let x=9;x<W-9;x++){if(s.lords.some(l=>Math.hypot(l.x-x,l.y-y)<13))continue;const k=score(x,y)-Math.hypot(x-64,y-64)*.0008;if(k>n){n=k;best=[x+.5,y+.5];}}
        if(kind==='marble'){const {TERRAIN}=defs;let b=null;for(let y=30;y<98&&!b;y++)for(let x=30;x<98&&!b;x++)if(share(x,y,4,(k,i)=>k===T.SAND&&!(m.dune?.h[i]>4)&&!m.occ[i])===1)b=[x,y];
          m.marble||=new Uint8Array(W*H);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const q=(b[1]+j)*W+b[0]+i;t[q]=TERRAIN.ROCK;m.marble[q]=1;}s.mapVersion+=1000;s.navVersion+=1000;best=[b[0]+.5,b[1]+.5];}
        if(kind==='bank'){const [P,L,M]=await Promise.all(['planting','land-cover','maps'].map(f=>import('/src/'+f+'.js'))),b=P.plantings(m,L.landCover(m,M.mapDef(map))).filter(p=>p.kind.startsWith('bank')&&p.s>1);if(b.length)best=[b[0].x,b[0].z];}
        window.lab.aim(...best,...cam);await window.lab.settle(window.stonesWarm?3:9);window.stonesWarm=1;s.time=30;await window.lab.settle(.4);
        return {at:best,calls:R.stats.calls,tris:R.stats.tris};
      },V[v]);
      await lab.page.screenshot({path:`${out}/${v}-${mode}.png`});console.log(mode,v,JSON.stringify(row));
    }
  }finally{await lab.close();}
}));
