"""Two local Cycles shots for the Kiyosu council, in metres.
Run with Blender in background mode and pass -- width samples output-directory.
Uses pre-exported meshes only. No changes are written to the model library.
"""
import bpy,sys,os,math
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index("--")+3])
out.mkdir(exist_ok=True, parents=True)
argv=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
try: prefs.compute_device_type='OPTIX'
except TypeError: pass
prefs.get_devices()
for d in prefs.devices:
 d.use=d.type=='OPTIX' or (d.type=='CPU' and not any(device.type=='OPTIX' for device in prefs.devices))
 print('DEV',d.name,d.use)
s.cycles.device='GPU' if any(d.use and d.type=='OPTIX' for d in prefs.devices) else 'CPU'
s.cycles.samples=int(argv[1])
s.render.use_persistent_data=True
s.cycles.use_denoising=True
s.cycles.max_bounces=5
s.cycles.transparent_max_bounces=12
s.render.resolution_percentage=100
s.render.resolution_x=int(argv[0])
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Studio')
def area(loc,color,energy,size,at=(0,0,1.48)):
 light=bpy.data.lights.new('Softbox','AREA');light.color=color;light.energy=energy;light.shape='DISK';light.size=size
 obj=bpy.data.objects.new('Softbox',light);s.collection.objects.link(obj);obj.location=loc
 obj.rotation_euler=(Vector(at)-obj.location).to_track_quat('-Z','Y').to_euler()
def camera(loc,at,lens):
 c=bpy.data.cameras.new('Portrait');o=bpy.data.objects.new('Portrait',c);s.collection.objects.link(o);s.camera=o;c.lens=lens
 o.location=loc;o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()

