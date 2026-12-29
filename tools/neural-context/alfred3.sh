# uso: alfred3.sh SERIE  -> historia completa de revisiones (ALFRED, formulario público)
s=$1; u="https://alfred.stlouisfed.org/series/downloaddata?seid=$s"; h=al/$s.f.html
curl -sS -m 40 -c al/$s.ck -o $h "$u" || exit 1
python3 - $s <<'P' > al/$s.post
import re,sys,urllib.parse as Q
h=open(f'al/{sys.argv[1]}.f.html').read();V=sorted(set(re.findall(r'<option value="(\d{4}-\d{2}-\d{2})"',h)));g=lambda n:re.search(n+r'\]"[^>]*value="([^"]+)"',h)[1]
d=[('form[units]','lin'),('form[obs_start_date]',max(g('obs_start_date'),'2001-01-01')),('form[obs_end_date]',g('obs_end_date'))]+[('form[selected_vintage_dates][]',v) for v in V if v>='2003-01-01']+[('form[entered_vintage_dates]',''),('form[file_type]','1'),('form[file_format]','csv'),('form[download_data]','')]
t=re.search(r'name="form\[_token\]"[^>]*value="([^"]+)"',h)
if t:d.append(('form[_token]',t[1]))
print(Q.urlencode(d),end='')
P
curl -sS -m 80 -b al/$s.ck -o alz/$s.zip -w "$s %{http_code} %{size_download} %{time_total}\n" --data @al/$s.post "$u"
