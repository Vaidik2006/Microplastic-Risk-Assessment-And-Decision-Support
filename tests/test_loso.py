import unittest
import pandas as pd
from train import load, WQ
from research.loso_validation import prepare, masks, ROOT

class LOSO(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d=load(); cls.p=pd.read_csv(ROOT/'data/provenance.csv')
    def test_splits(self):
        for site in self.d.site_id.unique():
            for y in (2019,2020,2021,2022):
                a,b=masks(self.d,site,y,outer=y==2022)
                self.assertTrue((self.d.loc[a,'year']<y).all())
                self.assertTrue((self.d.loc[a,'site_id']!=site).all())
                self.assertTrue((self.d.loc[b,'site_id']==site).all() if y==2022 else (self.d.loc[b,'site_id']!=site).all())
    def test_imputation_excludes_held_site(self):
        site='G01'; a=prepare(self.d,self.p,site)
        altered=self.d.copy(); altered.loc[altered.site_id==site,WQ]=99999
        b=prepare(altered,self.p,site)
        pd.testing.assert_frame_equal(a.loc[a.site_id!=site,WQ],b.loc[b.site_id!=site,WQ])
    def test_future_excluded(self):
        a=prepare(self.d,self.p,'G01')
        self.assertLessEqual(a.year.max(),2022)

if __name__=='__main__': unittest.main()
