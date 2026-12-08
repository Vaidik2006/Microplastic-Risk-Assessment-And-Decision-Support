import unittest,sys,math,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from app import app
class V3(unittest.TestCase):
 def setUp(self):self.c=TestClient(app); self.s=self.c.get('/api/sites').json()[0]['site_id']; self.p={'site_id':self.s,'week_start':self.c.get(f'/api/history/{self.s}/2025').json()['rows'][0]['week_start']}
 def test_heatmaps(self):
  for suffix in ['', '?site_id='+self.s]:
   r=self.c.get('/api/heatmaps'+suffix);self.assertEqual(r.status_code,200);a=r.json();n=len(a['features'])
   for k in ['pearson','spearman']:
    self.assertEqual(len(a[k]),n)
    for i in range(n):
     for j in range(n):
      self.assertEqual(a[k][i][j] is None,a[k][j][i] is None)
      if a[k][i][j] is not None:self.assertAlmostEqual(a[k][i][j],a[k][j][i]);self.assertLessEqual(abs(a[k][i][j]),1.000001)
 def test_ale(self):
  cols=self.c.get('/api/heatmaps').json()['features'][1:]
  for c in cols:
   a=self.c.get('/api/ale/'+c);self.assertEqual(a.status_code,200);p=a.json()['points'];
   if p:self.assertAlmostEqual(sum(v['n']*v['effect'] for v in p)/sum(v['n'] for v in p),0,places=8)
  self.assertEqual(self.c.get('/api/ale/invalid').status_code,404)
 def test_interpretation(self):
  a=self.c.post('/api/scenario',json={**self.p,'rainfall_change':25,'sewage_change':-30}).json();self.assertTrue(len(a['interpretation'])>=3);self.assertAlmostEqual(sum(g['net'] for g in a['groups']),a['shap_sum']-a['expected_value']);self.assertLess(abs(a['shap_sum']-a['scenario']),.01);self.assertLessEqual(a['interval'][0],a['scenario']);self.assertGreaterEqual(a['interval'][1],a['scenario']);self.assertIn('not validated',a['interval_note'])
 def test_beeswarm(self):
  a=self.c.get('/api/explain/global').json();self.assertEqual(len(a['features']),len(a['beeswarm'])); self.assertTrue(all(len(v['points'])==a['sample_count'] for v in a['beeswarm']))
 def test_metrics(self):
  a=self.c.get('/api/metrics').json();self.assertEqual(set(a['metrics']), {'Mean baseline', 'Ridge', 'Random Forest', 'CatBoost'});self.assertEqual(len(a['seed_sensitivity']),3);self.assertEqual(len(a['groups']['location']),8);self.assertEqual(len(a['groups']['season']),4);self.assertEqual(sum(x['n'] for x in a['groups']['location']),a['counts']['test']);self.assertGreater(a['uncertainty']['calibration_n'],0)
if __name__=='__main__':unittest.main(verbosity=2)
