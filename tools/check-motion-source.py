"""Read-only cross-check of the locked conversion against an authorized local export."""
from pathlib import Path
from collections import Counter
import csv,hashlib,json,struct,sys

if len(sys.argv)!=2:
    raise SystemExit('usage: python -B tools/check-motion-source.py EXPORT_DIRECTORY')
root=Path(sys.argv[1]).resolve(strict=True)
project=Path(__file__).resolve().parents[1]
lock=json.loads((project/'resources.lock.json').read_bytes())
catalog=next(r for r in lock['resources'] if r['id']=='animation/dojo/catalog')
raw=(project/'labs/elements/dojo-local/arsenal/catalog.json').read_bytes()
if hashlib.sha256(raw).hexdigest()!=catalog['sha256']:
    raise ValueError('Unpinned motion catalog')
groups=json.loads(raw)['groups']
with (root/'motion_lab/clips.csv').open(encoding='utf-8-sig',newline='') as f:
    source=list(csv.DictReader(f))
# The timeline's TMG slot precedes the animation bank in the original archive.
def pack(row):
    number=int(row['tmg'])+1
    if row['file'].split('/')[0]!='a01_'+str(number):
        raise ValueError('TMG to animation package mismatch '+row['id'])
    return number
counts=Counter((r['group'],pack(r),int(r['id']),int(r['frames']),float(r['fps'])) for r in source)
local=Counter((group,pack,key,n,60) for group,rows in groups.items() for key,n,pack,*_ in rows)
if len(groups)!=20 or len(source)!=2524 or counts!=local:
    raise ValueError(('Group, ID, package or timing mismatch',list((counts-local).keys())[:4],list((local-counts).keys())[:4]))
# An independent table from the transfer baseline. Check identities as well as lengths.
slots=[*range(22,54),*range(55,63),*range(68,107),*range(110,219),*range(222,231),425]
rows=sorted((r for r in source if r['group']=='kama'),key=lambda r:int(r['id']))
base=(root/'animations').resolve(strict=True)
body,weapon=hashlib.sha256(),hashlib.sha256()
for row,slot in zip(rows,slots,strict=True):
    for h,name in [(body,row['file']),(weapon,f'a01_1400/a01_1400_anim{slot:02d}.g2a')]:
        path=(base/name).resolve(strict=True)
        if not path.is_relative_to(base):raise ValueError('Unexpected motion path')
        h.update(struct.pack('<I',int(row['id'])))
        h.update(path.read_bytes())
if (body.hexdigest()!='d9597118591408ee0c1b6fda6fc6a76a11dfde4958218202a0727d73bd585e23' or
    weapon.hexdigest()!='06e8169a19ca75bbe1aaaeee4718d975a8a9f67f095a8e651ee9771544106796'):
    raise ValueError('P3673 / P1400 source bytes or slot order changed')
print(len(groups),'groups,',len(source),'records,',len(rows),'paired sources OK')
