"""Shared Blender studio for Slide & Match. 1 Blender unit = 10 SVG units of the 100x100 figure box.
SVG (sx,sy) -> world X=(sx-50)/10, Z=(100-sy)/10, towards camera = -Y. Orthographic front camera."""
import bpy, math, os
from mathutils import Vector
COLS=['#ef476f','#ffc43d','#1fc98e','#48b7f8','#9a5cf0','#ff8a4c']; GUARD='#5b6b9e'
SKIN=['#f6d3b3','#e3b08a','#c68863','#94603f','#5f3c28']; HAIR=['#2b1d16','#6b3e1f','#d9a441','#1b1b1b','#a3471f']
def lin(h,a=1):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(a,)
def W(sx,sy,d=0): return Vector(((sx-50)/10,-d/10,(100-sy)/10))
def reset(samples=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True
    s.cycles.max_bounces=6; s.render.film_transparent=True; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value=(.80,.86,1,1); b.inputs[1].default_value=.55
    return s
def area(loc,target,size,power,col):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=col
    o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    bpy.context.collection.objects.link(o); return o
def lights(k=1.0,c=(0,0,5)):
    x,y,z=c
    area((x-7,y-10,z+9),c,7,1050*k,(1,.95,.88)); area((x+10,y-6,z+1),c,8,260*k,(.80,.86,1)); area((x+5,y+9,z+8),c,5,1100*k,(1,.93,.98))
def camera(sx0,sy0,sx1,sy1,ppu):
    """Render exactly the SVG rectangle (sx0,sy0)-(sx1,sy1) at ppu pixels per SVG unit."""
    s=bpy.context.scene; c=bpy.data.cameras.new('c'); c.type='ORTHO'; o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o)
    m=W((sx0+sx1)/2,(sy0+sy1)/2); o.location=(m.x,-60,m.z); o.rotation_euler=(math.pi/2,0,0); c.clip_end=200
    c.ortho_scale=max(sx1-sx0,sy1-sy0)/10; s.render.resolution_x=round((sx1-sx0)*ppu); s.render.resolution_y=round((sy1-sy0)*ppu); s.camera=o; return o
def mat(name,hexc,rough=.7,sheen=.35,sss=.12,bump=.0,scale=28,coat=0,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; b=n['Principled BSDF']; c=lin(hexc)
    b.inputs['Base Color'].default_value=c; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Sheen Tint'].default_value=tuple(min(1,.5+.5*x) for x in c[:3])+(1,)
    b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.5,.25,.15); b.inputs['Subsurface Scale'].default_value=.3
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.15
    if bump:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=3
        u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.03
        tc=n.new('ShaderNodeTexCoord'); L=m.node_tree.links; L.new(tc.outputs['Object'],t.inputs['Vector']); L.new(t.outputs[0],u.inputs['Height']); L.new(u.outputs['Normal'],b.inputs['Normal'])
    return m
def _fin(o,m,sub=0):
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    return o
def ball(c,r,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=c); o=bpy.context.object
    o.scale=(r,r,r) if not hasattr(r,'__len__') else r; o.rotation_euler=rot; return _fin(o,m)
def loft(rings,m,seg=32,sub=2):
    """rings: (sx,sy,halfwidth,halfdepth,depthoffset) in SVG units, top to bottom; capped."""
    v=[];f=[]
    for sx,sy,w,d,o in rings:
        for i in range(seg):
            a=2*math.pi*i/seg; p=W(sx+w*math.cos(a),sy,o+d*math.sin(a)); v.append(p)
    for r in range(len(rings)-1):
        for i in range(seg): a=r*seg+i; b=r*seg+(i+1)%seg; f.append((a,b,b+seg,a+seg))
    f.append(tuple(range(seg))[::-1]); f.append(tuple(range((len(rings)-1)*seg,len(rings)*seg)))
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); return _fin(o,m,sub)
def tube(pts,r,m,cyc=False,res=16):
    """pts world vectors; r one radius or a list (world units)."""
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=8; c.resolution_u=res; c.use_fill_caps=True
    s=c.splines.new('NURBS'); s.points.add(len(pts)-1)
    for i,p in enumerate(pts): s.points[i].co=(*p,1); s.points[i].radius=r[i] if hasattr(r,'__len__') else r
    s.order_u=min(4,len(pts)); s.use_endpoint_u=not cyc; s.use_cyclic_u=cyc
    o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def render(path):
    bpy.context.scene.render.filepath=os.path.abspath(path); bpy.ops.render.render(write_still=True)
