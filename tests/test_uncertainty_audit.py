import unittest
import numpy as np
import pandas as pd
from research.uncertainty_audit import summarize, audit_rows

class Dummy:
    def predict(self,x): return np.array([1.,2.,3.])

class AuditTests(unittest.TestCase):
    def test_coverage_and_tails(self):
        x=pd.DataFrame({'target':[0,2,5],'prediction':[1,2,3],'lower':[.5,1,2],'upper':[1.5,3,4]})
        s=summarize(x)
        self.assertAlmostEqual(s['coverage'],1/3)
        self.assertEqual(s['below_interval'],1)
        self.assertEqual(s['above_interval'],1)
        self.assertAlmostEqual(s['mean_width'],5/3)
    def test_ranges_and_clipping(self):
        d=pd.DataFrame({'site_id':['a']*3,'location':['A']*3,'week_start':['2024-01-01']*3,'year':[2024]*3,'season':['Winter']*3,'mp_concentration_particles_m3':[0,2,4],'x':[0,1,2]})
        a,f=audit_rows(d,{'features':['x'],'model':Dummy(),'interval_q':1.5,'ranges':{'x':[0,1]}})
        self.assertEqual(a.outside_count.tolist(),[0,0,1])
        self.assertEqual(a.lower.tolist(),[0,.5,1.5])
        self.assertTrue(a.covered.all())

if __name__=='__main__': unittest.main()
