import { CAMPAIGNS, campaignRecord, chooseStandard, exportRecord, importRecord,
  maxStars, progress, standardId } from './campaign.js';
import { HONOURS, RECORD_LIMIT } from './honours.js';
import { campaignStandard } from './standard-art.js';

const temporary=' Browser storage is unavailable. Export your record to keep these changes.';
export const elapsed=s=>`${Math.floor(Math.round(s)/60)}:${String(Math.round(s)%60).padStart(2,'0')}`;
const label=id=>HONOURS.find(h=>h.id===id).name;

export function victoryStandards(box,result){
  if(!result)return;
  for(const id of result.earned){
    const row=document.createElement('div');
    row.className='won-standard';
    row.append(campaignStandard(id),'Standard earned · '+label(id));box.append(row);
  }
  if(!result.saved)box.append(temporary);
}

function download(){
  const url=URL.createObjectURL(new Blob([exportRecord()],{type:'application/json'}));
  const a=document.createElement('a');
  a.download='OasisKeep-Campaigns.json';a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function ledger(r){
  return CAMPAIGNS.map(c=>{
    const chapter=r.chapters[c.id],record=progress(c).done;
    return `<details class="record-chapter"><summary>${c.title}
      <span>${chapter.wins}/${chapter.battles} won　★ ${chapter.stars}/${chapter.total}</span></summary>
      <table><thead><tr><th>Battle</th><th>Best time</th><th>Stars</th></tr></thead><tbody>
      ${c.missions.map(m=>{
        const win=record[m.id],stars=win?.stars||0;
        return `<tr><th scope="row">${m.title}</th><td>${win?elapsed(win.t):'—'}</td>
          <td aria-label="${stars} stars">${'★'.repeat(stars)+'☆'.repeat(maxStars(m)-stars)}</td></tr>`;
      }).join('')}</tbody></table>
    </details>`;
  }).join('');
}
export function attachHonours(box,refresh){
  const button=box.querySelector('#showRecord');
  const r=campaignRecord();
  button.innerHTML=`<b>Campaign honours</b><span>★ ${r.stars}/${r.total} · ${r.unlocked.length}/${HONOURS.length} standards　›</span>`;
  button.onclick=()=>openRecord(box,refresh);
}
function openRecord(box,refresh,note=''){
  const r=campaignRecord();
  box.innerHTML=`<div class="record">
    <button class="ghostbtn" id="recordBack">‹ Back to briefing</button>
    <h2>Campaign honours</h2>
    <div class="kicker">${r.wins} battles won　★ ${r.stars} of ${r.total} stars</div>
    ${ledger(r)}
    <h4>Keep standards　${r.unlocked.length} / ${HONOURS.length}</h4>
    <p class="small">Choose a standard to fly above your keep in single player.</p>
    <div class="record-flags" role="group" aria-label="Choose a standard">
    ${HONOURS.map(h=>`<button data-flag="${h.id}" ${r.unlocked.includes(h.id)?'':'disabled'}>
        <span><b>${h.name}</b><small>${h.goal}</small></span></button>`).join('')}
    <button data-flag="">Use the usual banner</button></div>
    <p id="recordNote" role="status"></p>
    <div class="record-files">
      <button id="recordExport" class="ghostbtn">Export record</button>
      <button id="recordImport" class="ghostbtn">Import record</button>
      <input id="recordFile" type="file" accept=".json,application/json" hidden>
    </div>
    <p class="small">Import keeps your fastest time and most stars for each battle. Your saves and settings stay as they are.</p>
  </div>`;
  const get=id=>box.querySelector('#'+id),buttons=box.querySelectorAll('[data-flag]');
  const status=get('recordNote');
  status.textContent=note;
  function highlight(){
    for(const b of buttons)b.setAttribute('aria-pressed',String((b.dataset.flag||null)===standardId()));
  }
  for(const b of buttons){
    const id=b.dataset.flag||null;
    if(id)b.prepend(campaignStandard(id));
    b.onclick=()=>{
      const saved=chooseStandard(id);
      highlight();
      status.textContent=(id?label(id)+' equipped.':'Usual banner restored.')+(saved?'':temporary);
    };
  }
  highlight();
  get('recordBack').onclick=()=>{refresh();get('showRecord').focus();};
  get('recordExport').onclick=download;
  const input=get('recordFile');
  get('recordImport').onclick=()=>input.click();
  input.onchange=async()=>{
    const file=input.files[0];input.value='';
    if(!file)return;
    try{
      if(file.size>RECORD_LIMIT)throw Error('This file is too large for a campaign record.');
      const text=await file.text();
      if(!input.isConnected)return;
      const {wins,improved,saved}=importRecord(text);
      // Also repaint the chart under the records so new victories appear.
      refresh();
      openRecord(box,refresh,`New wins ${wins} · Improved scores ${improved}.${saved?'':temporary}`);
    }catch(error){status.textContent=error.message;}
    get('recordNote')?.scrollIntoView({block:'nearest'});
  };
  box.scrollTop=0;get('recordBack').focus({preventScroll:true});
  if(!note)box.scrollIntoView({block:'start'});
}
