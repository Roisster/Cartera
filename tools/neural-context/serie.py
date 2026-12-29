import csv,json,gzip,numpy as np
def series(ver=False):
    p=json.load(gzip.open('/tmp/w/x31/panel.json.gz'));R=[r for r in csv.DictReader(open('/mnt/project-files/niveles-mensuales/x10/datos/historico_diario_fondos.csv'))];o=[]
    for f,k in enumerate(['world','em','small','bond']):
        L=[(a,np.log(b)) for a,b in p['L']['series'][f]];C=[(a,np.log(b)) for a,b in p['C']['series'][f]];M=[(r['fecha'],np.log(float(r[k]))) for r in R if r[k]]
        if ver:
            for n,A,desde,hasta in(('L',L,'2018','2022'),('C',C,'2025-01','2026-12-08')):
                a,m=dict(A),dict(M);d=sorted(x for x in a if x in m and desde<=x<hasta);x,y=np.diff([a[q] for q in d]),np.diff([m[q] for q in d]);print(k,n,len(d),'corr %.4f'%np.corrcoef(x,y)[0,1],'dif media %.6f máx %.4f'%(np.abs(x-y).mean(),np.abs(x-y).max()),'días',d[0],d[-1])
        def une(A,B):
            b=dict(B);c=[d for d,_ in A if d in b][-1] if any(d in b for d,_ in A) else None;assert c;va=dict(A)[c];return [q for q in A if q[0]<=c]+[(d,v-b[c]+va) for d,v in B if d>c]
        s=une(L,M);m=dict(s);c0=next(d for d,_ in C if d in m);s=[q for q in s if q[0]<=c0]+[(d,v-dict(C)[c0]+m[c0]) for d,v in C if d>c0];s=[q for q in s if q[0]<='2026-12-22'];o.append(s)
        if ver:
            d=[a for a,_ in s];assert d==sorted(set(d));r=np.diff([v for _,v in s]);g=np.diff(np.array(d,'datetime64[D]')).astype(int);print('  unida',len(s),d[0],d[-1],'enlaces',c0,'mayor cambio %.3f'%np.abs(r).max(),d[int(np.abs(r).argmax())+1],'hueco máx',g[-1500:].max(),{y:sum(x[:4]==y for x in d) for y in('2021','2022','2023','2024','2025','2026')})
    return o
if __name__=='__main__':series(True)
