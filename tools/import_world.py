"""Import user-provided world data. No runtime access to the game or knowledge drives."""
from pathlib import Path
import argparse
from collections import defaultdict
import hashlib
import json
import re
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[1]
W, H, SCALE = 440, 280, 5
SIZE = W*SCALE, H*SCALE
SEA = 1.8/25
DIRECTIONS = [(0, 1), (1, 0), (-1, 0), (0, -1)]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def grid(file, width, height):
    return np.fromfile(file, dtype='<u2').reshape(height, width) & 511


def settlements(log, main, overseas):
    records = re.findall(r'Log: (\d+)\|([^|\n]+)\|(\d+)\|(\d+)\|(\d+)', log.read_text('utf8'))
    places = sorted(set((int(n), name, int(t), int(x), int(y)) for n, name, t, x, y in records))
    require([p[0] for p in places] == list(range(1, 275)), 'Incomplete or conflicting place IDs')
    for n, name, t, x, y in places:
        data = overseas if 243 <= n <= 246 else main
        require(data[y, x] == n+15, f'Place {n} does not match the map')
    return places


def routes(file, main, places):
    # 489 little-endian weights, then 489 records of length + packed cardinal steps.
    raw = file.read_bytes()
    weights = np.frombuffer(raw[:978], '<u2')
    records = np.frombuffer(raw[978:], 'u1').reshape(489, 64)
    pos = {(x, y): n for n, _, _, x, y in places if not 243 <= n <= 246}
    by_delta = defaultdict(list)
    for (x, y), start in pos.items():
        for (u, v), end in pos.items():
            if start < end:
                by_delta[u-x, v-y].append((x, y, start, end))
    choices, paths = [], []
    for line in records:
        length = int(line[0])
        require(0 < length <= 252, 'Bad route length')
        offsets = [(0, 0)]
        for i in range(length):
            dx, dy = DIRECTIONS[(int(line[1+i//4]) >> (2*(i%4))) & 3]
            x, y = offsets[-1]
            offsets.append((x+dx, y+dy))
        candidates = []
        for x, y, start, end in by_delta[offsets[-1]]:
            if all(0 <= x+u < W and 0 <= y+v < H and
                   (main[y+v, x+u] in (2, 3, 5, 6, 7, 9) or (x+u, y+v) in pos)
                   for u, v in offsets):
                candidates.append((start, end))
        require(candidates, f'Unmatched route {len(paths)}')
        choices.append(candidates)
        paths.append(offsets)
    # Inferred from this edition. The last 11 entries are appended out of order.
    for i in range(1, 478):
        choices[i] = [pair for pair in choices[i] if pair > min(choices[i-1])]
    for i in range(476, -1, -1):
        choices[i] = [pair for pair in choices[i] if pair < max(choices[i+1])]
    require(all(len(c) == 1 for c in choices), 'Ambiguous route endpoints')
    require(len(set(c[0] for c in choices)) == 489, 'Duplicate edge')
    edges = []
    seen = {1}
    for i, ((a, b),) in enumerate(choices):
        x, y = places[a-1][-2:]
        points = [[x+u, y+v] for u, v in paths[i]]
        require(pos[tuple(points[-1])] == b, 'Bad endpoint')
        edges.append([a, b, int(weights[i]), points])
    while True:
        before = len(seen)
        for a, b, _, _ in edges:
            if a in seen or b in seen:
                seen.update([a, b])
        if len(seen) == before:
            break
    require(seen == set(pos.values()), 'Disconnected network')
    return edges


def normalized(data):
    # Pixel centers, independent X/Y scales. The two mix50 files differ in aspect.
    h, w = data.shape
    y, x = np.ogrid[:SIZE[1], :SIZE[0]]
    return data[((y+.5)*h/SIZE[1]).astype(int), ((x+.5)*w/SIZE[0]).astype(int)]


def masks(grid_data, edges):
    # Route classes anchored on actual edges. Mixed crossings remain for review.
    paths = np.zeros(SIZE[::-1], 'u1')
    for _, _, _, points in edges:
        for (x, y), (u, v) in zip(points, points[1:]):
            kind = 2 if 5 in (grid_data[y, x], grid_data[v, u]) else 1
            for j in range(SCALE+1):
                paths[y*SCALE+2+j*(v-y), x*SCALE+2+j*(u-x)] |= kind
    return paths


def terrain(a, b, warped, coast, lakes, cells, paths):
    # Preserve regional relief, restore a band of ridge detail from the warped reference.
    base = (.56*a.astype('f') + .44*b)/65535
    detail = nd.gaussian_filter(warped, .65) - nd.gaussian_filter(warped, 4)
    smooth = nd.gaussian_filter(base, 3)
    ridge = np.clip((smooth-.15)*4, 0, 1)
    h = .65*base + .35*smooth + .48*detail*ridge
    centers = np.zeros_like(coast)
    centers[2::5, 2::5] = cells >= 16
    # Inland water is independent from the elevation threshold. Round cell corners.
    lake_cells = nd.gaussian_filter(normalized(cells == 8).astype('f'), 2.6) > .45
    # Small isolated holes in the painted mask can create steep pits. Only
    # keep inland components supported by lake cells or a substantial basin.
    holes = nd.binary_fill_holes(coast) & ~coast
    components, _ = nd.label(lakes | holes)
    basins = np.bincount(components.ravel()) >= 65
    basins[0] = False
    lake = lake_cells | basins[components]
    lake = nd.gaussian_filter(lake.astype('f'), 1.9) > .46
    coast = nd.binary_fill_holes(coast)
    road = paths == 1
    pad = nd.distance_transform_edt(~centers)
    trace = nd.distance_transform_edt(~road)
    land = (coast & ~lake) | (pad <= 2.5) | ((trace <= 1.25) & ~lake_cells)
    sea_lane = (paths == 2) & ~centers
    land[sea_lane] = False
    # Limit abrupt altitude changes on approaches, soften the coastline.
    flatten = np.maximum(np.exp(-.12*pad**2), .8*np.exp(-.32*trace**2))
    h += (smooth-h)*flatten
    # Break up broad smooth ridges while preserving lowlands and roads.
    rng = np.random.default_rng(1120)
    relief = np.zeros_like(base)
    for period, amplitude in [(18,.033), (8,.019), (4,.009), (2,.004)]:
        lattice = rng.standard_normal((H*SCALE//period+1,W*SCALE//period+1),dtype='f')
        noise = nd.zoom(lattice,np.divide(base.shape,lattice.shape),order=3)
        relief += amplitude*(.6-np.abs(noise))
    h += ridge*relief*(1-flatten)
    shore = np.clip(nd.gaussian_filter(nd.distance_transform_edt(land),1.3)/8, 0, 1)
    h = SEA + .012 + np.maximum(h-SEA, 0)*shore
    h = np.where(land, np.clip(h, 0, 1), 0)
    return np.round(h*65535).astype('<u2'), (lake & ~land)


def run():
    ap = argparse.ArgumentParser()
    ap.add_argument('--height', type=Path, required=True)
    ap.add_argument('--game', type=Path, required=True)
    ap.add_argument('--knowledge', type=Path, required=True)
    args = ap.parse_args()
    h = args.height
    f = dict(main=args.game/'MapLand_j.TR5', overseas=args.game/'MapLand_n.tr5',
             routes=args.game/'MapRoute.tr5', names=args.knowledge/'太阁5_据点坐标_20260901.md',
             a=h/'output/hm_japanmap_mix50_4096x2560_16bit.png',
             b=h/'output/hm_japanmap_mix50_4086x2600_16bit.png',
             coast=h/'_landb.npy', water=h/'_inland_water_4086.npy',
             warped=h/'_warped_ref.npy', art=ROOT/'input/japanmap_hires.png')
    cells = grid(f['main'], W, H)
    places = settlements(f['names'], cells, grid(f['overseas'], 25, 33))
    edges = routes(f['routes'], cells, places)
    paths = masks(cells, edges)
    def height(key, size):
        with Image.open(f[key]) as im:
            require(im.size == size and im.mode == 'I;16', 'Expected 16-bit height field')
            return normalized(np.asarray(im))
    def layer(key):
        arr = np.load(f[key], mmap_mode='r', allow_pickle=False)
        require(arr.shape == (2600, 4086) and np.isfinite(arr).all(), key)
        return normalized(arr)
    a = height('a', (4096, 2560))
    b = height('b', (4086, 2600))
    fixed, inland = terrain(a, b, layer('warped'), layer('coast') > .5, layer('water') > .5,
                            cells, paths)
    # Interleaved high/low bytes for linearly filterable WebGL RG8 textures.
    layers = [v.astype('>u2').tobytes() for v in (a, b, fixed)]
    flags = np.stack([paths, inland, fixed > 0], axis=2).astype('u1').tobytes()
    import io, gzip
    buf = io.BytesIO()
    Image.MAX_IMAGE_PIXELS = 15840*10080
    with Image.open(f['art']) as image:
        require(image.size == (15840, 10080), 'Unexpected reference size')
        image.resize(SIZE, Image.Resampling.LANCZOS).save(buf, 'WEBP', quality=90)
    packed = {'fields.gz': gzip.compress(b''.join(layers)+flags, compresslevel=6, mtime=0),
              'reference.webp': buf.getvalue()}
    meta = dict(size=SIZE, water=SEA, places=places, edges=edges,
                inputs={key: hashlib.sha256(file.read_bytes()).hexdigest() for key,file in f.items()},
                hashes={key: hashlib.sha256(data).hexdigest() for key,data in packed.items()})
    packed['world.json'] = json.dumps(meta, ensure_ascii=False, separators=(',', ':')).encode('utf8')
    folder = ROOT/'assets/world'
    folder.mkdir(exist_ok=True)
    for name, data in packed.items():
        (folder/name).write_bytes(data)
        print(name, len(data), hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    run()
