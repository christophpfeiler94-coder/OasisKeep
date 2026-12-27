// Staged scenes for comparing the graphics modes, run inside the game page by lab.mjs.
// The simulation stands still: same map, same seed, same men, same clock, so two pictures differ only in how they are drawn.
const [core,defs,assets,realm,economy]=await Promise.all(['core','defs','render-assets','realm','economy'].map(f=>import('/src/'+f+'.js')));
const {TERRAIN:T,MAP_W:W,MAP_H:H,BUILDINGS}=defs;
const app=window.__game.app,R=app.R;
let seed=7;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
const ground=(s,t=T.SAND)=>{s.units.clear();s.buildings.clear();s.map.occ.fill(0);s.map.terrain.fill(t);s.map.trees.fill(0);s.map.ore.fill(0);delete s.map.rise;delete s.map.dune;s.navVersion++;s.mapVersion++;s.fires=[];};
const fill=(s,x0,y0,x1,y1,t)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)s.map.terrain[y*W+x]=t;};
const put=(s,type,x,y,o={},owner=0)=>{const b=core.placeBuilding(s,type,x,y,owner,{free:true,rot:o.rot||0});if(!b){console.warn('no room for '+type+' at '+x+','+y);return null;}b.raisedAt=null;b.works=1;Object.assign(b,o);return b;};
const man=(s,kind,x,y,dir,o={},owner=0)=>{const u=core.spawnUnit(s,kind,owner,x,y);return Object.assign(u,{dir,face:dir,ord:0,hx:x,hy:y},o);};
const near=(s,type,x,y,o={},owner=0)=>{for(let r=0;r<7;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const c=core.canPlace(s,type,x+i,y+j,o.rot||0,{free:true});if(c===true||c?.ok)return put(s,type,x+i,y+j,o,owner);}return null;};
const troops=['archer','crossbowman','spearman','swordsman','halberdier','immortal','dervish','hakim','drummer','engineer','peasant','horsearcher','camelknight'];

