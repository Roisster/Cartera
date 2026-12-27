import shutil
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which("google-chrome"))
 page=b.new_page(viewport={'width':390,'height':844},timezone_id='Europe/Madrid')
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)[:160]))
 for attempt in range(6):
  page.goto('https://roisster.github.io/Cartera/?v=111&check='+str(attempt)+'#inicio',wait_until='domcontentloaded')
  if page.evaluate('!!document.querySelector(\'script[src="./xp-precios.js?v=2"]\')'):break
  page.wait_for_timeout(8000)
 page.wait_for_function("document.querySelector('#inicio .live110 summary')?.textContent.includes('Automático')",timeout=25000)
 def check():
  print('TEST',page.locator('#inicio .live110 summary').text_content(),errs)
  return page.evaluate("mp91().db.todo()")
 a=check()
 assert len(a['vl'])>=39
 assert a['vl']['2026-12-22']['vl']==[12.511875,12.896771,437.7108,98.7836]
 page.locator('#actualizar110-inicio').click()
 page.wait_for_function("document.querySelector('#inicio .live110 summary')?.textContent.includes('Manual')")
 assert check()==a
 page.reload()
 page.wait_for_function("document.querySelector('#inicio .live110 summary')?.textContent.includes('Automático')")
 assert check()==a and not errs
