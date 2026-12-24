const sizes=['Auto',80,90,100,110,125,150,175,200];
const storage='oasiskeep.hud';
export function scaleFor(width,height,choice='Auto') {
  // 4K native displays get the same physical-sized interface as 1080p at
  // twice the pixel density. CSS measurements already account for OS scaling.
  const limit=Math.min(2,width/865,height/533);
  const target=choice==='Auto'?Math.min(Math.max(1,Math.min(width/1650,height/925)),width/1100,height/680):choice/100;
  return Math.max(.74,Math.floor(Math.min(limit,target)*20+.01)/20);
}

export function interfaceScale(){
  const $=id=>document.getElementById(id);
  const control=$('hudScale'),root=document.documentElement;
  let choice='Auto';
  try {const saved=localStorage.getItem(storage);if(sizes.includes(Number(saved)))choice=Number(saved);} catch {}
  for(const size of sizes)control.add(new Option(size==='Auto'?'Automatic':size+'%',String(size)));
  control.value=String(choice);
  function update() {
    const scale=scaleFor(innerWidth,innerHeight,choice);
    root.style.setProperty('--hud-scale',String(scale));
    root.dataset.hud=innerWidth/scale<1000?'small':innerWidth/scale<1340?'medium':'large';
    root.classList.toggle('shallow',innerHeight/scale<650);
    $('hudMeasure').textContent=Math.round(100*scale)+'%';
  }
  control.onchange=()=>{
    choice=control.value==='Auto'?'Auto':Number(control.value);
    try {localStorage.setItem(storage,String(choice));}catch{}
    update();
  };
  addEventListener('resize',update);update();
  if(typeof ResizeObserver!=='undefined'){
    const bars=['recruit','build','combat'].map($);
    const resize=new ResizeObserver(()=>{
      const top=$('top')?.offsetHeight;
      if(top)root.style.setProperty('--top',top+'px');
      const dock=Math.max(...bars.map(b=>b.offsetHeight));
      if(dock)root.style.setProperty('--dock',dock+'px');
    });
    for(const bar of [...bars,$('top')])resize.observe(bar);
  }
  const strip=$('items'),back=$('prevItems'),more=$('nextItems');
  function ends() {
    back.disabled=strip.scrollLeft<2;
    more.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2;
  }
  // The arrows change the width of the strip, and with it this very question.
  // Always ask it without them, or they can switch themselves on and off forever.
  function paging() {
    if(!strip.clientWidth)return;
    const at=strip.scrollLeft;
    for(const b of [back,more])b.classList.add('hidden');
    const overflow=strip.scrollWidth>strip.clientWidth+4; // less is rounding in the scaled menu
    for(const b of [back,more])b.classList.toggle('hidden',!overflow);
    if(strip.scrollLeft!==at)strip.scrollLeft=at;
    ends();
  }
  for(const [b,step] of [[back,-1],[more,1]])b.onclick=()=>{
    const first=strip.firstElementChild;
    const width=first?first.offsetWidth+2:80;
    strip.scrollLeft+=step*width*Math.max(1,Math.floor(strip.clientWidth/width));
  };
  new MutationObserver(()=>{strip.scrollLeft=0;paging();}).observe(strip,{childList:true});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(paging).observe(strip);
  strip.addEventListener('scroll',ends);
  // The recruiting row has no arrows: it gets a scroll bar, but only when a soldier is out of sight.
  const recruit=$('recruit');
  const reach=()=>{for(const row of recruit.querySelectorAll('.row'))row.classList.toggle('scrolls',row.scrollWidth>row.clientWidth+2);};
  new MutationObserver(reach).observe(recruit,{childList:true,subtree:true});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(reach).observe(recruit);
  // The wheel can browse the strip.
  for(const strip of [$('items'),$('tabs'),$('recruit')]){
    strip.addEventListener('wheel',e=>{
      const row=strip.id==='recruit'?strip.querySelector('.row'):strip;
      if(!row || row.scrollWidth<=row.clientWidth+1 || !e.deltaY || e.shiftKey)return;
      const previous=row.scrollLeft;
      row.scrollLeft+=e.deltaY*(e.deltaMode===1?20:1);
      if(row.scrollLeft!==previous)e.preventDefault();
    },{passive:false});
  }
}