function lake(s,cx,cy,rx,ry){
  for(let y=cy-ry-6;y<cy+ry+6;y++)for(let x=cx-rx-6;x<cx+rx+6;x++){
    const a=Math.atan2(y-cy,x-cx),d=Math.hypot((x-cx)/rx,(y-cy)/ry)+.13*Math.sin(a*3+1)+.07*Math.sin(a*7),i=y*W+x;
    if(d<1)s.map.terrain[i]=T.WATER;
    else if(d<1.42)s.map.terrain[i]=rnd()<.1+.12*(d<1.25)?T.PALM:T.FERTILE;
    else if(d<1.62&&rnd()<.4)s.map.terrain[i]=rnd()<.25?T.PALM:T.FERTILE;
  }
}
function oasisTown(s){
  ground(s);seed=11;
  lake(s,52,58,8,6);
  fill(s,78,46,84,52,T.ROCK);
  put(s,'keep',64,58);
  for(const [k,x,y,o] of [['market',69,59],['hovel',60,63,{stage:1}],['hovel',63,64,{stage:2}],['hovel',66,64,{stage:3}],['hovel',70,64,{stage:2}],['bakery',73,61],['barracks',69,54],['well',67,62],
    ['blacksmith',74,57],['garden',60,54],['stockpile',64,54],['granary',67,55],['chaikhana',58,68],['bathhouse',64,69],['tower',75,66],['wall',77,67],['wall',78,67],['wall',79,67],['gatehouse',80,67],['wall',81,67],['wall',82,67]])near(s,k,x,y,o);
  for(let x=60;x<77;x++)near(s,'road',x,62);
  for(const [k,x,y,d,o] of [['peasant',66,61.2,.3,{anim:'walk'}],['peasant',69.4,62.6,3,{anim:'walk'}],['peasant',63.4,61.7,1.4],['camelknight',72.6,62.7,.4],['horsearcher',74,63,1],['spearman',67.2,58,1.4],['spearman',63.3,62.4,1.4]])man(s,k,x,y,d,o);
  for(let i=0;i<12;i++)man(s,i<6?'swordsman':'archer',69+(i%6)*.62,68+(i/6|0)*.7,1.2);
}
function castle(s){
  ground(s);seed=5;
  const x0=52,y0=52,n=17;
  put(s,'keep',59,59,{ark:true});
  for(const [x,y] of [[x0,y0],[x0+n-2,y0],[x0,y0+n-2],[x0+n-2,y0+n-2]])put(s,'tower',x,y);
  put(s,'greatgate',x0+7,y0+n-3,{});
  for(let i=2;i<n-2;i++){put(s,'wall',x0+i,y0);put(s,'wall',x0,y0+i);put(s,'wall',x0+n-1,y0+i);if(i<7||i>9)put(s,'wall',x0+i,y0+n-1);}
  put(s,'bastion',71,58);put(s,'watchtower',48,66);
  for(let i=0;i<8;i++)man(s,'spearman',57+i*.8,71.2,1.57);
  for(let i=0;i<8;i++)man(s,'halberdier',57+i*.8,72,1.57);
}
function battle(s,n=200){
  ground(s);seed=21;
  const kinds=['spearman','swordsman','halberdier','archer','crossbowman','immortal','horsearcher','camelknight'];
  for(let i=0;i<n;i++)for(const own of [0,1]){
    const row=i/20|0,col=i%20,k=kinds[(row+own*2)%kinds.length],front=row<2;
    man(s,k,50.2+col*1.02+(rnd()-.5)*.3,own?66.4+row*1.05+(rnd()-.5)*.25:65.4-row*1.05+(rnd()-.5)*.25,own?-1.57:1.57,front?{anim:'attack',cd:rnd()*1.2}:{anim:row<4?'walk':'idle'},own);
  }
  man(s,'warelephant',47,64,1.2);man(s,'catapult',58,54.6,1.57);man(s,'trebuchet',64,54.2,1.57);man(s,'ram',72,63,1.4);
}
function city(s){
  ground(s);seed=31;lake(s,44,70,9,7);fill(s,84,44,94,54,T.ROCK);
  put(s,'keep',62,62,{ark:true});
  for(const [k,x,y] of [['cathedral',70,70],['madrasa',50,48],['bazaar',72,48],['university',62,50],['observatory',80,60],['kalyan',60,74],['shahizinda',74,80],['barracks',56,62],['stables',56,68],['siegeworks',84,70]])near(s,k,x,y);
  const ring=['hovel','hovel','market','hovel','bakery','hovel','well','blacksmith','hovel','fletcher','tannery','hovel','spearmaker','armoury','hovel','chapel','bathhouse','garden','hovel','granary','stockpile'];
  for(let i=0;i<110;i++){const a=i*2.39996,r=9+1.75*Math.sqrt(i)*1.15;near(s,ring[i%ring.length],Math.round(63+Math.cos(a)*r),Math.round(62+Math.sin(a)*r),{stage:1+i%3});}
  for(let i=0;i<70;i++){const a=rnd()*6.28,r=6+rnd()*18;man(s,i%4?'peasant':'spearman',63+Math.cos(a)*r,62+Math.sin(a)*r,rnd()*6.28,{anim:i%3?'walk':'idle'});}
}
const line=(list,own=0)=>s=>{ground(s);list.forEach((k,i)=>man(s,k,60+(i-(list.length-1)/2)*.86,60,1.45,{},own));};
const lone=type=>s=>{ground(s);const d=BUILDINGS[type];
  if(d.needs==='fertile')fill(s,60,50,60+d.w,50+d.h,T.FERTILE);
  if(d.needs==='onRock'||d.needs==='onOre'){fill(s,60,50,60+d.w,50+d.h,T.ROCK);for(let y=50;y<50+d.h;y++)for(let x=60;x<60+d.w;x++)s.map.ore[y*W+x]=1;}
  if(d.needs==='shore')fill(s,52,50+d.h-1,72,62,T.WATER);
  if(d.needs==='nearWater')fill(s,60,50+d.h,60+d.w,51+d.h,T.WATER);
  if(d.needs==='nearPalm')fill(s,57,50,58,51,T.PALM);
  if(d.needs==='nearRock')fill(s,58,50,60,51,T.ROCK);
  put(s,type,60,50);};
