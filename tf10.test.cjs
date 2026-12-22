const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const src=html.match(/^const TF=\{[\s\S]*?\?TF\.D\.s\.slice\(\):null\}\};$/m)[0];
const TF=new Function(src+';return TF')();
test('Empalme 30/11 → 03/12/2026 del World: solo en el primer plan tras el inicio',()=>{
 const L=TF.inicio('2026-12'),l0=L.at(-1);assert.equal(l0,13538.8);
 // VL del World en el histórico diario del relevo: 9,069197539 (30/11) y 9,219047868 (03/12)
 assert.ok(Math.abs(TF.D.emp-9.219047868/9.069197539)<1e-9);
 L.push(TF.sig(l0,0,1));assert.ok(Math.abs(L.at(-1)/l0-1.016522998)<1e-12);
 L.push(TF.sig(L.at(-1),.01,2));assert.ok(Math.abs(L.at(-1)/L.at(-2)-1.01)<1e-12);
 assert.equal(TF.inicio('2026-12').at(-1),13538.8);// no modifica los datos fijos
});
test('Regla de TF10 sin cambios: World por encima de su media de 10 cierres',()=>{
 assert.equal(TF.N,10);assert.equal(TF.COSTE,.001);assert.equal(TF.senal(TF.inicio('2026-12')),true);
 assert.equal(TF.senal([1,1,1,1,1,1,1,1,1,.9]),false);assert.equal(TF.inicio('2027-01'),null);
});
