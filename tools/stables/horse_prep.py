"""Cut the mount's head, neck and chest free of the rider; write coats and a silhouette for the banner."""
import bpy,bmesh,math,os,numpy as np,cv2
OUT='/home/claude/oasiskeep/tools/stables'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/work/st/horse_plain.glb')
o=max((x for x in bpy.data.objects if x.type=='MESH'),key=lambda x:len(x.data.polygons))
for x in list(bpy.data.objects):
    if x is not o: bpy.data.objects.remove(x)
bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.transform_apply()
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=16;s.render.resolution_x=s.render.resolution_y=1200;s.render.film_transparent=True;s.render.image_settings.color_mode='RGBA'
c=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(c);s.camera=c;c.data.type='ORTHO';c.data.ortho_scale=2.1
c.location=(5,0,.85);c.rotation_euler=(math.pi/2,0,math.pi/2);s.render.filepath='/tmp/sil.png';bpy.ops.render.render(write_still=True)
m=cv2.imread('/tmp/sil.png',-1)[...,3];k=1.5
P=np.int32([(np.array(p)*k) for p in [(0,0),(800,0),(800,200),(610,331),(560,322),(500,322),(440,335),(390,338),(350,325),(322,296),(318,270),(330,100),(0,100)]])
top=np.zeros_like(m);cv2.fillPoly(top,[np.int32([(np.array(p)*k) for p in [(322,296),(350,325),(390,338),(440,335),(500,322),(560,320),(600,300),(600,40),(330,40)]])],255);m[top>0]=0
n,l,st,_=cv2.connectedComponentsWithStats((m>128).astype(np.uint8));b=1+np.argmax(st[1:,4]);m[l!=b]=0
# drop the hanging rein loop: open thin strokes
cv2.imwrite(OUT+'/horse-silhouette.png',m)
bm=bmesh.new();bm.from_mesh(o.data)
bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,-.222,0),plane_no=(0,1,0),clear_outer=True)
bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,.60),plane_no=(0,0,-1),clear_outer=True)
bm.to_mesh(o.data);bm.free()
d=o.modifiers.new('d','DECIMATE');d.ratio=2300/len(o.data.polygons);bpy.ops.object.modifier_apply(modifier='d')
o.name=o.data.name='horsehead';print('horse tris',len(o.data.polygons))
img=[n.image for n in o.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE'][0]
w,h=img.size;px=np.array(img.pixels[:],np.float32).reshape(h,w,4)[::-1,:,:3];px=cv2.resize(px,(1024,1024),interpolation=cv2.INTER_AREA)
mx,mn=px.max(2),px.min(2);sat=(mx-mn)/(mx+1e-4);lum=px@[.3,.6,.1]
coat=np.clip((.42-sat)/.1,0,1)*np.clip((lum-.22)/.12,0,1)*(px[...,0]>=px[...,2]);coat=cv2.GaussianBlur(coat.astype(np.float32),(0,0),1.2)[...,None]
for n,t,g in (('grey',(1.12,1.08,1.02),1),('bay',(.62,.33,.17),.95),('chestnut',(.85,.45,.2),.95),('black',(.26,.22,.2),1.1),('cream',(1.25,1.08,.8),.9)):
    q=lum[...,None]**g*1.05*np.array(t) if n!='grey' else px*np.array(t)
    im=px*(1-coat)+q*coat;cv2.imwrite(f'{OUT}/textures/coat_{n}.png',(np.clip(im,0,1)*255).astype(np.uint8)[...,::-1])
o.data.materials.clear();bpy.ops.wm.save_as_mainfile(filepath='/home/claude/work/st/horsehead.blend')
