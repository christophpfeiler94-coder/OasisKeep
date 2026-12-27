// Does a pixel ever come out absurdly bright or as no number at all? node tools/fidelity/flash.mjs
// One such pixel is enough for a flash: the glow spreads it over the screen. Moves the camera, the sun and the clock through staged views
// and reads the scene's light before the finish, frame by frame. VIEWS=city,battle SECONDS=12 (each) MODE=ultra SIZE=1200x760 LIMIT=40
import { openLab } from './lab.mjs';
const E=process.env,[width,height]=(E.SIZE||'1200x760').split('x').map(Number);
const lab=await openLab({width,height,mode:E.MODE||'ultra',quiet:true});
try{
  for(const view of (E.VIEWS||'city,battle,sliceclose,slicesunset').split(',')){
    const r=await lab.page.evaluate(async([view,seconds,limit])=>{
      const L=window.lab,R=L.R,g=R._dbg.renderer,T=await import('three');
      L.view(view);await L.settle(3);
      const half=T.DataUtils.fromHalfFloat,top=[],s=L.app.state,cam=R.cam,b={x:cam.x,y:cam.y,dist:cam.dist,yaw:cam.yaw,pitch:cam.pitch},ray=new T.Raycaster(),bad=[];let n=0,t=0,nan=0,over=0,frames=0;
      const t0=performance.now();
      while(performance.now()-t0<seconds*1000){
        t+=.21;n++;
        cam.x=b.x+Math.sin(t*.5)*6;cam.y=b.y+Math.cos(t*.37)*5;cam.yaw=b.yaw+t*.25;cam.dist=b.dist*(1+.5*Math.sin(t*.6));cam.pitch=b.pitch*(1+.25*Math.sin(t*.43));s.time+=.05;
        R.frame(s,.03,.03,0);
        const rt=R._dbg.post.beauty.renderTarget,W=rt.width,H=rt.height,p=await g.readRenderTargetPixelsAsync(rt,0,0,W,H),float=p instanceof Float32Array,row=Math.ceil(W*(float?16:8)/256)*256/(float?16:8);
        let most=0,at=0,broken=0,hot=0;
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*row+x)*4;if(i+2>=p.length)break;for(let k=0;k<3;k++){const h=p[i+k];
          if(!float){if((h&0x7c00)===0x7c00){broken++;at=[x,y];most=Infinity;continue;}if(h<0x5000||h>0x8000)continue;}   // under 32, or negative
          const v=float?h:half(h);if(!(v<1e5)){broken++;at=[x,y];continue;}if(v>limit)hot++;if(v>most&&most!==Infinity){most=v;at=[x,y];}}}
        frames++;if(broken)nan++;if(hot)over++;
        if(broken||hot){
          const ndc=new T.Vector2((at[0]+.5)/W*2-1,1-(at[1]+.5)/H*2);ray.setFromCamera(ndc,R._dbg.camera);
          const i=(at[1]*row+at[0])*4,raw=[0,1,2].map(k=>float?p[i+k]:half(p[i+k])),ground=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());
          bad.push({n,broken,hot,at:at.join(),W,H,raw:raw.map(v=>Number.isFinite(v)?Math.round(v):String(v)),ground:ground&&[ground.x.toFixed(1),ground.z.toFixed(1)].join(),cam:[cam.x,cam.y,cam.dist,cam.yaw,cam.pitch].map(v=>+v.toFixed(3)).join()});
        }
      }
      Object.assign(cam,b);bad.sort((p,q)=>q.broken-p.broken||q.hot-p.hot);
      return {frames,broken:nan,over,bad:bad.slice(0,6)};
    },[view,+E.SECONDS||12,+E.LIMIT||40]);
    console.log(view,JSON.stringify(r));
  }
}finally{await lab.close();}
