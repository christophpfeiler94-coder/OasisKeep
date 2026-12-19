// Historical inspiration for skirmishes. Existing campaigns, classic saves
// and lobbies that omit houses keep the standard units and the four monuments.
export const HOUSES = {
  oasis:{name:'Oasis Keep',title:'The Blue Banner',colour:'#efd493',
    summary:'The original army and four shared monuments. No specialisation.'},
  samanid:{name:'Samanids',title:'The brick courts of Bukhara',colour:'#e9a365',
    kind:'swordsman',troop:'Bukhara Guard',site:'mausoleum',bonusHealth:16,
    summary:'Bukhara Guard have 16 more health and take 15% less damage when blocking or parrying.',
    benefit:'The Samanid Mausoleum steadies troops in formation and lifts city morale.'},
  seljuk:{name:'Seljuks',title:'Caravans of Anatolia',colour:'#90c7a6',
    kind:'horsearcher',troop:'Turkmen Outrider',site:'sultanhan',
    summary:'Turkmen Outriders ride 12% faster and build up 25% less fatigue on the move.',
    benefit:'Sultan Han earns 3 gold every 10 seconds, twice that with a road.'},
  timurid:{name:'Timurids',title:'The astronomers of Samarkand',colour:'#54d4ed',
    kind:'archer',troop:'Samarkand Bowman',site:'ulughbeg',
    summary:'Samarkand Bowmen gain ¾ tile of range after holding their ground for a second.',
    benefit:'Ulugh Beg’s Observatory speeds research by 25% and adds ½ tile of range to bowmen.'}
};
export const LANDMARKS={
  mausoleum:{label:'Samanid Mausoleum',house:'samanid',w:4,h:4,hp:1950,
    cost:{stone:95,wood:18,gold:360},duration:64,phases:['Brick plinth','Woven brick arches','Domed chamber'],
    desc:'Bukhara, 9th–10th century. A domed tomb with patterned brickwork. Adds 4 popularity and helps troops in formation recover morale.'},
  sultanhan:{label:'Sultan Han',house:'seljuk',w:7,h:7,hp:2300,
    cost:{stone:130,wood:38,gold:300},duration:78,phases:['Courtyard','Covered hall','Portal and pavilion'],
    desc:'Anatolia, 13th century. Merchants shelter in the caravanserai. Its tolls bring 3 gold every 10 seconds, or 6 with a road.'},
  ulughbeg:{label:'Ulugh Beg’s Observatory',house:'timurid',w:6,h:6,hp:1850,
    cost:{stone:112,wood:28,gold:415},duration:72,phases:['Meridian trench','Tiled rotunda','Sighting arc'],
    desc:'Samarkand, 15th century. A great meridian arc guides scholars. Research is 25% faster and foot archers gain ½ tile of range.'}
};
for(const site of Object.values(LANDMARKS)){
  site.cat='monument';site.unique=true;site.monument=true;
}
export const houseId=x=>typeof x==='string' && Object.hasOwn(HOUSES,x)?x:'oasis';
export const houseOf=(s,o)=>HOUSES[houseId(s.lords?.[o]?.house)];
export function regimentOf(s,o,kind){
  const house=houseOf(s,o);
  return house.kind===kind?house:null;
}
export function readySite(s,o,type) {
  const id=s.lords?.[o]?.site;
  if(!id)return null;
  const b=s.buildings.get(id);
  return b && b.owner===o && b.type===type && b.works===1?b:null;
}
export function siteRate(b){
  if(b.hp < b.maxHp*.35 || b.fire)return 0;
  return (1+(b.road ? .25 : 0)+(b.pressure>=50 ? .15 : 0))/LANDMARKS[b.type].duration;
}
export function sitePhase(b){
  const rate=siteRate(b);
  return {stage:LANDMARKS[b.type].phases[Math.min(2,Math.floor(3*b.works))],
    seconds:rate?Math.ceil((1-b.works)/rate):null};
}
