import sys;sys.path[:0]=['/home/user/cartera/tools/neural-context/registro','/tmp/w/ctx'];import modelo as r,json,garch as G,calib_base as c,datos,numpy as np
M=json.loads((r.AQUI/'modelos.json').read_text());pp=0.;ma=dict.fromkeys(r.MODELOS,0.);n=0
for s in('historical','real'):
    g=np.load(f'/tmp/w/gpt3/neural-context/pro-model/q_{s}.npz')
    for j in range(0,len(g['f']),7):
        f=int(g['f'][j]);D=str(g['D'][j]);tr=next(t for t in datos.fondos()[f] if any(a==D for a,_ in t[-900:]) or any(a==D for a,_ in t));i=[a for a,_ in tr].index(D)
        if i<259:continue
        q,p=r.predice(M,np.exp([v for _,v in tr[i-259:i+1]]),f);pp=max(pp,np.abs(np.array(p['precio'])-g['pr_precio'][j]).max());sc=g['sc'][j]*c.r5[:,None]
        ref=dict(precio=g['precio'][j]*sc,tipica=g['tip'][j]*sc,red01=c.ev.TFT[f,D][:5],ewma=c.QE[f]*c.EW[f,D]*c.r5[:,None],garch=G.QG[f]*G.G[f,D][:,None]);n+=1
        for k in ma:ma[k]=max(ma[k],float(np.abs(np.array(q[k])-ref[k]).max()))
print('probabilidad: %.1e;'%pp,'paridad con el estudio,',n,'orígenes; diferencia máxima en log-VL:',{k:float('%.1e'%v) for k,v in ma.items()})
