import { optics, ev100, focalLength, CURVES, STOCKS } from './optics.js';

const $=id=>document.getElementById(id);
const presets={
  Original:{}, Portrait:{curve:'AgX',stock:'Amber',focus:'Centre',aperture:1.8,glow:.26,vignette:.25,sharp:.3},
  Miniature:{curve:'ACES',aperture:2.8,focus:'Miniature',glow:.14,stock:'Jade',vignette:.34},
  Night:{curve:'AgX',stock:'Jade',mode:'Auto',ev:-.15,glow:.61,flare:.35,vignette:.24,grain:.11},
  Archive:{curve:'ACES',stock:'Silver',grain:.4,vignette:.44,distortion:.15,glow:.19}
};
const percent=x=>Math.round(x*100)+'%';
const groups={
  Camera:[
    ['focus','Focus',['Deep','Centre','Miniature']],
    ['aperture','Aperture',[1.4,1.8,2,2.8,4,5.6,8,11,16,22],x=>'ƒ / '+x],
    ['sensor','Sensor height',[12,16,18,24,32],x=>x+' mm'],
    ['mode','Exposure',['As in game','Auto','Manual']],
    ['shutter','Shutter',[30,60,125,250,500,1000,2000,4000],x=>'1 / '+x+' s'],
    ['iso','ISO',[50,100,200,400,800,1600,3200]],
    ['ev','Exposure bias',{min:-3,max:3,step:.05},x=>(x>0?'+':'')+x.toFixed(2)+' EV'],
    ['kelvin','White balance',{min:2800,max:9800,step:100},x=>x+' K']
  ],
  Finish:[
    ['curve','Tone curve',CURVES],
    ['stock','Colour',STOCKS],
    ['sharp','Sharpen'],['glow','Bloom'],['vignette','Vignette'],['grain','Grain'],
    ['distortion','Lens distortion',{min:-1,max:1,step:.02}],['fringe','Colour fringing'],['flare','Lens flare']
  ]
};
export function lensPanel(){
  const prefs={...optics};
  const drawer=$('lensPanel'),tabs=$('lensTabs'),styles=$('lensStyles');
  const controls={},values={},panels=[];
  let active=0,grid=false;
  function show() {
    const fov=+$('photoFov').value;
    $('fovOut').textContent=fov+'° · '+Math.round(focalLength(fov,prefs.sensor))+' mm';
    for(const [key,control] of Object.entries(controls)){
      control.value=String(prefs[key]);
      if(values[key])values[key].paint(prefs[key]);
    }
    controls.iso.disabled=controls.shutter.disabled=prefs.mode!=='Manual';
    $('lensReadout').textContent=(prefs.mode==='Manual'?ev100(prefs).toFixed(1)+' EV100 · ':'')+
      (prefs.focus==='Deep'?'Full depth':prefs.focus==='Centre'?'Focus at centre':'Tabletop scale · centre focus');
    for(let i=0;i<panels.length;i++){
      tabs.children[i].setAttribute('aria-pressed',String(i===active));
      panels[i].hidden=i!==active;
    }
  }
  for(const name of Object.keys(presets)){
    const opt=document.createElement('option');
    opt.value=opt.textContent=name;styles.append(opt);
  }
  const custom=document.createElement('option');custom.textContent='Custom';custom.disabled=true;styles.append(custom);
  styles.onchange=()=>{
    Object.assign(prefs,optics,presets[styles.value]);show();
  };
  for(const [title,entries] of Object.entries(groups)){
    const b=document.createElement('button'),panel=document.createElement('div'),id=panels.length;
    b.textContent=title;b.onclick=()=>{active=id;show();};tabs.append(b);
    panels.push(panel);panel.className='lensGroup';drawer.append(panel);
    for(const [key,title,options,format] of entries){
      const label=document.createElement('label');
      label.textContent=title;
      const select=Array.isArray(options);
      const input=document.createElement(select?'select':'input');controls[key]=input;
      input.id='lens-'+key;label.htmlFor=input.id;
      if(select){
        for(const v of options){
          const opt=document.createElement('option');
          opt.value=v;opt.textContent=format?format(v):v;input.append(opt);
        }
      }else{
        const out=document.createElement('output');
        out.setAttribute('for',input.id);
        Object.assign(input,{type:'range',...(options||{min:0,max:1,step:.01})});
        values[key]={paint:v=>{out.textContent=(format||percent)(v);}};label.append(out);
      }
      input.oninput=()=>{
        prefs[key]=typeof optics[key]==='number'?Number(input.value):input.value;
        styles.value='Custom';show();
      };
      label.append(input);panel.append(label);
    }
  }
  tabs.append($('lensReadout'));
  function guides(){
    $('photoGuides').classList.toggle('hidden',!grid||$('photoTools').classList.contains('hidden'));
    $('showGrid').setAttribute('aria-pressed',String(grid));
  }
  $('openLens').onclick=()=>{
    drawer.hidden=!drawer.hidden;
    $('openLens').setAttribute('aria-expanded',String(!drawer.hidden));show();
  };
  $('showGrid').onclick=()=>{grid=!grid;guides();};
  function open(eye){eye.optics=prefs;show();guides();}
  return {open,show,guides};
}
