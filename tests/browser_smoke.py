# Optional UI test: pip install playwright; playwright install chromium
import subprocess, sys, time, os, pathlib
from playwright.sync_api import sync_playwright
from urllib.request import urlopen
P=pathlib.Path(__file__).resolve().parents[1]
server=subprocess.Popen([sys.executable,'-m','uvicorn','app:app','--host','127.0.0.1','--port','8765'],cwd=P,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for i in range(120):
  try:
   if urlopen('http://127.0.0.1:8765/api/health',timeout=2).status==200:break
  except Exception:time.sleep(.5)
 else:raise RuntimeError('Server did not start')
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox']);page=browser.new_page(viewport={'width':1440,'height':1024},accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  
  page.goto('http://127.0.0.1:8765/')
  page.get_by_role('heading',name='Ganga River overview').wait_for();page.locator('#year').select_option(index=0);page.get_by_role('heading',name='Ganga River overview').wait_for();page.locator('#year').select_option(index=9);page.get_by_role('heading',name='Ganga River overview').wait_for();page.screenshot(path=str(P/'tests/overview.png'),full_page=True)
  for tab,title in [('explorer','river profile'),('analytics','Environmental analytics'),('scenario','What-if scenario lab'),('explain','Explainable AI'),('performance','Model performance'),('reports','Environmental reports'),('sources','Data sources & methodology')]:
   page.locator(f'nav button[data-page={tab}]').click();page.locator('h1').filter(has_text=title).wait_for(timeout=60000);assert page.locator('#error').is_hidden();print('PASS page:',tab)
   if tab=='explorer':page.locator('#parameter').select_option('do_mg_l');page.locator('#weekly-table').get_by_text('Dissolved oxygen (mg/L)').wait_for();page.locator('#site').select_option(index=5);page.get_by_role('heading',name='Varanasi river profile').wait_for()
   if tab=='scenario':
    page.locator('#rainfall_change').fill('40');page.locator('#sewage_change').fill('-30');page.locator('#run-scenario').click();page.get_by_text('Scenario prediction',exact=True).wait_for(timeout=60000);page.screenshot(path=str(P/'tests/scenario.png'),full_page=True)
   if tab=='explain':page.locator('#run-scenario').click();page.get_by_text('SHAP contributions',exact=True).wait_for(timeout=60000)
   if tab=='reports':
    with page.expect_download(timeout=60000) as dl:page.locator('#download-pdf').click()
    dl.value.save_as(str(P/'tests/example_report.pdf'));assert (P/'tests/example_report.pdf').read_bytes().startswith(b'%PDF')
  page.set_viewport_size({'width':390,'height':844});page.locator('nav button[data-page=overview]').click();page.get_by_role('heading',name='Ganga River overview').wait_for();page.screenshot(path=str(P/'tests/mobile.png'),full_page=True);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2');assert not errors,errors;print('PASS mobile layout, PDF download, navigation, filters, live inference; no JavaScript errors');browser.close()
finally:server.terminate();server.wait(timeout=15)
