import unittest
import pandas as pd
import numpy as np
from research.site_season_baseline import predict, run, TARGET

class BaselineTests(unittest.TestCase):
    def setUp(self):
        self.d=pd.DataFrame({'site_id':['A','A','B','B','A','B','A'], 'location':['A','A','B','B','A','B','A'], 'week_start':['2020-01-01','2021-07-01','2020-01-01','2021-07-01','2022-01-01','2022-01-01','2024-01-01'], 'year':[2020,2021,2020,2021,2022,2022,2024], 'season':['Winter','Monsoon','Winter','Monsoon','Winter','Winter','Winter'], TARGET:[1,3,9,7,100,200,999]})
    def test_known_site(self):
        np.testing.assert_allclose(predict(self.d.iloc[:4],self.d.iloc[4:6],'Site-season baseline'),[1,9])
    def test_unseen_site(self):
        np.testing.assert_allclose(predict(self.d.iloc[2:4],self.d.iloc[4:5],'Site-season baseline'),[9])
    def test_future_and_holdout(self):
        pred,_=run(self.d)
        self.assertEqual(set(pred.week_start),{'2022-01-01'})
        g=pred[(pred.protocol=='loso')&(pred.model=='Site-season baseline')].sort_values('site_id')
        np.testing.assert_allclose(g.prediction,[9,1])

if __name__=='__main__': unittest.main()
