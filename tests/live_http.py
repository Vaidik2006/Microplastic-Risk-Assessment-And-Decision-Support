import subprocess,sys,time,os,pathlib,shutil
import httpx
P=pathlib.Path(__file__).resolve().parents[1]
with open(P/'tests/server_log.txt','w') as log:
 server=subprocess.Popen([sys.executable,'-m','uvicorn','app:app','--host','127.0.0.1','--port','8765'],cwd=P,stdout=log,stderr=log)
 try:
  for _ in range(120):
   try:
    r=httpx.get('http://127.0.0.1:8765/api/health',timeout=2);r.raise_for_status();break
   except Exception:time.sleep(.5)
  else:raise RuntimeError('Server startup failed')
  with httpx.Client(base_url='http://127.0.0.1:8765',timeout=30) as c:
   assert c.get('/').status_code==200 and c.get('/static/app.js').status_code==200 and c.get('/static/style.css').status_code==200
   print('PASS live HTTP server, HTML, JS, CSS')
   m=c.get('/api/meta').json();site=m['sites'][0]['site_id'];y=m['years'][-1];week=c.get(f'/api/history/{site}/{y}').json()['rows'][0]['week_start'];payload={'site_id':site,'week_start':week,'rainfall_change':25,'sewage_change':-30}
   r=c.post('/api/scenario',json=payload);r.raise_for_status();assert 'contributions' in r.json();print('PASS live HTTP inference')
   pdf=c.post('/api/report',json=payload);pdf.raise_for_status();assert pdf.content.startswith(b'%PDF');(P/'tests/example_report.pdf').write_bytes(pdf.content);print('PASS live HTTP PDF export')
  if shutil.which('node'):subprocess.run(['node','tests/render_smoke.cjs','http://127.0.0.1:8765'],cwd=P,check=True)
  else:print('SKIP template tests: Node not installed (optional test only)')
 finally:
  server.terminate();server.wait(timeout=15)
