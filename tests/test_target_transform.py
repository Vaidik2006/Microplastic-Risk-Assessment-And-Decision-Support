import unittest
import numpy as np
import pandas as pd
from research.target_transform import transform, inverse, diagnostics, masks, development_data, FEATURES, TARGET

class TargetTests(unittest.TestCase):
    def test_roundtrip(self):
        y=np.array([0.,.5,2.,10.])
        for variant in ('raw','log1p'):
            np.testing.assert_allclose(inverse(transform(y,variant),variant),y)
    def test_invalid_target(self):
        for y in ([-1.],[np.nan],[np.inf]):
            with self.assertRaises(ValueError): transform(y,'log1p')
    def test_original_scale_metrics(self):
        r=diagnostics([1.,4.],[0.,2.],3.)
        self.assertAlmostEqual(r['rmse'],np.sqrt(2.5))
        self.assertEqual(r['high_rmse'],2.)
        self.assertEqual(r['mean_residual'],1.5)
        self.assertEqual(r['high_n'],1)
    def test_temporal_boundaries(self):
        d=pd.DataFrame({c:[1.,1.,np.nan] for c in [*FEATURES,TARGET]})
        d['year']=[2021,2022,2025]; d['site_id']='G01'; d['week_start']=['2021-01-01','2022-01-01','2025-01-01']
        d=development_data(d); tr,va=masks(d,2022)
        self.assertEqual(len(d),2); self.assertEqual(int(tr.sum()),1); self.assertEqual(int(va.sum()),1)
        with self.assertRaises(ValueError): masks(d,2025)

if __name__=='__main__': unittest.main()
