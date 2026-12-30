"""NEURAL-PATTERNS-01 · detectores causales de figuras sobre VL diarios (solo cierres: no hay velas ni volumen).
Motor secuencial: paso(p) recibe el cierre de hoy y nunca ve los siguientes. Un giro se conoce cuando el precio
retrocede k·σ desde el extremo (`conf`), no el día del extremo (`i`). La figura nace cuando se confirma su último giro.
Estados: incompleta -> confirmada | invalidada | caducada; confirmada -> falsa (si vuelve dentro en 10 sesiones).
sesgo: +1 alcista, -1 bajista, 0 sin dirección hasta que rompe."""
import math
FAM=['hch','doble','triangulo','canal','consolidacion']
# Tolerancias geométricas fijadas a priori. K y QBOX se calibran en calibra.py con 2004–2014 sin mirar resultados.
CFG=dict(K=[2.,3.5,6.],LBOX=[10,20,40],QBOX=[1.,1.,1.],delta=.5,falsa=10,tol_doble=.25,cabeza=.20,tol_hombro=.40,tol_cuello=.40,sim=(.33,3.),tri=.70,canal=(.80,1.25),plano=.15,conten=.10,impulso=1.,cad=1.5)
class Giros:
    """zigzag en unidades de σ60 conocida ese día"""
    def __init__(s,k):s.k=k;s.P=[];s.hi=s.lo=None;s.d=0
    def paso(s,t,p,sg):
        """devuelve el giro recién confirmado o None: (tipo, i, precio, conf)"""
        if s.hi is None:s.hi=s.lo=(p,t);return None
        if p>s.hi[0]:s.hi=(p,t)
        if p<s.lo[0]:s.lo=(p,t)
        u=s.k*sg;g=None
        if s.d>=0 and s.hi[0]-p>=u and (s.d>0 or s.hi[1]>=s.lo[1]):g=(1,s.hi[1],s.hi[0],t);s.d=-1;s.lo=(p,t)
        elif s.d<=0 and p-s.lo[0]>=u and (s.d<0 or s.lo[1]>=s.hi[1]):g=(-1,s.lo[1],s.lo[0],t);s.d=1;s.hi=(p,t)
        if g:s.P.append(g);s.P=s.P[-8:]
        return g
def recta(a,b):
    m=(b[2]-a[2])/(b[1]-a[1]);return (m,a[2]-m*a[1])