import numpy as np
from math import sin,cos,pi
src=Path(os.environ.get('TAIKOU_AUDIENCE_MODELS',r'D:\BrainMaker\仁王资产解包分析\export\nioh2\characters\label\glb'))
s.render.film_transparent=False
s.render.resolution_y=int(argv[0])*9//16
s.world.color=(.09,.115,.14)
s.view_settings.exposure=.4
s.render.image_settings.file_format='JPEG'
s.render.image_settings.color_mode='RGB'
s.render.image_settings.quality=94
def figure(num,x,y,angle,up=0,tint=(1,1,1),bow=.02,turn=0):
 bpy.ops.import_scene.gltf(filepath=str(src/f'{num}.glb'))
 obs=[o for o in bpy.context.selected_objects if o.type=='MESH']
 if not obs: raise RuntimeError(num)
 h=max(max(v.co.z for v in o.data.vertices) for o in obs)
 scale={1996:1.023,1936:.942,574:.954,1847:1.02}.get(num,1.91/h)
 print('model',num,h,len(obs))
 for o in obs:
  if not len(o.data.materials):o.hide_render=True;continue
  m=o.data.materials[0];nt=m.node_tree
  img=next((n for n in nt.nodes if n.type=='TEX_IMAGE'),None)
  shader=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None)
  if img and shader:
   if img.image.size[0]==1:o.hide_render=True
   if img.image.size[0]>=512:nt.links.new(img.outputs['Alpha'],shader.inputs['Alpha'])
  o.parent=None;o.modifiers.clear();o.rotation_mode='XYZ'
  vs=o.data.vertices
  xyz=np.empty(len(vs)*3,dtype=np.float32);vs.foreach_get('co',xyz);xyz=xyz.reshape(-1,3)
  xyz*=scale
  a,b,c=xyz.T
  # Leave the travelling staff and its metal fittings outside the hall.
  if num==1996 and b.min()>.14:
   o.hide_render=True;continue
  if c.max()<.78 or (c.min()<.7 and c.max()<1.23 and abs(a).max()<.4):o.hide_render=True;continue
  if img and shader and (abs(a).max()>.41 and c.max()>1.41 or c.max()<1.34 and abs(a).max()<.34):
   mix=nt.nodes.new("ShaderNodeMixRGB");mix.blend_type="MULTIPLY";mix.inputs[0].default_value=1
   mix.inputs[2].default_value=(*tint,1)
   nt.links.new(img.outputs[0],mix.inputs[1]);nt.links.new(mix.outputs[0],shader.inputs['Base Color'])
  u=abs(a);side=np.sign(a)
  # Map the sleeve axis by arc length, preserving the wrist cross section.
  if num==1996:
   c[:]-=.79*np.maximum(u-.183,0)
   a[:]=side*np.minimum(u,.22+.15*np.maximum(u-.22,0))
  elif u.max()>.4:
   drape=np.clip((b-.105)/.37,0,1)*np.clip((u-.17)/.06,0,1)
   b[:]-=.335*drape
   h=1.48
   t=np.clip(.797*(u-.178)-.604*(c-h),0,.83)
   off=.604*(u-.178)+.797*(c-h)
   w=np.clip((u-.16)/.11,0,1)*np.clip((1.64-c)/.19,0,1)
   arm=np.interp(t,[0,.284,.554,.72],[.18,.26,.215,.173])
   depth=np.interp(t,[0,.284,.554,.72],[0,.045,-.231,-.345])
   height=np.interp(t,[0,.284,.554,.72],[1.45,1.167,1.105,1.078])
   if num==1936:
    # One forearm bears weight on the kyosoku, the opposite hand rests at the knee.
    def bend(l,r):
     nodes=[0,.29,.51,.68,.79]
     return np.where(side>0,np.interp(t,nodes,r),np.interp(t,nodes,l))
    arm=bend([.18,.336,.33,.297,.263],[.18,.378,.396,.385,.36])
    depth=bend([0,.025,-.157,-.282,-.342],[0,.011,-.211,-.337,-.392])
    height=bend([1.48,1.18,1.065,1.001,.977],[1.48,1.232,1.237,1.173,1.071])
   phi=np.clip((t-.22)/.155,0,1)*1.25
   v=off*np.cos(phi)+b*np.sin(phi)
   a[:]=side*(u*(1-w)+(arm+np.clip(v,-.113,.102))*w)
   b[:]=b*(1-w)+(depth+np.clip(b*np.cos(phi)-off*np.sin(phi),-.122,.128))*w
   c[:]=c*(1-w)+(height+.36*off+.025*np.sin(phi))*w
   a[:]+=side*drape*.019
   b[:]-=.082*drape
   c[:]-=.152*drape
  elif c.min()>1.39 and c.max()>1.79 and num not in (1936,1996,574,1847,1987):
   c[:]-=np.clip(c-1.805,0,.25)*.27
   b[:]=np.maximum(b,-.112)
  # Face into the hall. Rotate only the neck for the response.
  neck=np.clip((c-1.49)*9,0,1)*turn
  a[:],b[:]=a*np.cos(neck)-b*np.sin(neck),a*np.sin(neck)+b*np.cos(neck)
  b[:],c[:]=b*cos(bow)-(c-1.01)*sin(bow),1.01+b*sin(bow)+(c-1.01)*cos(bow)
  f=np.clip((1.008-c)/.2,0,1)
  a[:]*=1+.26*f;b[:]-=.07*f
  c[:]=np.where(c<1.008,.81+.198*np.exp((c-1.008)*7),c)
  if num==1936:
   c[:]-=np.clip((a-.16)*3.6,0,1)*.035
   a[:]+=.028*np.clip((c-1.03)*2,0,1)
  vs.foreach_set('co',xyz.ravel())
  o.location=(x,y,(-.753 if num==1936 else -.796)+up);o.rotation_euler[2]=angle
 # Seiza: local front is -Y. Waist and heels overlap, kneecaps reach forward.
 robe=material(tuple(.045*v+.012 for v in tint))
 tabi=material((.246,.231,.195))
 def drape(name,m,sections,lateral=0,folds=1):
  # Each station is (depth, base, top, half width, lateral offset).
  verts=[];polys=[];N=80
  for j,(b,lo,hi,w,cx) in enumerate(sections):
   for i in range(N):
    t=i*2*pi/N
    dx=cos(t);dz=sin(t);q=j/(len(sections)-1)
    k=1+folds*(.042*sin(13*t+q*3)+.025*sin(19*t+q*1.4)+.014*sin(28*t-q*1.2))
    def p(a):return math.copysign(abs(a)**.68,a)
    xx=lateral*cx+w*p(dx)*k
    zz=max(.001,lo+(hi-lo)*(.5+.5*p(dz)*k))
    yy=b+folds*.005*sin(9*t+q)
    verts.append((xx,yy,zz))
    if j:
     v=j*N+i;r=j*N+(i+1)%N;polys.append((v-N,r-N,r,v))
  polys.extend([tuple(reversed(range(N))),tuple(range(len(verts)-N,len(verts)))])
  mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],polys);mesh.materials.append(m)
  ob=bpy.data.objects.new(name,mesh);s.collection.objects.link(ob);ob.location=(x,y,up);ob.rotation_euler[2]=angle
  for poly in mesh.polygons:poly.use_smooth=True
  mod=ob.modifiers.new('Woven edges','SUBSURF');mod.levels=2;mod.render_levels=2
 if num==1936:
  # Open knees, overlapping cuffs. The lord's weight is on his seat, not his heels.
  robe=material((.057,.076,.095))
  braid=material((.026,.035,.049))
  # The obi covers the transition between the shortened cuirass and the lap.
  def sash(label,m,loops):
   n=72; verts=[]; faces=[]
   for j,(z,width,depth,offset,ruffle) in enumerate(loops):
    for k in range(n):
     phase=2*pi*k/n
     r=1+ruffle*(.055*cos(14*phase)+.032*cos(22*phase+.4))
     verts.append((width*r*cos(phase),offset+depth*r*sin(phase),z+.006*cos(phase*3+j*.1)))
     if j:
      p=n*j+k;q=n*j+(k+1)%n;faces.append((p-n,q-n,q,p))
   mesh=bpy.data.meshes.new(label);mesh.from_pydata(verts,[],faces);mesh.materials.append(m)
   ob=bpy.data.objects.new(label,mesh);s.collection.objects.link(ob)
   ob.location=(x,y,up);ob.rotation_euler[2]=angle
   for poly in mesh.polygons:poly.use_smooth=True
  sash('Hakama pleats',braid,[(.107,.29,.184,-.11,1.25),(.223,.268,.182,-.074,1.2),(.284,.223,.154,-.034,1),(.353,.166,.131,0,.25),(.385,.132,.10,0,.15)])
  sash('Woven obi',material((.114,.038,.022)),[(.273,.219,.168,-.035,0),(.286,.222,.167,-.034,0),(.334,.18,.144,-.015,0),(.343,.156,.114,-.014,0)])
  for z in [.289,.299,.309]:
   w=.22-(z-.286)*.8
   sash('Belt cord',material((.34,.197,.081)),[(z-.004,w,.762*w,-.034,0),(z,w+.005,.762*w+.005,-.034,0),(z+.004,w,.762*w,-.034,0)])
  for side in (-1,1):
   drape('Hakama, hip to open knee',robe,[
    (.182,.036,.131,.054,.073),(.113,.009,.222,.136,.099),
    (.025,.002,.285,.165,.133),(-.062,0,.263,.17,.181),
    (-.132,.004,.254,.157,.235),(-.193,.01,.237,.146,.281),
    (-.246,.027,.218,.116,.315),(-.288,.041,.198,.084,.327),
    (-.325,.076,.165,.031,.33)],side,1.45)
  def fold(name,m,points):
   verts=[];faces=[];n=48
   for j,(cx,cy,cz,wy,wz) in enumerate(points):
    for k in range(n):
     a=k*2*pi/n
     r=1+.038*sin(9*a+.86*j)+.026*sin(15*a-1.18*j)+.023*sin(6*a-.32*j)
     verts.append((cx,cy+wy*cos(a)*r,max(.003,cz+wz*sin(a)*r)))
     if j:
      p=j*n+k;q=j*n+(k+1)%n;faces.append((p-n,q-n,q,p))
   faces += [tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))]
   mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.materials.append(m)
   ob=bpy.data.objects.new(name,mesh);s.collection.objects.link(ob)
   ob.location=(x,y,up);ob.rotation_euler[2]=angle
   for poly in mesh.polygons:poly.use_smooth=True
   mod=ob.modifiers.new('Soft fabric','SUBSURF');mod.render_levels=2
  fold('Rear shin',robe,[(-.33,-.182,.078,.061,.038),(-.26,-.206,.079,.115,.083),(-.09,-.251,.075,.116,.081),(.13,-.254,.071,.121,.083),(.29,-.24,.11,.096,.1),(.358,-.191,.105,.076,.079),(.365,-.161,.097,.021,.017)])
  fold('Crossed shin',robe,[(-.426,-.191,.11,.038,.057),(-.395,-.224,.114,.112,.114),(-.32,-.255,.127,.129,.124),(-.235,-.302,.144,.12,.106),(-.13,-.337,.156,.106,.09),(-.024,-.343,.158,.102,.084),(.052,-.334,.128,.105,.084),(.146,-.313,.119,.083,.069),(.19,-.307,.119,.068,.054)])
  fold('Foot tucked inside',braid,[(.13,-.312,.12,.055,.048),(.193,-.298,.12,.072,.056),(.253,-.285,.134,.061,.05),(.292,-.246,.168,.028,.023)])
  return
 for sign in (-1,1):
  drape('Tabi',tabi,[
   (.326,.007,.026,.012,.057),(.313,.004,.047,.041,.058),(.266,.001,.055,.046,.059),
   (.202,.002,.072,.041,.06),(.136,.005,.102,.042,.062),(.087,.012,.124,.046,.066),
   (.044,.016,.099,.04,.075)],sign,.09)
  drape('Folded calf',robe,[
   (.198,.013,.068,.065,.068),(.176,.006,.087,.092,.073),(.136,.004,.114,.103,.086),
   (.075,.003,.123,.126,.091),(.014,.005,.12,.121,.099),(-.08,.001,.117,.123,.116),
   (-.196,.002,.116,.119,.127),(-.289,.003,.123,.12,.146),(-.37,.004,.123,.119,.154),
   (-.426,.013,.116,.103,.152),(-.443,.027,.077,.084,.154)],sign,.75)
  drape('Thigh to knee',robe,[
   (.165,.108,.177,.063,.056),(.153,.098,.224,.087,.069),(.113,.093,.298,.114,.085),
   (.058,.078,.329,.119,.092),(-.01,.081,.334,.117,.094),(-.09,.082,.308,.122,.103),
   (-.164,.075,.278,.128,.119),(-.256,.076,.253,.129,.129),(-.33,.051,.226,.119,.139),
   (-.38,.027,.207,.125,.143),(-.415,.006,.185,.124,.148),(-.443,.005,.163,.116,.148),
   (-.459,.006,.122,.107,.149),(-.464,.003,.063,.099,.149),(-.465,.004,.016,.092,.149)],sign,1.05)
