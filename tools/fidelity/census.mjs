// What is drawn, and in which pass: node tools/fidelity/census.mjs [view ...]. SIZE, MODE, PROFILE as in bench.mjs; TOP=25 rows a view.
// Of five frames the heaviest is listed, since shadows and the lake are not drawn in every one.
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'2560x1440').split('x').map(Number),views=process.argv.slice(2);if(!views.length)views.push('grove','castle','cityclose','battle');
const lab=await openLab({width,height,mode:E.MODE||'high',profile:E.PROFILE||'High',vsync:false,quiet:true});
for(const v of views){
  const r=await lab.page.evaluate(async([v,top,seconds])=>{
    const L=window.lab,R=L.R,info=R._dbg.renderer.info,old=info.update,frames=[],s=L.app.state;let rows=null;
    L.view(v);for(const end=performance.now()+seconds*1000;performance.now()<end;){await new Promise(requestAnimationFrame);R.frame(L.app.state,1/60,1/60);}
    info.update=function(o,count,n){
      if(rows){const t=R._dbg.renderer.getRenderTarget(),g=o.geometry,key=[(t?.texture?.name||'screen')+' '+(t?.width||''),(o.name||o.type)+' '+(o.material?.type||''),g?.attributes?.position?.count+' corners '+Math.round((g?.index?.count||0)/3)+' faces'].join(' | '),q=rows[key]||=[0,0,0];q[0]++;q[1]+=n;q[2]+=count/3*n;}
      return old.apply(this,arguments);};
    for(let k=0;k<6;k++){rows=k?{}:null;await new Promise(requestAnimationFrame);R.frame(L.app.state,1/60,1/60);if(rows)frames.push(rows);}
    info.update=old;
    const sum=f=>Object.values(f).reduce((a,x)=>a+x[2],0),best=frames.sort((a,b)=>sum(b)-sum(a))[0],passes={};
    for(const k in best){const a=passes[k.split(' | ')[0]]||=[0,0];a[0]+=best[k][0];a[1]+=best[k][2];}
    return {total:sum(best),passes,growth:!!R._dbg.growth?.on,rows:Object.entries(best).sort((a,b)=>b[1][2]-a[1][2]).slice(0,top)};
  },[v,+E.TOP||25,+E.WAIT||8]);
  console.log(`== ${v}: ${(r.total/1e6).toFixed(2)}M triangles`);
  for(const [k,[n,t]] of Object.entries(r.passes))console.log(`   ${k}: ${n} draws ${(t/1e3).toFixed(0)}k`);
  for(const [k,[n,c,t]] of r.rows)console.log((t/1e3).toFixed(0).padStart(7)+'k',n+' draws',c+' copies |',k);
}
await lab.close();
