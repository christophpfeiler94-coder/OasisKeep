import * as THREE from 'three';

// Fitted after the teahouse has been turned and scaled to its four-tile
// plot. The old canvas runs diagonally from the lintel to the shade pole.
// Trim just the sheet, retaining the uprights, roof boards and crossbar.
export function trimAwning(g){
  const pos=g.attributes.position, indices=g.index.array;
  const kept=[];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3;
    const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
    const z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
    if(x>-.87&&x<1.064&&z>.154&&z<.746-.09*x&&y+.255*z>1.985&&y+.255*z<2.091)continue;
    kept.push(a,b,c);
  }
  g.setIndex(kept);
  return (indices.length-kept.length)/3;
}

export function awningGeometry(level=0){
  // Thirteen panels, each cut from the same two-colour repeat. One scale
  // along the cloth from the anchor to the curved hem, no mirrored seams.
  const columns=[10,6,2][level]*13, rows=[12,6,2][level], turn=[5,3,1][level];
  const positions=[], texels=[], faces=[], freedom=[];
  for(let i=0;i<=rows+turn+2;i++){
    const t=Math.min(1,i/rows);
    const bend=Math.max(0,Math.min(1,(i-rows)/turn));
    const drop=Math.max(0,(i-rows-turn)/2);
    for(let j=0;j<=columns;j++){
      const u=j/columns, x=-1.047+2.159*u;
      const seam=Math.sin(13*Math.PI*u)**2;
      const angle=Math.PI*.5*bend;
      const loose=Math.sin(t*Math.PI*.72);
      const pleat=.016*seam+.006*Math.sin(u*118+t*4);
      const scallop=.056+.047*seam;
      const y=2.077-(.145-.018*x)*t-.024*Math.sin(t*Math.PI)+loose*pleat-
        .04*(1-Math.cos(angle))-drop*scallop;
      const z=.037+(.792-.089*x)*t+.04*Math.sin(angle)+drop*(.006+.011*seam);
      positions.push(x,y,z);
      texels.push(u*6.5,.815*t+.06*bend+.125*drop);
      freedom.push(Math.min(1,.73*t+.27*drop));
      if(i&&j){
        const d=positions.length/3-1,c=d-1,b=d-columns-1,a=b-1;
        faces.push(a,c,b,b,c,d);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(texels,2));
  geo.setAttribute('_freedom',new THREE.Float32BufferAttribute(freedom,1));
  geo.setIndex(faces);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}
