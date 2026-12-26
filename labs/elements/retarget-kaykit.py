"""Bake KayKit Adventurers Knight (CC0) upper-body tracks onto the dojo rig.
Run from labs/elements with Python, NumPy and SciPy. No runtime IK required for cuts.
"""
import struct,json,hashlib,base64
from pathlib import Path
import sys
knight=Path(sys.argv[1])/'KayKit'/'Knight.glb' if len(sys.argv)>1 else Path('dojo-local/KayKit-Knight.glb')
b=knight.read_bytes()
assert hashlib.sha256(b).hexdigest()=='60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168'
data=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.spatial.transform import Slerp
buf=b[28+struct.unpack_from('<I',b,12)[0]:]
P={c:i for i,n in enumerate(data['nodes']) for c in n.get('children',[])}
nodes=data['nodes']
def acc(idx):
 a=data['accessors'][idx];v=data['bufferViews'][a['bufferView']]
 k={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
 return np.ndarray((a['count'],k),'<f',buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',k*4),4))
def length(name):
 clip=next(c for c in data['animations'] if c['name']==name)
 end=max(data['accessors'][s['input']]['max'][0] for s in clip['samplers'])
 return round(end*60)+1
def read(name,time):
 clip=next(c for c in data['animations'] if c['name']==name)
 frames=len(time)
 d={};cache={}
 for ch in clip['channels']:
  s=clip['samplers'][ch['sampler']]
  x=acc(s['input'])[:,0];y=acc(s['output'])
  t=np.clip(time/60,x.min(),x.max())
  k=ch['target']['path']
  d[ch['target']['node'],k]=Slerp(x,Rotation.from_quat(y))(t).as_quat() if k=='rotation' and len(x)>1 else np.stack([np.interp(t,x,a) for a in y.T],axis=-1)
 def world(i):
  if i in cache:return cache[i]
  n=nodes[i]
  get=lambda k,default: d.get((i,k),n.get(k,default))
  m=np.tile(np.eye(4),(frames,1,1))
  m[:,:3,:3]=Rotation.from_quat(get('rotation',[0,0,0,1])).as_matrix()*np.asarray(get('scale',[1]*3))[...,None,:]
  m[:,:3,3]=get('translation',[0,0,0])
  if i in P:m=world(P[i])@m
  cache[i]=m
  return m
 return {n['name']:world(i) for i,n in enumerate(nodes) if 'name' in n and i in data['skins'][0]['joints']}
base=json.loads(Path('../front/assets.json').read_bytes())
parents=base['parents']
bind=np.linalg.inv(np.frombuffer(base64.b64decode(base['bind']),'<f4').reshape(-1,4,4).transpose(0,2,1))
def pose(c):
 return np.frombuffer(base64.b64decode(c['data']),'<f4').reshape(-1,56,7).copy()
def fk(a):
 w=Rotation.from_quat(a[:,:,3:].reshape(-1,4)).as_matrix().reshape(len(a),56,3,3)
 p=a[:,:,:3].astype(float)
 for i,j in enumerate(parents):
  if j>=0:
   p[:,i]=p[:,j]+(w[:,j]@p[:,i,:,None])[:,:,0]
   w[:,i]=w[:,j]@w[:,i]
 return w,p
idle=pose(json.loads(Path('../emberfall/cast.json').read_bytes())['army']['idle'])[:1]
dual=pose(base['clips']['3667/4000'])[:1]

def unit(v):
 return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-8)

def mv(m,v):
 return (m@v[...,None])[...,0]

def transpose(m):
 return m.swapaxes(-1,-2)

def axes(x,z):
 x,z=unit(x),unit(z)
 return np.stack((x,np.cross(z,x),z),axis=-1)

def limit(v):
 return v/np.maximum(1,np.linalg.norm(v,axis=-1,keepdims=True)/.545)

# The arena owns root motion and combo timing. Match source cuts to its
# anticipation, active and recovery samples, keeping the planted lower body.
moves={'slash1':(2100,20,41),'slash2':(2110,21,42),'slash3':(2120,27,49),
       'strong':(2300,35,61),'quickCut':(4100,15,36)}
cuts={
 'single':[('Slice_Horizontal',15.65),('Slice_Diagonal',24),('Chop',37.5),('Stab',34)],
 'both':[('Slice',25),('Chop',49),('Chop',50),('Stab',42)],
 'dual':[('Slice',38),('Chop',29,0,41),('Chop',54,38),('Stab',46)]}
prefix={'single':'1H','both':'2H','dual':'Dualwield'}

def full_body(src,mirror):
 # Map KayKit's Y-down limb axes into the dojo's X-down joint frames.
 # Each animated bone receives the source rotation with a fixed change of
 # basis. No authored hand goals, elbow solver or donor leg animation.
 n=len(src['hips'])
 a=np.repeat((dual if mirror else idle),n,axis=0)
 a[:,0,:]=[0,0,0,0,0,0,1]
 a[:,1,:3]=0
 w=np.tile(np.eye(3),(n,len(parents),1,1))
 def rot(key):return src[key][:,:3,:3]
 for i,key in [(1,'hips'),(8,'spine'),(9,'chest'),(10,'chest'),(11,'head'),(12,'chest'),(13,'chest')]:
  w[:,i]=rot(key)@bind[i,:3,:3]
 for i,side in enumerate(['.l','.r']):
  for j,key in [(2,'upperleg'),(4,'lowerleg')]:
   r=rot(key+side)
   w[:,i+j]=axes(r[:,:,1],r[:,:,0])
  foot=rot('foot'+side)
  w[:,6+i]=axes(foot[:,:,1]-foot[:,:,2]*1.05,foot[:,:,0])
  for j,key in [(14,'upperarm'),(16,'lowerarm')]:
   r=rot(key+side)
   w[:,j+i]=axes(r[:,:,1],r[:,:,2])
  hand=rot('handslot'+side)
  slot=axes(hand[:,:,0]*(-1 if i else 1),hand[:,:,1])
  local=Rotation.from_quat(a[0,20+i,3:]).as_matrix()
  if i!=mirror:
   # Fixed grip offset for the rigid glove mesh.
   a[:,20+i,:3]-=local@np.array([0,-.026 if i else .042,-.026])
   w[:,18+i]=slot@local.T
  else:
   # The unarmed hand follows the native hand bone.
   w[:,18+i]=axes(rot('hand'+side)[:,:,1],rot('hand'+side)[:,:,2]*(-1 if i else 1))
 for i in range(1,20):
  a[:,i,3:]=Rotation.from_matrix(transpose(w[:,parents[i]])@w[:,i]).as_quat()
 # Match the source support foot to the floor for the longer target shins.
 _,pos=fk(a)
 feet=np.stack([src['foot.'+s][:,:3,3] for s in 'lr'],axis=1)
 a[:,0,:3]=src['hips'][:,:3,3]
 a[:,0,1]=np.max(feet[:,:,1]-.052-pos[:,6:8,1],axis=1)
 return a

def transfer(mode,move,cut,mirror=False):
 ident,mark,end=moves[move]
 name=prefix[mode]+'_Melee_Attack_'+cut[0]
 peak=cut[1]
 start=cut[2] if len(cut)>2 else 0
 finish=cut[3] if len(cut)>3 else 10000
 a=pose(base['clips']['3664/'+str(ident)])[:end+2]
 frames=np.arange(len(a))
 time=np.interp(frames,[0,mark-6,mark,mark+6,end],
                [start,peak-6,peak,peak+6,min(finish,length(name)-1)])
 src=read(name,time)
 if mirror:
  flip=np.diag([-1.,1.,1.,1.])
  src={k:flip@src[k[:-1]+('r' if k.endswith('.l') else 'l') if k.endswith(('.l','.r')) else k]@flip for k in src}
 if mode=='single':
  a=full_body(src,mirror)
  return dict(source=name,fullBody=True,n=len(a),data=base64.b64encode(a.tobytes()).decode())
 def point(k):
  return src[k][:,:3,3]
 w,p=fk(a)
 center=(point('upperarm.l')+point('upperarm.r'))*.5
 side=unit(point('upperarm.l')-point('upperarm.r'))
 body=axes(side,np.cross(side,point('head')-point('spine')))
 weight=np.exp(-((frames-mark)/8)**2)[:,None]
 body=Rotation.from_rotvec(np.c_[.12+.18*weight,np.zeros((len(a),2))]).as_matrix()@body
 for i in range(8,16):
  j=parents[i]
  p[:,i]=p[:,j]+mv(w[:,j],a[:,i,:3])
  if i<14:
   w[:,i]=body@bind[i,:3,:3]
   if i==11:
    w[:,i]=Rotation.from_rotvec(.46*Rotation.from_matrix(body).as_rotvec()).as_matrix()@bind[i,:3,:3]
 origin=(p[:,14]+p[:,15])*.5
 ref=dual if mode=='dual' or mirror else idle
 a[:,20:22]=ref[:,20:22]
 a[:,24:]=ref[:,24:]
 rw,rp=fk(ref)
 grips=[];offsets=[]
 for i,key in enumerate(['l','r']):
  hand=src['handslot.'+key][:,:3,:3]
  # KayKit sockets point along Y, the dojo blade runs along local Z.
  slot=axes(hand[:,:,0]*(1 if not i else -1),hand[:,:,1])
  loc=point('handslot.'+key)-center
  if mode=='both':
   loc=.5*(point('handslot.r')+point('handslot.l'))-center
  loc=loc*[.86,.94,1.04]
  if mode in ('both','dual'):
   loc[:,0:1]*=1-.56*weight
   loc[:,1:2]+=dict(strong=.3,slash1=.25,slash2=.16,slash3=.14,quickCut=.12)[move]*weight
   loc[:,2:3]+=dict(quickCut=-.045,slash1=.03,slash2=.14).get(move,.19)*weight
  grips.append(origin+loc)
  offsets.append(slot)
 if mode=='both':
  offsets[0]=offsets[1]
 # Convert from handle to wrist using the target rig's actual grip.
 for i in range(2):
  socket=21 if mode=='both' else 20+i
  rel=rw[0,socket].T
  w[:,18+i]=offsets[i]@rel@rw[0,18+i]
  # This mesh has rigid gloves, with no separate finger weights. Centre
  # their palms on the wrap instead of using the soldier's finger pivots.
  shift=np.array([0,.041,-.027] if not i else [0,-.026,-.026])
  if socket==20:shift=np.array([0,.042,-.024])
  if i==1 and ref is dual:shift=np.array([0,-.03,-.014])
  offsets[i]=offsets[i]@(rel@(rp[0,18+i]-rp[0,socket])+shift)
  if socket==20+i:
   a[:,socket,:3]-=rw[0,18+i].T@rw[0,socket]@shift
 if mode=='both':
  # Project a single rigid hilt into the reach of both arms.
  g=grips[1]
  for _ in range(6):
   for i in range(2):
    c=p[:,14+i]-offsets[i]
    g=c+limit(g-c)
  grips=[g,g]
 for i,key in enumerate(['l','r']):
  delta=limit(grips[i]+offsets[i]-p[:,14+i])
  direction=unit(delta)
  pole=point('lowerarm.'+key)-point('upperarm.'+key)+[.14*(-1 if i else 1),-.16,-.23]
  bend=unit(pole-direction*np.sum(pole*direction,axis=1,keepdims=True))
  half=delta*.5
  arm=half+bend*np.sqrt(np.maximum(0,a[:,16+i,0:1]**2-np.sum(half**2,axis=1,keepdims=True)))
  forearm=delta-arm
  normal=np.cross(arm,forearm)
  w[:,14+i]=axes(arm,normal)
  w[:,16+i]=axes(forearm,normal)
 for i in range(8,20):
  a[:,i,3:]=Rotation.from_matrix(transpose(w[:,parents[i]])@w[:,i]).as_quat()
 if not np.isfinite(a).all() or len(a)<end+1:raise ValueError(name)
 return dict(source=name,n=len(a),data=base64.b64encode(a.tobytes()).decode())

# Blender Z-up to the dojo's Y-up. Manny and the player have comparable
# proportions. Change bind frames, keeping the animated elbow, pelvis,
# shoulder, knee and glove rotations from the evaluated character.
cat=json.loads(Path('dojo-local/cat-motion.json').read_bytes())
basis=np.array([[1.,0,0],[0,0,1],[0,-1,0]])
rest=basis@np.array(cat['bind'])[:,:3,:3]
def manny(move,name,peak):
 track=np.array(cat[name])
 _,mark,end=moves[move]
 mark=dict(slash2=20,slash3=29).get(move,mark)
 frames=np.arange(end+2)
 times=np.interp(frames,[0,mark-5,mark,mark+5,end],[0,peak-5,peak,peak+5,len(track)-1])
 a=np.repeat(idle,len(frames),axis=0)
 a[:,0,:]=[0,0,0,0,0,0,1]
 a[:,1,:3]=0
 w=np.tile(np.eye(3),(len(frames),len(parents),1,1))
 for i in range(1,20):
  r=basis@track[:,i-1,:3,:3]
  rot=Slerp(np.arange(len(track)),Rotation.from_matrix(r))(times).as_matrix()
  if i>=14:
   w[:,i]=axes(rot[:,:,1],rot[:,:,2]*(-1 if i%2 else 1))
  else:
   w[:,i]=rot@rest[i-1].T@bind[i,:3,:3]
  a[:,i,3:]=Rotation.from_matrix(transpose(w[:,parents[i]])@w[:,i]).as_quat()
 a[:,21,:3]-=Rotation.from_quat(a[0,21,3:]).as_matrix()@np.array([0,-.026,-.026])
 _,pos=fk(a)
 xyz=basis@track[:,:,:3,3].transpose(0,2,1)
 def sample(v):return np.interp(times,np.arange(len(track)),v)
 # The arena integrates forward travel and limits it at contact distance.
 a[:,0,0]=sample(xyz[:,0,0])
 a[:,0,1]=np.maximum(*[sample(xyz[:,1,i-1])-.024-pos[:,i,1] for i in [6,7]])
 return dict(source=name,fullBody=True,n=len(a),data=base64.b64encode(a.tobytes()).decode())

clips={}
for mode,sequence in cuts.items():
 for move,cut in zip(moves,sequence):
  clips['kk_'+mode+'_'+move]=transfer(mode,move,cut)
for move,cut in zip(moves,cuts['single']):
 clips['kk_left_'+move]=transfer('single',move,cut,True)
clips['kk_left_quickCut']=transfer('dual','quickCut',('Chop',54,38))
for move,name,peak in [('slash1','LiteAtk1',21.5),('slash2','LiteATK2',16),('slash3','LiteAtk1',22.5),('strong','ThrustATK1',18)]:
 clips['cat_single_'+move]=manny(move,name,peak)
out=Path('dojo-local/kaykit-motion.json')
out.write_text(json.dumps(dict(sha256=hashlib.sha256(b).hexdigest(),clips=clips),separators=(',',':')),encoding='utf8')
print(out,len(clips),'clips')
