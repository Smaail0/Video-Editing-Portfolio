"""Exports the desk objects of the showreel for the web page.
blender -b --factory-startup -P tools/export_models.py -- "PATH TO Showreel 2026" OUT_FOLDER"""
import sys,os
A=sys.argv[sys.argv.index('--')+1:];REEL,DEST=map(os.path.abspath,A[:2])
src=open(REEL+'/Scripts/build_worlds.py').read().split("if MODE=='desk':")[0]
__file__=REEL+'/Scripts/build_worlds.py';sys.argv=['x','--','end','/dev/null'];exec(compile(src,__file__,'exec'))
def flat(root,name):
    "Everything under root becomes one object per material, with plain materials, so the page can recolour it."
    bpy.context.view_layer.update();G={};dg=bpy.context.evaluated_depsgraph_get();inv=root.matrix_world.inverted()
    def walk(o):
        yield o
        for c in o.children:
            yield from walk(c)
    out=[]
    for o in [x for x in walk(root) if x.type in('MESH','CURVE','FONT')]:
        ev=o.evaluated_get(dg);me=bpy.data.meshes.new_from_object(ev,depsgraph=dg);mw=inv@o.matrix_world;me.transform(mw)
        if mw.determinant()<0:me.flip_normals()
        G.setdefault(o.data.materials[0].name.split('.')[0] if o.data.materials else 'none',[]).append(me)
    for k,L in G.items():
        bm=bmesh.new()
        for me in L:bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.00005);me=bpy.data.meshes.new(name+'_'+k);bm.to_mesh(me);bm.free()
        m=bpy.data.materials.get('web '+k) or bpy.data.materials.new('web '+k);me.materials.append(m)
        o=bpy.data.objects.new(name+'|'+k,me);o['part']=k;col.objects.link(o)
        for q in me.polygons:q.use_smooth=True
        md=o.modifiers.new('e','EDGE_SPLIT');md.split_angle=rad(32);out.append(o)
    return out
W=[]
root=empty('R1');C,H,sc=cassette(root,'last_screen.mp4')
for o in list(bpy.data.objects):
    if o.name.startswith(('Label title','Side play','Side A')):bpy.data.objects.remove(o)
hubs=[]
for h,n in zip(H,('hubL','hubR')):
    mw=h.matrix_world.copy();h.parent=None;h.matrix_world=mw;bpy.context.view_layer.update();print('WEB',n,[round(x,4) for x in mw.translation]);hubs+=flat(h,n)
W+=flat(C,'tape')+hubs
for l in('play','key'):
    W+=flat(keycap(empty('K'+l),l,BLUE),'cap_'+l)
for l,n in(('S','s'),('IG','ig'),('@','at'),('UP','up'),('<<','rew')):
    k=keycap(empty('K'+n),l,BLUE)
    for c in k.children:
        if c.type=='FONT' and len(l)>1:c.data.size*=.78
    W+=flat(k,'cap_'+n)
W+=flat(cursor3d(empty('CU'),YEL,INK),'cursor')
pn=empty('PEN')
def cyl(n,r0,r1,h,z,m):
    me=bpy.data.meshes.new(n);bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=40,radius1=r0,radius2=r1,depth=h);bm.to_mesh(me);bm.free();o=add(n,me,m,(0,0,z),p=pn);b=o.modifiers.new('b','BEVEL');b.width=.012;b.segments=2
for n,r0,r1,h,z,m in(('Nib',.035,.055,.10,.05,mat('Nib')),('Neck',.075,.10,.16,.18,mat('Neck')),('Barrel',.115,.115,1.25,.88,mat('Barrel')),('Band',.118,.118,.10,1.42,mat('Band')),('End',.10,.09,.06,1.55,mat('Neck'))):cyl(n,r0,r1,h,z,m)
W+=flat(pn,'pen')
def flatsheet(n,w,h,curl):
    o=sheet(n,w,h,mat(n),curl=curl,nx=12);o.name=n+'|paper';return o
W+=[flatsheet('note',.78,.78,.16)]
bpy.ops.object.select_all(action='DESELECT')
for o in W:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=DEST+'/desk.glb',export_format='GLB',use_selection=True,export_apply=True,export_yup=False,export_animations=False,export_extras=True,export_materials='EXPORT',export_texcoords=True,export_normals=True)
print('WEB glb',os.path.getsize(DEST+'/desk.glb')//1024,'KB',sum(len(o.data.polygons) for o in W),'faces',[o.name for o in W])
# the paper: seen from above, 9 x 9 units, mirrored on the page so it never shows a seam
for o in list(col.objects):bpy.data.objects.remove(o)
sheet('Paper',44,34,paper('P'),nx=4);light((-7,5,8),(0,0,0),rad(1.1),0,3.4,(1,.96,.90),'SUN');world((.62,.70,.95),.62)
c=bpy.data.cameras.new('o');c.type='ORTHO';c.ortho_scale=9;a=bpy.data.objects.new('o',c);a.location=(4.5,4.5,20);col.objects.link(a);S.camera=a
S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.use_denoising=False;S.view_settings.view_transform='Standard';S.render.resolution_x=S.render.resolution_y=2048;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.filepath=DEST+'/paper_raw.png'
try:
    pf=bpy.context.preferences.addons['cycles'].preferences;pf.compute_device_type='METAL';pf.get_devices()
    for d in pf.devices:d.use=True
    S.cycles.device='GPU'
except Exception as e:print('cpu',e)
bpy.ops.render.render(write_still=True)
