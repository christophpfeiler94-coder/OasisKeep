// The great flag over a keep: silk in the colours of a dynasty or of a campaign's honour, embroidered in gold and ivory, on a mast of oiled
// timber with gilded bronze. The drawing gives colour only. The weave is the scanned cloth of the figures (cloth.js); the embroidery, its
// hems and seams stand out in a relief made from the drawing; timber, bronze, rope and stone are the town's scans (scan-library.js).
import * as T from 'three';
import { attribute,cameraPosition,positionWorld,texture,uv,vec2,vec3,vec4,float,mix,normalMap,smoothstep,sin,fwidth,faceDirection,normalWorldGeometry } from 'three/tsl';
import { outside,rainAmount } from './building-detail.js';
import { cloudField,lamplight,localLight,sunlight } from './light-field.js';
import { lightDirection } from './render-water.js';
import { glossySky } from './render-reflections.js';
import { scanned,scanId,weathered,cavity,scanPreview,scanDetail } from './scan-library.js';
import { threads,loadCloth,WOOL,TILE } from './cloth.js';
import { campaignStandard } from './standard-art.js';
import { HONOURS } from './honours.js';
import { HOUSES } from './civilizations.js';
import { silk } from './silk.js';

const pi=Math.PI,TAU=2*pi,W=768,H=456,FINE=2,SEAM=80;        // the drawing's own measure; where the heading is sewn to the field
const FRINGE=.026;                                           // how far the gold fringe reaches past the fly, in widths of the cloth

// The hoist stripe follows the player's colour. The field, border and
// geometric emblems identify the dynasty even in an alliance.
function damask(house,stripe,achievement){
  if(achievement)return {art:campaignStandard(achievement,stripe,{fine:FINE,bare:true}),field:HONOURS.find(h=>h.id===achievement).field};
  const c=document.createElement('canvas');c.width=W*FINE;c.height=H*FINE;
  const g=c.getContext('2d',{willReadFrequently:true});g.scale(FINE,FINE);
  const field={samanid:'#862a23',seljuk:'#0c5148',timurid:'#153c78'}[house];
  g.fillStyle=field;g.fillRect(0,0,W,H);
  const star=(x,y,n,r,t,colour,spin=0)=>{
    g.beginPath();
    for(let i=0;i<2*n;i++){
      const a=pi*i/n+spin,w=i%2?t:r;
      g.lineTo(x+Math.cos(a)*w,y+Math.sin(a)*w);
    }
    g.closePath();g.fillStyle=colour;g.fill();
  };
  const gild='#f9cf63',cream='#ffedb9';
  // stars and crosses woven into the ground, tone on tone
  for(let i=0;i<13;i++)for(let j=0;j<9;j++){
    const x=106+54*i,y=12+54*j;
    star(x,y,8,25,18,'#fff0c814',pi/8);star(x,y,8,18,12,'#1008201c',pi/8);star(x+27,y+27,4,17,6,'#fff0c812');
  }
  g.fillStyle=stripe;g.fillRect(0,0,85,456);
  for(let i=0;i<2;i++){
    const edge=i?17:9;
    g.strokeStyle=i?'#bb883e':'#f4d582';g.lineWidth=i?3:6;
    g.strokeRect(70+edge,edge,698-edge*2,456-edge*2);
  }
  g.save();
  g.translate(420,228);
  for(let i=-6;i<=6;i++)for(const y of [-174,174]){
    star(i*48,y,4,17,7,i%2?gild:cream);
  }
  for(const x of [-275,275])for(let i=-2;i<=2;i++)star(x,i*59,8,18,9,cream,pi/8);
  // the heading takes the owner's colour, with a row of stars between two braids
  g.fillStyle='#ecb34b';g.fillRect(-412,-228,6,456);g.fillStyle=cream;g.fillRect(-351,-228,5,456);
  for(let i=-3;i<=3;i++){star(-379,i*64,8,19,10,cream);star(-379,i*64,4,10,4,stripe);}
  if(house==='samanid'){
    for(let j=0;j<8;j++){
      g.save();g.rotate(j*pi/4);
      g.fillStyle=j%2?cream:gild;g.beginPath();g.moveTo(-26,-44);
      g.lineTo(-34,-111);g.lineTo(0,-153);g.lineTo(34,-111);g.lineTo(26,-44);
      g.lineTo(0,-61);g.fill();g.restore();
    }
    star(0,0,8,58,40,gild);star(0,0,8,32,14,field);
  }else if(house==='seljuk'){
    star(0,0,8,166,88,gild,pi/8);star(0,0,8,136,68,field,pi/8);
    star(0,0,8,103,71,cream);star(0,0,8,72,48,'#249f8a');star(0,0,8,49,28,gild);
  }else{
    for(const [x,y] of [[0,-75],[-81,63],[81,63]]){
      for(const size of [69,48]){
        g.beginPath();g.fillStyle=size===69?gild:field;g.arc(x,y,size,0,2*pi);g.fill();
      }
      star(x,y,8,31,13,'#6be8da');
    }
  }
  g.restore();
  return {art:c,field};
}

