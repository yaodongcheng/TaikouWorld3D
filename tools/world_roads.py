"""Read the ochre road strokes from JapanMap in the resident survey's coordinates."""
import gzip
import hashlib
import json
from pathlib import Path

import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT/'assets/world'


def extract(source):
    if source.shape != (10080, 15840, 3):
        raise ValueError('Expected the full 36 px/cell JapanMap painting')
    # Average exactly the same 4 x 4 blocks as the terrain overview.
    b, g, r = cv.split(cv.resize(source, (3960, 2520), interpolation=cv.INTER_AREA).astype('i2'))
    yellow = (r >= 102) & (r >= g-2) & (g-b > 19) & (g-b > .6*(r-g))
    # Warm fields share the hue, but the painted lines have a red ridge
    # relative to the surrounding greens. Keep faint ink attached to it.
    tint = (r-b).astype('f')
    contrast = tint-cv.GaussianBlur(tint, (0, 0), 5)
    core = yellow & (contrast >= 9)
    stroke = yellow & (contrast >= 2)
    stroke = cv.morphologyEx(stroke.astype('u1'), cv.MORPH_CLOSE,
                             cv.getStructuringElement(cv.MORPH_ELLIPSE, (5, 5)))
    n, labels, stats, _ = cv.connectedComponentsWithStats(stroke, connectivity=8)
    keep = (np.bincount(labels[core], minlength=n) >= 12) & (stats[:, 2:4].max(axis=1) >= 18)
    keep[0] = False
    return keep[labels].astype('u1')


def shipping():
    # MapRoute's sea steps are cardinal. Join shared legs only once, round
    # bends, and measure dash spacing by arclength rather than by grid axis.
    from scipy.ndimage import gaussian_filter1d
    flags = np.frombuffer(gzip.decompress((ASSETS/'fields.gz').read_bytes()),
                          'u1', offset=6*2200*1400).reshape(1400,2200,3)
    links = {}
    for _, _, _, nodes in json.loads((ASSETS/'world.json').read_bytes())['edges']:
        for (x,y),(u,v) in zip(nodes, nodes[1:]):
            if not flags[5*y+2+2*(v-y),5*x+2+2*(u-x),0] & 2:
                continue
            links.setdefault((x,y),set()).add((u,v))
            links.setdefault((u,v),set()).add((x,y))
    junctions = {p for p,near in links.items() if len(near)!=2}
    ink = np.zeros((2520,3960),'u1')
    lanes = 0
    for start in sorted(links,key=lambda p:(p not in junctions,p)):
        while links[start]:
            path = [start]
            while links[path[-1]]:
                p = path[-1]
                q = min(links[p])
                links[p].remove(q)
                links[q].remove(p)
                path.append(q)
                if q in junctions:
                    break
            a = (np.float64(path)+.5)*9-.5
            smoothed = gaussian_filter1d(a,1.3,axis=0,mode='nearest')
            smoothed[[0,-1]] = a[[0,-1]]
            d = np.r_[0,np.cumsum(np.linalg.norm(np.diff(smoothed,axis=0),axis=1))]
            for t in np.arange(0,d[-1],7.5):
                samples = t+np.arange(0,3.9,.45)
                pts = np.stack([np.interp(samples,d,col) for col in smoothed.T],axis=1)
                cv.polylines(ink,[np.rint(pts*16).astype('i4')],False,255,1,cv.LINE_AA,4)
            lanes += 1
    print('Shipping legs', lanes)
    return cv.GaussianBlur(ink,(3,3),.62)


def bake():
    path = ROOT/'input/japanmap_hires.png'
    digest = hashlib.sha256(path.read_bytes()).digest()
    if digest.hex() != json.loads((ASSETS/'surface/manifest.json').read_bytes())['source']:
        raise ValueError('Rebuild terrain from the same JapanMap first')
    roads = extract(cv.imread(str(path)))
    # Normalize the painted widths by blurring a one-pixel centreline.
    # The binary survey remains unchanged for the pathfinder.
    spine = cv.ximgproc.thinning(roads*255)
    ridge = cv.GaussianBlur(spine.astype('f'),(0,0),1.05)
    ink = np.stack([np.minimum(255, ridge*2.55).astype('u1'),shipping()],axis=-1)
    fields = hashlib.sha256((ASSETS/'fields.gz').read_bytes()).digest()
    packed = gzip.compress(digest + fields + roads.tobytes() + ink.tobytes(), compresslevel=6, mtime=0)
    (ASSETS/'main-roads.gz').write_bytes(packed)
    print('Main road samples', int(roads.sum()), 'packed bytes', len(packed))


if __name__ == '__main__':
    bake()
