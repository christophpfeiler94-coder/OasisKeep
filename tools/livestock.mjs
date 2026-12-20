import { pi,tau,dark,finish,sample,v } from './meshcraft.mjs';
import { withers } from '../src/herd.js';
import { brass,bronze } from './market.mjs';

const hair=c=>finish(c,'fur',.138,.82);
const white=hair(0xece0c7),sepia=hair(0x67351f),black=hair(0x382823);
const ivory=finish(0xb49b77,'leather',.055,.61);
const hoof=finish(0x41332d,'leather',.051,.47),nose=finish(0x39211a,'skin',.048,.58);
const rose=hair(0xc89072),leather=finish(0x834326,'leather',.092,.66);
const eye=finish(0xc98938,'steel',.074,.22),pupil=finish(0x130c0b,'steel',.04,.17);
const coats=[
  [white,white,sepia],[hair(0xdac198),white,black],[hair(0x934626),sepia,black],
  [white,sepia,sepia],[black,white,black]
];

// An elliptical loft. Rings run along Z, and each ring stores
// [station, height, half width, half height, lateral offset]. The same
// profile derivatives give the shading normals at both sides of a seam.
export function loft(g,profile,n,mat,paint=null){
  const point=(k,a)=>{
    const [z,y,xr,yr,x=0]=profile[k];
    return [x+xr*Math.cos(a),y+yr*Math.sin(a),z];
  };
  const last=profile.length-1,along=[0],rings=[];
  for(let k=1;k<=last;k++){
    const [z,y,u,b]=profile[k-1],p=profile[k];
    along.push(along[k-1]+Math.hypot(p[0]-z,p[1]-y,.707*(p[2]-u),.707*(p[3]-b)));
  }
  for(let k=0;k<=last;k++){
    const [,,rx,ry]=profile[k],row=[];
    const width=Math.sqrt(rx*ry);
    // Four gores detach the UV scale on either side of a taper.
    const count=Math.max(2,Math.round(n/4));
    for(let i=0;i<4;i++){
      const section=[];
      for(let j=0;j<=count;j++){
        const a=tau*.25*(i+j/count)-pi*.5;
        const p=point(k,a);
        const ds=v([-rx*Math.sin(a),ry*Math.cos(a),0]);
        const dt=v(point(Math.min(last,k+1),a)).sub(v(point(Math.max(0,k-1),a)));
        const N=ds.cross(dt).normalize();
        const c=paint?paint(p,mat,k,a):mat;
        const uv=sample(c,(j/count-.5)*width*pi*.5+.036*i,along[k]);
        section.push(g.vertex(p,N.toArray(),uv,c));
      }
      if(k)for(let j=0;j<count;j++){
        const prev=rings[k-1][i];
        g.index.push(prev[j],prev[j+1],section[j+1],prev[j],section[j+1],section[j]);
      }
      row.push(section);
    }
    rings.push(row);
  }
  for(const k of [0,last]){
    const [z,y,,,x=0]=profile[k],a=[x,y,z];
    const sides=rings[k].length*(rings[k][0].length-1);
    for(let i=0;i<sides;i++){
      const b=point(k,tau*i/sides-pi*.5),c=point(k,tau*(i+1)/sides-pi*.5);
      g.face([a,b,c],paint?paint(b,mat,k,tau*i/sides-pi*.5):mat,null,k===0);
    }
  }
}

