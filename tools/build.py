"""Record the existing procedural town as a portable command stream."""
from pathlib import Path
import argparse, hashlib, tempfile
import sys,os,io,struct,gzip,base64,json,math
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[1]
os.chdir(root)
parser=argparse.ArgumentParser(description="Build a preview or an unpublished candidate.")
modes=parser.add_mutually_exclusive_group()
modes.add_argument('--candidate',action='store_true')
modes.add_argument('--check',action='store_true')
modes.add_argument('--world',action='store_true',help='Standalone development terrain viewer only')
modes.add_argument('--owari',action='store_true',help='Open the local world build at the Owari campaign')
modes.add_argument('--world-visit',action='store_true',help='Local settlement and street UI review only')
modes.add_argument('--kiyosu-demo',action='store_true',help='Local interactive cloth order, map and street')
modes.add_argument('--life',action='store_true',help='Sunrise chapter, local assets only')
modes.add_argument('--career',action='store_true',help='Local controller and Kiyosu career review')
modes.add_argument('--sortie',action='store_true',help='Local Kiyosu battle and campaign review')
modes.add_argument('--journey',action='store_true',help='Local start-to-play interaction review')
modes.add_argument('--sho-town',type=Path,metavar='GLB',help='Build only the local Shokuho walking study')
modes.add_argument('--world-split',action='store_true',help='Local HTTP development viewer with separate terrain pages')
parser.add_argument('--kiyosu',action='store_true',help='Use the locked Astra bridge market with --life')
args=parser.parse_args()
if args.kiyosu and not args.life:
 parser.error('--kiyosu requires --life')
if args.life:
 from life_preview import build_life
 build_life(root,args.kiyosu)
 sys.exit(0)
if args.sortie:
 from sortie_preview import build_sortie
 build_sortie(root)
 sys.exit(0)
if args.career:
 from visit_preview import build_visit
 build_visit(root, market=True, journey=True, career=True)
 sys.exit(0)
if args.world_visit or args.kiyosu_demo or args.journey:
 from visit_preview import build_visit
 build_visit(root, market=args.kiyosu_demo or args.journey, journey=args.journey)
 sys.exit(0)
if args.sho_town:
 from sho_town_preview import build_study
 build_study(root,args.sho_town)
 sys.exit(0)
if args.world or args.world_split or args.owari:
 from world_preview import build_world
 build_world(root,split=args.world_split,owari=args.owari)
 sys.exit(0)
scene=root/'src/scene'
web=root/'src/web'
materials=root/'assets/materials'
sys.path.insert(0,str(scene))
import architecture as ar
names='granite lime cedar earth pond leaves slate paving grass cloth mist paint basalt front shadeRock cut loam'.split()
# These finishes use the existing atlas and add surface response in the shader.
surfaces=names+['bronze','board','fieldstone','rice','spray','bark','forestfloor']
groups=[]
tones={}
def start(section,name,cx=0,cy=0,angle=0):
 global group
 group=[section[:2],name,cx,cy,angle,[]]
 groups.append(group)
def record(typ,m,t,*nums,lids=2):
 col=(t,t,t) if not isinstance(t,tuple) else t
 tone=tuple(min(255,round(c*96))for c in col)
 key=tones.setdefault(tone,len(tones))
 group[-1].append((typ,surfaces.index(m),key,*(int(round(i*1000))for i in nums)))
def box(x,y,z,w,d,h,m='cedar',t=1):record(0,m,t,x,y,z,w,d,h)
def beam(a,b,r,m='cedar',t=1,k=4,r2=None):record(1,m,t,*a,*b,r,k,r if r2 is None else r2)
def oval(x,y,z,w,d,h,m,t=1,n=8,q=5,rough=0):
 record(2,m,t,x,y,z,w,d,h,n,q,rough)
 if rough:
  for _ in range(n*q*2):ar.R(-rough,rough)
def poly(pts,m,t=1):record(3,m,t,len(pts),*sum(map(list,pts),[]))
def loft(a,b,m,t=1,lid=True,base=True):record(4,m,t,len(a),*sum(map(list,list(a)+list(b)),[]),lids=int(lid)+int(base))
def finish():ar.parts.append([0,0,np.empty((0,3))])
for k in ['start','box','beam','oval','poly','loft','finish']:setattr(ar,k,globals()[k])
def b64(v):return base64.b64encode(v).decode()
def pigment_key(group, colors):
 # An edit invalidates only the affected assembly. Index changes and unrelated
 # insertions elsewhere in the model cannot assign its colours to another mesh.
 text=repr((group[:-1],[(r[0],r[1],colors[r[2]],r[3:]) for r in group[-1]]))
 return hashlib.sha256(text.encode('utf-8')).hexdigest()[:24]

