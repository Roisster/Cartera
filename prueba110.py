import json,shutil
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which("google-chrome"))
 page=b.new_page(viewport={'width':390,'height':844},timezone_id='Europe/Madrid',service_workers='block')
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)[:160]))
 def mock(route):
  u=route.request.url
  if u.startswith('https://localhost/'):
   f=Path(u.split('?')[0].split('/')[-1] or 'index.html')
   if f.exists() and f.is_file():return route.fulfill(path=f)
  if u.startswith('https://raw.githubusercontent.com/Roisster/Cartera/refs/heads/xp-series-110/'):return route.continue_()
  route.abort()
 page.route('**/*',mock)
 page.goto('https://localhost/index.html#inversion')
 page.wait_for_timeout(800)
 print('TEST inicio',errs[:6],page.evaluate("typeof completar110"),page.evaluate('window.mp91?.().db?.estado()'),page.locator('#actualizar110-inversion').is_visible())
 def click():
  page.locator('#actualizar110-inversion').click(timeout=5000)
  page.wait_for_function('!document.querySelector("#actualizar110-inversion").disabled',timeout=30000)
  print('TEST fin',errs[:4],page.locator('#inversion .live110 [role=status]').text_content()[:390],page.locator('#state87').text_content())
  return page.evaluate("mp91().db.todo()")
 a=click()
 print('TEST días',len(a['vl']))
 assert len(a['vl'])>=39
 assert a['vl']['2026-12-22']['vl']==[12.511875,12.896771,437.7108,98.7836]
 assert a['vl']['2026-12-24']['vix']==14.82
 assert click()==a
 page.reload()
 page.wait_for_timeout(500)
 assert page.evaluate('mp91().db.todo()')==a
 page.evaluate("location.hash='#inicio'")
 page.wait_for_timeout(500)
 assert page.locator('#actualizar110-inicio').is_visible()
 page.evaluate("location.hash='#precios'")
 page.wait_for_timeout(400)
 assert page.locator('#actualizar110-precios').is_visible()
 assert not errs,errs
