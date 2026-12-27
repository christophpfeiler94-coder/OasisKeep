// How smooth is Ultra in real time, and how long does the picture stand still at the switch? node tools/fidelity/pace-check.mjs
// SIZE=1500x913 DPR=1 VIEWS=sliceclose,battle SECONDS=14
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'1500x913').split('x').map(Number),lab=await openLab({width,height,dpr:+E.DPR||1,mode:'high',quiet:true});
try{
  const r=await lab.page.evaluate(async([views,seconds])=>{
    const L=window.lab,R=L.R,out=[],hold=ms=>new Promise(d=>setTimeout(d,ms)),s=()=>L.app.state;
    let gaps=[],last=0,held=0,on=true;
    const tick=t=>{if(!on)return;requestAnimationFrame(tick);const g=last?t-last:0;last=t;gaps.push(g);const c=R._dbg.renderer.domElement;if(c.nextElementSibling?.getAttribute('aria-hidden')==='true'&&c.nextElementSibling.style.opacity!=='0')held+=g;
      const d=Math.min(.1,g/1000);R.frame(s(),d,d,0);};
    L.view(views[0]);await L.settle(2,false);requestAnimationFrame(tick);await hold(1200);
    for(let i=0;i<3;i++){
      held=0;const t=performance.now();await R.setFidelity('ultra',{scale:'smooth'});const took=performance.now()-t;await hold(7500);
      out.push({switch:i+1,took:Math.round(took),still:Math.round(held)});
      if(i<2){await R.setFidelity('high');await hold(1500);}
    }
    for(const v of views){
      on=false;await hold(100);L.view(v);await L.settle(2,false);on=true;last=0;requestAnimationFrame(tick);await hold(seconds*600);gaps=[];await hold(seconds*400);
      const g=[...gaps].sort((a,b)=>a-b),sum=g.reduce((a,b)=>a+b,0);
      out.push({view:v,fps:+(1000*g.length/sum).toFixed(1),slow:+g[g.length*.95|0].toFixed(1),longest:+g.at(-1).toFixed(0),ratio:R.pixelRatio});
    }
    on=false;return out;
  },[(E.VIEWS||'sliceclose,battle').split(','),+E.SECONDS||14]);
  for(const x of r)console.log(JSON.stringify(x));
}finally{await lab.close();}