pigments=json.loads((root/'assets/town/pigments.json').read_text('utf-8-sig'))
def apply_pigments(number):
 sheet=pigments.get(str(number),{})
 if not sheet:return
 original=list(tones)
 lookup={}
 for key,inks in sheet.items():
  slots={}
  for name,bucket,r,g,b in inks:
   mat=surfaces.index(name)
   if mat in (4,10,15,16,17,20,21) or (bucket and mat!=11):raise ValueError('Unexpected pigment target')
   if any(type(x)!=int or not -28<=x<=31 for x in (r,g,b)):raise ValueError('Invalid pigment')
   if (mat,bucket) in slots:raise ValueError('Duplicate pigment')
   slots[mat,bucket]=(r,g,b)
  lookup[key]=slots
 matched=set()
 for group in groups:
  if group[1].startswith('finished:'):continue
  signature=pigment_key(group,original)
  colors=lookup.get(signature)
  if not colors:continue
  matched.add(signature)
  # One diffuse reflectance for all faces, lighting conditions and cameras.
  # Undo the tone exponent used by the tile shader when packing the multiplier.
  for j,entry in enumerate(group[-1]):
   kind,mat,key,*nums=entry
   base=original[key]
   bucket=sum((c>>5)<<(8*k) for k,c in enumerate(base)) if mat==11 else 0
   shift=colors.get((mat,bucket))
   if shift is None:continue
   response=1. if mat>=11 else 1./.46
   corrected=tuple(min(255,round(c*((1+v*.01)**response))) for c,v in zip(base,shift))
   group[-1][j]=(kind,mat,tones.setdefault(corrected,len(tones)),*nums)
 if set(sheet)!=matched:
  print(f'Pigments {number:03}: {len(sheet)-len(matched)} changed assemblies use authored colours',flush=True)

def capture(number):
 groups.clear(); tones.clear(); ar.parts.clear()
 if number==0:
  source=(scene/'town.py').read_text(encoding='utf-8-sig')
  exec(compile(source,'town.py','exec'),{})
  cameras=None
 else:
  import places
  cameras=places.generate(number)
  from environs import extend
  extend(number,list(groups))
 groups[:]=[g for g in groups if g[-1]]
 apply_pigments(number)
 data=bytearray()
 def put(x):
  v=x*2 if x>=0 else -2*x-1
  while v>=128:data.append(v&127|128);v>>=7
  data.append(v)
 put(len(tones))
 for t in tones:data.extend(t)
 n=0
 for kind in range(5):
  by={}
  for i,g in enumerate(groups):
   for r in g[-1]:
    if r[0]==kind:by.setdefault(len(r),[]).append((i,*r[1:]))
  for width,rows in by.items():
   n+=len(rows);put(kind);put(width);put(len(rows))
   if kind==4:
    # Millimetre deltas within a loft. The first ring walks its perimeter,
    # then each vertex on the second ring refers to its opposite number.
    half=(width-4)//2
    if width!=4+2*half or half%3 or half<9:raise ValueError('Invalid loft')
    for i,row in enumerate(rows):
     coords=list(row)
     for j in range(7,width):
      coords[j]-=row[j-(half if j>=4+half else 3)]
     rows[i]=coords
   for col in zip(*rows):
    old=0
    for x in col:put(x-old);old=x
 put(-1)
 zipdata=gzip.compress(data,compresslevel=9,mtime=0)
 objects=[]
 for section,name,x,y,a,_ in groups:
  z,sz=0,1
  if section=='07':i=int(name[-1]);z=2.806 if i>1 else 3.052 if i==0 else 2.906;sz=[.901,.959,.843,.821,.817,.814,.822][i]
  objects.append([round(x,4),round(y,4),round(math.cos(a),6),round(math.sin(a),6),z,sz])
 if n<1000 or not objects:raise ValueError(f'Missing geometry for {number}')
 print(f'Scene {number:02}  {n:6} commands  {len(zipdata):7} B',flush=True)
 return dict(loftDeltas=True,model=b64(zipdata),objects=objects,count=n,cameras=cameras)

