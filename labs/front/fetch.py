from pathlib import Path
import urllib.request,concurrent.futures
from PIL import Image
root=Path('sources')
root.mkdir(exist_ok=True)
def download(item):
    name,layer=item
    path=root/f'{name}_{layer}_1k.jpg'
    if path.exists():return
    url=f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{name}/'+path.name
    try:
        data=urllib.request.urlopen(url,timeout=25).read()
        import io
        Image.open(io.BytesIO(data)).verify()
        path.write_bytes(data)
        print(path,len(data),flush=True)
    except Exception as e: print(url,e,flush=True)
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    list(pool.map(download,[(i,j) for i in ('brown_mud_03','weathered_planks','bark_brown_01','rock_wall_03','forest_ground_04','stone_floor') for j in ('diff','nor_gl','arm','disp')]))
