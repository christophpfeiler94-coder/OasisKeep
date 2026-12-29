import { HONOURS } from './honours.js';

// The menu and the 3D cloth use the same artwork. The seam at the hoist
// carries the owner's colour regardless of the earned emblem.
// fine: how many times larger it is drawn; bare leaves the threads to the cloth it is laid on.
export function campaignStandard(id,stripe='#1767a6',{fine=1,bare=false}={}){
  const {field}=HONOURS.find(h=>h.id===id);
  const c=document.createElement('canvas');c.width=768*fine;c.height=456*fine;
  c.dataset.standard=id;
  const g=c.getContext('2d',{willReadFrequently:bare}),pi=Math.PI;
  const ivory='#ffefb5',gold='#ecb34b',dark='#723e20',lapis='#143152';
  function rect(col,x,y,w,h){g.fillStyle=col;g.fillRect(x,y,w,h);}
  function fill(col){g.closePath();g.fillStyle=col;g.fill();}
  function disk(col,x,y,r){
    g.beginPath();g.arc(x,y,r,0,2*pi);fill(col);
  }
  function star(col,x,y,r,inner,n=8){
    g.beginPath();
    for(let i=0;i<2*n;i++){
      const a=i*pi/n,rad=i%2?inner:r;
      g.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad);
    }
    fill(col);
  }
  function path(col,d){g.fillStyle=col;g.fill(new Path2D(d));}
  function mirror(fn){
    g.save();fn();g.scale(-1,1);fn();g.restore();
  }
  g.scale(fine,fine);rect(field,0,0,768,456);
  // Tone-on-tone woven stars underneath the main device.
  for(let i=0;i<12;i++)for(let j=0;j<7;j++){
    const x=110+60*i,y=48+60*j;
    star('#feedbe16',x,y,29,17);star(field,x,y,20,10);star('#feedbe17',x,y,10,3,4);
  }
  rect(stripe,0,0,76,456);rect(gold,8,0,6,456);rect(ivory,62,0,5,456);
  for(let i=-3;i<=3;i++){
    star(ivory,38,228+i*66,19,10,4);
    star(stripe,38,228+i*66,10,4,4);
  }
  for(const [d,w,col] of [[8,7,gold],[18,3,ivory],[42,4,ivory],[50,3,gold]]){
    g.strokeStyle=col;g.lineWidth=w;g.strokeRect(76+d,d,692-2*d,456-2*d);
  }
  g.translate(422,228);
  for(const side of [-1,1]){
    for(let x=-288;x<=288;x+=32)star(x%64?gold:ivory,x,side*198,10,5,4);
    for(let y=-160;y<=160;y+=32)star(y%64?gold:ivory,side*316,y,11,6,4);
    for(const y of [-198,198])star(ivory,side*316,y,16,8);
    star(gold,side*244,0,43,20);star(field,side*244,0,29,12);star(ivory,side*244,0,18,8);
    for(const y of [-119,119]){
      star(gold,side*239,y,23,10,4);
      star(ivory,side*208,y,9,5,4);
    }
  }
  if(id==='palm'){
    disk(gold,0,-18,116);disk(field,0,-18,99);
    for(let j=0;j<12;j++){
      const a=j*pi/6;
      star(ivory,136*Math.cos(a),136*Math.sin(a)-18,12,5,4);
    }
    path(ivory,'M-27 117 Q-10 33 -13 -47 H13 Q10 33 27 117 Z');
    for(let i=-25;i<105;i+=22)path(gold,`M-13 ${i} l13 9 13 -9 v9 l-13 9 -13 -9Z`);
    mirror(()=>{
      for(const a of [-.42,.19,.82]){
        g.save();g.translate(0,-39);g.rotate(a);
        path(ivory,'M-7 0 Q64 -78 148 -6 Q110 -22 89 -14 L84 -24 77 -12 54 -9 48 -19 44 -7 0 15Z');
        g.restore();
      }
    });
    star(gold,0,-42,25,15);
    for(const y of [114,137])path(y===114?ivory:gold,`M-121 ${y} Q-60 ${y-16} 0 ${y} T121 ${y} L104 ${y+12} Q45 ${y+25} 0 ${y+12} T-104 ${y+12} Z`);
  }else if(id==='lotus'){
    for(let i=-3;i<=3;i++){
      g.save();g.translate(0,68);g.rotate(i*.47);
      const h=211-Math.abs(i)*16;
      path(i%2?gold:ivory,`M0 22 Q-96 -57 0 ${-h} Q96 -57 0 22Z`);
      path(field,`M0 -4 Q-36 -61 0 ${-h+31} Q36 -61 0 -4Z`);
      g.restore();
    }
    path(gold,'M-163 107 Q-117 66 0 97 Q117 66 163 107 Q111 132 0 110 Q-111 132 -163 107Z');
    star(ivory,0,102,45,19);star(field,0,102,21,10);
    for(const x of [-120,120])star(ivory,x,-112,26,10,4);
  }else if(id==='caravan'){
    disk(gold,60,-69,81);disk(ivory,60,-69,68);
    path(field,'M-168 125 Q-26 77 176 98 L119 137 H-141Z');
    path(gold,'M-180 129 Q-86 89 33 110 T185 91 Q112 147 40 127 T-180 146Z');
    // Dromedary, reins and a tasseled saddle cloth.
    path(ivory,'M-154 54 Q-148 -25 -98 -27 Q-47 -135 -1 -48 L27 -32 Q74 -22 94 -99 Q92 -126 122 -128 L159 -116 L157 -94 L125 -92 Q109 33 43 40 L32 106 L46 112 L18 113 L8 44 L-53 53 L-96 106 L-75 112 L-111 113 L-107 80 L-89 45 L-116 26 Q-127 37 -139 72Z');
    path(gold,'M-82 31 L-57 31 L-27 96 L-13 103 L-42 104Z M-24 47 L-3 41 L-8 96 L-4 102 L-29 102Z');
    path(dark,'M-101 -22 Q-57 -54 8 -34 L2 27 L-46 47 L-98 32Z');
    path(lapis,'M-94 -19 Q-57 -43 1 -29 L-6 22 L-46 38 L-91 26Z');
    star(gold,-46,-2,32,14);star(ivory,-46,-2,18,8);
    disk(field,122,-113,5);
    star(ivory,-107,-109,29,11,4);
  }else if(id==='fortress'){
    for(const i of [0,-1,1]){
      g.save();g.translate(i*104,i?48:0);
      rect(i?gold:ivory,-47,-102,94,189);rect(i?ivory:gold,-55,-112,110,24);
      for(const x of [-42,0,42])rect(i?ivory:gold,x-13,-136,26,29);
      path(field,'M-13 -21 V-59 L0 -74 L13 -59 V-21Z');g.restore();
    }
    rect(ivory,-154,3,308,130);rect(gold,-164,118,328,16);
    for(let x=-144;x<=144;x+=36)rect(ivory,x-10,-12,20,21);
    path(field,'M-48 141 L-48 79 Q-48 47 0 21 Q48 47 48 79 V141Z');
    for(const x of [-99,99])star(gold,x,62,39,20);
    for(const x of [-157,157])star(ivory,x,-118,23,8,4);
  }else if(id==='cypress'){
    rect(gold,-12,26,24,112);
    path(ivory,'M0 -159 C-24 -90 -139 49 -6 92 L0 74 L6 92 C139 49 24 -90 0 -159Z');
    path(field,'M0 -105 Q-98 49 0 77 Q98 49 0 -105 Z');
    rect(gold,-6,-71,12,170);
    mirror(()=>{
      for(let y=-24;y<=61;y+=26)path(gold,`M0 ${y} l${23+y*.21} -24 Q24 ${y} 0 ${y+12}Z`);
      for(const y of [-84,29])star(gold,120,y,36,13,4);
      path(gold,'M0 141 Q102 64 172 106 Q86 119 51 149Z');
    });
  }else{
    for(let i=0;i<16;i++){
      g.save();g.rotate(i*pi/8);
      path(i%2?gold:ivory,'M-16 -96 L0 -169 L16 -96 L0 -80Z');g.restore();
    }
    disk(gold,0,0,105);disk(field,0,0,90);
    path(ivory,'M-70 -36 L-30 -9 L0 -58 L30 -9 L70 -36 L51 25 H-51Z');
    rect(gold,-51,34,102,14);
    star(field,0,0,21,8,4);
  }
  g.setTransform(1,0,0,1,0,0);
  if(bare)return c;
  for(let i=0;i<c.width;i+=3)rect('#fff4be1c',i,0,1,c.height);
  for(let i=0;i<c.height;i+=2)rect('#280f1926',0,i,c.width,1);
  return c;
}
