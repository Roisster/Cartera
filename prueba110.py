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
 hits=[]
 page.on('request',lambda r:hits.append(1) if '/xp-series-110/precios.json' in r.url else None)
 page.add_init_script("""if(!localStorage.getItem('motorPatrimonial.personal.R89'))localStorage.setItem('motorPatrimonial.personal.R89',JSON.stringify({s70:{},s70meses:{},vl:{'2026-12-10':{fecha:'2026-12-10',vl:[12.123,null,null,null],propios:[0],repetido:[1,2,3],vix:18.19,otros:{demo:12}}},carteras:{},proyecciones:{},movimientos:{}}))""")
 def done():
  page.wait_for_function("document.querySelector('#actualizar110-inicio')?.disabled===false && !!document.querySelector('#inicio .live110 [role=status]')?.textContent",timeout=25000)
  page.wait_for_timeout(250)
  print('TEST',len(hits),page.locator('#inicio .live110 [role=status]').text_content()[:110],errs[:3])
  return page.evaluate("mp91().db.todo()")
 page.goto('https://localhost/index.html#inicio')
 a=done()
 assert len(hits)==1 and len(a['vl'])>=39
 assert a['vl']['2026-12-10']['vl']==[12.123,12.9855,430.6499,99.1668]
 assert a['vl']['2026-12-10']['vix']==18.19
 assert a['vl']['2026-12-24']['vix']==14.82
 assert page.evaluate('!!localStorage.getItem("motorPatrimonial.copias.R89")')
 page.evaluate("""dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'));dispatchEvent(new Event('pageshow'));dispatchEvent(new Event('online'));""")
 assert done()==a and len(hits)==2
 for sec in ['inicio','inversion','precios']:
  page.evaluate("location.hash='#"+sec+"'")
  page.locator('#actualizar110-'+sec).click(timeout=5000)
  assert done()==a
 assert len(hits)==5
 page.route('**/precios.json*',lambda route:route.abort())
 page.reload()
 assert done()==a
 assert 'No se han podido' in page.locator('#inicio .live110 [role=status]').text_content()
 page.unroute('**/precios.json*')
 page.evaluate("dispatchEvent(new Event('online'))")
 assert done()==a and len(hits)==7
 assert 'Automático' in page.locator('#inicio .live110 [role=status]').text_content()
 assert not errs,errs
