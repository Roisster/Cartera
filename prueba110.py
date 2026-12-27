import shutil,time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which("google-chrome"))
 page=b.new_page(viewport={'width':390,'height':844},timezone_id='Europe/Madrid',service_workers='block')
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)[:160]))
 for attempt in range(7):
  page.goto('https://roisster.github.io/Cartera/?ver=110-'+str(attempt)+'#inicio',wait_until='domcontentloaded')
  page.wait_for_timeout(1300)
  if page.locator('#actualizar110-inicio').is_visible():break
  time.sleep(8)
 print('TEST inicio',page.title(),errs[:3])
 assert page.locator('#actualizar110-inicio').is_visible()
 for sec in ['inicio','inversion','precios']:
  page.evaluate("location.hash='#"+sec+"'")
  page.wait_for_timeout(600)
  btn=page.locator('#actualizar110-'+sec)
  assert btn.is_visible()
  btn.click(timeout=6500)
  page.wait_for_function('!document.querySelector("#actualizar110-'+sec+'").disabled',timeout=27000)
  print('TEST',sec,page.locator('#'+sec+' .live110 [role=status]').text_content()[:335])
  assert page.evaluate("Object.keys(mp91().db.todo().vl).length>=39")
  assert page.evaluate("mp91().db.todo().vl['2026-12-22'].vl.join()")=='12.511875,12.896771,437.7108,98.7836'
  assert page.evaluate("mp91().db.todo().vl['2026-12-24'].vix")==14.82
 print('TEST errores',errs[:5])
 assert not errs,errs
