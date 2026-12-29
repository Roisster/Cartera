const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('UI10: explicación manual invisible y formulario de precios operativo',()=>{
 const s=read('index.html');
 assert.match(s,/<p[^>]*data-xp-copy="exp"[^>]*>Para añadir o corregir un precio a mano/);
 for(const id of ['vq94C','vq94F','vq94L','vq94B','vq94M'])assert.match(s,new RegExp('id="'+id+'"'));
 assert.match(s,/id="vq94M" role="status"/);
 assert.match(s,/Guardar precios/);
});
test('UI10: sin ocultar controles ni estados con las marcas de copia',()=>{
 const files=['index.html','movimientos.js','xp-nomina.js','xp-entry-c18-view.js','xp-ciclos.js','xp-graham.js','proyeccion.js','escenarios.js'];
 let n=0;
 for(const f of files){
  const tags=read(f).match(/<[^>]*data-xp-copy="exp"[^>]*>/g)||[];
  for(const tag of tags){assert.match(tag,/^<(p|div|span|small|details)\b/);assert.doesNotMatch(tag,/role="(?:status|alert)"|aria-live=/);assert.match(tag,/display:none!important/);n++;}
 }
 assert.ok(n>100);
 assert.match(read('xp-nomina.js'),/class="xpAlert"/);
 assert.match(read('xp-graham.js'),/Suelo no garantizado/);
 assert.match(read('xp-ciclos.js'),/f\(q.level,3\)/);
});
test('UI10: todas las versiones modificadas están en HTML y service worker',()=>{
 const html=read('index.html'),sw=read('sw.js');
 for(const f of ['movimientos.js','xp-nomina.js','xp-entry-c18-view.js','xp-ciclos.js','xp-graham.js','proyeccion.js','escenarios.js','rec-aportacion.js']){
  const re=new RegExp(f.replace('.','\\.')+'\\?v=([\\w.]+)','g');
  const a=[...html.matchAll(re)].map(m=>m[1]),b=[...sw.matchAll(re)].map(m=>m[1]);assert.ok(a.length&&b.length,f);assert.equal(new Set([...a,...b]).size,1,f);
 }
 assert.match(sw,/v120-s10-ui(?:1[0-9]|[2-9][0-9]+)\b/);
});
