const {test}=require('node:test'),assert=require('node:assert/strict'),{cargar,cartera,registra}=require('./app-simulada.cjs');
const source=(dates,v=31)=>'DATE,OPEN,HIGH,LOW,CLOSE\n'+dates.map(f=>f+',20,50,10,'+v).join('\n');
const make=()=>{const d=cartera({vl:{'2026-12-07':[10,10,10,10],'2026-12-21':[10,10,10,10]}});
 Object.assign(d.s70meses['2026-12'],{valores:[3200,400,400,100],partInicio:[320,40,40,10],base:4100});return d};
test('La fecha de orden y no el mes del plan elige noviembre; enero cambia de año',async()=>{
 const a=await cargar({datos:make()});const V=a.g.XpVixMensual;
 assert.equal(V.month('2026-12-22'),'2026-11');assert.equal(V.month('2027-01-03'),'2026-12');
 assert.ok(V.sessions('2026-11').includes('2026-11-27'));assert.ok(V.sessions('2026-11').includes('2026-11-26'));assert.equal(V.sessions('2026-11').length,21);
 assert.equal(V.sessions('2028-01'),null);
});
test('Mes completo manual: no usa días de diciembre ni sustituye anotaciones',async()=>{
 const a=await cargar({datos:make()}),V=a.g.XpVixMensual,ds=V.sessions('2026-11');
 a.t('VIXD.c='+JSON.stringify(ds.map(f=>({f,v:29})).concat([{f:'2026-12-21',v:99}])));
 const x=a.t("X9.decideWB('2027-01',10000,5000,'2026-12-22')");
 assert.equal(x.vix,29);assert.equal(x.miedo,false);assert.equal(x.mesVix,'2026-11');assert.equal(x.cobertura.manual,ds.length);
 assert.equal(x.cobertura.oficial,0);
});
test('Mes incompleto N/D; importación rellena fechas faltantes, no las escritas; colchón y umbral intactos',async()=>{
 const a=await cargar({datos:make()}),V=a.g.XpVixMensual,ds=V.sessions('2026-11');
 a.t('VIXD.c='+JSON.stringify(ds.slice(0,10).map(f=>({f,v:31}))));
 let x=a.t("X9.decideWB('2027-01',10000,5000,'2026-12-22')");
 assert.equal(x.vix,null);assert.equal(x.miedo,false);
 V.importCSV('2026-11',source(ds,31));
 x=a.t("X9.decideWB('2027-01',10000,5000,'2026-12-22')");
 assert.equal(x.vix,31);assert.equal(x.miedo,true);assert.equal(x.cobertura.manual,10);assert.equal(x.cobertura.oficial,ds.length-10);
 assert.equal(x.cierres[0].origen,'anotación');assert.equal(x.cierres.at(-1).origen,'CSV Cboe importado');
 assert.equal(a.t("X9.decideWB('2027-01',10000,13500,'2026-12-22')").miedo,false);
});
test('No admite CSV parcial, duplicados ni dato en festivo; no sustituye un conflicto manual',async()=>{
 const a=await cargar({datos:make()}),V=a.g.XpVixMensual,ds=V.sessions('2026-11');
 assert.throws(()=>V.parseCsv(source(ds.slice(0,-1)), '2026-11'),/incompleto/);
 assert.throws(()=>V.parseCsv(source(ds.concat(ds[0])),'2026-11'),/duplicado/);
 assert.throws(()=>V.parseCsv(source(ds.concat('2026-11-29')),'2026-11'),/fuera/);
 V.importCSV('2026-11',source(ds,31));a.t('VIXD.c='+JSON.stringify([{f:ds[0],v:29}]));
 const x=a.t("X9.decideWB('2027-01',10000,5000,'2026-12-22')");
 assert.equal(x.vix,null);assert.equal(x.miedo,false);assert.equal(x.cobertura.conflictos[0],ds[0]);
 assert.equal(a.t('VIXD.c[0].v'),29);
});
test('Fallo directo y consulta a copia Cboe vía DataHub sin enviar datos de cartera',async()=>{
 const a=await cargar({datos:make()}),V=a.g.XpVixMensual,ds=V.sessions('2026-11'),calls=[];
 a.g.fetch=async (url,options)=>{calls.push(url);assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');if(url===V.direct)throw Error('CORS');return {ok:true,text:async()=>source(ds,31)}};
 await V.request('2026-11',true);
 assert.deepEqual(calls,[V.direct,V.mirror]);
 const x=a.t("X9.decideWB('2027-01',10000,5000,'2026-12-22')");
 assert.equal(x.vix,31);assert.equal(x.cobertura.oficial,ds.length);assert.equal(x.miedo,true);
 assert.match(x.fuente,/DataHub/);
 const saved=a.datos();assert.equal(Object.keys(saved.s70meses).length,1);assert.equal(saved.vl['2026-12-21'].vix,undefined);
});
test('Plan nuevo guarda exactamente la media y sus cierres; plan existente nunca se reescribe',async()=>{
 const d=make(),a=await cargar({datos:d}),V=a.g.XpVixMensual,ds=V.sessions('2026-11');
 const old=JSON.stringify(a.datos().s70meses['2026-12']);
 V.importCSV('2026-11',source(ds,31));
 await registra(a,1000,100);
 const res=a.datos().s70meses['2027-01'];assert.ok(res);assert.equal(res.x9.vix,31);assert.equal(res.x9.miedo,true);
 assert.equal(res.x9.cierres.length,ds.length);assert.equal(JSON.stringify(a.datos().s70meses['2026-12']),old);
});
test('Rectificación oficial C2026120701: conservar las anotaciones, marcar discrepancia y no activar VIX',async()=>{
 const a=await cargar({datos:make()}),V=a.g.XpVixMensual,ds=V.sessions('2026-11');
 const corrected=source(ds,24).replace('2026-11-27,20,50,10,24','2026-11-27,20,50,10,23.76').replace('2026-11-30,20,50,10,24','2026-11-30,20,50,10,21.85');
 V.importCSV('2026-11',corrected);
 a.t("VIXD.c=[{f:'2026-11-27',v:23.81},{f:'2026-11-30',v:21.96}]");
 const x=a.t("X9.decideWB('2027-01',10000,5000,'2026-12-22')");
 assert.equal(x.vix,null);assert.equal(x.miedo,false);
 assert.equal(JSON.stringify(x.cobertura.conflictos),JSON.stringify(['2026-11-27','2026-11-30']));
 assert.equal(a.t('VIXD.c[0].v'),23.81);assert.equal(a.t('VIXD.c[1].v'),21.96);
 assert.ok(ds.includes('2026-11-26'),'VIX publica cotización en festivos con sesión global');
});