def material(col,bright=0):
 m=bpy.data.materials.new('surface');m.use_nodes=True
 t=m.node_tree;n=t.nodes.get('Principled BSDF')
 n.inputs['Roughness'].default_value=.68
 if bright:
  n.inputs['Emission Color'].default_value=(*col,1)
  n.inputs['Emission Strength'].default_value=bright
 v=t.nodes.new('ShaderNodeTexNoise');v.inputs['Scale'].default_value=9;v.inputs['Detail'].default_value=5
 r=t.nodes.new('ShaderNodeValToRGB')
 r.color_ramp.elements[0].color=(*(x*.46 for x in col),1);r.color_ramp.elements[1].color=(*col,1)
 t.links.new(v.outputs[0],r.inputs[0]);t.links.new(r.outputs[0],n.inputs[0])
 return m
wood=material((.115,.049,.023));black=material((.025,.016,.012));paper=material((.69,.62,.45))
gold=material((.56,.295,.092));mat=material((.31,.265,.16));lamp=material((1,.53,.18),4)
window=material((.93,.84,.64),2.8);ink=material((.034,.07,.084))
bpy.ops.mesh.primitive_cube_add(size=1);sample=bpy.context.object;sample.hide_render=True
def block(x,y,z,w,d,h,m=wood,angle=0):
 obj=sample.copy();obj.data=sample.data;obj.hide_render=False;s.collection.objects.link(obj)
 if not obj.material_slots:obj.data.materials.append(m)
 obj.material_slots[0].link='OBJECT';obj.material_slots[0].material=m
 obj.location=(x,y,z);obj.scale=(w,d,h);obj.rotation_euler[2]=angle