def library():
 items=[capture(number) for number in range(39)]
 from places import titles
 refs=root/'assets/town'
 catalog=json.loads((refs/'catalog.json').read_text('utf8'))
 grades=json.loads((refs/'material-grades.json').read_text('utf-8-sig'))
 if len(grades)!=156 or any(len(row)!=len(names)*3 or any(type(v)!=int or not -40<=v<=50 for v in row) for row in grades):
  raise ValueError('Invalid RGB grades')
 if len(titles)!=39 or len(catalog)!=156:raise ValueError('Incomplete TOWN catalog')
 for number,info in enumerate(catalog):
  i=number%39
  if (info['id'],info['view'],info['edition'])!=(number,i,number//39):raise ValueError('Invalid TOWN mapping')
  data=(refs/f'{number:03}.webp').read_bytes()
  if hashlib.sha256(data).hexdigest()!=info['webp']:raise ValueError(f'Reference {number} checksum failed')
  item=items[i]
  item.setdefault('tints',[]).append(grades[number])
  item['title']=titles[i]
  item.setdefault('refs',[]).append(b64(data))
  item.setdefault('colors',[]).append(info['rgb'])
 if len({a['model'] for a in items})!=39:raise ValueError('Duplicate meshes')
 return json.dumps(items,ensure_ascii=False,separators=(',',':'))

atlas=Imageatlas=Image.new('RGB',(256*4,256*5))
for i,name in enumerate(names):
 if name in ('pond','basalt','front','shadeRock','cut','loam'):continue
 im=Image.open(materials/(name+'.png')).resize((256,256),Image.Resampling.LANCZOS)
 atlas.paste(im,(i%4*256,i//4*256))
buf=io.BytesIO()
atlas.save(buf,format='WEBP',quality=79,method=6)
tex=buf.getvalue()
print('atlas',len(tex))
p=web/'view.html'
def render_page():
 page=p.read_text('utf-8-sig').replace('__ATLAS__',b64(tex))
 page=page.replace('__STYLE__',(web/'atlas.css').read_text('utf8')).replace('__GALLERY__',(web/'atlas.js').read_text('utf8')).replace('__TOWNS__',library())
 for tag,key,shape,quality in [('SKY','cloud',(2048,384),86),('PAVE','cut',(256,748),81),('LOAM','loam',(1536,64),80)]:
  buf=io.BytesIO()
  Image.open(materials/(key+'.png')).resize(shape,Image.Resampling.LANCZOS).save(buf,format='WEBP',quality=quality,method=6)
  page=page.replace('__'+tag+'__',b64(buf.getvalue()))
  print(tag,len(buf.getvalue()))
 engine = root/'node_modules/@astra/engine'
 meta = json.loads((engine/'package.json').read_text('utf-8'))
 lock = json.loads(Path('package-lock.json').read_text('utf-8'))['packages']['node_modules/@astra/engine']
 if meta['version'] != lock['version']: raise ValueError('Run npm ci --offline --ignore-scripts')
 imports = {meta['name'] + key[1:]: 'data:text/javascript;base64,' + b64((engine/file).read_bytes()) for key,file in meta['exports'].items() if key in ('./core','./webgl','./fx')}
 effect = json.loads((web/'fireflies.json').read_text('utf8'))
 page = page.replace('__IMPORTS__',json.dumps({'imports':imports})).replace('__FIREFLIES__',json.dumps(effect).replace('<',r'\u003c'))
 print(meta['name'],meta['version'])
 length=len(page.encode())
 page=page.replace('__SIZE__',str(length).zfill(8))
 payload=page.encode('utf8')
 if len(payload)!=length or '__TOWNS__' in page or '__IMPORTS__' in page:
  raise ValueError('Invalid standalone page')
 return payload

def deliver(payload):
 folder=root/('candidate' if args.candidate or args.check else 'dist')
 if folder.is_symlink() or folder.is_junction() or folder.resolve().parent!=root:
  raise ValueError('Unexpected output path')
 target=folder/'index.html'
 if target.is_symlink() or (target.exists() and not target.is_file()):
  raise ValueError('Unexpected link')
 if folder.name=='candidate' and folder.exists():
  extras=[p.name for p in folder.iterdir() if p.name!='index.html']
  if extras:
   raise ValueError(f'Unexpected files in candidate. Review without auto-deleting: {extras}')
 if args.check:
  if not target.is_file() or target.read_bytes()!=payload:
   raise ValueError('Missing or stale candidate. Run npm run candidate.')
 else:
  folder.mkdir(exist_ok=True)
  # Replace only the known artifact after the full build succeeded.
  with tempfile.NamedTemporaryFile(dir=folder,delete=False) as f:
   tmp=Path(f.name)
   try:
    f.write(payload)
   except BaseException:
    f.close()
    tmp.unlink(missing_ok=True)
    raise
  try:
   tmp.replace(target)
  finally:
   tmp.unlink(missing_ok=True)
 print('Verified' if args.check else 'Built',target.relative_to(root),len(payload),'bytes',hashlib.sha256(payload).hexdigest())

if __name__=="__main__":
 deliver(render_page())
