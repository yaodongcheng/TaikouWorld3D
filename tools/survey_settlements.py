"""Print a planning CSV for the domestic settlement models. No runtime inputs change."""
import argparse
import csv
import gzip
import hashlib
import json
from collections import defaultdict
from pathlib import Path
import sys

import numpy as np


WORLD = Path(__file__).resolve().parents[1] / 'assets/world'
DIRECTIONS = {(0, -1): '北', (1, 0): '东', (0, 1): '南', (-1, 0): '西'}


def survey(log, year):
    world = json.loads((WORLD/'world.json').read_bytes())
    tiles = WORLD/'surface'
    meta = json.loads((tiles/'manifest.json').read_bytes())
    if meta['size'] != [15840, 10080] or meta['tile'] != 1440:
        raise ValueError('Expected 36 pixels per cell and 40 cells per tile')
    by_id = {}
    for line in log.read_text('utf-8-sig').splitlines():
        _, sep, payload = line.partition(f'SET|{year}|')
        if sep:
            key, kind, name, *stats = payload.split('|')
            if int(key) in by_id:
                raise ValueError(f'Duplicate {year} record {key}')
            by_id[int(key)] = kind, name, dict(s.split(':', 1) for s in stats)
    if set(by_id) != set(range(1, 275)):
        raise ValueError(f'Expected 274 records for {year}')
    adjacent = defaultdict(list)
    for a, b, _, points in world['edges']:
        for start, end, (x, y), (u, v) in [(a,b,*points[:2]), (b,a,points[-1],points[-2])]:
            adjacent[start].append(f'{DIRECTIONS[u-x,v-y]}→{end}')
    groups = defaultdict(list)
    for idx, _, kind, x, y in world['places']:
        if 243 <= idx <= 246:
            continue
        family, name, stats = by_id[idx]
        if (x,y) != (int(stats['横']), int(stats['纵'])) or family != '城城城町里砦'[kind]:
            raise ValueError(f'Check place {idx} in scenario {year}')
        groups[f'{x//40}-{y//40}'].append((idx,kind,x,y))
    rows = []
    for key, group in groups.items():
        data = (tiles/(key+'.gz')).read_bytes()
        if hashlib.sha256(data).hexdigest() != meta['files'][key]:
            raise ValueError(f'Stale tile {key}')
        packed = np.frombuffer(gzip.decompress(data), 'u1').reshape(2,1440,1440,3)
        field = packed[1].cumsum(axis=1, dtype='u1')
        for idx, kind, x, y in group:
            family, name, stats = by_id[idx]
            i, j = x%40*36, y%40*36
            cell = field[j:j+36,i:i+36]
            dry = cell[:,:,2] == 0
            z = (cell[:,:,0]*256.0+cell[:,:,1])/65535*8.5
            relief = round(float(np.ptp(np.percentile(z[dry], [5,95]))), 3) if dry.any() else ''
            rows.append([idx, year, name, {'城':'城','町':'町','里':'忍者里','砦':'海贼砦'}[family],
                         ('城','寺','馆','町','里','砦')[kind], x, y,
                         stats['规模'], stats.get('防御','-'), stats['势力'],
                         '陆' if dry[18,18] else '水', round(100*(1-dry.mean()),2),
                         relief, ' / '.join(adjacent[idx])])
    if len(rows) != 270 or len({r[0] for r in rows}) != 270:
        raise ValueError('Expected 270 distinct domestic sites')
    return sorted(rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('log', type=Path)
    parser.add_argument('--year', type=int, default=1560)
    args = parser.parse_args()
    rows = survey(args.log, args.year)
    sys.stdout.reconfigure(encoding='utf-8-sig', newline='')
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['编号','剧本年','日志名','据点类型','原坐标表造型提示','横','纵','规模','防御','势力',
                     '中心','格内水面百分比','陆地高差P95-P05','路线首步与邻点编号'])
    writer.writerows(rows)