const S={town:oasisTown,castle,battle:s=>battle(s,200),skirmish:s=>battle(s,40),city,
  footmen:line(['spearman','swordsman','archer','crossbowman','halberdier','immortal']),
  folk:line(['peasant','engineer','hakim','dervish','drummer','slave','prospector']),
  riders:s=>{ground(s);man(s,'horsearcher',58.7,60,.5);man(s,'camelknight',60.2,60,.5);man(s,'warelephant',62.2,60,.5);},
  enemyriders:s=>{ground(s);man(s,'horsearcher',58.7,60,.5,{},1);man(s,'camelknight',60.2,60,.5,{},1);man(s,'warelephant',62.2,60,.5,{},1);},
  enemysiege:s=>{ground(s);man(s,'catapult',58,60,.6,{},1);man(s,'ram',61,60.4,.6,{},1);man(s,'siegetower',63.8,58.6,.6,{},1);man(s,'trebuchet',58.6,63,.6,{},1);},
  enemies:line(['spearman','swordsman','archer','crossbowman','halberdier','immortal'],1),
  duel:s=>{ground(s);[0,.3,.65,.95].forEach((cd,i)=>{man(s,'swordsman',58.6+i*.95,59.7,.15,{anim:'attack',cd});man(s,'spearman',58.6+i*.95,60.9,2.9,{anim:'attack',cd},1);});},
  march:s=>{ground(s);for(let i=0;i<10;i++)man(s,i<5?'swordsman':'spearman',58+(i%5)*.95,59.4+(i/5|0)*1.3,.9,{anim:'walk'});},
  empty:s=>{ground(s);},
  // plants: a stand of palms on green ground, a date farm, dry margins with acacias and scrub
  palms:s=>{ground(s);seed=17;fill(s,52,52,68,64,T.FERTILE);for(let i=0;i<26;i++)s.map.terrain[(52+(rnd()*12|0))*W+52+(rnd()*16|0)]=T.PALM;for(let i=0;i<9;i++)s.map.terrain[(66+(rnd()*7|0))*W+50+(rnd()*22|0)]=T.PALM;{const b=near(s,'datefarm',64,58);if(b)economy.farmFields(b).forEach((f,i)=>{f.g=i/11;});}man(s,'peasant',60,62,1);man(s,'camelknight',63,63,.4);},
  siege:s=>{ground(s);man(s,'catapult',58,60,.6);man(s,'ram',61,60.4,.6);man(s,'siegetower',63.8,58.6,.6);put(s,'trebuchet',58,55);for(let i=0;i<5;i++)man(s,'engineer',58+i*1.1,62,1.4);man(s,'slave',64,61.5,1.4,{lt:30});},
  work:s=>{ground(s);[['wood'],['stone'],['wheat'],['bread']].forEach(([c],i)=>man(s,'peasant',58.3+i*.86,60,1.45,{carrying:c,load:1}));
    man(s,'peasant',58.3,61.2,1.45,{anim:'work'});man(s,'peasant',59.2,61.2,1.45,{anim:'walk'});man(s,'engineer',60.1,61.2,1.45,{anim:'work'});man(s,'peasant',61,61.2,1.45,{},1);},
  marble:s=>{ground(s);put(s,'excavator',58,55);fill(s,63,56,65,58,T.ROCK);for(const [x,y] of [[59,59.6],[60.4,59.9],[61.8,59.5]])man(s,'prospector',x,y,1.3);},
  dunes:()=>{},
  blaze:s=>{oasisTown(s);for(const b of s.buildings.values())if(['market','bakery','barracks'].includes(b.type))realm.ignite(s,b);}};
