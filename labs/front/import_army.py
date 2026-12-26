from pathlib import Path
import sys,json
old,duel=map(Path,sys.argv[1:])
def read(f):return (old/f).read_text(encoding='utf8')
def section(s,a,b):return s[s.index(a):s.index(b)]
# Keep only one copy of the common meshes and texture atlas.
data=json.loads(read("assets.json"))
data["army"]=data.pop("clips")
data["clips"]=json.loads((duel/'assets.json').read_bytes())['clips']
Path("assets.json").write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
