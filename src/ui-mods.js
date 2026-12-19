import { PRESETS, readRules, makeRules, MAX_RULE_BYTES, factors, goods, troops, workshops, seasons, fronts } from './mods.js';
import { BUILDINGS, UNITS } from './defs.js';

const title=s=>s[0].toUpperCase()+s.slice(1);
const tabs=['Overview','Supplies','Army','Workshops','Weather'];
const weather={rain:'Rain',storm:'Sandstorm',locusts:'Locusts',snow:'Snow'};
const exampleIcons=['market','bastion','stables'];
const template=`<header><div><span class="kicker">Skirmish workshop</span><h2 id="rulesTitle">Battle rules</h2></div>
  <div class="ruleActions"><input hidden type="file" accept=".json,application/json" id="ruleFile">
  <button id="ruleLoad">Import</button><button id="ruleExport">Export JSON</button>
  <button id="ruleClose" aria-label="Close rules editor">✕</button></div></header>
  <div class="ruleExamples" aria-label="Starting points"></div>
  <nav aria-label="Rules to edit"></nav><main></main>
  <p role="status" id="ruleStatus"></p>
  <footer><button id="ruleOff">Use standard rules</button>
  <div class="ruleActions"><button id="ruleCancel">Cancel</button><button id="ruleApply">Apply to skirmish</button></div></footer>`;