// What stands out of the cloth: rg the slope, b embroidery, a gold thread. Rows run upwards, as uv does.
export function needlework(pixels,w,h,ground,seam=SEAM/W){
  const n=w*h,sewn=new Float32Array(n),gold=new Uint8Array(n),out=new Uint8Array(4*n),k=W/w;
  for(let i=0;i<n;i++){
    const r=pixels[4*i],g=pixels[4*i+1],b=pixels[4*i+2];
    sewn[i]=ground.every(([x,y,z])=>Math.abs(r-x)+Math.abs(g-y)+Math.abs(b-z)>95)?1:0;
    gold[i]=sewn[i]&&r-b>90&&r>140?255:0;
  }
  const soft=(from,step,limit,row)=>{const to=new Float32Array(n);  // padded satin stitch is round at its edges
    for(let i=0;i<n;i++){const at=row(i);to[i]=(from[i]*2+(at>0?from[i-step]:from[i])+(at<limit-1?from[i+step]:from[i]))/4;}return to;};
  let high=sewn;for(let p=0;p<2;p++){high=soft(high,1,w,i=>i%w);high=soft(high,w,h,i=>Math.floor(i/w));}
  const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){                   // the hem is turned over and stitched down, the heading sewn on
    const X=(x+.5)*k,Y=(y+.5)*k,edge=Math.min(X,W-X,Y,H-Y),along=edge===Y||edge===H-Y?X:Y,i=y*w+x;
    const line=(d,a)=>Math.exp(-(d*d)/1.7)*(a%7<4.6?.55:.15),join=X-seam*W;
    high[i]+=.8*ease(8.5,6.5,edge)-line(edge-5,along)+.6*ease(1.5,-1,join)-line(join+4,Y);
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,o=4*((h-1-y)*w+x),at=(X,Y)=>high[Math.min(h-1,Math.max(0,Y))*w+Math.min(w-1,Math.max(0,X))];
    const byte=v=>Math.max(0,Math.min(255,Math.round(127.5+127.5*v)));
    out[o]=byte((at(x-1,y)-at(x+1,y))*.62);out[o+1]=byte((at(x,y+1)-at(x,y-1))*.62);
    out[o+2]=Math.round(255*Math.min(1,sewn[i]));out[o+3]=gold[i];
  }
  return out;
}
const rgb=hex=>{const c=new T.Color(hex).getHex(T.SRGBColorSpace);return [c>>16&255,c>>8&255,c&255];};
function sheets(house,colour,achievement){
  const {art,field}=damask(house,colour,achievement),map=new T.CanvasTexture(art);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const c=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(art,0,0,W,H);
  const relief=new T.DataTexture(needlework(g.getImageData(0,0,W,H).data,W,H,[rgb(field),rgb(colour)]),W,H);
  relief.magFilter=T.LinearFilter;relief.minFilter=T.LinearMipmapLinearFilter;relief.generateMipmaps=true;relief.anisotropy=8;relief.needsUpdate=true;
  return {map,relief};
}

