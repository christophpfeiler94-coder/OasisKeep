// Baked models without the _SWAY channel of tools/add-sway.mjs: their cloth is named by region in SPECS instead.
// Each region is { kind, box, dir, ramp, arch }: kind 0 flag, 1 hanging banner, 2 awning; box [x0,y0,z0, x1,y1,z1] in the
// GLB's own space; dir the way the cloth moves; ramp [axis, held, free] runs from 0 at the held edge to 1 at the free
// one, or with arch from 0 over 1 back to 0 for a canvas held along both edges. Returns the _sway attribute's array:
// layer names the only material that moves in it, by its place in tools/civic/layers.json (tile: the _tile attribute): the posts stand still.
// x = -1 for everything that stands still, else 2*kind + weight, then the direction.
export function swayRegions(position,regions,tile=null){
  const n=position.length/3,out=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    out[i*4]=-1;
    for(const {kind,box,dir,ramp:[axis,held,free],arch,layer} of regions){
      if(layer!==undefined&&tile&&Math.round(tile[4*i+2])!==layer)continue;
      let inside=true;
      for(let k=0;k<3;k++)if(position[i*3+k]<box[k]||position[i*3+k]>box[k+3]){inside=false;break;}
      if(!inside)continue;
      const t=Math.max(0,Math.min(1,(position[i*3+axis]-held)/(free-held)));
      out[i*4]=2*kind+Math.min(.999,arch?Math.sin(Math.PI*t):t);
      out.set(dir,i*4+1);
      break;
    }
  }
  return out;
}
const BANNER=9,PENNANT=29,AWNING=69,BAZAAR=141,WARES=142; // in tools/civic/layers.json
const canvas=(box,held,free)=>[{ kind: 2, box, dir: [0, 1, 0], ramp: [2, held, free], arch: true, layer: AWNING }];
export const CLOTH={
  mill: canvas([-9.6, 3.9, -.9, -2.9, 6.6, 6.7], 6.45, -.7), // the awning over the sacks
  mill2: canvas([-9.6, 4.2, -1.1, -3.2, 6.4, 6.7], 6.5, -.98), mill3: canvas([-9.6, 4.2, -.1, -3.2, 6.4, 6.7], 6.5, .12),
  bakery: canvas([-7.8, 4.3, -2.3, -.6, 6.5, .6], .3, -2.15), // the awning over the tandoors
  bakery2: canvas([-7.8, 4.6, -2.4, -.6, 6.7, .1], -.15, -2.22), bakery3: canvas([-7.8, 4.6, -2.4, -.6, 6.7, .1], -.15, -2.22),
  keep: [ // the colours over the rear tower, the great banner over the gate, the steward's awning and its scallops
    { kind: 0, box: [5.6, 29.4, -11.7, 10.9, 32.9, -10.3], dir: [0, 0, 1], ramp: [0, 10.85, 6.9] },
    { kind: 1, box: [-1.9, 10.8, 11.4, 1.9, 17.42, 12.1], dir: [0, 0, 1], ramp: [1, 17.5, 11.2] },
    { kind: 1, box: [-15.4, 4.9, -6.7, -14.75, 5.76, 6.7], dir: [1, 0, 0], ramp: [1, 5.76, 5.1] },
    ...[[-15.0, 5.86, -13.8], [-13.8, 6.4, -11.3]].map(([x0, y, x1]) => ({ kind: 2, box: [x0, y, -6.7, x1, 8.1, 6.7], dir: [0, 1, 0], ramp: [0, -14.9, -11.05], arch: true }))], // over the rail and the hook of the scales
  keep2: [ // the pennant on the watch-tower, the lord's banners on either side of the gate
    { kind: 0, box: [-20.42, 29.2, -21.0, -15.8, 31.9, -20.0], dir: [0, 0, 1], ramp: [0, -20.35, -16.0] }, ...[-1,1].map(s=>(
    { kind: 1, box: [s*8.9-1.25, 4.9, 21.2, s*8.9+1.25, 13.4, 22.2], dir: [0, 0, 1], ramp: [1, 13.3, 5.1] }))],
  chaikhana: [ // the striped awning, held at the eave and on its rail
    { kind: 2, box: [-7.6, 7.9, -2.6, 4.8, 12.3, 1.5], dir: [0, 1, 0], ramp: [2, -2.5, 1.0], arch: true }],
  kalyan: [ // the palm banner on the mosque's wall, between the minaret and the portal
    { kind: 1, box: [-10.45, 3.9, -7.35, -8.35, 9.7, -7.1], dir: [0, 0, 1], ramp: [1, 9.6, 4.0] }],
  shahizinda: [-1,1].map(s=>( // the palm banners on either side of the gate
    { kind: 1, box: [s*9.4-.75, 2.2, 26.0, s*9.4+.75, 7.0, 26.2], dir: [0, 0, 1], ramp: [1, 6.9, 2.3] })),
  armoury: [ // the flag on the square tower
    { kind: 0, box: [6.3, 20.9, -6.9, 9.3, 23.1, -6.1], dir: [0, 0, 1], ramp: [0, 6.35, 9.15] }],
  blacksmith: [ // the striped awning over the finished blades, its scallops
    { kind: 1, box: [-9.7, 6.55, 7.95, -3.4, 7.3, 8.6], dir: [0, 0, 1], ramp: [1, 7.3, 6.6] },
    { kind: 2, box: [-9.7, 7.3, 3.7, -3.4, 8.6, 8.2], dir: [0, 1, 0], ramp: [2, 8.05, 3.75], arch: true }],
  fletcher: [ // the pennant on the mast, the town's banner beside the oriel
    { kind: 0, box: [-2.3, 15.4, -8.7, .9, 17.8, -7.9], dir: [0, 0, 1], ramp: [0, -2.2, .75] },
    { kind: 1, box: [-3.6, 9.0, -4.7, -1.9, 12.75, -4.4], dir: [0, 0, 1], ramp: [1, 12.7, 9.2] }],
  spearmaker: [ // the pennons of the two riders' lances, the town's banner before the pleats
    { kind: 0, box: [-8.88, 8.0, 7.42, -5.9, 10.0, 7.85], dir: [0, 0, 1], ramp: [0, -8.85, -6.2] },
    { kind: 0, box: [-4.62, 7.5, 7.42, -1.6, 9.5, 7.85], dir: [0, 0, 1], ramp: [0, -4.6, -1.95] },
    { kind: 1, box: [6.3, 3.6, -1.3, 8.0, 8.0, -1.08], dir: [0, 0, 1], ramp: [1, 7.98, 4.1] }],
  siegeworks: [ // the great banner down the front of the tower, the scallops of the master's awning, its canvas
    { kind: 1, box: [7.2, 8.2, -5.32, 11.5, 17.25, -4.92], dir: [0, 0, 1], ramp: [1, 17.2, 8.5] },
    { kind: 1, box: [-4.6, 13.4, -5.75, 3.1, 14.18, -4.9], dir: [0, 0, 1], ramp: [1, 14.16, 13.75] },
    { kind: 2, box: [-4.6, 13.5, -11.4, 3.1, 15.9, -5.2], dir: [0, 1, 0], ramp: [2, -5.35, -11.3], arch: true }],
  woodcutter: [ // the pennant on the mast beside the vaulted store
    { kind: 0, box: [-8.86, 11.4, -2.0, -5.8, 13.5, -1.35], dir: [0, 0, 1], ramp: [0, -8.75, -5.95] }],
  quarry: [ // the palm banner on the rock, the scallops of the mason's awning, its canvas
    { kind: 1, box: [-6.4, 7.35, -5.6, -4.3, 10.95, -5.4], dir: [0, 0, 1], ramp: [1, 10.85, 7.5] },
    { kind: 1, box: [-9.6, 4.4, 8.72, -3.4, 5.72, 9.6], dir: [0, 0, 1], ramp: [1, 5.7, 5.0] },
    { kind: 2, box: [-9.6, 5.5, 4.55, -3.4, 7.3, 8.9], dir: [0, 1, 0], ramp: [2, 8.8, 4.65], arch: true }],
  marblequarry: [ // the town's banner on its pole, the canvas over the mason's bench
    { kind: 1, box: [-7.95, 5.2, -.35, -6.05, 8.9, .1], dir: [0, 0, 1], ramp: [1, 8.8, 5.4] },
    { kind: 2, box: [-9.5, 4.5, 3.4, -3.9, 6.95, 7.9], dir: [0, 1, 0], ramp: [2, 7.85, 3.45], arch: true }],
  excavator: [ // the banner on the lodge, the canvas over the lookout
    { kind: 1, box: [3.3, 6.4, -7.25, 5.5, 11.6, -6.6], dir: [0, 0, 1], ramp: [1, 11.5, 6.6] },
    { kind: 2, box: [-5.2, 16.9, -13.5, 1.5, 18.8, -7.8], dir: [0, 1, 0], ramp: [2, -7.85, -13.45], arch: true }],
  ironmine: [ // the scallops and the striped cloth of the shade, the banner on its pole
    { kind: 1, box: [-9.6, 2.7, 8.5, -4.7, 3.42, 8.9], dir: [0, 0, 1], ramp: [1, 3.42, 2.8] },
    { kind: 2, box: [-9.6, 3.1, 5.0, -4.7, 4.6, 8.65], dir: [0, 1, 0], ramp: [2, 8.55, 5.1], arch: true },
    { kind: 1, box: [-4.2, 4.6, 8.7, -2.65, 7.4, 8.85], dir: [0, 0, 1], ramp: [1, 7.38, 4.75] }],
  market: [ // the awnings of the fruit stall and of the cloth shop with their scallops, the valance of the parasol, cloth for sale, the pennants
    ...[[-9.2, -3.8, 5.9, 6.85, 6.3, 6.7], [-9.2, -2.9, 6.2, 7.04, -1.6, -1.2]].map(([x0, x1, y0, y1, z0, z1]) => ({ kind: 1, box: [x0, y0, z0, x1, y1, z1], dir: [0, 0, 1], ramp: [1, y1, y0 + .1], layer: BAZAAR })),
    ...[[-9.2, -3.8, 5.8, 8.1, 1.85, 6.5], [-9.2, -2.9, 6.3, 8.1, -3.95, -1.4]].map(([x0, x1, y0, y1, z0, z1]) => ({ kind: 2, box: [x0, y0, z0, x1, y1, z1], dir: [0, 1, 0], ramp: [2, z1 - .15, z0 + .1], arch: true, layer: BAZAAR })),
    { kind: 1, box: [3.0, 5.9, -.8, 10, 6.82, 6.3], dir: [0, 0, 1], ramp: [1, 6.9, 6.1], layer: AWNING },
    ...[-8.35, -3.45].map(x => ({ kind: 1, box: [x - .5, 2.4, -3.75, x + .5, 6.7, -3.2], dir: [0, 0, 1], ramp: [1, 6.7, 2.7], layer: WARES })),
    ...[-7.85, -4.72].map(z => ({ kind: 1, box: [-9.4, 2.7, z - .7, -8.95, 6.58, z + .7], dir: [1, 0, 0], ramp: [1, 6.6, 2.9], layer: WARES })),
    ...[[-2.95, -4.85], [2.25, 4.15]].map(([a, b]) => ({ kind: 0, box: [Math.min(a, b) - .1, 7.4, 8.7, Math.max(a, b) + .1, 9.1, 9.3], dir: [0, 0, 1], ramp: [0, a, b], layer: PENNANT }))],
  bathhouse: [ // the town's banner between the door and the fountain, the towels on their rail
    { kind: 1, box: [1.95, 3.2, 5.9, 4.65, 8.71, 6.6], dir: [0, 0, 1], ramp: [1, 8.7, 3.3], layer: BANNER },
    { kind: 1, box: [8.5, 3.5, -4.0, 9.4, 6.38, 4.6], dir: [1, 0, 0], ramp: [1, 6.35, 3.7], layer: AWNING }],
  garden: [ // the curtains of the kushk, tied to its columns; below the cord they hang free
    ...[-1, 1].flatMap(s => [[3.4, 4.62], [2.28, 3.4]].map(([a, b]) => ({ kind: 1, box: [Math.min(s * a, s * b), 3.39, -5.3, Math.max(s * a, s * b), 5.36, -4.75], dir: [0, 0, 1], ramp: [1, 5.36, 3.4] }))),
    ...[-1, 1].map(s => ({ kind: 1, box: [s * 5.05 - .2, 3.39, -8.23, s * 5.05 + .2, 5.36, -7.2], dir: [1, 0, 0], ramp: [1, 5.36, 3.4] }))],
  datefarm: [ // the town's banner between the press and the ladder
    { kind: 1, box: [-2.75, 2.7, -.88, -1.2, 5.79, -.68], dir: [0, 0, 1], ramp: [1, 5.75, 2.8] }],
  hovel: [ // the washing on its line beside the yard
    { kind: 1, box: [-9.15, 2.1, .2, -8.8, 4.72, 6.5], dir: [1, 0, 0], ramp: [1, 4.5, 2.2] }],
  hovel2: [ // the awning over the door, the one on the terrace, the town's banner
    { kind: 2, box: [-8.4, 4.4, -1.25, -.9, 6.8, 1.6], dir: [0, 1, 0], ramp: [2, -1.5, 1.4], arch: true },
    { kind: 2, box: [.9, 10.4, -9.05, 8.95, 12.6, -4.6], dir: [0, 1, 0], ramp: [2, -9, -4.7], arch: true },
    { kind: 1, box: [-2.6, 8.2, -1.56, -.9, 12.12, -1.3], dir: [0, 0, 1], ramp: [1, 12.1, 8.4] }],
  hovel3: [ // the town's banner beside the oriel
    { kind: 1, box: [-1.47, 9.0, .72, .05, 13.35, 1.0], dir: [0, 0, 1], ramp: [1, 13.3, 9.2] }],
  barracks: [ // the company's flag on the watch turret
    { kind: 0, box: [10.45, 24.0, -10.9, 15.3, 27.4, -9.8], dir: [0, 0, 1], ramp: [0, 10.5, 15.2] }],
  stables: [ // the horse banner on its mast, the farrier's striped awning
    { kind: 0, box: [-13.09, 13, -6.3, -7.3, 17.8, -4.9], dir: [0, 0, 1], ramp: [0, -13.15, -7.55] },
    { kind: 2, box: [6.5, 3.4, 4.3, 13.2, 5.6, 9.8], dir: [0, 1, 0], ramp: [2, 9.7, 4.4], arch: true }],
  fishinghut: [ // the palm banner on the gable, the awning's scallops, its canvas
    { kind: 1, box: [-9.1, 1.9, -6.8, -8.45, 7.02, -4.6], dir: [-1, 0, 0], ramp: [1, 7.0, 2.05] },
    { kind: 1, box: [5.98, 4.3, -8.2, 6.25, 5.3, -2.6], dir: [1, 0, 0], ramp: [1, 5.3, 4.5] },
    { kind: 2, box: [1.9, 4.8, -8.2, 6.2, 7.3, -2.6], dir: [0, 1, 0], ramp: [0, 1.92, 6.1], arch: true }],
};
