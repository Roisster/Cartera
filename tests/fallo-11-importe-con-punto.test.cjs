// Fallo 11: en Invertir, «2.000» son dos mil euros. Se ejecuta el botón «Siguiente: analizar» de index.html con el lector de importes de la app.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),{cargar}=require('./app-simulada.cjs');
const src=fs.readFileSync(process.env.INDEX||path.join(__dirname,'../index.html'),'utf8'),i=src.indexOf("$('pz94B').addEventListener('click'"),boton=src.slice(i,src.indexOf('\n',i));
(async()=>{const app=await cargar();
 const lee=t=>{let pulsar,pedido=null;const el={pz94A:{value:t},pz94E:{textContent:''},pz94Modo:{},pz94B:{addEventListener:(_,f)=>{pulsar=f}}};
  vm.runInNewContext(boton,{$:id=>el[id],window:{mp91:()=>app.t('window.mp91()')},modoTxt:()=>'',tactica:()=>0,analiza:v=>(pedido=v),pinta(){}});pulsar();return{pedido,aviso:el.pz94E.textContent}};
 for(const [t,v] of [['2.000',2000],['2.000,50',2000.5],['2000',2000],['2000,5',2000.5],['1.234.567',1234567],['12.34',12.34],['2 000 €',2000]])assert.equal(lee(t).pedido,v,t);
 for(const t of ['1.5000','2,000','abc','','-5','0'])assert.equal(lee(t).pedido,null,'«'+t+'» no se reparte'),assert.match(lee(t).aviso,/Escribe la cantidad|más de dos decimales/);
 console.log('PASS: el importe se lee como se escribe en español');
})().catch(e=>{console.error(e);process.exit(1)});