function clothMaterial(map,relief){
  const m=new T.MeshPhysicalNodeMaterial({side:T.DoubleSide,alphaTest:.5});
  const at=uv(),inside=vec2(at.x.min(.9985),at.y),p=vec2(at.x.mul(W),at.y.mul(H)),fly=at.x.greaterThan(1).select(float(1),float(0));
  const art=texture(map,inside).rgb,work=texture(relief,inside),sewn=work.b.max(fly),gold=work.a.max(fly);
  // 3.2 m long: the threads of the ground, and over them the satin stitch, which lies aslant. Both go when they are finer than a pixel.
  const yarn=threads(WOOL,p.mul(3.16/W/TILE)),lay=p.x.add(p.y.mul(.8)).mul(2.6),near=smoothstep(2.6,.8,fwidth(lay)),stitch=sin(lay).mul(near);
  const strand=p.y.mul(1.55),apart=smoothstep(2.6,.9,fwidth(strand)),cord=sin(strand).mul(apart);
  const {sky,bounce}=localLight(),wet=rainAmount;
  const grey=art.dot(vec3(.3,.59,.11)),blot=cloudField(at.mul(vec2(.61,.37)).add(.13)),worn=cloudField(at.mul(vec2(2.3,1.4)).add(.41));
  // Dyed with indigo, madder and weld, and years in the sun: a little less colour, most of all towards the fly.
  const dyed=mix(art,vec3(grey).mul(vec3(1.12,1.0,.84)),smoothstep(.1,1,at.x).mul(.10).add(.10).add(worn.mul(.08)).add(smoothstep(SEAM/W+.004,SEAM/W-.004,at.x).mul(sewn.oneMinus()).mul(.2)));
  const thread=mix(yarn.a.sub(.5).mul(.62).add(1),stitch.mul(.24).add(.93),work.b);
  let live=dyed.mul(thread).mul(blot.sub(.5).mul(.26).add(1));
  const dust=smoothstep(.36,0,at.y).mul(worn.mul(.6).add(.2)).add(smoothstep(.9,1.02,at.x).mul(.14)).mul(outside.dust.mul(1.1).add(.35)).clamp(0,.3);
  live=mix(live,vec3(.40,.31,.20).mul(live.dot(vec3(.3,.59,.11)).mul(.8).add(.5)),dust);
  live=mix(live,vec3(.62,.36,.10).mul(cord.mul(.3).add(.85)),fly);
  live=live.mul(wet.mul(.42).oneMinus());
  m.colorNode=vec4(live,1);
  // the fringe: twisted cords with air between them, which close up in the distance
  const hang=smoothstep(1,1+FRINGE*.35,at.x);
  const lock=cloudField(vec2(p.y.mul(.031),.37)),reach=at.x.sub(1).div(FRINGE);  // no two locks of it are of one length
  m.opacityNode=mix(float(1),mix(float(1),cord.mul(.5).add(.5),apart.mul(hang)).mul(smoothstep(-.12,.12,lock.mul(.7).add(.62).sub(reach))),fly);
  const bump=work.rg.sub(.5).mul(2).mul(fly.oneMinus()),weave=yarn.rg.sub(.5).mul(work.b.oneMinus().mul(.85).add(.1)).mul(fly.oneMinus());
  const satin=vec2(1,.8).mul(sin(lay.add(pi/2)).mul(near).mul(.20)).mul(work.b),twist=vec2(0,sin(strand.add(pi/2)).mul(apart).mul(.6)).mul(fly);
  m.normalNode=normalMap(vec3(bump.add(weave).add(satin).add(twist).mul(.5).add(.5),1),vec2(1));
  m.metalnessNode=gold.mul(.8).mul(dust.oneMinus());
  m.roughnessNode=mix(yarn.b.mul(.34).add(.50),mix(float(.5),float(.36),gold),sewn).add(dust.mul(.3)).sub(wet.mul(.2)).clamp(.3,.95);
  m.sheenNode=live.mul(.35).add(.022).mul(sewn.oneMinus().mul(.8).add(.2)).mul(wet.oneMinus());
  m.sheenRoughnessNode=float(.42);
  m.aoNode=sky;
  m.envNode=glossySky();
  // Silk is thin: with the sun behind it the field glows, while the embroidery and the hems stay dark.
  const face=normalWorldGeometry.mul(faceDirection),behind=face.dot(lightDirection).negate().max(0),edge=at.x.min(at.x.oneMinus()).mul(W).min(at.y.min(at.y.oneMinus()).mul(H));
  const thin=sewn.mul(.86).oneMinus().mul(smoothstep(5,9,edge).mul(.5).add(.5)).mul(.34/pi);
  const glare=cameraPosition.sub(positionWorld).normalize().dot(lightDirection).negate().max(0).pow(6).mul(.8).add(1);
  m.emissiveNode=live.mul(sunlight.mul(behind).mul(thin).mul(glare).add(bounce).add(lamplight()));
  return m;
}