function leg(g,s,rear,m,feet){
  const reach=s*(rear?-.034:.03),x=s*(rear?.054:.044);
  const ankle=rear?-.152:.145;
  const profile=rear?[
    [.021,ankle+reach,.011,.014],[.054,-.168+reach,.009,.01],[.113,-.203+reach*.77,.012,.014],
    [.131,-.19+reach*.64,.016,.018],[.17,-.149+reach*.4,.024,.031],
    [.213,-.131+reach*.32,.037,.057],[.251,-.138,.041,.054],
    [.281,-.135,.039,.049],[.304,-.128,.027,.039],[.318,-.121,.013,.022]
  ]:[
    [.021,ankle+reach,.01,.014],[.052,.137+reach*.91,.009,.009],[.117,.123+reach*.7,.011,.011],
    [.135,.128+reach*.54,.014,.016],[.183,.114+reach*.26,.018,.024],
    [.211,.103,.025,.038],[.246,.112,.033,.047],[.272,.116,.032,.043],
    [.294,.109,.024,.034],[.31,.1,.013,.019]
  ];
  g.transform([x,0,0],[-pi*.5,0,0],1,()=>{
    // Tuck the upper leg inside the chest rather than ending on an
    // exposed horizontal section. Keep the two shoulders asymmetrical.
    const points=profile.map(([y,z,u,d],k)=>[y,-z,u,d,k<5?0:-x*((k-4)/5)**1.92*.74]);
    loft(g,g.mid?points:points.filter((_,k)=>[0,2,5,7,9].includes(k)),g.count(12,7,5),m,
      (_,coat,k)=>k>=3?coat:k===0?dark(feet,.67):feet);
  });
  const z=ankle+reach;
  if(g.fine){
    // Paired cloven toes, with the pastern falling just behind the tips.
    for(const dir of [-1,1])g.at([x+dir*.0078,0,z+.003],dir*.083,()=>{
      g.transform([0,0,0],null,[.65,1,1.39],()=>g.turn([0,0,0],[[.011,0],[.012,.013],[.009,.028]],9,hoof,{close:true,smooth:true}));
    });
  }else g.post([x,0,z],[x,.028,z],.017,hoof,6,.012);
}
export function goatBody(g,id){
  const [base,,mark]=coats[id],n=g.count(24,16,8);
  const body=[
    [-.213,.284,.011,.015],[-.201,.267,.043,.044],[-.178,.255,.065,.078],
    [-.143,.255,.078,.09],[-.074,.247,.091,.092],[.013,.245,.092,.098],
    [.084,.251,.078,.098],[.131,.258,.066,.094],[.162,.26,.055,.076],
    [.18,.27,.037,.051],[.187,.27,.016,.028]
  ];
  loft(g,g.mid?body:body.filter((_,k)=>k%2===0),n,base,([x,y,z])=>{
    const pale=y<.192&&z<.1;
    const spotted=id===1&&Math.sin(z*30+2*x)+Math.sin(y*42)>.92;
    if(id===3&&(z>.053||z<-.114)||spotted)return mark;
    if(pale)return id===4?dark(white,.84):dark(base,1.057);
    if(y>.328&&id===2)return dark(base,.72);
    return base;
  });
  for(const s of [-1,1]){
    leg(g,s,true,base,id===0?base:mark);
    leg(g,s,false,base,id===2||id===4?white:mark);
  }
  g.tube([[0,.29,-.175],[.004,.323,-.219],[.009,.369,-.226],[.014,.392,-.23]],
    [.021,.025,.018,.002],id%2?white:base,g.count(10,6,4));
  if(g.fine)for(let k=0;k<8;k++){
    const x=(k-3.5)*.004;
    g.post([x,.33,-.232],[x*1.34+.014,.381+g.rand()*.021,-.233-g.rand()*.01],
      .005,dark(base,.84+g.rand()*.21),4,.0008);
  }
}