mat=material((.32,.271,.156));oak=material((.153,.076,.031));slate=material((.07,.094,.12));cloth=material((.017,.03,.042));brass=material((.41,.27,.105))
s.view_settings.exposure=-.12
for i in range(-5,6):
 for j in range(-4,5):
  block(i*.94,j*1.87,-.053,.936,1.86,.102,mat)
 block(i*.94+.46,0,-.001,.042,15,.006,ink)
 
block(0,4,.064,8.42,2.46,.128,black)
for i in range(-4,5):
 block(i*.94,4,.151,.936,2.44,.045,mat);block(i*.94+.452,4,.175,.043,2.42,.005,cloth)
block(0,5.47,1.9,10,.12,4,black)
for i in range(-4,5):
 x=i*.94
 block(x,5.37,1.32,.91,.08,2.29,paper)
 block(x,5.31,.37,.91,.05,.375,wood)
 block(x+.32,5.313,1.02,.06,.016,.095,black)
for i in [-4,-2,2,4]:
 block(i*.96,5.25,1.68,.13,.23,3.45,wood)
for h in [2.25,2.48,3.05]:
 block(0,5.21,h,9,.24,.13,wood)
for i in range(-2,3):
 x=i*1.56
 for j in range(42):block(x,5.04,1.85+.013*j,1.56,.023,.011,oak if j%4 else wood)
 for sign in [-1,1]:
  block(x+.695*sign,5.017,2.13,.125,.04,.61,cloth)
  block(x+.57*sign,4.98,1.79,.025,.08,.24,cloth)
 block(x,5.008,1.79,1.56,.14,.13,oak)