// ---------- the mast ----------
const wood=scanId.timber_dark,bronze=scanId.bronze,stone=scanId.limestone,cordage=scanId.rope;
// what a piece is made of: the scan, a tone against the scan's own, and 1 for gilding
const looks={mast:[wood,1.5,1.25,1.05,0],step:[wood,1.9,1.6,1.3,0],bronze:[bronze,.85,.9,.95,0],gilt:[bronze,2.7,3.3,2.7,1],plinth:[stone,.86,.80,.72,0],rope:[cordage,1.05,.98,.86,0]};
function joiner(){
  const all={position:[],normal:[],_look:[],_tone:[]};
  const add=(geo,look,[x=0,y=0,z=0]=[],flat=false)=>{
    let g=geo.index?geo.toNonIndexed():geo;if(flat)g.computeVertexNormals();
    g.translate(x,y,z);const n=g.attributes.position.count;
    for(const k of ['position','normal'])for(const v of g.attributes[k].array)all[k].push(v);
    for(let i=0;i<n;i++){all._look.push(look[0],look[4]);all._tone.push(look[1],look[2],look[3]);}
    g.dispose();if(g!==geo)geo.dispose();
  };
  return {add,
    turned:(profile,look,n=24,flat=false)=>add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n,flat?pi/n:0),look,[],flat),
    done(){const g=new T.BufferGeometry();for(const [k,v] of Object.entries(all))g.setAttribute(k,new T.Float32BufferAttribute(v,k==='_look'?2:3));g.computeBoundingSphere();return g;}};
}
const HEAD=1.493,FOOT=.813,RINGS=5,HOLD=.043;                 // the cloth hangs between HEAD and FOOT, HOLD in front of the mast's axis
const girth=y=>.034-.0125*(y+.8)/2.4;
let mast=null,mastLook=null;
export function mastGeometry(){
  const j=joiner(),band=(y,h,look,out=.004)=>{const r=girth(y)+out;j.turned([[r-.004,y],[r,y+.003],[r,y+h*.35],[r+.0035,y+h*.5],[r,y+h*.65],[r,y+h-.003],[r-.004,y+h]],look,20);};
  // a dressed stone, a turned timber step and a bronze socket hold the foot
  j.turned([[.15,-1.02],[.15,-.93],[.138,-.915],[.128,-.912],[.124,-.90],[.118,-.86],[.112,-.852],[0,-.852]],looks.plinth,8,true);
  j.turned([[.098,-.856],[.103,-.845],[.103,-.822],[.094,-.808],[.074,-.798],[.068,-.775],[.066,-.75],[.058,-.735],[0,-.735]],looks.step,24);
  j.turned([[.072,-.745],[.075,-.74],[.075,-.726],[.062,-.715],[.049,-.70],[.044,-.665],[.044,-.60],[.048,-.592],[.048,-.578],[.042,-.57],[.033,-.566]],looks.bronze,24);
  // the pole: a spar shaved round by hand, never quite straight
  const spar=new T.CylinderGeometry(1,1,2.3,20,18,true);spar.translate(0,.42,0);
  const p=spar.attributes.position;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i)),r=girth(y)*(1+.018*Math.sin(3*a+y*2.1)+.012*Math.sin(7*a-y*5));
    p.setXYZ(i,r*Math.cos(a)+.0022*Math.sin(y*3.1),y,r*Math.sin(a)+.002*Math.sin(y*2.3+1));
  }
  spar.computeVertexNormals();                               // the seam closes: both of its ends get one normal
  const nn=spar.attributes.normal;for(let row=0;row<=18;row++){const a=row*21,b=a+20,v=[0,1,2].map(k=>nn.array[3*a+k]+nn.array[3*b+k]),l=Math.hypot(...v);nn.setXYZ(a,...v.map(x=>x/l));nn.setXYZ(b,...v.map(x=>x/l));}
  j.add(spar,looks.mast);
  for(const y of [-.36,.16,.70])band(y,.042,looks.bronze);
  // truck, neck, gadrooned bulb and spear of gilded bronze
  j.turned([[.024,1.545],[.030,1.55],[.031,1.562],[.026,1.572],[.0265,1.60],[.034,1.607],[.036,1.614],[.034,1.621],[.021,1.63],[.017,1.645],[.019,1.655]],looks.gilt,28);
  const bulb=new T.LatheGeometry([[.017,1.652],[.030,1.66],[.043,1.675],[.050,1.695],[.0505,1.712],[.045,1.733],[.034,1.752],[.022,1.766],[.015,1.776]].map(([r,y])=>new T.Vector2(r,y)),48);
  const q=bulb.attributes.position;for(let i=0;i<q.count;i++){const a=Math.atan2(q.getZ(i),q.getX(i)),k=.93+.07*Math.abs(Math.cos(6*a))**.6;q.setX(i,q.getX(i)*k);q.setZ(i,q.getZ(i)*k);}
  bulb.computeVertexNormals();j.add(bulb,looks.gilt);
  j.turned([[.014,1.772],[.021,1.778],[.022,1.784],[.014,1.791],[.010,1.80],[.014,1.812],[.0155,1.824],[.0125,1.85],[.007,1.89],[.003,1.925],[0,1.937]],looks.gilt,20);
  // rings carry the hoist rope; the halyard runs down to a cleat
  const tube=(points,r,look,n=6,steps=points.length*5)=>j.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),steps,r,n),look);
  for(let i=0;i<RINGS;i++){const y=HEAD-.018-(HEAD-FOOT-.036)*i/(RINGS-1),ring=new T.TorusGeometry(.0305,.0032,7,22);ring.rotateX(pi/2+.12);j.add(ring,looks.bronze,[.0085,y,0]);}
  tube([[HOLD-.003,HEAD+.03,0],[HOLD-.003,HEAD-.1,.001],[HOLD-.003,(HEAD+FOOT)/2,0],[HOLD-.003,FOOT+.1,-.001],[HOLD-.003,FOOT-.03,0]],.0048,looks.rope,7,20);
  tube([[HOLD-.003,HEAD+.03,0],[.030,1.535,0],[.012,1.556,.018],[-.02,1.54,.026],[-.026,1.45,.022],[-.03,.9,.024],[-.034,.3,.026],[-.036,-.12,.028]],.0036,looks.rope,6,48);
  tube([[HOLD-.003,FOOT-.03,0],[.040,.72,.006],[.038,.4,.014],[.036,.05,.022],[.02,-.10,.036]],.0036,looks.rope,6,36);
  const cleat=new T.CapsuleGeometry(.0065,.085,4,8);j.add(cleat,looks.bronze,[-.006,-.17,.046]);j.add(new T.BoxGeometry(.016,.026,.024),looks.bronze,[-.006,-.17,.035]);
  const coil=[];for(let i=0;i<=40;i++){const a=i/40*TAU*3.5;coil.push([-.006+.017*Math.sin(a),-.17+.044*Math.cos(a),.050+.0035*Math.sin(a*2)+i*.0003]);}
  tube(coil,.0036,looks.rope,5,84);
  return j.done();
}
function mastMaterial(){
  if(mastLook)return mastLook;
  scanPreview();scanDetail();
  const look=attribute('_look','vec2'),id=look.x.round(),tone=attribute('_tone','vec3'),gilt=smoothstep(.4,.6,look.y),is=n=>id.equal(n).select(float(1),float(0));
  const m=new T.MeshStandardNodeMaterial(),s=scanned(id),{sky,bounce}=localLight(),timber=is(wood);
  const w=weathered({...s,rgb:s.rgb.mul(tone)},{...outside,open:sky,wood:timber.mul(.18),ledge:float(.4),metal:s.metal,swept:gilt.mul(.7)});
  m.colorNode=vec4(w.rgb,1);
  m.metalnessNode=mix(w.metal,w.metal.mul(1.28).min(1),gilt);
  m.roughnessNode=w.rough.sub(gilt.mul(.24)).sub(timber.mul(.12)).clamp(.2,.98);  // the mast is oiled
  m.normalNode=s.normal(mix(float(1),float(.45),gilt));
  m.aoNode=sky.mul(cavity(s));
  m.envNode=glossySky();
  m.emissiveNode=bounce.add(lamplight()).mul(w.rgb);
  return mastLook=m;
}

