"""Guard the full opening sheet, including zero-level skills and missing fields."""
from pathlib import Path
import os
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from career_art import career_copy


class OpeningSheet(unittest.TestCase):
    def test_capture_without_local_tables(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {
            'TAIKOU_HERO_CSV': str(Path(tmp) / 'missing.csv')
        }):
            data = career_copy(ROOT)
        hero = data['5']
        self.assertEqual(list(hero['facts']), (
            '官位 所属 据点 上司 俸禄 名声 恶名 武士功勋 商人功勋 忍者功勋 水军功勋 所属流派 武艺师父 装备武器 装备防具'
        ).split())
        self.assertEqual(hero['facts']['名声'], 0)
        self.assertEqual(hero['facts']['官位'], '无')
        self.assertIsNone(hero['facts']['装备武器'])
        self.assertEqual(hero['ratings'], dict(统率=80, 武力=56, 政务=88, 智谋=96, 魅力=93))
        self.assertEqual(list(hero['skills']), (
            '足轻 骑马 火枪 水军 弓术 武艺 军学 忍术 建筑 开垦 矿山 算术 礼法 辩才 茶道 医术'
        ).split())
        self.assertEqual(list(hero['skills'].values()), [
            2, 2, 2, 0, 0, 1, 2, 0, 1, 2, 1, 1, 0, 3, 0, 0
        ])

    def test_meeting_and_residents(self):
        data = career_copy(ROOT)
        houses = data['houses']
        names = {h[0] for h in houses}
        self.assertEqual(len(houses), 15)
        self.assertEqual(len(names), len(houses))
        self.assertEqual(data['15'], [data['5']['name'], *(row[0] for row in houses[:5])])
        self.assertTrue(all(0 <= bond <= 3 and 0 <= fame <= 10 for _, _, bond, fame in houses))
        duties = data['meeting']['duties']
        self.assertEqual(len(duties), 9)
        self.assertEqual([row[0] for row in duties].count('修业'), 1)
        self.assertTrue(all(len(row) == len(data['meeting']['columns']) for row in duties))
        if 'retainers' in data:
            self.assertEqual(set(data['retainers']), names)
            for stats in data['retainers'].values():
                for group in ('ratings', 'skills'):
                    self.assertEqual(list(stats[group]), list(data['5'][group]))
                self.assertTrue(all(n in range(5) for n in stats['skills'].values()))

    def test_opening_cast_when_local_tables_available(self):
        data = career_copy(ROOT)
        if 'profiles' not in data:
            self.skipTest('Local character table unavailable')
        self.assertEqual(set(data['profiles']), {
            row[0].replace(' ', '') for row in data['4']['people'][1:]
        })
        for name, hero in data['profiles'].items():
            with self.subTest(name=name):
                for section in ('facts', 'ratings', 'skills'):
                    self.assertEqual(list(hero[section]), list(data['5'][section]))
                self.assertTrue(all(v in range(5) for v in hero['skills'].values()))


if __name__ == '__main__':
    unittest.main()
