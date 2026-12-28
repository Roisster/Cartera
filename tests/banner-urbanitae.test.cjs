const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
test('Urbanitae: banner compacto sin dibujo, conserva los tres destinos contables y privacidad',()=>{
 const hero=s.slice(s.indexOf('<div class="ubHero">'),s.indexOf('<details><summary>Balance de la cartera'));
 a.ok(hero);a.doesNotMatch(hero,/<svg|ubFloor/);
 for(const id of ['oUrbanCapital','ubReturned','ubIncome'])a.equal((s.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
 a.match(hero,/Capital pendiente/);a.match(hero,/Capital devuelto/);a.match(hero,/Intereses y rentas netos/);
 a.match(s,/\.ubHero \.ubGrid\{[^}]*minmax\(0,1fr\)/);
 a.match(s,/body\.priv :is\([^)]*#oUrbanCapital/);
});
