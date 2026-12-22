/* IPCA general de España, base 2025=100. Consulta pública sin enviar datos de cartera. */
(function(host){
'use strict';
const API='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr';
const WEB='https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_minr/default/table?lang=es';
const BACKUP=Object.freeze({'2026-10':105.91,'2026-11':105.09});
const CHECKED='2026-12-22';
const monthOK=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
function url(m){
 if(!monthOK(m))throw Error('Mes inválido');
 return API+'?freq=M&geo=ES&coicop18=TOTAL&unit=I25&time='+encodeURIComponent(m);
}
function decode(j,m){
 if(!monthOK(m)||!j||!Array.isArray(j.id)||!Array.isArray(j.size)||j.id.length!==5||j.size.length!==5)throw Error('Serie no válida');
 const requested={freq:'M',geo:'ES',coicop18:'TOTAL',unit:'I25',time:m};
 let offset=0;
 for(let i=0;i<j.id.length;i++){
  const k=j.id[i],cat=j.dimension?.[k]?.category?.index;
  if(!Object.hasOwn(requested,k)||!cat||!(j.size[i]>0)||!Number.isInteger(j.size[i]))throw Error('Dimensión inesperada');
  const v=Array.isArray(cat)?cat.indexOf(requested[k]):cat[requested[k]];
  if(!Number.isInteger(v)||v<0||v>=j.size[i])throw Error('No coincide mes/país/base/índice');
  offset=offset*j.size[i]+v;
 }
 if(new Set(j.id).size!==5)throw Error('Dimensiones duplicadas');
 const flag=typeof j.status==='string'?j.status:(j.status?.[offset]??'');
 if(flag.trim()!=='')throw Error('Dato marcado como provisional o sujeto a reserva');
 const v=j.value?.[offset];
 if(typeof v!=='number'||!Number.isFinite(v)||v<=0)throw Error('Índice oficial no disponible');
 return {mes:m,nivel:Math.round(v*100)/100,base:2025,serie:'Eurostat prc_hicp_minr / ES / TOTAL / I25',url:WEB,fuente:'Eurostat',fechaConsulta:new Date().toISOString(),actualizado:j.updated||null,archivado:false};
}
async function consultar(m,request=host.fetch.bind(host)){
 const u=url(m);const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),8000);
 try{
  const r=await request(u,{signal:ac.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Error('Consulta no disponible');
  return decode(await r.json(),m);
 }catch(e){
  // Sin red, o con una respuesta sin dato utilizable: el dato oficial ya contrastado, si lo hay para ese mes.
  if(Object.hasOwn(BACKUP,m))return {mes:m,nivel:BACKUP[m],base:2025,serie:'Eurostat prc_hicp_minr / ES / TOTAL / I25',url:WEB,fuente:'Eurostat (dato oficial contrastado)',fechaConsulta:CHECKED,archivado:true};
  throw e;
 }finally{clearTimeout(timer)}
}
const api={url,decode,consultar,WEB};host.XpIpca=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
