import bpy,math,sys
out,px=sys.argv[-2],int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def ring(r0,r1,z,h,m):
    import bmesh
    me=bpy.data.meshes.new('r'); o=bpy.data.objects.new('r',me); sc.collection.objects.link(o); bm=bmesh.new()
    pr=[(r0,z),(r1,z),(r1,z+h),(r0,z+h)]; v=[bm.verts.new((r,0,a)) for r,a in pr]; e=[bm.edges.new((v[i],v[(i+1)%4])) for i in range(4)]
    bmesh.ops.spin(bm,geom=v+e,cent=(0,0,0),axis=(0,0,1),angle=2*math.pi,steps=256); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); me.materials.append(m)
    b=o.modifiers.new('b','BEVEL'); b.width=.004; b.segments=3
    return o
m=bpy.data.materials.new('d'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.23; b.inputs['Anisotropic'].default_value=.93
t=n.new('ShaderNodeTangent'); t.direction_type='RADIAL'; t.axis='Z'; l.new(t.outputs[0],b.inputs['Tangent']); b.inputs['Anisotropic Rotation'].default_value=.25
tc=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'],sp.inputs[0])
at=n.new('ShaderNodeMath'); at.operation='ARCTAN2'; l.new(sp.outputs[1],at.inputs[0]); l.new(sp.outputs[0],at.inputs[1])
mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY_ADD'; mu.inputs[1].default_value=2/math.pi; mu.inputs[2].default_value=4; l.new(at.outputs[0],mu.inputs[0])
ln=n.new('ShaderNodeVectorMath'); ln.operation='LENGTH'; l.new(tc.outputs['Object'],ln.inputs[0])
ad=n.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.55; l.new(ln.outputs['Value'],ad.inputs[0]); l.new(mu.outputs[0],ad.inputs[2])
fr=n.new('ShaderNodeMath'); fr.operation='FRACT'; l.new(ad.outputs[0],fr.inputs[0])
h=n.new('ShaderNodeCombineColor'); h.mode='HSV'; h.inputs[1].default_value=.30; h.inputs[2].default_value=.92; l.new(fr.outputs[0],h.inputs[0]); l.new(h.outputs[0],b.inputs['Base Color'])
g=bpy.data.materials.new('g'); g.use_nodes=True; q=g.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value=(.62,.67,.65,1); q.inputs['Roughness'].default_value=.15; q.inputs['Alpha'].default_value=.55
s=bpy.data.materials.new('s'); s.use_nodes=True; q=s.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value=(.8,.82,.81,1); q.inputs['Metallic'].default_value=1; q.inputs['Roughness'].default_value=.3
ring(.40,1.17,0,.02,m); ring(1.17,1.2,0,.02,g); ring(.15,.37,0,.02,g); ring(.37,.40,0,.022,s)
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.type='PERSP'; cam.lens=85; co.location=(0,0,5.72); 
from mathutils import Vector
def area(loc,sx,sy,p,c=(1,1,1)):
    L=bpy.data.lights.new('l','AREA'); L.shape='RECTANGLE'; L.size=sx; L.size_y=sy; L.energy=p; L.color=c; o=bpy.data.objects.new('l',L); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
area((-3,4,4),1.2,1.2,160,(1,.97,.92)); area((4,-2,3.5),1,1,70,(.9,.95,1)); area((1,5,2),3,.6,50)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.8,.78,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
sc.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=True
sc.cycles.device='GPU'; sc.cycles.samples=200; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=px; sc.view_settings.view_transform='AgX'; sc.render.filepath=out
bpy.ops.render.render(write_still=True)
cam.lens
