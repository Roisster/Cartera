/* Espera 2 en Sombra (brazo ESP2). Encargo del titular 22/12/2026 (00:32 Madrid): «Añade Espera 2 como brazo de Sombra en la app, sin dinero real».
   Reglas selladas sin cambios (PROTOCOLO_XP-ESPERA 0af496a6…, Maestro p. 263):
   - Revisión: una al mes, con el último cierre común de los cuatro fondos anterior al día 28. Es verificable si ese cierre está a 7 días naturales o menos
     del 28 y hay al menos 10 niveles. Si no lo es (N/D), el contador vuelve a 0 y no hay salida ni reentrada.
   - Señal original de MIX: protección armada, cesta 80/10/10 ≥ 15 % bajo su máximo Y por debajo de la media de sus 10 últimos niveles (incluido el actual).
   - Salida con 3 revisiones seguidas con señal: 50 % de las participaciones de bolsa a bonos (lote). Si la señal cesa, el contador vuelve a 0 y no se desarma.
   - Reentrada: nivel > media → vuelve todo el lote a bolsa 80/10/10. Rearme: en una revisión posterior, con caída < 10 %.
   - Cuota S70/VIX: VIX medio del mes ANTERIOR al de la revisión > 30 y colchón ≥ 10 % → toda a bolsa. Compra contracíclica: caída ≥ 20 % y colchón ≥ 10 %.
   - Sin BAA10Y ni ningún otro filtro.
   Las revisiones salen de tus VL diarios, no de la fecha en que anotas el plan. El plan del mes m usa la revisión de m−1.
   Datos fijos (se renuevan con cada relevo): 10 niveles hasta la revisión del 27/11/2026 y su máximo (panel G28_RES); VL del 27/11/2026 deducidos de los del
   03/12/2026 y del histórico diario del relevo; VIX medio mensual (VIXCLS, FRED). Después de 11/2026, el VIX medio sale de tus VIX apuntados (mínimo 10 días). */
(function(host){
'use strict';
const E2={
 SEN:.15,F:.20,REARME:.10,FRAC:.50,COLCHON:.10,N:10,NEC:3,VIX:30,LIM:7,MIN_VIX:10,
 // Mes de 21 sesiones desde la revisión D: reembolso con el VL de E+2 (3 sesiones después de D), 3 sesiones en efectivo al 0 % y 15 en el destino. 10 pb por traspaso.
 PRE:3/21,POST:15/21,COSTE:.001,
 D:{mes:'2026-11',f:'2026-11-27',L:[4.89612475818743,4.594902863183599,5.018461263064725,5.29305041087399,5.328338509919038,5.361974460477281,5.4589502707169775,5.5179341440198995,5.581218528047754,5.409098262107814],
  MX:5.581218528047754,vl:[12.210455,12.695247,431.6965]},
 VX:{'2026-10':16.89590909,'2026-11':23.72476190},
 S:[],
 sm(m,k){const[y,mm]=m.split('-').map(Number),n=y*12+mm-1+k;return Math.floor(n/12)+'-'+String(n%12+1).padStart(2,'0')},
 dias(a,b){return(Date.parse(b)-Date.parse(a))/864e5},
 // Solo cierres con VL propio de los cuatro fondos ese mismo día (cierre común). Un VL arrastrado de otro día no cuenta.
 deVL(serie){E2.S=serie.map(v=>({f:v.fecha,vl:v.vl.map(Number)})).sort((a,b)=>a.f<b.f?-1:1)},
 // VIX medio de un mes: serie del relevo o, si no está, la media de los VIX que apuntas (mes terminado y 10 días o más). Sin dato: null.
 vixMes(m,apuntados,hoy){if(E2.VX[m]!=null)return{v:E2.VX[m],f:'FRED'};if(hoy&&hoy.slice(0,7)<=m)return null;
  const x=(apuntados||[]).filter(z=>z.f.slice(0,7)===m);return x.length>=E2.MIN_VIX?{v:x.reduce((a,z)=>a+z.v,0)/x.length,f:'media de tus '+x.length+' VIX'}:null},
 nuevo(){return{armado:true,fuera:false,cont:0}},
 // Un paso de la protección. ok = revisión verificable. Devuelve el contador de la revisión (3 en la que vende).
 paso(st,caida,nivel,media,ok){const senal=ok&&caida>=E2.SEN&&nivel<media;let accion='';
  if(st.fuera){if(ok&&nivel>media){accion='REENTRADA';st.fuera=false}}
  else{if(ok&&caida<E2.REARME)st.armado=true;st.cont=st.armado&&senal?st.cont+1:0;
   if(st.cont>=E2.NEC){accion='SALIDA';st.fuera=true;st.armado=false}}
  const cont=st.cont;if(accion==='SALIDA')st.cont=0;
  return{senal,accion,cont,armado:st.armado,fuera:st.fuera}},
 // Todas las revisiones cerradas hasta «hoy» (la del mes se cierra el día 28). La protección empieza a contar en el mes «desde»; antes solo se acumulan niveles.
 revisar(desde,hoy,serie,ini){const S=serie||E2.S,D=ini||E2.D,L=D.L.slice(),out=[],st=E2.nuevo();let MX=D.MX,pv=D.vl,pf=D.f;
  for(let m=E2.sm(D.mes,1);hoy>=m+'-28';m=E2.sm(m,1)){const dia=m+'-28',x=S.findLast(v=>v.f<dia&&v.f>pf);
   let l=L[L.length-1];if(x){l*=.8*x.vl[0]/pv[0]+.1*x.vl[1]/pv[1]+.1*x.vl[2]/pv[2];pv=x.vl;pf=x.f}
   L.push(l);MX=Math.max(MX,l);const u=L.slice(-E2.N),media=u.reduce((a,b)=>a+b,0)/u.length,caida=1-l/MX,ok=L.length>=E2.N&&E2.dias(pf,dia)<=E2.LIM;
   if(m>=desde)out.push(Object.assign({mes:m,f:pf,nivel:l,media,caida,ok},E2.paso(st,caida,l,media,ok)))}
  return out},
 // Cuota del mes. h: posiciones antes de la aportación; B: aportado con IPCA antes de la aportación; caida: la de la revisión (null = sin revisión).
 cuota(a,h,B,caida,vix){const V=h[0]+h[1]+h[2]+h[3],tot=V+a,col=tot>0?1-.7*(B+a)/tot:0,obj=V>0?Math.min(1,Math.max(0,8/3*(1-.7*B/V))):0,W=[.8,.1,.1];
  const miedo=vix!=null&&vix>E2.VIX&&col>=E2.COLCHON,contra=caida!=null&&caida>=E2.F&&col>=E2.COLCHON,todo=miedo||contra;
  const bono=todo?0:Math.min(a,Math.max(0,tot*(1-obj)-h[3])),resto=a-bono,falta=W.map((w,i)=>Math.max(0,obj*tot*w-h[i])),sf=falta[0]+falta[1]+falta[2];
  const x=todo||sf===0?W.map(w=>w*resto):resto<sf?falta.map(z=>z*resto/sf):falta.map((z,i)=>z+(resto-sf)*W[i]);
  return{x:[...x,bono],col,obj,miedo,contra}}
};
host.E2=E2;if(typeof module!=='undefined')module.exports=E2;
})(typeof window==='undefined'?globalThis:window);
