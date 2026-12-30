"""Remuestreo circular por fechas comunes a los cuatro fondos"""
import numpy as np
rng=np.random.default_rng(3012)
def pesos(D,n=4000,b=30):
    u,ix=np.unique(D,return_inverse=True);g=len(u);s=rng.integers(0,g,(n,-(-g//b)));k=((s[...,None]+np.arange(b))%g).reshape(n,-1)[:,:g];w=np.stack([np.bincount(a,minlength=g) for a in k]);return w,ix,g
def ic(W_,x,al=.05,sel=None):
    w,ix,g=W_;sel=np.ones(len(x),bool) if sel is None else sel;x=x.reshape(len(x),-1).mean(1)[sel];a=np.bincount(ix[sel],weights=x,minlength=g);c=np.bincount(ix[sel],minlength=g);r=(w@a)/np.maximum(w@c,1);return [round(float(v),5) for v in(x.mean(),*np.quantile(r,[al/2,1-al/2]),*np.quantile(r,[.00625,.99375]))]