// scene, target x, z, distance, yaw, pitch, light
const V={
  slice:['town',60,60.5,17,.6,.72,'Daylight'],sliceclose:['town',57.5,61,8,.6,.5,'Daylight'],slicewide:['town',63,61,36,.6,.93,'Daylight'],slicesunset:['town',60,60.5,15,2.2,.45,'Sunset'],slicenight:['town',66,61,14,.6,.66,'Moonlight'],
  shore:['town',52,63,7,.6,.5,'Daylight'],shorelow:['town',54,62,9,2.5,.3,'Sunset'],grove:['town',58,55,8,1.2,.45,'Daylight'],
  street:['town',67,62.5,7,.4,.5,'Daylight'],
  castle:['castle',60,62,27,.6,.72,'Daylight'],castleclose:['castle',60,67,10,.45,.48,'Daylight'],castlenight:['castle',60,64,20,.6,.6,'Moonlight'],
  footmen:['footmen',60,59.7,4.6,0,.34,'Daylight'],faces:['footmen',59.6,59.9,2.2,.1,.22,'Daylight'],enemies:['enemies',60,59.7,4.6,0,.34,'Daylight'],folk:['folk',60,59.7,4.6,0,.34,'Daylight'],peasant:['folk',57.9,59.7,3,0,.34,'Daylight'],prospector:['folk',62.2,59.7,3,0,.34,'Daylight'],riders:['riders',60.6,59.6,5.6,0,.34,'Daylight'],
  footleft:['footmen',58.2,59.7,3,0,.34,'Daylight'],footright:['footmen',61.9,59.7,3,0,.34,'Daylight'],siegeright:['siege',63.8,60,6,.25,.45,'Daylight'],siegeback:['siege',59,57,6.5,.25,.5,'Daylight'],enemytreb:['enemysiege',58.6,62.4,6,.25,.45,'Daylight'],
  work:['work',59.7,60.3,4.4,0,.4,'Daylight'],enemyriders:['enemyriders',60.6,59.6,5.6,0,.34,'Daylight'],enemysiege:['enemysiege',60.6,59.4,7.4,.25,.45,'Daylight'],
  footmenfar:['footmen',60,60,22,.3,.7,'Daylight'],folkfar:['folk',60,60,22,.3,.7,'Daylight'],ridersfar:['riders',60,60,22,.3,.7,'Daylight'],
  duel:['duel',60,60.2,5,.15,.45,'Daylight'],march:['march',60,60,5.4,.35,.5,'Daylight'],
  skirmish:['skirmish',60,65.5,11,.5,.6,'Daylight'],battle:['battle',60,65.5,26,.5,.8,'Daylight'],battlewide:['battle',60,65.5,42,.5,.93,'Daylight'],
  palms:['palms',60,58,13,.6,.5,'Daylight'],palmclose:['palms',60,59,4.6,.5,.3,'Daylight'],palmsunset:['palms',60,58,10,2.3,.32,'Sunset'],dategrove:['palms',65,60,7,.5,.45,'Daylight'],palmwide:['palms',60,59,34,.6,.85,'Daylight'],drymargin:['palms',60,69.5,8,.4,.42,'Daylight'],
  siege:['siege',60.6,59.4,7.4,.25,.45,'Daylight'],marble:['marble',60.4,58.4,7.5,.35,.55,'Daylight'],dunes:['dunes',40,40,17,.6,.6,'Daylight'],blaze:['blaze',70,59,11,.6,.6,'Daylight'],blazenight:['blaze',70,59,11,.6,.6,'Moonlight'],
  city:['city',63,63,40,.6,.9,'Daylight'],cityclose:['city',60,66,13,.6,.6,'Daylight'],citynight:['city',62,64,24,.6,.75,'Moonlight'],
};
let staged='',edition=1000;
const lab={V,S,troops,app,R,core,defs,assets,man,put,near,ground,fill,
  stage(name){
    if(staged===name)return;staged=name;
    app.setSkirmish({map:'twin-oases'},1234);app.start();
    const s=app.state;(S[name]||lone(name))(s);
    s.navVersion=s.mapVersion=edition+=1000;s.time=30;s.fires=[];s.events.length=0;R.reset(s);R.setSelection(new Set(),0);
    for(const b of s.buildings.values())assets.wantModel(b.type==='keep'&&b.ark?'arkkeep':b.type==='hovel'&&b.stage>1?'hovel'+b.stage:b.type);
    for(const u of s.units.values())assets.wantUnit(u.kind);
  },
  aim(x,y,dist,yaw,pitch,light){R.lightOverride(light||'Daylight');Object.assign(R.cam,{x,y,dist,yaw,pitch});},
  view(name){const v=V[name]||[name,60+BUILDINGS[name].w/2,50+BUILDINGS[name].h/2,BUILDINGS[name].w*1.5+2.4,.6,.6,'Daylight'];lab.stage(v[0]);lab.aim(...v.slice(1));},
  // Draw real frames for a while so that streamed models, textures and shaders arrive, then stop on the same clock for every mode.
  async settle(seconds,hold=true){
    const s=app.state,until=performance.now()+seconds*1000;
    while(performance.now()<until){await new Promise(requestAnimationFrame);s.events.length=0;R.frame(s,hold?0:1/60,1/60);}
  },
  loading(){return performance.getEntriesByType('resource').length;},
};
window.lab=lab;
