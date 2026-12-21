// Interface style: the Persian tilework of the Oasis Keep artifact (lapis
// panels, girih tile friezes, gilded rules) or the dark enamel panels.
// index.html starts in tilework, so a saved choice is applied before the HUD shows.
const styles={tilework:'Persian tilework',enamel:'Enamel'};
const storage='oasiskeep.uistyle';
export function savedStyle(){
  try{const saved=localStorage.getItem(storage);if(saved in styles)return saved;}catch{}
  return 'tilework';
}
export function interfaceStyle(){
  const control=document.getElementById('hudStyle'),root=document.documentElement;
  const apply=style=>{root.dataset.ui=style;if(control)control.value=style;};
  if(control){
    for(const [value,label] of Object.entries(styles))control.add(new Option(label,value));
    control.onchange=()=>{
      try{localStorage.setItem(storage,control.value);}catch{}
      apply(control.value);
    };
  }
  apply(savedStyle());
}
if(typeof document!=='undefined')document.documentElement.dataset.ui=savedStyle();
