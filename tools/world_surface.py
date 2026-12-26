"""Bake terrain attributes in JapanMap pixel coordinates, independent of travel grid."""
from pathlib import Path
import gzip
import hashlib
import json
import numpy as np
import cv2 as cv

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT/'assets/world'
W, H, TILE = 15840, 10080, 1440
BAND = 480
cv.setNumThreads(6)

# Traced along visible blue channels, in the 15840 x 10080 painting.
# Interpolate over obscuring road symbols and the narrow band of pale sand.
# Each line runs downstream. They are visual guides, not measured courses.
CHANNELS = [
    (10,[(8620,6380),(8650,6460),(8600,6515),(8576,6540),(8560,6600),(8570,6660),(8605,6730),(8602,6785)]),
    (13,[(8720,6425),(8697,6463),(8671,6480),(8635,6519),(8615,6575),(8601,6630),(8573,6695),(8568,6728),(8589,6779)]),
    (12,[(8824,6440),(8787,6495),(8742,6556),(8740,6600),(8755,6638),(8745,6674),(8725,6692),(8711,6730),(8708,6785)]),
    (9,[(8745,6674),(8800,6665),(8845,6680),(8900,6657)]),
    (10,[(11037,6178),(11142,6212),(11260,6268),(11408,6370),(11453,6434),(11512,6470),(11558,6585),(11615,6715),(11592,6825),(11534,6909),(11510,6960)]),
    (10,[(11310,6370),(11342,6443),(11392,6500),(11480,6613),(11540,6744),(11605,6775)]),
    (10,[(11310,6540),(11360,6585),(11412,6785),(11488,6855),(11534,6909)]),
    (9,[(11542,6283),(11576,6390),(11573,6465),(11610,6544),(11615,6640),(11655,6785),(11630,6830)]),
    (15,[(11630,6830),(11649,6883),(11603,6995)]),
    (14,[(11675,6445),(11660,6506),(11662,6583),(11708,6710),(11753,6804),(11837,6850)]),
    (10,[(11868,6172),(11810,6315),(11790,6427),(11797,6580),(11809,6701),(11837,6785),(11900,6850)]),
    (10,[(12002,6194),(11906,6335),(11850,6505),(11825,6714),(11855,6790)]),
    (15,[(12100,6853),(12218,6894),(12285,6960),(12334,7000),(12387,7100),(12428,7155)]),
    (12,[(7860,6590),(7828,6640),(7732,6674),(7660,6666),(7540,6720),(7450,6750),(7330,6812)]),
]


