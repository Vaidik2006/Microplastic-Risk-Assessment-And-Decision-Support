import unittest
import numpy as np
import pandas as pd
from research.feature_ablation import feature_sets, development_data, masks, FEATURES, TARGET, GROUPS, FOLDS, EVAL_YEAR

class AblationTests(unittest.TestCase):
    def test_feature_groups(self):
        sets = feature_sets()
        self.assertEqual(sets['full'], list(FEATURES))
        for group, cols in GROUPS.items():
            self.assertEqual(sets['without_'+group], [c for c in FEATURES if c not in cols])
        self.assertNotIn(TARGET, sets['full'])
        self.assertEqual(len(sets), 9)

    def test_temporal_boundaries(self):
        d = pd.DataFrame({'year': range(2016, 2026)})
        for year in (*FOLDS, EVAL_YEAR):
            tr, va = masks(d, year)
            self.assertTrue((d.loc[tr,'year'] < year).all())
            self.assertTrue((d.loc[va,'year'] == year).all())
            self.assertFalse((tr & va).any())
        with self.assertRaises(ValueError): masks(d, 2024)

    def test_future_rows_excluded(self):
        d = pd.DataFrame({c: [1., np.nan] for c in [*FEATURES, TARGET]})
        d['year'] = [2022,2025]
        d['site_id'] = ['G01','G01']
        d['week_start'] = ['2022-01-01','2025-01-01']
        self.assertEqual(len(development_data(d)), 1)

if __name__ == '__main__': unittest.main()
