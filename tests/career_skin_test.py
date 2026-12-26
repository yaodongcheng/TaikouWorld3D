"""Local conversion guard. No source model or baked mesh in test fixtures."""
import base64
import json
import os
from pathlib import Path
import sys
import unittest

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'tools'))
from career_traveller import tokichiro

SKIN = Path(os.getenv('TAIKOU_TOKICHIRO', r'D:\BrainMaker\仁王资产解包分析\export\nioh2\tokichiro\tokichiro_default_skin.glb'))


@unittest.skipUnless(SKIN.is_file() and (ROOT/'labs/front/assets.json').is_file(), 'Local career art missing')
class RoadSkin(unittest.TestCase):
    def test_hideyoshi(self):
        bind = json.loads((ROOT/'labs/front/assets.json').read_bytes())['bind']
        player = tokichiro(bind)
        self.assertEqual(player['model'], 'a01_1996')
        mesh = player['mesh']
        v = np.frombuffer(base64.b64decode(mesh['packed']), 'u1').reshape(-1,22)
        triangles = np.frombuffer(base64.b64decode(mesh['indices']), '<u2').reshape(-1,3)
        self.assertLess(triangles.max(), len(v))
        self.assertLess(len(v), 65536)
        self.assertTrue((v[:,14:18]<24).all())
        self.assertTrue((np.abs(v[:,18:].astype(int).sum(1)-255)<=2).all())
        p = v[:,:6].copy().view('<i2') / 12000
        self.assertLess(abs(p[:,1].min()), .03)
        self.assertTrue(1.8 < p[:,1].max() < 2.1)
        # Check that both feet travel with opposite ankle joints.
        primary = np.take_along_axis(v[:,14:18], v[:,18:].argmax(axis=1)[:,None], axis=1).ravel()
        for joint,side in [(6,1),(7,-1)]:
            ankle = p[primary==joint]
            self.assertGreater(len(ankle),100)
            self.assertGreater(side*ankle[:,0].mean(),.05)


if __name__ == '__main__':
    unittest.main()

