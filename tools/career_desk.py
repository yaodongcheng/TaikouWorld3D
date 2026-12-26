"""Local title stills. Blender 5.x -b -t 6 -P tools/career_desk.py -- <output> 1920 18 4 3 6 2 1 0 or chapter history or turn"""
import sys, random, math, json
from pathlib import Path
from math import pi, cos, sin
import bpy
from mathutils import Vector

out, width, samples, *shots = sys.argv[sys.argv.index('--')+1:]
out = Path(out)
root = Path(__file__).resolve().parents[1]
random.seed(34)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=int(samples)
s.cycles.use_denoising=True
s.cycles.max_bounces=4
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='OPTIX'
prefs.get_devices()
for d in prefs.devices:
    d.use=d.type=='OPTIX'
if any(d.use for d in prefs.devices):
    s.cycles.device='GPU'
s.render.resolution_percentage=100
s.render.resolution_x=int(width)
s.render.resolution_y=int(width)*3//4
s.view_settings.look='AgX - Medium High Contrast'
s.render.image_settings.file_format='JPEG'
s.render.image_settings.quality=96
s.world=bpy.data.worlds.new('Sky')
s.world.color=(.016,.027,.053)
s.render.use_persistent_data=True
def put(obj,pos,mat,parent=None):
    obj.parent=parent
    obj.location=pos
    if mat: obj.data.materials.append(mat)
    return obj
def mat(name,rgb,rough=.52,metal=0,grain=0,relief=.004,stretch=1):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    t=m.node_tree
    p=t.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if grain:
        xyz=t.nodes.new('ShaderNodeTexCoord')
        v=t.nodes.new('ShaderNodeVectorMath')
        v.operation='MULTIPLY'
        v.inputs[1].default_value=(1,stretch,1)
        t.links.new(xyz.outputs['Object'],v.inputs[0])
        noise=t.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=grain
        noise.inputs['Detail'].default_value=5
        noise.inputs['Distortion'].default_value=.45
        t.links.new(v.outputs[0],noise.inputs[0])
        bump=t.nodes.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value=relief
        bump.inputs['Strength'].default_value=.42
        t.links.new(noise.outputs[0],bump.inputs['Height'])
        t.links.new(bump.outputs[0],p.inputs['Normal'])
        ramp=t.nodes.new('ShaderNodeValToRGB')
        for e,i,f in zip(ramp.color_ramp.elements,[.28,.72],[.3,1.15]):
            e.position=i
            e.color=(*(c*f for c in rgb),1)
        t.links.new(noise.outputs[0],ramp.inputs[0])
        t.links.new(ramp.outputs[0],p.inputs[0])
    return m
def group(pos,rot):
    o=bpy.data.objects.new('placement',None)
    s.collection.objects.link(o)
    o.location=pos
    o.rotation_euler.z=rot
    return o
def box(pos,dims,material,bevel=.0,parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o=bpy.context.object
    for v in o.data.vertices:
        for i in range(3):v.co[i]*=dims[i]
    if bevel:
        b=o.modifiers.new('Worn edge','BEVEL')
        b.width=bevel
        b.segments=3
        b.harden_normals=True
    return put(o,pos,material,parent)
def cyl(pos,r,length,material,parent,ratio=1):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=length)
    o=put(bpy.context.object,pos,material,parent)
    o.rotation_euler.y=pi/2
    o.scale.y=ratio
    b=o.modifiers.new('Edge','BEVEL')
    b.width=.028
    b.segments=3
    b.harden_normals=True
    return o
def thread(points,radius,material,parent=None,cyclic=False):
    c=bpy.data.curves.new('Silk','CURVE')
    c.dimensions='3D'
    c.bevel_depth=radius
    c.bevel_resolution=2
    sp=c.splines.new('POLY')
    sp.points.add(len(points)-1)
    for p,pt in zip(sp.points,points):p.co=(*pt,1)
    sp.use_cyclic_u=cyclic
    o=bpy.data.objects.new('cord',c)
    s.collection.objects.link(o)
    return put(o,(0,0,0),material,parent)
def area(loc,color,energy,size,at=(0,0,0),width=None):
    l=bpy.data.lights.new('Light','AREA')
    l.color=color
    l.energy=energy
    l.shape='RECTANGLE'
    l.size=size
    l.size_y=width or size
    obj=bpy.data.objects.new('Key',l)
    s.collection.objects.link(obj)
    obj.location=loc
    obj.rotation_euler=(Vector(at)-obj.location).to_track_quat('-Z','Y').to_euler()