en=lambda r,t:r[0]*t+r[1]
class Motor:
    def __init__(s,cfg=None):
        s.c={**CFG,**(cfg or {})};s.p=[];s.r=[];s.g=[Giros(k) for k in s.c['K']];s.act={};s.cola=[];s.ev=[];s.n=0;s.sig=[]
    # ---------- ciclo de vida
    def emite(s,o,e,t):
        o['estado']=e;o['t_'+e]=t;s.ev.append(dict(id=o['id'],estado=e,t=t,sesgo=o['sesgo'],precio=s.p[t]))
    def nace(s,t,fam,esc,sesgo,anc,sup,inf,cad,alto,fuerza,sub,**x):
        k=(fam,esc,sub if fam in('hch','doble') else '');v=s.act.get(k)
        if v and v['estado']=='incompleta':
            if fam=='consolidacion':return
            s.emite(v,'sustituida',t)
        elif v and v['estado']=='confirmada' and t-v['t_confirmada']<s.c['falsa']:s.cola.append(v)   # se sigue vigilando su posible falsa rotura
        s.n+=1;o=dict(id=s.n,fam=fam,sub=sub,esc=esc,sesgo0=sesgo,sesgo=sesgo,anclas=anc,sup=sup,inf=inf,t0=anc[0][1],t_nace=t,cad=cad,alto=alto,fuerza=round(min(1,max(0,fuerza)),4),**x);s.act[k]=o;s.todas.append(o);s.emite(o,'incompleta',t)
    todas=None
    def vigila(s,t,p,sg):
        d=s.c['delta']*sg
        s.cola=[o for o in s.cola if t-o['t_confirmada']<=20]
        for o in [*s.act.values(),*s.cola]:
            if o['t_nace']==t:continue
            if o['estado']=='incompleta':
                a=en(o['sup'],t) if o['sup'] else None;b=en(o['inf'],t) if o['inf'] else None;up=a is not None and p>a+d;dn=b is not None and p<b-d
                if up or dn:
                    z=1 if up else -1
                    if o['fam'] in('hch','doble') and z!=o['sesgo0']:s.emite(o,'invalidada',t)
                    else:o['sesgo']=z;o['linea']=o['sup'] if up else o['inf'];o['fuerza_rotura']=round(abs(p-en(o['linea'],t))/sg,4);s.emite(o,'confirmada',t)
                elif t>o['cad']:s.emite(o,'caducada',t)
            elif o['estado']=='confirmada':
                l=en(o['linea'],t)
                if t-o['t_confirmada']<=s.c['falsa']:
                    if (l-p)*o['sesgo']>d:s.emite(o,'falsa',t)
    # ---------- geometría
    def figuras(s,t,e,sg):
        P=s.g[e].P;c=s.c
        if len(P)>=4:
            z=P[-1][0];a0,a,b,d=P[-4:]      # d = último giro (tipo z); a = giro anterior del mismo tipo; b = valle intermedio
            alto=z*((a[2]+d[2])/2-b[2]);dif=abs(a[2]-d[2])
            if alto>0 and dif<=c['tol_doble']*alto and z*(b[2]-a0[2])>=0 :
                tope=z*max(z*a[2],z*d[2]);cu=(0.,b[2]);te=(0.,tope);s.nace(t,'doble',e,-z,[a0,a,b,d],te if z>0 else cu,cu if z>0 else te,d[1]+c['cad']*(d[1]-a[1])+5,alto/sg,1-dif/(c['tol_doble']*alto)*.5,'techo' if z>0 else 'suelo')
        if len(P)>=5:
            z=P[-1][0];h1,l1,ca,l2,h2=P[-5:];cu=recta(l1,l2);al=z*(ca[2]-en(cu,ca[1]));a1=z*(h1[2]-en(cu,h1[1]));a2=z*(h2[2]-en(cu,h2[1]));q=(h2[1]-ca[1])/max(ca[1]-h1[1],1)
            if al>0 and min(a1,a2)>0 and al-max(a1,a2)>=c['cabeza']*al and abs(h1[2]-h2[2])<=c['tol_hombro']*al and abs(l1[2]-l2[2])<=c['tol_cuello']*al and c['sim'][0]<=q<=c['sim'][1]:
                te=(0.,ca[2]);f=1-.4*abs(h1[2]-h2[2])/(c['tol_hombro']*al)-.3*abs(l1[2]-l2[2])/(c['tol_cuello']*al)-.3*abs(math.log(q))/math.log(3)
                s.nace(t,'hch',e,-z,[h1,l1,ca,l2,h2],te if z>0 else cu,cu if z>0 else te,h2[1]+c['cad']*(h2[1]-ca[1])+5,al/sg,f,'hch' if z>0 else 'hch invertido')
        if len(P)>=4:
            A=P[-4:];H=[x for x in A if x[0]>0];L=[x for x in A if x[0]<0];su,li=recta(*H),recta(*L);i0,i1=A[0][1],A[-1][1];w0,w1=en(su,i0)-en(li,i0),en(su,i1)-en(li,i1)
            if w0>0 and w1>0:
                w=(w0+w1)/2;fuera=max(max(s.p[j]-en(su,j),en(li,j)-s.p[j]) for j in range(i0,t+1));q=w1/w0;dur=i1-i0;ms,ml=su[0]*dur/w0,li[0]*dur/w0;pl=c['plano']
                if fuera<=c['conten']*w:
                    if q<=c['tri'] and ms<=pl and ml>=-pl:
                        ap=i0+dur*w0/(w0-w1);sub='ascendente' if abs(ms)<=pl<ml else 'descendente' if abs(ml)<=pl<-ms else 'simétrico'
                        s.nace(t,'triangulo',e,{'ascendente':1,'descendente':-1}.get(sub,0),A,su,li,min(ap,i1+c['cad']*dur),w0/sg,1-max(fuera,0)/(c['conten']*w)*.5-.5*q/c['tri'],sub)
                    elif c['canal'][0]<=q<=c['canal'][1]:
                        m=(su[0]+li[0])/2*dur/w;s.nace(t,'canal',e,0,A,su,li,i1+c['cad']*dur,w/sg,1-max(fuera,0)/(c['conten']*w)*.5-.5*abs(math.log(q))/math.log(1.25),'alcista' if m>.35 else 'bajista' if m<-.35 else 'lateral')
    def caja(s,t,sg):
        c=s.c
        for e,L in enumerate(c['LBOX']):
            if t<2*L:continue
            v=s.p[t-L+1:t+1];a,b=max(v),min(v);w=(a-b)/(sg*L**.5)
            o=s.act.get(('consolidacion',e,''))
            if w<=c['QBOX'][e] and not(o and (o['estado']=='incompleta' or t-L+1<=o['t_nace'])):
                im=(s.p[t-L+1]-s.p[t-2*L+1])/(sg*L**.5);sub='tras subida' if im>c['impulso'] else 'tras caída' if im<-c['impulso'] else 'sin impulso';ia,ib=v.index(a)+t-L+1,v.index(b)+t-L+1;A=sorted([(1,ia,a,t),(-1,ib,b,t)],key=lambda x:x[1])
                s.nace(t,'consolidacion',e,{'tras subida':1,'tras caída':-1}.get(sub,0),A,(0.,a),(0.,b),t+2*L,(a-b)/sg,1-w/c['QBOX'][e]*.5,sub);s.todas[-1]['t0']=t-L+1
    def paso(s,p):
        """p = logaritmo del cierre de hoy"""
        if s.todas is None:s.todas=[]
        t=len(s.p);s.p.append(float(p))
        if t:s.r.append(s.p[-1]-s.p[-2])
        w=s.r[-60:]
        if len(w)<60:s.sig.append(None);return
        m=sum(w)/60;sg=max((sum((x-m)**2 for x in w)/60)**.5,3e-4);s.sig.append(sg)
        s.vigila(t,p,sg)
        for e,g in enumerate(s.g):
            if g.paso(t,p,sg):s.figuras(t,e,sg)
        s.caja(t,sg)
    # ---------- entradas para la red: 5 familias × 8, solo con el estado de hoy
    def entradas(s):
        t=len(s.p)-1;sg=s.sig[t];o=[]
        for f in FAM:
            C=[x for x in [*s.act.values(),*s.cola] if x['fam']==f];x=[0.]*8
            I=[q for q in C if q['estado']=='incompleta'];K=[q for q in C if 't_confirmada' in q and t-q['t_confirmada']<=20];F=[q for q in C if q['estado']=='falsa' and t-q['t_falsa']<=20]
            if I:
                q=max(I,key=lambda q:(q['t_nace'],q['esc']));a=en(q['sup'],t);b=en(q['inf'],t);u=sg*5**.5
                x[0]=1.;x[1]=q['sesgo0']*q['fuerza'];x[2]=max(-4,min(4,(a-s.p[t])/u));x[3]=max(-4,min(4,(s.p[t]-b)/u));x[4]=math.log1p(t-q['t0'])/5
            if K:
                q=max(K,key=lambda q:(q['t_confirmada'],q['esc']));x[5]=q['sesgo']*math.exp(-(t-q['t_confirmada'])/5);x[6]=max(-4,min(4,(s.p[t]-en(q['linea'],t))/(sg*5**.5)))
            if F:
                q=max(F,key=lambda q:(q['t_falsa'],q['esc']));x[7]=-q['sesgo']*math.exp(-(t-q['t_falsa'])/5)
            o+=x
        return o
NOMBRES=[f'{f}:{n}' for f in FAM for n in('incompleta','sesgo×fuerza','distancia al techo','distancia al suelo/cuello','duración','confirmada (signo, decae)','distancia a la línea rota','falsa ruptura (signo, decae)')]
def recorre(lp,cfg=None,ent=True):
    m=Motor(cfg);X=[]
    for p in lp:m.paso(p);X.append(m.entradas() if ent and m.sig[-1] else [0.]*40)
    return m,X
