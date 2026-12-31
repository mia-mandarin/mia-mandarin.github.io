import bpy, math, sys
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:]
W=float(a[0]); mode=a[1]; out=a[2]; px=int(a[3]); samples=int(a[4])
EL=math.radians(30); C,Sn=math.cos(EL),math.sin(EL)
ROWS=7; P=0.62/C; RAIL=0.07; STILE=0.26 if W>6 else 0.14; PULL=(3.45 if W>6 else 3.0)/Sn
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def mat(name): 
    m=bpy.data.materials.new(name); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links
def wood(name,seed,axis='x',dark=1.0):
    m,n,l=mat(name); b=n['Principled BSDF']
    tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); 
    mp.inputs['Location'].default_value=(seed*3.7,seed*1.9,seed*2.3)
    mp.inputs['Scale'].default_value=(0.10,1.5,1.5) if axis=='x' else (1.5,1.5,0.10)
    l.new(tc.outputs['Object'],mp.inputs[0])
    big=n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value=1.5; big.inputs['Detail'].default_value=5; big.inputs['Distortion'].default_value=0.5
    l.new(mp.outputs[0],big.inputs['Vector'])
    # growth rings: a sine of the low-frequency noise
    mul=n.new('ShaderNodeMath'); mul.operation='MULTIPLY'; mul.inputs[1].default_value=48; l.new(big.outputs[0],mul.inputs[0])
    sin=n.new('ShaderNodeMath'); sin.operation='SINE'; l.new(mul.outputs[0],sin.inputs[0])
    mp2=n.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value=(0.42,46,46) if axis=='x' else (46,46,0.42); mp2.inputs['Location'].default_value=(seed,seed,seed)
    l.new(tc.outputs['Object'],mp2.inputs[0])
    fine=n.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value=2.2; fine.inputs['Detail'].default_value=6; fine.inputs['Roughness'].default_value=.65; l.new(mp2.outputs[0],fine.inputs['Vector'])
    ad=n.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=0.10; ad.inputs[2].default_value=0; l.new(sin.outputs[0],ad.inputs[0])
    s1=n.new('ShaderNodeMath'); s1.operation='ADD'; l.new(ad.outputs[0],s1.inputs[0]); l.new(fine.outputs[0],s1.inputs[1])
    s2=n.new('ShaderNodeMath'); s2.operation='MULTIPLY_ADD'; s2.inputs[1].default_value=.55; l.new(big.outputs[0],s2.inputs[0]); 
    s3=n.new('ShaderNodeMath'); s3.operation='MULTIPLY'; s3.inputs[1].default_value=.62; l.new(s1.outputs[0],s3.inputs[0]); l.new(s3.outputs[0],s2.inputs[2])
    r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    cols=[(.30,(.014,.0058,.0034)),(.48,(.046,.018,.0088)),(.60,(.092,.037,.017)),(.78,(.158,.068,.031))]
    e[0].position,e[0].color=cols[0][0],(*[c*dark for c in cols[0][1]],1); e[1].position,e[1].color=cols[3][0],(*[c*dark for c in cols[3][1]],1)
    for p,c in cols[1:3]: x=e.new(p); x.color=(*[k*dark for k in c],1)
    l.new(s2.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.42; b.inputs['Coat Weight'].default_value=.35; b.inputs['Coat Roughness'].default_value=.22
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.01; l.new(fine.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    return m
def simple(name,col,rough,metal=0,noise=0):
    m,n,l=mat(name); b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if noise:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=noise; t.inputs['Detail'].default_value=8
        r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.62
        r.color_ramp.elements[0].color=(*[c*.42 for c in col],1); r.color_ramp.elements[1].color=(*col,1)
        tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs['Vector']); l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
        bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.15; bp.inputs['Distance'].default_value=.004; l.new(t.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    return m
brass=simple('brass',(.62,.41,.17),.34,1,9); paper=simple('paper',(.95,.86,.67),.9); felt=simple('felt',(.030,.062,.052),1,0,260); black=simple('black',(.004,.003,.002),1)
def box(x0,x1,y0,y1,z0,z1,m,bev=.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); o=bpy.context.object
    o.scale=(x1-x0,y1-y0,z1-z0); bpy.ops.object.transform_apply(location=False,scale=True); o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; b.limit_method='NONE'
        for p in o.data.polygons: p.use_smooth=True
        w=o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def holder(zc,y):
    w,h=(2.9,.415) if W>6 else (2.62,.415)
    box(-w/2+.03,w/2-.03,y-.012,y,zc-h/2+.03,zc+h/2-.03,paper,0)
    t=.05
    for x0,x1,z0,z1 in((-w/2,w/2,h/2-t,h/2),(-w/2,w/2,-h/2,-h/2+t),(-w/2,-w/2+t,-h/2,h/2),(w/2-t,w/2,-h/2,h/2)): box(x0,x1,y-.05,y,zc+z0,zc+z1,brass,.014)
    for s in(-1,1):
        box(min(s*w/2,s*(w/2+.17)),max(s*w/2,s*(w/2+.17)),y-.025,y,zc-.11,zc+.11,brass,.011)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.034,location=(s*(w/2+.09),y-.026,zc)); o=bpy.context.object; o.scale.y=.5; o.data.materials.append(brass); bpy.ops.object.shade_smooth()
def knob(x,y,zc):
    import bmesh
    prof=[(0,0),(.1,0),(.1,.018),(.05,.03),(.042,.09),(.06,.115),(.092,.135),(.103,.165),(.092,.2),(.06,.222),(0,.228)]
    me=bpy.data.meshes.new('k'); o=bpy.data.objects.new('k',me); sc.collection.objects.link(o); bm=bmesh.new()
    vs=[bm.verts.new((r,0,-d)) for r,d in prof]; es=[bm.edges.new((vs[i],vs[i+1])) for i in range(len(vs)-1)]
    bmesh.ops.spin(bm,geom=vs+es,cent=(0,0,0),axis=(0,0,1),angle=2*math.pi,steps=48); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    o.rotation_euler=(-math.pi/2,0,0); o.location=(x,y,zc); me.materials.append(brass); s=o.modifiers.new('s','SUBSURF'); s.render_levels=2
def front(zc,y,seed):
    h=P-RAIL-.03; x=W/2-STILE-.012
    box(-x,x,y-.09,y+.05,zc-h/2,zc+h/2,wood('w%d'%seed,seed),.03)
    holder(zc,y-.09)
    if W>6:
        for s in(-1,1): knob(s*W*.325,y-.09,zc)
top=ROWS*P
fw=wood('frame',31,'x',.8); fv=wood('framev',37,'z',.8)
n=ROWS if mode=='closed' else 1
z0=0; zt=n*P
for s in(-1,1): box(min(s*W/2,s*(W/2-STILE)),max(s*W/2,s*(W/2-STILE)),0,1.2,z0-(.3 if mode=='closed' else 14),zt+.02,fv,.014)
for i in range(n+1): box(-W/2+STILE,W/2-STILE,.012,1.2,i*P-RAIL/2,i*P+RAIL/2,fw,.01)
if mode=='closed':
    box(-W/2-.14,W/2+.14,-.2,1.2,zt+.12,zt+.24,wood('t',41,'x',1),.035); box(-W/2-.05,W/2+.05,-.09,1.2,zt+.02,zt+.12,fw,.03)
    box(-W/2-.06,W/2+.06,-.12,1.2,-.42,-.02,fw,.03)
    box(-W/2,W/2,1.0,1.25,0,zt,black,0)
    for i in range(n): front((i+.5)*P,0,i+3)
else:
    zc=P/2; h=P-RAIL-.03; x=W/2-STILE-.012
    box(-W/2,W/2,1.6,1.7,-.1,P,black,0)
    side=wood('side',51,'x',1.5)
    # sides run front to back: give them their own grain direction
    for s in(-1,1): 
        o=box(min(s*x,s*(x-.11)),max(s*x,s*(x-.11)),-PULL,1.5,zc-h/2,zc+h/2-.05,wood('sd%d'%s,51+s,'z',1.55),.014)
    box(-x,x,-PULL,1.5,zc-h/2,zc-h/2+.03,felt,0)
    front(zc,-PULL,5)
    box(-W/2,W/2,0,1.2,P+RAIL/2,P+3,fw,0)
# camera
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
cam.type='ORTHO'; cam.clip_end=200
def sy(y,z): return z*C+y*Sn   # screen height of a point
if mode=='closed': hi=sy(1.2,zt+.26)-.0; hi=sy(-.2,zt+.24)+.26; lo=sy(-.12,-.42); vw=W+.28
else: hi=sy(.012,P-RAIL/2); lo=sy(-PULL-.09,zc-h/2)-.02; vw=W
vh=hi-lo; mid=(hi+lo)/2
co.rotation_euler=(math.pi/2-EL,0,0); co.location=Vector((0,-C*40,Sn*40))+Vector((0,Sn*mid,C*mid)); cam.ortho_scale=max(vw,vh)
sc.render.resolution_x=px; sc.render.resolution_y=round(px*vh/vw); cam.sensor_fit='HORIZONTAL'; cam.ortho_scale=vw
def area(loc,tgt,size,sy_,power,col):
    L=bpy.data.lights.new('l','AREA'); L.shape='RECTANGLE'; L.size=size; L.size_y=sy_; L.energy=power; L.color=col; o=bpy.data.objects.new('l',L); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
m=(hi+lo)/2; y0=-2 if mode!='closed' else 0
area((-7,-9,11),(0,y0,2),6,5,1500,(1,.93,.83)); area((8,-12,5),(0,y0,2),5,8,420,(.86,.93,1)); area((0,-14,1),(0,y0,2),14,1.2,260,(1,.97,.92))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.80,.84,.82,1); w.node_tree.nodes['Background'].inputs[1].default_value=.28
sc.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=True
sc.cycles.device='GPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=True
sc.render.film_transparent=True; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.35
sc.render.image_settings.file_format='PNG'; sc.render.filepath=out
print('CUT top',hi-zt*C,'interior',hi-sy(-PULL-.09,P/2+(P-RAIL-.03)/2));print('GEOM',vw,vh,'rowpx',[(hi-sy(0,(i+.5)*P))*px/vw for i in range(n)])
bpy.ops.render.render(write_still=True)