wood=mat('Elm',(.048,.018,.014),.455,0,.19,.119,25)
ink=mat('Lacquer',(.009,.009,.012),.21,0,12)
indigo=mat('Indigo',(.016,.032,.068),.63,0,19,.014)
gold=mat('Brass',(.82,.43,.125),.34,.86,6,.009)
old=mat('Bronze',(.31,.15,.046),.4,.77,5,.021)
red=mat('Silk',(.3,.009,.005),.48,0,14,.011)
bone=mat('Hide',(.59,.49,.33),.67,0,4,.18)
paper=mat('Washi',(.83,.69,.43),.68,0,12,.009)
box((0,0,-1.02),(110,100,2),wood)
# Side binding and foil pressed into the card stock.
atlas=bpy.data.images.load(str(root/'src/web/journey/karuta.png'))
def print_face(i,g,z,w,h):
    m=mat('Print',(1,1,1),.58,0,14,.011)
    t=m.node_tree
    tex=t.nodes.new('ShaderNodeTexImage')
    tex.image=atlas
    p=t.nodes.get('Principled BSDF')
    t.links.new(tex.outputs[0],p.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=1)
    o=put(bpy.context.object,(0,0,z),m,g)
    o.scale=(w,h,1)
    for uv in o.data.uv_layers.active.data:
        uv.uv=((i%4+.009+uv.uv.x*.982)/4,(1-i//4+.006+uv.uv.y*.988)/2)
    return o
def deck(x,y,angle,count,face):
    g=group((x,y,.0),angle)
    w,h=10.95,16.05
    for i in range(count):
        v=(i+.5)*.142
        q=box((random.uniform(-.07,.07),random.uniform(-.058,.058),v),(w,h,.142),random.choice([old,ink,old]) if i!=count-1 else ink,.036,g)
        q.rotation_euler.z=random.uniform(-.017,.017)
    z=count*.142
    box((0,0,z),(w,h,.1),ink,.042,g)
    for j,m in enumerate([gold,ink,paper,ink]):
        a=.27+[0,.081,.155,.425][j]
        box((0,0,z+.05+j*.012),(w-a,h-a,.014),m,.006,g)
    return print_face(face,g,z+.1,w-.54,h-.54)
books=shots and shots[0] in ('chapter','history','turn','desk-plate','warrior-print')
if books:
    side=deck(-15,2,.38,5,0)
    deck(29,-2,-.24,7,7)
else:
    left=deck(-9.05,.85,.527,5,0)
    deck(8.73,1.03,-.295,6,7)
    top=deck(-.03,-1.73,.18,14,4)
# Sheathed sword across the back of the writing desk.
k=group((-3.5,18.6 if books else 15.72,3.68),-.18)
cyl((-12.2,0,0),1.65,23,bone,k,.68)
cyl((17,0,0),1.96,33,ink,k,.71)
for x,r,l,m in [(-1.11,1.93,1.55,ink),(-1.8,1.94,.095,gold),(-.51,1.96,.14,gold),(-.28,2.1,.16,old),(0,3.68,.35,old),(.001,3.56,.422,ink),(.001,3.28,.441,gold),(.001,3.21,.45,ink),(.34,2.12,.19,gold),(.72,2.01,.58,old),(1.1,2.046,.15,gold),(1.35,2.03,.13,old)]:
    cyl((x,0,0),r,l,m,k,.87 if r>3 else .74)
for j in range(27):
    t=j*2*pi/27
    cyl((0,2.44*cos(t),2.83*sin(t)),.164,.51,old,k)
for j in range(11):
    for sign in (-1,1):
        for strand in range(10):
            pts=[]
            for step in range(101):
                t=2*pi*step/100
                x=-2.42-j*1.92+(strand-4.5)*.084+sign*.522*sin(t)
                r=1.753+.069*sign*cos(t)
                pts.append((x,r*.68*cos(t),r*sin(t)))
            thread(pts,.054,indigo,k,True)
for j in range(36):
    x=7+j*.16
    thread([(x,1.49*cos(i*pi/36),2.06*sin(i*pi/36)) for i in range(72)],.097,red,k,True)
# Braided silk cord follows the shoulder of the scabbard.
for x in (-15,26):
    box((x,0,-2.91),(2.6,7.1,1.54),ink,.22,k)
    box((x,0,-3.37),(2.65,7.2,.11),gold,.035,k)
    for sign in (-1,1):
        box((x,sign*2,-1.52),(2.4,1.19,2.52),ink,.33,k)
def braid(points,parent,r=.27):
    for idx in range(4):
        pts=[]
        for j,(x,y,z) in enumerate(points):
            a=j*.46+idx*pi/2
            pts.append((x+r*.56*cos(a),y+r*.56*sin(a),z+r*.56*sin(a)))
        thread(pts,r*.52,red,parent)
for j in range(2):
    thread([(9.57+.49*j+.64*sin(i*pi/36),-.03+.53*j+1.46*sin(i*pi/36),2.33*cos(i*pi/36)) for i in range(72)],.268,red,k,True)
    braid([(9.57+15*t+.49*j,-.03-4.83*t-.63*sin(8.6*t)+.53*j,5.64*max(0,1-1.05*t*t)**2.3-3.28+.15*j) for t in [i/290 for i in range(291)]],k)
# Four groups of raised marks around the square hole in cast bronze cash.
def cash(x,y,z,a):
    p=group((x,y,z),a)
    def ring(r1,r2,h,material,hole=False):
        vs=[];faces=[]
        for j in range(80):
            t=j*pi/40
            r=r1/max(abs(cos(t)),abs(sin(t))) if hole else r1
            for rr,zz in [(r,0),(r2,0),(r2,h),(r,h)]:
                vs.append((rr*cos(t),rr*sin(t),zz))
            for i in range(4):
                n=j*4+i;m=j*4+(i+1)%4
                faces.append((n,(n+4)%320,(m+4)%320,m))
        mesh=bpy.data.meshes.new('cash')
        mesh.from_pydata(vs,[],faces)
        o=bpy.data.objects.new('coin',mesh)
        s.collection.objects.link(o)
        put(o,(0,0,0),material,p)
        b=o.modifiers.new('cast','BEVEL')
        b.width=.015;b.segments=2
    ring(.25,1.205,.119,old,True)
    ring(1.095,1.215,.155,old)
    for j in range(4):
        q=group((0,0,0),j*pi/2)
        q.parent=p
        box((.298,0,.131),(.064,.65,.048),old,.014,q)
        for u in range(3):
            box((.53+.15*u,0,.137),(.047,.48 if u!=1 else .37,.048),old,.014,q)
        for y in [-.12,.084]:
            box((.708,y,.14),(.48,.044,.048),old,.013,q)
for params in [(10.3,-8.9,0,.13),(12,-9.96,.16,.38),(7.98,-10.22,0,.7),(11.8,-10.17,.32,.69),(14,-7.06,0,1.65),(-14.18,-8.95,.044,.53)]:
    if not books or params[0]<-11: cash(*params)
# A silk wrapping with rows of overlapping embroidered seigaiha.
fabric=group((-20.95,-9,0),-.4)
box((0,0,.014),(12,57,.056),indigo,.026,fabric)
silk=mat('Thread',(.26,.25,.23),.47,.22)
for j in range(28):
    for u in range(5):
        for r in [.51,.7,.91]:
            thread([(-4.9+u*2.05+(j%2)+r*cos(t),j*.98-4+r*sin(t),.05) for t in [l*pi/22 for l in range(23)]],.017,silk,fabric)
c=bpy.data.cameras.new('Desk')
s.camera=bpy.data.objects.new('Camera',c)
s.collection.objects.link(s.camera)
def camera(loc,at,mm,f):
    c.lens=mm
    s.camera.location=loc
    s.camera.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    c.dof.use_dof=True
    c.dof.focus_distance=(Vector((0,0,2))-Vector(loc)).length
    c.dof.aperture_fstop=f
    c.dof.aperture_blades=8
camera((6,-36,35.5),(-.6,.53,1),49,.059)
area((-22,3,19),(1,.68,.33),9300,5,width=3)
area((17,20,13),(.35,.65,1),6600,16,width=2)
area((0,-14,29),(.73,.81,1),1120,20)
# The turned sheet follows the bound cover with a flexible, constant-length cross section.
def print_block():
    m=mat('Woodblock on washi',(.72,.6,.38),.9,0,14,.015)
    t=m.node_tree
    def node(kind):
        return t.nodes.new('ShaderNode'+kind)
    def mix(a,b,f,mode='MIX'):
        n=node('MixRGB')
        n.blend_type=mode
        n.inputs[0].default_value=f
        t.links.new(a,n.inputs[1])
        t.links.new(b,n.inputs[2])
        return n.outputs[0]
    image=bpy.data.images.load(str(root/'input/太阁UI参考/2-剧本选择.png'),check_existing=True)
    def sample(x,y):
        tex=node('TexImage')
        tex.image=image
        uv=node('VectorMath')
        uv.operation='ADD'
        uv.inputs[1].default_value=(x/1920,y/1080,0)
        t.links.new(node('TexCoord').outputs['UV'],uv.inputs[0])
        t.links.new(uv.outputs[0],tex.inputs[0])
        return tex.outputs[0]
    color=sample(0,0)
    tone=node('ValToRGB')
    ramp=tone.color_ramp
    ramp.elements.remove(ramp.elements[1])
    ramp.interpolation='LINEAR'
    for x,rgb in [(0,(.032,.026,.018)),(.04,(.085,.072,.051)),(.075,(.19,.155,.101)),
                  (.13,(.32,.225,.112)),(.21,(.45,.33,.17)),(.30,(.46,.35,.2)),(.345,(.22,.25,.227)),
                  (.50,(.27,.32,.31)),(.59,(.48,.49,.392)),(.78,(.74,.59,.365)),(1,(.81,.681,.454))]:
        p=ramp.elements[0] if not x else ramp.elements.new(x)
        p.color=(*rgb,1)
    t.links.new(color,tone.inputs[0])
    pigment=mix(tone.outputs[0],color,.125)
    # A fine key line follows the original contours, including the reins and armour.
    edge=mix(mix(color,sample(1.45,0),1,'DIFFERENCE'),mix(color,sample(0,1.45),1,'DIFFERENCE'),1,'ADD')
    weight=node('ValToRGB')
    weight.color_ramp.elements[0].color=(1,1,1,1)
    weight.color_ramp.elements[1].position=.205
    weight.color_ramp.elements[1].color=(.08,.065,.05,1)
    t.links.new(edge,weight.inputs[0])
    bs=t.nodes.get('Principled BSDF')
    surface=mix(pigment,weight.outputs[0],.89,'MULTIPLY')
    t.links.new(mix(surface,bs.inputs[0].links[0].from_socket,.38,'MULTIPLY'),bs.inputs[0])
    return m

def chronicle():
    book=group((-.6,-.9,.01),.078)
    linen=mat('Linen',(.78,.6,.33),.61,0,13,.02)
    cover=mat('Cover',(.018,.047,.083),.65,0,23,.024)
    foil=mat('Woven crest',(.21,.151,.087),.62,.33,7)
    sumi=mat('Sumi',(.022,.015,.009),.96,0,12,.002)
    font=bpy.data.fonts.load(str(out/'KouzanGyousho.ttf'))
    def glyph(letter,x,y,z,size,parent):
        data=bpy.data.curves.new('type','FONT')
        data.body=letter
        data.font=font
        data.size=size
        # Keep fine strokes and small readings legible under oblique, warm light.
        data.offset=0  # Contour offset produces long spikes at brushstroke cusps.
        data.align_x='CENTER'
        data.align_y='CENTER'
        o=bpy.data.objects.new(letter,data)
        s.collection.objects.link(o)
        put(o,(x,y,z),sumi,parent)
        if size<1.45:
            # A second, very slight ink impression strengthens hairlines without changing outlines.
            echo=o.copy()
            s.collection.objects.link(echo)
            echo.location.x+=.010 if size<.7 else .012
            echo.location.z+=.0005
        return o
    def title(x,y,z,size,pitch,parent):
        # Optical spacing of the four brush forms, on both the slip and the opening.
        for letter,dy,scale in zip(japanese['title'],(0,1.02,2.04,2.98),(1.03,.97,.835,.99),strict=True):
            glyph(letter,x,y-pitch*dy,z,size*scale,parent)
    def column(text,x):
        # Kana follow the preceding brushstroke more closely. Place readings to the right.
        units=[.77 if 'ぁ'<=c<='ゖ' else 1 for c in text]
        pitch=16.42/sum(units)
        edge=[8.21]
        for u in units:
            edge.append(edge[-1]-pitch*u)
        for i,c in enumerate(text):
            size=1.435 if units[i]==1 else 1.285
            glyph(c,x,(edge[i]+edge[i+1])/2,1.012,size,book)
        for word,kana in japanese['ruby'].items():
            if word not in text:continue
            i=text.index(word)
            span=edge[i]-edge[i+len(word)]
            step=min(span/len(kana),.59)
            start=edge[i]-(span-step*(len(kana)-1))/2
            for j,c in enumerate(kana):
                glyph(c,x+.80,start-j*step,1.014,min(.53,step*1.09),book)
    def rim(parent,x,y,z,w,h,r):
        thread([(x+w*a,y+h*b,z) for a,b in ((1,1),(-1,1),(-1,-1),(1,-1))],r,sumi,parent,True)
    plate=print_block()
    box((0,0,.09),(15.4,20,.18),cover,.055,book)
    for i in range(10):
        box((random.uniform(-.037,.037),random.uniform(-.04,.04),.219+i*.077),(15.19,19.79,.077),paper if i%6 else linen,.024,book)
    box((0,0,.97),(15.21,19.88,.05),paper,.02,book)
    rim(book,-.05,0,1.001,6.77,8.96,.034)
    rim(book,-.05,0,1.001,6.62,8.81,.012)
    title(5.47,6.91,1.012,1.78,1.88,book)
    for j,line in enumerate(japanese['lines']):
        column(line,3.53-j*1.568)
    # Right-bound book. Cover and upper signatures open together, the plate lags behind.
    pivot=group((7.64,0,1.067),0)
    pivot.parent=book
    lid=group((-7.64,0,-1.067),0)
    lid.parent=pivot
    for i in range(9):
        box((random.uniform(-.025,.025),random.uniform(-.045,.045),1.13+i*.077),(15.14,19.84,.077),paper,.016,lid)
    box((0,0,1.875),(15.4,20,.18),cover,.064,lid)
    for j in range(20):
        for u in range(7):
            for r in [.52,.72,.929]:
                thread([(-6.52+u*2.02+.95*(j%2)+r*cos(t),j*.94-9.18+r*sin(t),1.966) for t in [l*pi/22 for l in range(23)]],.016,foil,lid)
    for d,z,m in [(.38,2,foil),(.25,2.05,ink),(.14,2.1,foil)]:
        box((-.49,-.7,z),(11.56+d,13.16+d,.05),m,.02,lid)
    bpy.ops.mesh.primitive_plane_add(size=1)
    o=put(bpy.context.object,(-.49,-.7,2.13),plate,lid)
    o.scale=(11.56,13.16,1)
    for uv in o.data.uv_layers.active.data:
        uv.uv=((1017+uv.uv.x*741)/1920,(149+uv.uv.y*841)/1080)
    for d,z,m in [(.27,2.185,ink),(.14,2.225,foil),(0,2.265,paper)]:
        box((-5.28,3.68,z),(2.13+d,9.99+d,.05),m,.018,lid)
    rim(lid,-5.28,3.68,2.295,.918,4.82,.019)
    title(-5.28,6.885,2.296,2.03,2.12,lid)
    for y in [-8.66,-3.8,3.8,8.66]:
        thread([(6.57,y,1.974),(6.65,y,2.04),(7.62,y,2.04),(7.71,y,1.88),(7.71,y,1.114)],.068,linen,lid)
    thread([(6.55,-10,.99),(6.55,-10,1.95),(6.55,-9.91,2.04),(6.55,9.91,2.04),(6.55,10,1.95),(6.55,10,.99)],.067,linen,lid)
    # Shared grid for the reverse-side illustration, border and unprinted margins.
    xs=[0,.82,.89]+[1.03+13.18*i/64 for i in range(65)]+[14.35,14.42,15.22]
    ys=[-9.91,-8.98,-8.91,-7.86,7.86,8.91,8.98,9.91]
    faces=[]
    for i in range(len(xs)-1):
        for j in range(len(ys)-1):
            k=i*len(ys)+j
            faces.append((k,k+1,k+1+len(ys),k+len(ys)))
    mesh=bpy.data.meshes.new('Frontispiece')
    mesh.from_pydata([(x,y,0) for x in xs for y in ys],[],faces)
    leaf=bpy.data.objects.new('Plate leaf',mesh)
    s.collection.objects.link(leaf)
    put(leaf,(7.64,0,1.067),paper,book)
    # An unprinted verso faces the camera early in the turn.
    for printed in (plate,sumi):
        m=printed.copy()
        t=m.node_tree
        blend=t.nodes.new('ShaderNodeMixShader')
        # Use the very same washi shader across the back, including the margins.
        front=t.nodes.new('ShaderNodeBsdfPrincipled')
        grain=t.nodes.new('ShaderNodeTexNoise')
        grain.inputs['Scale'].default_value=12
        grain.inputs['Detail'].default_value=5
        grain.inputs['Distortion'].default_value=.45
        t.links.new(t.nodes.new('ShaderNodeTexCoord').outputs['Object'],grain.inputs[0])
        r=t.nodes.new('ShaderNodeValToRGB')
        for e,i,f in zip(r.color_ramp.elements,[.28,.72],[.3,1.15]):
            e.position=i
            e.color=(.83*f,.69*f,.43*f,1)
        t.links.new(grain.outputs[0],r.inputs[0])
        t.links.new(r.outputs[0],front.inputs[0])
        t.links.new(t.nodes.new('ShaderNodeNewGeometry').outputs['Backfacing'],blend.inputs[0])
        t.links.new(front.outputs[0],blend.inputs[1])
        t.links.new(t.nodes.get('Principled BSDF').outputs[0],blend.inputs[2])
        t.links.new(blend.outputs[0],t.nodes.get('Material Output').inputs[0])
        mesh.materials.append(m)
    uv=mesh.uv_layers.new()
    for p in mesh.polygons:
        i,j=divmod(p.index,len(ys)-1)
        p.use_smooth=True
        if 3<=i<67 and j==3:p.material_index=1
        elif 1<=i<=68 and 1<=j<=5 and (i in (1,68) or j in (1,5)):p.material_index=2
        for idx in p.loop_indices:
            x,y,_=mesh.vertices[mesh.loops[idx].vertex_index].co
            uv.data[idx].uv=((1017+741*(x-1.03)/13.18)/1920,(149+841*(y+7.86)/15.72)/1080)
    def pose(t):
        f=t*t*(3-2*t)
        pivot.rotation_euler.y=pi*f
        x=z=0
        for i,arc in enumerate(xs):
            prev=xs[max(0,i-1)]
            lag=.18+.59*((prev+arc)/30.44)**1.35
            a=pi*f-lag*sin(pi*f)
            x-=(arc-prev)*cos(a)
            z+=(arc-prev)*sin(a)
            for j,y in enumerate(ys):
                mesh.vertices[i*len(ys)+j].co=(x-.017*sin(a),y,z-.017*cos(a))
        mesh.update()
        camera((-1+13*f,-20+4*f,38+3*f+4*sin(pi*f)),(-.7+7.04*f,-1.24+.35*f,1+5.6*sin(pi*f)),52-11*f-9*sin(pi*f),.165)
    return pose

if books:
    s.render.resolution_y=int(width)*7//8
    s.view_settings.exposure=-.24
    area((2,3,29),(.78,.88,1),3800,13)
    if shots==['desk-plate']:
        # Overscan for reprojecting the bare table throughout the dolly.
        camera((5.5,-18,43.5),(2.82,-1.065,6.6),30,.165)
        s.render.image_settings.quality=89
    elif shots==['warrior-print']:
        # One flat print shared by the raised cover and the reverse of the leaf.
        c.type='ORTHO'
        c.ortho_scale=15.72
        c.dof.use_dof=False
        s.camera.location=(0,0,30)
        s.camera.rotation_euler=(0,0,0)
        s.render.resolution_y=round(int(width)*15.72/13.18)
        bpy.ops.mesh.primitive_plane_add(size=1)
        o=put(bpy.context.object,(0,0,1.08),print_block())
        o.scale=(13.18,15.72,1)
        for uv in o.data.uv_layers.active.data:
            uv.uv=((1017+uv.uv.x*741)/1920,(149+uv.uv.y*841)/1080)
        s.render.image_settings.quality=93
    else:
        japanese=json.loads((root/'src/web/career/book-ja.json').read_text('utf8'))
        pose=chronicle()
    if shots[0]=='turn':
        shots=['turn-%02d'%i for i in range(1,22)]
for shot in shots:
    if books:
        if shot not in ('desk-plate','warrior-print'):
            pose(0 if shot=='chapter' else 1 if shot=='history' else int(shot[5:])/22)
        s.render.filepath=str(out/(shot+'.jpg'))
        bpy.ops.render.render(write_still=True)
        continue
    i=int(shot)
    left.hide_render=True
    left=print_face(0 if i!=0 else 4,left.parent,left.location.z,*left.scale[:2])
    top.hide_render=True
    top=print_face(i,top.parent,top.location.z,*top.scale[:2])
    s.render.filepath=str(out/('desk-'+shot+'.jpg'))
    bpy.ops.render.render(write_still=True)


