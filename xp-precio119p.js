/* XP-BRAIN v119-P. Evalúa el envío por el VL de ficha. Conserva los plazos operativos. */
(function(host){
'use strict'
const A=typeof module==='object'?require('./xp-brain118.js'):host.XPBrain118
function decide(a,line){
 if(line.H!=='K'||line.blocked||!line.amount)return A.decide(a,line)
 const c=A.legacy(a,line,'V')
 if(!c.change)return c
 const p=a.final.price.minimum.dist
 const oldMass=A.windowMass(p,c.h),newMass=A.windowMass(p,c.j)
 if(newMass>=oldMass)return {...c,oldMass,newMass,alt:c.j}
 const {op}=a.g,h=c.h,i=line.i
 return {...c,j:h,via:line.H,send:op[h],vl:op[h+A.E[i]],price:op[h+A.P[i]],change:false,oldMass,newMass,alt:c.j,reason:'ventana',known:a.g.pay,margin:h}
}
if(typeof module==='object')module.exports={decide}
else host.XPPrecio119P={decide}
})(typeof window==='undefined'?globalThis:window)