// Only static labels and game icons are HTML. A player's text always goes
// through textContent or value and a final schema check before it is used.
export function rulesEditor(initial,pic,apply){
  const box=document.createElement('dialog');
  box.id='rulesWorkshop';box.setAttribute('aria-labelledby','rulesTitle');box.innerHTML=template;
  const $=s=>box.querySelector(s),main=$('main'),note=$('#ruleStatus');
  let draft=structuredClone(initial||makeRules('Custom rules')),current=0;
  function message(text,warning=false){
    note.textContent=text;note.classList.toggle('error',warning);
  }
  function button(label,fn){
    const el=document.createElement('button');el.textContent=label;el.onclick=fn;
    return el;
  }
  function field(parent,label,input,wide=false){
    const l=document.createElement('label');
    const caption=document.createElement('span');caption.textContent=label;
    l.append(caption,input);parent.append(l);
    if(wide)l.className='wide';
    input.setAttribute('aria-label',label);
    return input;
  }
  function select(items,key,fn){
    const el=document.createElement('select');
    for(const [k,name] of items)el.add(new Option(name,k));
    el.value=key;el.onchange=()=>fn(el.value);
    return el;
  }
  function number(start,min,max,edit,step=1){
    const el=document.createElement('input');
    Object.assign(el,{type:'number',min,max,step,value:start,required:true});
    el.oninput=()=>{edit(el.valueAsNumber);review();};
    return el;
  }
  function paragraph(text){
    const p=document.createElement('p');p.textContent=text;p.className='wide';main.append(p);
  }
  function review(){
    try{
      const data=readRules(draft);
      const n=Object.values(data.army||{}).reduce((a,b)=>a+b,0);
      message([n?n+' extra soldiers per lord':'Standard garrisons',
        data.weather?data.weather.length+' scheduled events':'Random desert events',
        title(data.season||'spring')+' start'].join('   ·   '));
      return data;
    }catch(error){message(error.message,true);return null;}
  }
  function overview(){
    const name=field(main,'Name',document.createElement('input'));
    name.value=draft.name;name.maxLength=48;name.oninput=()=>{draft.name=name.value;review();};
    field(main,'Starting season',select(seasons.map(s=>[s,title(s)]),draft.season||'spring',s=>{
      draft.season=s;review();
    }));
    const desc=field(main,'Description',document.createElement('textarea'),true);
    desc.rows=2;desc.maxLength=240;desc.value=draft.description||'';
    desc.placeholder='Tell players how the battle will change.';
    desc.oninput=()=>{if(desc.value)draft.description=desc.value;else delete draft.description;review();};
    for(const [k,[label,lo,hi]] of Object.entries(factors)){
      field(main,label+' ×',number(draft[k]??1,lo,hi,v=>{draft[k]=v;},'any'));
    }
    paragraph('A multiplier of 1 keeps the original value. These changes apply to this skirmish and its replays.');
  }
  function quantity(k,group,name,start,min,max,step=1,parent=main){
    field(parent,name,number(draft[group]?.[k]??start,min,max,v=>{
      if(v===start){if(draft[group])delete draft[group][k];}
      else (draft[group]||={})[k]=v;
    },step));
  }
  function supplies(){
    paragraph('Add goods to every lord’s starting stores. Rivals keep all four types of food together.');
    for(const k of goods)quantity(k,'supplies',title(k),0,0,5000);
  }
  function army(){
    paragraph('Give every lord up to 48 extra soldiers. Health also affects new recruits. Siege engines still need crews.');
    for(const [k,unit] of Object.entries(UNITS)){
      const row=document.createElement('div');row.className='ruleUnit';
      const text=document.createElement('b');text.textContent=unit.label;row.append(text);main.append(row);
      if(troops.includes(k))quantity(k,'army','Extra '+unit.label,0,0,32,1,row);
      quantity(k,'health',unit.label+' health ×',1,.25,3,'any',row);
    }
  }
  function production(){
    paragraph('Change output at farms, quarries and workshops. A multiplier of 1.5 increases production by half.');
    for(const k of workshops)quantity(k,'production',BUILDINGS[k].label+' ×',1,.25,4,'any');
  }
  function schedule(){
    const mode=select([['random','Random weather'],['fixed','Fixed schedule']],draft.weather?'fixed':'random',v=>{
      if(v==='random')delete draft.weather;else draft.weather=[];
      render();
    });
    field(main,'Event timing',mode,true);
    paragraph('Enable weather on the setup screen for events to run. Times are seconds from the start. An empty fixed schedule keeps the skies clear.');
    if(!draft.weather)return;
    for(const [i,row] of draft.weather.entries()){
      const line=document.createElement('div');line.className='ruleFront';main.append(line);
      field(line,'At second',number(row.at,0,43200,v=>{row.at=v;}));
      field(line,'Event',select(fronts.map(k=>[k,weather[k]]),row.type,v=>{row.type=v;review();}));
      const remove=button('Remove',()=>{draft.weather.splice(i,1);render();});
      remove.ariaLabel='Remove event '+(i+1);line.append(remove);
    }
    const add=button('+ Add event',()=>{
      draft.weather.push({type:'rain',at:(draft.weather.at(-1)?.at??-30)+30});render();
      main.lastElementChild?.scrollIntoView({block:'nearest'});
    });
    add.disabled=draft.weather.length>=32;main.append(add);
  }
  function render(){
    main.replaceChildren();
    for(const [i,x] of [...$('nav').children].entries())x.setAttribute('aria-pressed',String(i===current));
    for(const [i,x] of [...$('.ruleExamples').children].entries())x.setAttribute('aria-pressed',String(PRESETS[i].name===draft.name));
    main.dataset.tab=tabs[current];
    [overview,supplies,army,production,schedule][current]();
    review();
  }
  for(const [i,m] of PRESETS.entries()){
    const b=button('',()=>{draft=structuredClone(m);current=0;render();});
    b.innerHTML=pic(exampleIcons[i]);
    const text=document.createElement('strong');text.textContent=m.name;b.append(text);
    b.title=m.description;$('.ruleExamples').append(b);
  }
  for(const [i,name] of tabs.entries())$('nav').append(button(name,()=>{current=i;render();}));
  const file=$('#ruleFile');
  $('#ruleLoad').onclick=()=>file.click();
  file.onchange=async()=>{
    const f=file.files[0];file.value='';if(!f)return;
    try{
      if(f.size>MAX_RULE_BYTES)throw Error('Choose a rules file under 32 KiB.');
      draft=readRules(await f.text());current=0;render();
    }catch(error){message(error.message,true);}
  };
  $('#ruleExport').onclick=()=>{
    const value=review();if(!value)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;
    a.download=(value.name.replace(/[^\p{L}\p{N}-]+/gu,'-')||'OasisKeep')+'.rules.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);
  };
  $('#ruleOff').onclick=()=>{apply(null);box.close();};
  $('#ruleApply').onclick=()=>{const v=review();if(v){apply(v);box.close();}};
  $('#ruleClose').onclick=$('#ruleCancel').onclick=()=>box.close();
  box.onkeydown=e=>e.stopPropagation();
  box.onclose=()=>box.remove();
  document.body.append(box);render();box.showModal();
}
