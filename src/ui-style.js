// Interface style: the painted sandstone, brass and tile of the Shah's court,
// the Persian tilework of the Oasis Keep artifact (lapis panels, girih tile
// friezes, gilded rules) or the dark enamel panels.
// index.html starts in the court style, so a saved choice is applied before the HUD shows.
const styles={court:'Shah’s court',tilework:'Persian tilework',enamel:'Enamel'};
const storage='oasiskeep.uistyle';
// The court is painted over the tilework colours: its root carries both words.
const roots={court:'tilework court'};
export function savedStyle(){
  try{const saved=localStorage.getItem(storage);if(Object.hasOwn(styles,saved))return saved;}catch{}
  return 'court';
}
const show=style=>{document.documentElement.dataset.ui=roots[style]||style;};
export function interfaceStyle(){
  const control=document.getElementById('hudStyle');
  const apply=style=>{show(style);if(control)control.value=style;};
  if(control){
    for(const [value,label] of Object.entries(styles))control.add(new Option(label,value));
    control.onchange=()=>{
      try{localStorage.setItem(storage,control.value);}catch{}
      apply(control.value);
    };
  }
  apply(savedStyle());
}
if(typeof document!=='undefined')show(savedStyle());