// ---------- the cloth ----------
// The simulation (silk.js) moves a coarse net. The cloth that is drawn runs smoothly through its knots, is gathered between the rings
// and carries the fringe.
const COLS=56,ROWS=30,TAIL=2;
export function drape(net){
  const cols=COLS+TAIL,pitch=cols+1,n=pitch*(ROWS+1),position=new Float32Array(3*n),normal=new Float32Array(3*n),at=new Float32Array(2*n),index=[];
  const knots=(size,cells)=>Array.from({length:size+1},(_,i)=>{const x=i/size*cells,k=Math.min(cells-1,Math.floor(x)),t=x-k,a=t*t,b=a*t;
    return [Math.max(0,k-1),k,k+1,Math.min(cells,k+2),(-b+2*a-t)/2,(3*b-5*a+2)/2,(-3*b+4*a+t)/2,(b-a)/2];});
  const across=knots(COLS,net.cols),down=knots(ROWS,net.rows),half=new Float32Array(3*(ROWS+1)*(net.cols+1));
  for(let y=0;y<=ROWS;y++)for(let x=0;x<=cols;x++){
    const i=y*pitch+x;at[2*i]=x<=COLS?x/COLS:1+FRINGE*(x-COLS)/TAIL;at[2*i+1]=1-y/ROWS;
    if(x<cols&&y<ROWS)index.push(i,i+pitch,i+1,i+1,i+pitch,i+pitch+1);
  }
  function sew(t=0){
    const p=net.points,wide=net.cols+1;
    for(let y=0;y<=ROWS;y++){
      const [a,b,c,d,A,B,C,D]=down[y];
      for(let x=0;x<wide;x++)for(let k=0;k<3;k++)half[3*(y*wide+x)+k]=p[3*(a*wide+x)+k]*A+p[3*(b*wide+x)+k]*B+p[3*(c*wide+x)+k]*C+p[3*(d*wide+x)+k]*D;
    }
    for(let y=0;y<=ROWS;y++){
      const v=y/ROWS,row=3*y*wide,bay=Math.sin(pi*v*(RINGS-1))**2;
      for(let x=0;x<=COLS;x++){
        const [a,b,c,d,A,B,C,D]=across[x],o=3*(y*pitch+x),u=x/COLS,hold=Math.exp(-u*9);
        for(let k=0;k<3;k++)position[o+k]=half[row+3*a+k]*A+half[row+3*b+k]*B+half[row+3*c+k]*C+half[row+3*d+k]*D;
        position[o]+=.012*bay*hold;                          // pulled back to the mast at every ring, slack between them
        position[o+2]+=.013*Math.sin(TAU*v*(RINGS-1)+.6)*Math.min(1,u*14)*Math.exp(-u*5.5)
          +Math.min(1,u*5)*(.0075*Math.sin(u*31+v*7-t*5.1)*Math.sin(v*5.3+u*4+t*.7)+.0045*Math.sin(u*19-v*23-t*3.7)); // folds finer than the net
      }
      const e=3*(y*pitch+COLS),f=e-6;
      for(let t=1;t<=TAIL;t++){                              // the fringe goes on where the cloth was going, and droops
        const len=FRINGE*1.13*t/TAIL,d=Math.hypot(position[e]-position[f],position[e+1]-position[f+1],position[e+2]-position[f+2])||1;
        for(let k=0;k<3;k++)position[e+3*t+k]=position[e+k]+(position[e+k]-position[f+k])/d*len;
        position[e+3*t+1]-=len*len*7;
      }
    }
    for(let y=0;y<=ROWS;y++)for(let x=0;x<=cols;x++){
      const i=3*(y*pitch+x),l=x?i-3:i,r=x<cols?i+3:i,t=y?i-3*pitch:i,b=y<ROWS?i+3*pitch:i;
      const ax=position[r]-position[l],ay=position[r+1]-position[l+1],az=position[r+2]-position[l+2],bx=position[t]-position[b],by=position[t+1]-position[b+1],bz=position[t+2]-position[b+2];
      const X=ay*bz-az*by,Y=az*bx-ax*bz,Z=ax*by-ay*bx,k=1/(Math.hypot(X,Y,Z)||1);
      normal[i]=X*k;normal[i+1]=Y*k;normal[i+2]=Z*k;
    }
  }
  sew();
  return {position,normal,uv:at,index,sew};
}
export function keepFlag(house,colour,achievement){
  loadCloth();
  const net=silk(),cloth=drape(net),geo=new T.BufferGeometry(),{map,relief}=sheets(house,colour,achievement),mat=clothMaterial(map,relief);
  for(const k of ['position','normal'])geo.setAttribute(k,new T.BufferAttribute(cloth[k],3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('uv',new T.BufferAttribute(cloth.uv,2));geo.setIndex(cloth.index);
  geo.boundingSphere=new T.Sphere(new T.Vector3(.5,-.4,0),1.45);
  const group=new T.Group(),banner=new T.Mesh(geo,mat),pole=new T.Mesh(mast||=mastGeometry(),mastMaterial());
  pole.castShadow=pole.receiveShadow=banner.castShadow=banner.receiveShadow=true;
  let time=0;banner.position.set(HOLD,HEAD,0);
  group.add(pole,banner);
  return {group,banner,achievement,
    advance(dt,wind,phase){
      if(!net.advance(dt,wind,phase))return;
      cloth.sew(time+=dt*Math.min(2,wind));geo.attributes.position.needsUpdate=geo.attributes.normal.needsUpdate=true;
    },
    dispose(){group.removeFromParent();geo.dispose();map.dispose();relief.dispose();mat.dispose();}}; // the mast is shared by all keeps
}