def blur(a, sigma):
    # A coarse Gaussian for large physical radii, preserving center registration.
    step = max(1, int(sigma/3))
    if step == 1:
        return cv.GaussianBlur(a, (0, 0), sigma)
    h, w = a.shape[:2]
    small = cv.resize(a, (w//step, h//step), interpolation=cv.INTER_AREA)
    return cv.resize(cv.GaussianBlur(small, (0, 0), sigma/step), (w,h), interpolation=cv.INTER_LINEAR)


def ellipse(r):
    return cv.getStructuringElement(cv.MORPH_ELLIPSE, (r*2+1, r*2+1))


def channel_mask():
    # Smooth centerlines through the control points. Taper the headwaters
    # and vary width downstream instead of stamping a constant-width stroke.
    from scipy.interpolate import CubicSpline
    result = np.zeros((H,W),'u1')
    for width,points in CHANNELS:
        p = np.float64(points)
        length = np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
        t = np.linspace(0,length[-1],int(length[-1])+1)
        curve = CubicSpline(length,p,bc_type='natural')(t)
        radius = width*(.14+.29*np.sqrt(t/length[-1]))*(1+.12*np.sin(t*.049))
        for xy,r in zip(np.rint(curve).astype('i4'),np.rint(radius).astype(int)):
            cv.circle(result,tuple(xy),max(1,r),1,-1)
    return result


def survey(source):
    # Identify open sea by connectivity. Shore sand is paler than both water
    # and forest. A blue shadow around the summit of Fuji is not a lake.
    marine = np.zeros((H,W), 'u1')
    fresh = np.zeros_like(marine)
    track = np.zeros_like(marine)
    for y in range(0,H,BAND):
        band = slice(y,y+BAND)
        b,g,r = cv.split(source[band].astype('i2'))
        marine[band] = (b>g+6)&(b>r+11)&(b>=85)
        fresh[band] = (b>g-12)&(g>r+8)&(b>r+1)&(b>=73)
        track[band] = (r>g-3)&(g>b+19)&(r>102)&(g>b+(r-g)*.6)
    cv.ellipse(fresh, (10471,7010), (181,171), 0,0,360,0,-1)
    sea = cv.morphologyEx(marine,cv.MORPH_OPEN,ellipse(2))
    cv.floodFill(sea,None,(0,0),2)
    sea = (sea==2).astype('u1')
    fresh[cv.dilate(sea,ellipse(3))>0] = 0
    fresh = cv.morphologyEx(fresh,cv.MORPH_OPEN,ellipse(1))
    # Close only narrow interruptions along the existing river, including
    # places where the painted yellow road obscures a blue tributary.
    repaired = fresh.copy()
    near = cv.dilate(track,ellipse(6))
    for angle in range(0,180,15):
        dx,dy = np.rint(12*np.array([np.cos(np.deg2rad(angle)),np.sin(np.deg2rad(angle))])).astype(int)
        line = cv.line(np.zeros((25,25),'u1'),(12-dx,12-dy),(12+dx,12+dy),1)
        repaired |= cv.morphologyEx(fresh,cv.MORPH_CLOSE,line) & near
    courses = channel_mask()
    repaired |= courses
    repaired = cv.morphologyEx(repaired,cv.MORPH_CLOSE,ellipse(3))
    _, lab, stats, _ = cv.connectedComponentsWithStats(repaired, connectivity=8)
    types = np.zeros(len(stats),'u1')
    for i,(x,y,w,h,area) in enumerate(stats):
        if i == 0 or area < 125 or max(w,h) < 22:
            continue
        types[i] = 85  # river
        if area > 1200:
            core = (lab[y:y+h,x:x+w] == i).astype('u1')
            if cv.distanceTransform(core,cv.DIST_L2,5).max() >= 18:
                types[i] = 170  # lakes and wide wetland basins
    water = types[lab]
    # Connected floodplains can contain both narrow streams and wide lakes.
    # Reconstruct broad basins from their cores, separately from river arms.
    wide = cv.morphologyEx((water==170).astype('u1'),cv.MORPH_OPEN,ellipse(16))
    water[(water==170)&(cv.dilate(wide,ellipse(5))==0)] = 85
    water[(courses>0)&(water==0)] = 85
    # Assign the tidal lip of each mouth to the ocean. The buffer only
    # includes pixels belonging to a channel, never sand or dry islands.
    sea |= courses & cv.dilate(sea,ellipse(4))
    water[sea>0] = 255
    # Remove isolated low-chroma specks without enlarging real islands.
    print('Water samples',np.bincount(water.ravel())[::85],flush=True)
    return water, track, courses


def macro(water):
    # Reuse raw reference relief only. Never burn travel paths or site pads
    # into the surface. Fill reference voids by normalized convolution.
    fields = gzip.decompress((FOLDER/'fields.gz').read_bytes())
    a,b = np.frombuffer(fields,'>u2',count=2200*1400*2).reshape(2,1400,2200)
    base = (a.astype('f')*.56+b*.44)/65535
    weights = (base>.075).astype('f')
    smooth = blur(base*weights,4)/np.maximum(.0001,blur(weights,4))
    base = np.where(weights,.54*base+.46*smooth,smooth)
    relief = cv.resize(np.maximum(base-.072,0), (W//4,H//4), interpolation=cv.INTER_CUBIC)
    # Register the summit with the light center of the snow cap, not its shadow.
    y,x = np.ogrid[:H//4,:W//4]
    summit = np.hypot(x-10448/4,y-6939/4)
    cone = .74*np.maximum(0,1-summit/54)**1.35
    relief += (cone-relief)*np.clip((56-summit)/27,0,1)
    # Water surface is at sea level around the coast. Inland rivers follow
    # the broad slope, while lakes have individually level basins.
    sea = cv.resize((water==255).astype('u1'),(W//4,H//4),interpolation=cv.INTER_AREA)
    distance = cv.distanceTransform(1-sea,cv.DIST_L2,5)
    relief *= np.clip(blur(distance,2)/19,0,1)
    floodplain = cv.resize((water==85).astype('u1'),(W//4,H//4),interpolation=cv.INTER_AREA)
    grade = blur(relief,13)*.34
    influence = np.exp(-cv.distanceTransform(1-floodplain,cv.DIST_L2,5)/11)
    relief += (np.minimum(grade,relief)-relief)*influence
    lakes = cv.resize((water==170).astype('u1'),(W//4,H//4),interpolation=cv.INTER_AREA)
    n,lab,stats,_ = cv.connectedComponentsWithStats(lakes)
    for i in range(1,n):
        x,y,w,h,_ = stats[i]
        part = np.s_[max(0,y-26):y+h+26,max(0,x-26):x+w+26]
        basin = lab[part]==i
        level = min(.095,float(np.percentile(grade[part][basin],20)))
        dist = cv.distanceTransform((~basin).astype('u1'),cv.DIST_L2,5)
        relief[part] += (level-relief[part])*np.exp(-np.maximum(dist-2,0)/5)
    # Fit a soft valley through the observed channels. A common estuary
    # grade brings the coastal plains down to the actual waterline.
    corridor = np.ones_like(sea)
    for _,points in CHANNELS:
        cv.polylines(corridor,[np.int32(points)//4],False,0,4)
    offset = cv.distanceTransform(corridor,cv.DIST_L2,5)
    target = np.minimum(.038,blur(distance,4)*.00031)
    relief += (np.minimum(relief,target)-relief)*np.exp(-np.square(offset/9))
    return blur(relief,2.3)


def attributes(rgb, water, track, broad, courses, offshore):
    # Estimate the original ground material under linear map symbols from
    # like neighbors. Use raw color elsewhere to preserve the painted relief.
    ocean = (water==255)
    fresh = (water==85)|(water==170)
    material = rgb.astype('f')
    r,g,b = cv.split(material)
    warm = r-g
    ridge = warm-blur(warm,16)
    line = (track>0)&(ridge>4)&(g-b>24)
    line = cv.morphologyEx(line.astype('u1'),cv.MORPH_OPEN,ellipse(2))
    influence = blur(cv.dilate(line,ellipse(6)).astype('f'),2)
    weights = (1-influence)*(water==0)
    fill = blur(material*weights[:,:,None],15)/np.maximum(.001,blur(weights,15))[:,:,None]
    road = influence*np.clip(blur(weights,15)*4,0,1)*(water==0)
    material += (fill-material)*road[:,:,None]
    # Preserve original offshore colors, suppress light shipping arcs and
    # repeated tile marks with water-only smoothing away from the breakers.
    wet = ocean.astype('f')
    coast = cv.distanceTransform((~ocean).astype('u1'),cv.DIST_L2,5)
    depth = cv.distanceTransform(ocean.astype('u1'),cv.DIST_L2,5)
    smooth = blur(material*wet[:,:,None],24)/np.maximum(.001,blur(wet,24))[:,:,None]
    shipping = np.clip((r-smooth[:,:,0]-1)*.24,0,1)
    fade = np.clip(depth/22,0,1)
    material += (smooth-material)*(fade*(.36+.64*shipping))[:,:,None]
    material += (offshore-material)*np.clip((depth-90)/215,0,1)[:,:,None]*.93
    # Soft river banks at gaps in the original paint. Keep the original
    # lake and river colors where they already agree with the water survey.
    stream = np.maximum(courses, fresh & (track>0)).astype('f')
    alpha = np.clip(blur(stream,4.5)*1.12,0,1)*(~ocean)*np.clip((g-b+18)/45,.04,.87)
    tint = np.clip(blur(g,16)-155,-32,10)
    water_color = np.array([110,139,163],dtype='f')+tint[:,:,None]*.7
    material += (water_color-material)*alpha[:,:,None]
    # High frequency relief from local contrast, never from a global
    # lightness -> elevation conversion. Suppress relief on flooded flats.
    luma = cv.cvtColor(material,cv.COLOR_RGB2GRAY)
    band = blur(luma,3)-blur(luma,20)
    contrast = np.clip(blur(np.abs(band),13)/13,0,1)
    relief = broad + .00085*band*contrast*np.clip(broad/.18,0,1)
    # Reduce steep cliffs on the inner sides of narrow estuaries.
    banks = cv.distanceTransform((~fresh).astype('u1'),cv.DIST_L2,5)
    relief -= .009*np.exp(-banks/6)*np.clip(broad/.05,0,1)
    relief = (.0025+np.maximum(relief,0))*np.clip(coast/10,0,1)
    relief[fresh] = np.maximum(.001,broad[fresh]-.009)
    relief = blur(relief,1.35)
    relief[ocean] = 0
    z = np.rint(np.clip(relief,0,1)*65535).astype('u2')
    fields = np.stack([z>>8,z&255,water],axis=-1).astype('u1')
    return np.uint8(np.clip(np.rint(material),0,255)), fields, road


def pack(rgb, fields):
    # Lossless horizontal delta on each 8-bit channel. Decompressed layout
    # is two RGB planes (material, then elevation MSB, LSB and water class).
    parts = []
    for plane in [rgb,fields]:
        parts.append(np.diff(plane,axis=1,prepend=np.zeros((len(plane),1,3),'u1')).tobytes())
    return gzip.compress(b''.join(parts),compresslevel=2,mtime=0)


def bake():
    path = ROOT/'input/japanmap_hires.png'
    src = cv.imread(str(path))
    assert src.shape==(H,W,3)
    water,track,courses = survey(src)
    broad = macro(water)
    # Avoid importing rectangular offshore transitions from the stitched
    # JapanMap sheets. Work across tile boundaries using only ocean colors.
    ocean = cv.resize((water==255).astype('u1'),(W//12,H//12),interpolation=cv.INTER_AREA).astype('f')
    ocean = cv.erode(ocean,ellipse(2))
    color = cv.resize(src,(W//12,H//12),interpolation=cv.INTER_AREA)[:,:,::-1]
    deep = blur(color*ocean[:,:,None],14)/np.maximum(.001,blur(ocean,14))[:,:,None]
    out = FOLDER/'surface'
    out.mkdir(exist_ok=True)
    manifest = dict(source=hashlib.sha256(path.read_bytes()).hexdigest(),
                    heightSource=hashlib.sha256((FOLDER/'fields.gz').read_bytes()).hexdigest(),
                    size=[W,H],tile=TILE,files={})
    def write(key,material,fields):
        blob = pack(material,fields)
        manifest['files'][key]=hashlib.sha256(blob).hexdigest()
        (out/(key+'.gz')).write_bytes(blob)
    far = np.empty((H//4,W//4,3),'u1')
    model = np.empty_like(far)
    metrics = np.zeros((4,3),np.int64)
    for j in range(H//TILE):
        for i in range(W//TILE):
            x,y = i*TILE,j*TILE
            # 192 pixels of shared context for seam-free kernels.
            x0,y0 = max(0,x-192),max(0,y-192)
            x1,y1 = min(W,x+TILE+192),min(H,y+TILE+192)
            box = np.s_[y0:y1,x0:x1]
            inner = np.s_[y-y0:y-y0+TILE,x-x0:x-x0+TILE]
            region = np.s_[y:y+TILE,x:x+TILE]
            local = cv.resize(broad[y0//4:y1//4,x0//4:x1//4],(x1-x0,y1-y0),interpolation=cv.INTER_CUBIC)
            rgb = cv.cvtColor(src[box],cv.COLOR_BGR2RGB)
            offshore = cv.resize(deep[y0//12:y1//12,x0//12:x1//12],(x1-x0,y1-y0))
            mat,geom,road = attributes(rgb,water[box],track[box],local,courses[box],offshore)
            mat,geom = mat[inner],geom[inner]
            write(f'{i}-{j}',mat,geom)
            target = np.s_[y//4:(y+TILE)//4,x//4:(x+TILE)//4]
            far[target] = cv.resize(mat,(TILE//4,TILE//4),interpolation=cv.INTER_AREA)
            z = geom[:,:,0].astype('u2')*256+geom[:,:,1]
            coarse = cv.resize(z,(TILE//4,TILE//4),interpolation=cv.INTER_AREA)
            model[target] = np.stack([coarse>>8,coarse&255,water[region][2::4,2::4]],axis=2)
            error = np.abs(mat.astype('i2')-rgb[inner]).sum(axis=2)
            for idx,value in enumerate([0,85,170,255]):
                mask = (water[region]==value)&(road[inner]<.01)
                metrics[idx] += [mask.sum(),error[mask].sum(),np.count_nonzero(error[mask])]
        print('Baked row',j+1,flush=True)
    write('far',far,model)
    manifest['comparison'] = metrics.tolist()
    (out/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
    print('Compared samples, absolute channel error, changed samples',metrics)


if __name__ == '__main__':
    bake()