for side in (-1,1):
 x=side*4.22
 for j in range(-5,6):
  if side<0 or j>3:
   block(x,j,1.19,.05,.985,2.35,window if side>0 else paper)
   block(x-.04*side,j-.48,1.19,.1,.09,2.35)
   for k in range(5):block(x-.026*side,j-.4+k*.2,1.23,.04,.018,2.05)
   for k in range(10):block(x-.025*side,j,.2+k*.235,.04,1,.021)
   block(x-.07*side,j,.14,.07,1,.25,wood)
  if j%2==0:block(x-.12*side,j-.5,1.8,.16,.16,3.6,wood)
  if j%2==0:
   for k in range(5):block(x-.12*side,j-.5,2.29-k*.024,.04,.04,.04,brass)
 block(x,0,2.6,.23,12,.67,paper);block(x,0,2.41,.31,12,.19,wood)
 for k in range(8):block(x+side*(.11+k*.22),0,-.06,.215,13,.09,oak)
block(0,0,3.15,12,15,.23,black)
for j in range(-6,7):block(0,j,3,10,.145,.17)
for xx in [-3.31,3.31]:
 block(xx,4,.41,.065,.065,.48,black);block(xx,4,.22,.38,.38,.09,black)
 block(xx,4,.85,.336,.336,.48,lamp)
 for j in [-1,1]:
  for k in [-1,1]:block(xx+j*.17,4+.17*k,.86,.02,.02,.49,black)
  block(xx,4,.85+j*.25,.4,.4,.047,black)
 area((xx,3.8,.86),(1,.56,.26),12,.6,(xx,5.3,1))
# Veranda and garden
block(12,0,.55,.3,44,2.2,paper)
block(12,0,1.65,.95,44,.19,slate)
block(21,0,3,.1,120,23,window)
import random
random.seed(37)
for i in range(65):
 xx=random.uniform(7,11);yy=random.uniform(-6,13);zz=random.uniform(.4,3.5)
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.8,location=(xx,yy,zz))
 o=bpy.context.object;o.scale=(1.2,1.2,.54);o.data.materials.append(material((.085,.14,.045)))
 for v in o.data.vertices:v.co*=random.uniform(.6,1.47)
# Local reference cast. Camera positions are measured from the seated shoulder.
# Raised dais with a low lacquered elbow rest and inlaid feet.
block(0,3.83,.19,.92,.75,.035,cloth)
for yy in (3.754,3.98):
 block(.409,yy,.226,.243,.067,.043,black)
 block(.409,yy,.412,.055,.045,.367,black)
 for h in (.265,.553):block(.409,yy,h,.062,.049,.016,brass)
block(.405,3.86,.567,.116,.401,.046,black)
block(.405,3.86,.590,.107,.394,.013,brass)
block(.405,3.86,.609,.11,.4,.035,cloth)
figure(1936,0,3.86,-.05,.207,(1,1,1),-.039,-.06)
figure(1996,-.618,-.66,pi+.14,0,(1,1,1),.045,0)
for side,i,num in [(-1,0,574),(-1,1,1791),(1,0,1847),(1,1,1987),(1,2,1891)]:
 y=1.98-i*1.24
 tint=[(.8,.83,.86),(.33,.45,.58),(.45,.48,.5)][i]
 figure(num,side*(1.16+i*.15),y,-side*(1.81+i*.16),0,tint,[.065,.08,.14][i],-side*(.16+i*.075))
area((4.68,2,2.36),(.77,.9,1),320,3.9,(0,1,1))
area((1.7,2.12,2.37),(1,.85,.68),185,1.65,(0,3.86,1))
area((-2,4.65,2.3),(1,.75,.46),85,1.25,(0,3.86,1.1))
area((-3.7,1.35,2.65),(.62,.76,1),65,3.1,(0,.9,1.1))
area((.4,-2,2.9),(.84,.84,1),52,3,(0,.9,1.1))
bpy.ops.object.light_add(type='SUN',location=(9,1,4))
day=bpy.context.object;day.rotation_euler=Vector((-1,.52,-.37)).to_track_quat('-Z','Y').to_euler();day.data.energy=3.9;day.data.angle=.11
def shot(name,loc,at,lens,aperture):
 camera(loc,at,lens)
 depth=s.camera.data.dof
 depth.use_dof=True
 depth.focus_distance=(Vector((0,3.8,1.09))-Vector(loc)).length
 depth.aperture_fstop=aperture
 s.render.filepath=str(out/('audience-'+name+'.jpg'))
 bpy.ops.render.render(write_still=True)
shot('hall',(-.113,-1.69,.822),(-.275,3.86,.848),32,3.35)
shot('lord',(-.369,-1.76,.813),(-.202,3.86,.82),51,5.0)

