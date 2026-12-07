import sys, unittest, math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from app import app
class Smoke(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.c=TestClient(app); cls.meta=cls.c.get('/api/meta').json(); cls.site=cls.meta['sites'][0]['site_id']; cls.year=cls.meta['years'][-1]; cls.history=cls.c.get(f'/api/history/{cls.site}/{cls.year}').json(); cls.payload={'site_id':cls.site,'week_start':cls.history['rows'][0]['week_start']}
 def test_all_get(self):
  paths=['/','/static/app.js','/static/style.css','/docs','/openapi.json','/api/health','/api/meta','/api/sites','/api/metrics','/api/evaluation','/api/literature','/api/sources','/api/analytics','/api/explain/global','/api/download']+[f'/api/download/{x}' for x in ['provenance','observed','literature','evaluation','methodology','history','seine']]
  for p in paths:
   with self.subTest(p=p): self.assertEqual(self.c.get(p).status_code,200)
 def test_all_site_years(self):
  for year in self.meta['years']:
   o=self.c.get(f'/api/overview/{year}').json();self.assertEqual(len(o),len(self.meta['sites']))
   for s in self.meta['sites']:
    with self.subTest(year=year,site=s['site_id']):
     r=self.c.get(f'/api/history/{s["site_id"]}/{year}');self.assertEqual(r.status_code,200); h=r.json(); self.assertEqual(len(h['rows']),len(h['provenance']));self.assertTrue(all(math.isclose(x['mp_flux_particles_s'],x['mp_concentration_particles_m3']*x['discharge_m3_s'],rel_tol=1e-9) for x in h['rows']))
 def test_inference_shap(self):
  for s in self.meta['sites']:
   p={**self.payload,'site_id':s['site_id']};r=self.c.post('/api/scenario',json=p);self.assertEqual(r.status_code,200);a=r.json(); self.assertAlmostEqual(a['baseline'],a['scenario']);self.assertLess(abs(a['shap_sum']-a['scenario']),.01);self.assertTrue(math.isfinite(a['flux'])); z=self.c.post('/api/scenario',json={**p,'discharge_change':50,'sewage_change':-30,'rainfall_change':30});self.assertEqual(z.status_code,200);self.assertTrue(math.isfinite(z.json()['scenario']))
 def test_validation(self):
  self.assertEqual(self.c.post('/api/scenario',json={**self.payload,'rainfall_change':500}).status_code,422);self.assertEqual(self.c.post('/api/scenario',json={**self.payload,'site_id':'UNKNOWN'}).status_code,404); self.assertEqual(self.c.get('/api/history/G01/1900').status_code,404); self.assertEqual(self.c.get('/api/download/not-a-file').status_code,404)
 def test_report(self):
  r=self.c.post('/api/report',json=self.payload);self.assertEqual(r.status_code,200);self.assertTrue(r.content.startswith(b'%PDF'));self.assertEqual(r.headers['content-type'],'application/pdf')
if __name__=='__main__':unittest.main(verbosity=2)
