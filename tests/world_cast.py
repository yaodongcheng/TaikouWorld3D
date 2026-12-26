"""Check the optional offline map adapter against the two existing rigs."""
import base64
import json
from pathlib import Path
import sys
import tempfile
import unittest

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from world_preview import local_cast


def floats(data, *shape):
    values = np.frombuffer(base64.b64decode(data, validate=True), '<f4').reshape(shape)
    assert np.isfinite(values).all()
    return values


class OfflineCast(unittest.TestCase):
    def test_no_local_inputs(self):
        with tempfile.TemporaryDirectory() as temp:
            self.assertIsNone(json.loads(local_cast(Path(temp))))

    @unittest.skipUnless((ROOT / 'labs/elements/ninja.local.json').is_file(), 'Local dojo unavailable')
    def test_map_pack(self):
        pack = json.loads(local_cast(ROOT))
        self.assertEqual(pack['player']['model'], 'a18_0204')
        self.assertEqual(len(pack['parents']), 56)
        for joint, parent in enumerate(pack['parents']):
            self.assertTrue(-1 <= parent < joint)
        floats(pack['bind'], 56, 4, 4)
        self.assertEqual(set(pack['clips']), {'0', '30'})
        for key, count in [('0', 100), ('30', 71)]:
            clip = pack['clips'][key]
            self.assertEqual(clip['n'], count)
            frames = floats(clip['data'], count, 56, 7)
            self.assertGreater(np.ptp(frames[:, 1:]), .001)
        horse = pack['horse']
        self.assertEqual(len(horse['height']), 38)
        adapted = floats(horse['palette'], 38, 58, 4, 4)
        source = json.loads((ROOT/'labs/front/assets.json').read_bytes())['horse']
        original = floats(source['palette'], -1, 58, 4, 4)[:38]
        np.testing.assert_array_equal(adapted[:24], original[:24])
        for bones in (slice(0, 5), slice(8, 34), slice(45, 58)):
            np.testing.assert_array_equal(adapted[:, bones], original[:, bones])
        # Measure actual frontmost muzzle vertices across the full stride.
        vertices = floats(horse['data'], -1, 24)
        tip = vertices[(vertices[:, 8] == 7) & (vertices[:, 2] > 2.04)]
        self.assertGreater(len(tip), 10)
        def excursion(frames):
            skin = np.einsum('fnkij,nk->fnij', frames[24:, tip[:, 8:12].astype(int)], tip[:, 12:16])
            points = np.einsum('fnij,ni->fnj', skin, np.c_[tip[:, :3], np.ones(len(tip))])
            centre = points.mean(axis=1)
            centre[:, 1] -= horse['height'][24:]
            return np.ptp(centre[:, 1:3], axis=0)
        ratio = excursion(adapted)/excursion(original)
        self.assertTrue(((ratio > .15) & (ratio < .4)).all(), ratio)
        for mesh, joints, sheets in [(pack['player']['mesh'], 56, {10}), (horse, 58, {16,17,18,19})]:
            vertices = floats(mesh['data'], -1, 24)
            indices = np.frombuffer(base64.b64decode(mesh['indices'], validate=True), '<u2').reshape(-1, 3)
            self.assertLess(indices.max(), len(vertices))
            ids = vertices[:, 8:12]
            self.assertTrue(((ids >= 0) & (ids < joints) & (ids == np.floor(ids))).all())
            np.testing.assert_allclose(vertices[:, 12:16].sum(axis=1), 1, atol=1e-5)
            self.assertEqual(set(vertices[:, 16]), sheets)
        self.assertEqual([len(pack[k]) for k in ('coats', 'relief', 'materials')], [4, 4, 12])
        ground = json.loads((ROOT/'labs/front/mats.json').read_bytes())['forest_ground_04']
        self.assertEqual(pack['materials'][9:], [ground[k] for k in ('color','normal','armh')])


if __name__ == '__main__':
    unittest.main()
