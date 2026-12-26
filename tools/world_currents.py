"""Solve an illustrative, coast-constrained stream function for the game map."""
import gzip
import hashlib
import json
from pathlib import Path
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[1]/'assets/world'
cv.setNumThreads(4)


def marine_mask():
    path = ROOT/'surface/far.gz'
    blob = path.read_bytes()
    manifest = json.loads((ROOT/'surface/manifest.json').read_bytes())
    digest = hashlib.sha256(blob).digest()
    if digest.hex() != manifest['files']['far']:
        raise ValueError('Stale ocean mask')
    pack = np.frombuffer(gzip.decompress(blob),'u1').reshape(2,2520,3960,3)
    wet = np.cumsum(pack[1,:,:,2],axis=1,dtype='u1') == 255
    return wet, digest


def currents(wet):
    # A stream function constant along each island prevents normal flow.
    # Boundary forcing is in map units. It is not an oceanographic forecast.
    shape = (1980,1260)
    sea = cv.resize(wet.astype('f'),shape,interpolation=cv.INTER_AREA)>.55
    y,x = np.mgrid[:shape[1],:shape[0]].astype('f')/4.5
    forcing = y+.27*x+8*np.sin(.046*x+.024*y)+5*np.cos(.087*y-.064*x)
    n, islands = cv.connectedComponents((~sea).astype('u1'))
    levels = np.bincount(islands.ravel(),weights=forcing.ravel())/np.maximum(1,np.bincount(islands.ravel()))
    values = np.where(sea,forcing,levels[islands]).astype('f')
    fixed = (~sea).astype('u1')
    fixed[[0,-1],:] = 1
    fixed[:,[0,-1]] = 1
    # Relax from coarse to fine to converge large currents first.
    psi = None
    for step in (32,16,8,4,2,1):
        b = np.ascontiguousarray(values[::step,::step])
        mask = np.ascontiguousarray(fixed[::step,::step])
        mask[-1,:] = mask[:,-1] = 1
        psi = b.copy() if psi is None else cv.resize(psi,b.shape[::-1])
        cv.copyTo(b,mask,psi)
        for _ in range(180 if step>=4 else 80):
            psi = cv.blur(psi,(3,3))
            cv.copyTo(b,mask,psi)
    dy,dx = np.gradient(psi)
    speed = np.hypot(dx,dy)
    multiplier = 121/(.17+speed)
    vel = np.stack([dy,-dx],axis=2)*multiplier[:,:,None]
    vel[~sea] = 0
    depth = cv.distanceTransform(wet.astype('u1'),cv.DIST_L2,5)
    bank = cv.distanceTransform((~wet).astype('u1'),cv.DIST_L2,5)
    distance = cv.resize(depth-bank,shape,interpolation=cv.INTER_AREA)
    flow = np.empty((*sea.shape,3),'u1')
    flow[:,:,:2] = np.rint(128+vel)
    flow[:,:,2] = np.round(np.clip(96+distance*5,0,255))
    assert np.all(flow[~sea,:2]==128) and np.mean(speed[sea]>.02)>.8
    print('Wet cells',int(sea.sum()),'islands',n-1,'median speed',np.median(speed[sea]))
    return flow


if __name__=='__main__':
    wet,digest=marine_mask()
    flow=currents(wet)
    (ROOT/'current.gz').write_bytes(gzip.compress(digest+flow.tobytes(),compresslevel=6,mtime=0))