function horn(g,s,id){
  const n=g.count(17,7,4),path=[],radii=[];
  const h=id===3?.34:id===2?1.12:.9;
  for(let i=0;i<=n;i++){
    const t=i/n,f=t*(1.9-t)*h;
    const r=(.0152*(1-t)+.00092)*(g.fine?1+.075*(i%2):1);
    path.push([s*(.026+.036*t*h),.474+.129*f-.028*h*t**3,.263-h*(.036*t+.097*t*t)]);
    radii.push(r);
  }
  g.tube(path,radii,ivory,g.count(10,6,5));
}
function ear(g,s,m){
  g.at([s*.043,.438,.263],s*pi*.48,()=>{
    const profile=[[0,0,.009,.012],[.035,.007,.012,.02],[.068,-.002,.01,.021],
      [.096,-.019,.008,.014],[.106,-.025,.003,.003]];
    loft(g,profile,g.count(12,8,6),m,([x,,z],t)=>z>.025&&z<.099&&x*s<-.004?rose:t);
    if(g.fine){
      g.tube([[-.006*s,.009,0],[-.008*s,.02,.034],[-.006*s,.015,.069],[-.006*s,-.012,.094]],
        [.005,.004,.003,.0015],m,6);
    }
  });
}
function goatEye(g,s,tint){
  g.at([s*.053,.431,.299],s*1.142,()=>{
    g.ball([0,0,0],[.018,.012,.006],tint,10,5);
    g.ball([0,.001,.004],[.012,.008,.005],pupil,10,5);
    if(g.fine){
      g.ball([0,.001,.006],[.009,.007,.005],eye,10,5);
      g.ball([0,.001,.01],[.007,.0026,.0023],pupil,10,5);
      g.ball([-.004,.004,.0107],[.0018,.0018,.0009],white,6,4);
      g.tube([[-.017,0,.001],[-.008,.009,.004],[.004,.012,.004],[.017,.006,.003]],
        [.001,.0035,.0039,.001],tint,6);
    }
  });
}
// Heads are independent only from the shoulder up. The rolled collar
// surrounds the actual neck profile so it follows the pose, including
// the arc over the back of the water trough.
export function goatHead(g,id){
  const [base,face,mark]=coats[id],n=g.count(20,12,8);
  g.at(withers.map(x=>-x),0,()=>{
    g.transform([0,.252,.103],[-.857,0,0],1,()=>{
      const neck=[[0,0,.05,.058],[.038,.003,.067,.078],[.084,.005,.066,.071],
        [.157,.003,.053,.062],[.199,-.011,.052,.059],[.241,-.013,.044,.044]];
      loft(g,neck,n,base,([,y,z],m)=>y>.042&&id===2?dark(m,.66):id===3&&z>.1?face:m);
      g.transform([0,0,.107],[pi/2,0,0],[1,1,1.103],()=>{
        g.turn([0,0,0],[[.067,-.01],[.067,.01]],n,leather);
        if(g.mid){
          for(const y of [-.01,.01])g.ring([0,y,0],.067,.0027,bronze,n,4);
          g.at([0,-.002,.066],0,()=>g.block([0,0,0],[.021,.015,.009],brass,.001));
        }
      });
      if(g.fine){
        const tint=id===2?sepia:base;
        for(let i=0;i<44;i++){
          const z=.018+i*.0042,x=(g.rand()-.5)*.044;
          if(z>.099&&z<.127)continue;
          const y=-.043-.024*Math.sin(pi*(z+.026)/.271);
          const length=(id===0?.011:.019)*(.64+g.rand()*.7);
          g.tube([[x,y+.016,z],[x*.91,y-.002,z-.005],[x*.74,y-length,z-.022]],
            [.0064,.004,.0013],dark(tint,.831+g.rand()*.239),5);
        }
      }
    });
    const skull=[
      [.206,.421,.012,.014],[.218,.425,.039,.037],[.249,.428,.056,.055],
      [.281,.426,.06,.062],[.308,.415,.053,.056],[.33,.401,.045,.048],
      [.352,.389,.036,.039],[.374,.383,.032,.03],[.387,.383,.027,.024],
      [.392,.386,.017,.016]
    ];
    loft(g,skull,n,face,([x,y,z],m)=>{
      if(id===1&&z<.334&&Math.abs(x)>.021)return mark;
      if(id===4&&z<.313)return black;
      if(y>.393&&Math.abs(x)<.012)return white;
      if(z>.358&&id!==1)return dark(white,.887);
      return m;
    });
    g.ball([0,.387,.389],[.022,.013,.01],nose,g.count(12,8,6),5);
    for(const s of [-1,1]){
      horn(g,s,id);ear(g,s,id%2?mark:face);
      if(g.mid){
        goatEye(g,s,id===0?dark(white,.76):mark);
        g.ball([s*.013,.389,.395],[.005,.003,.004],pupil,7,4);
        g.tube([[s*.022,.374,.387],[s*.011,.371,.393],[0,.37,.394]],.0018,nose,5);
      }else g.ball([s*.055,.43,.301],[.007,.007,.009],pupil,5,3);
    }
    const beard=id===2?black:face;
    const length=id===3?.029:id===2?.114:id===0?.033:.064;
    g.tube([[0,.37,.348],[0,.337,.35],[0,.343-.66*length,.337],[0,.34-length,.316]],
      [.02,.019,.014,.002],beard,8);
    if(g.fine)for(let k=0;k<15;k++){
      const x=(g.rand()-.5)*.035;
      g.post([x,.35,.351],[x*.7,.336-length*(.69+.38*g.rand()),.33+g.rand()*.017],
        .005,dark(beard,.71+.36*g.rand()),4,.00068);
    }
  });
}
