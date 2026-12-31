"""Local JP56 sound bindings. Only preferred WAVs for the actual pack are embedded."""
import base64
import csv
from hashlib import sha256
import io
import json
import os
from pathlib import Path
import wave

import numpy as np


def checked(path, digest):
    raw = path.read_bytes()
    if sha256(raw).hexdigest() != digest:
        raise ValueError('Review Astra sound version and bindings: ' + path.name)
    return raw


def character_audio(clips):
    root = Path(os.environ.get('ASTRA_LIBRARY', 'D:/Astra/ResourceLibrary')) / 'sound'
    matches = json.loads(checked(root / 'reports/taikou3d-matches/matches.json',
        'bf44f005115aec99762c6f50bed41961cefe4d14fb4e896da670ff21f17a09d3'))
    table = checked(root / 'Metadata/动作音效速查_通用动作.csv',
        '9248adb4dde88c50aa037f0853e873729c92bebe0ff935270bf4bed58cdc2ff4')
    ids = {}
    for row in csv.DictReader(io.StringIO(table.decode('utf-8-sig'))):
        if row['版本'] == '主条目':
            ids.setdefault((row['原包'], int(row['局部ID'])), []).append(row['动作编号'])
    tracks, paths, cues = {}, {}, {}
    for key, clip in clips.items():
        if key in ('hurt', 'fallBack'):
            pack, local = map(int, clip['source'].split('_ID'))
        else:
            local = int({'stand':0, 'iai':5003}.get(key, key))
            # Same packs selected by world-motion and owari_cast.
            pack = 3661 if local in (0, 10, 20, 30, 150, 20000, 20001, 20002, 30002, 30012, 30014, 30016) else 3664
        candidates = ids.get((f'a01_{pack}', local), [])
        if len(candidates) != 1:
            raise ValueError(f'Unverified action identity: {pack}/{local}')
        action = matches['actions'][candidates[0]]
        if action['frameCount'] != clip['n'] or action['sampleRate'] != 60:
            raise ValueError('Mismatched source clock ' + action['id'])
        events = []
        for kind, group in action['bySoundType'].items():
            for e in group:
                path = e['preferredAudio']
                if not e['audible'] or not any(b['status']=='ok' and b['path']==path for b in e['branches']):
                    raise ValueError('Invalid preferred audio ' + action['id'])
                cue = paths.setdefault(path, 'jp/' + sha256(path.encode()).hexdigest()[:16])
                events.append(dict(frame=e['frame'], event=e['event'], kind=kind, cue=cue))
        tracks[key] = dict(id=action['id'], n=clip['n'], events=sorted(events, key=lambda e:e['frame']))
    # Validate the pinned set of preferred samples before decoding. Branches and
    # alternate WAVs remain in the workstation catalog, never mixed as layers.
    preferred = sorted({e['preferredAudio'] for a in matches['actions'].values()
                        for group in a['bySoundType'].values() for e in group})
    fingerprint = sha256()
    for path in preferred:
        raw = (root / path).read_bytes()
        fingerprint.update(sha256(raw).digest())
        if path not in paths:
            continue
        with wave.open(io.BytesIO(raw)) as wav:
            if wav.getsampwidth()!=2 or wav.getnchannels() not in (1,2):
                raise ValueError('Unexpected JP56 sample format')
            pcm = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2')
            if wav.getnchannels()==2:
                pcm = pcm.reshape(-1,2).mean(axis=1).astype('<i2')
            cues[paths[path]] = [dict(rate=wav.getframerate(), pcm=base64.b64encode(pcm).decode())]
    if fingerprint.hexdigest()!='6dc4a4753378148129bb945e04221d22a6ea3e52b14f5cbf7aefde3df4e8b66d':
        raise ValueError('Astra preferred WAVs changed, verify before packing')
    print('JP56 audio', len(tracks), 'slots', len(cues), 'WAVs',
          sum(len(t['events']) for t in tracks.values()), 'markers')
    return dict(version=matches['actionPackageVersion'], tracks=tracks, cues=cues)
