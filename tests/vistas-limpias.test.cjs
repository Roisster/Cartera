const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),x=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)};
assert.doesNotMatch(src,/Ver gráfica avanzada/);
assert.match(src,/<button type="button" id=projectionView hidden>Proyecciones/);
assert.match(src,/\$\('projectionView'\).hidden=!home/);
assert.doesNotMatch(src,/<button[^>]+id=balanceMode/);
assert.match(src,/home114Mode=on\?'projection':'value';drawHome114\(\)/);
assert.match(src,/home114Satellite=false;home114Vix=false/);
assert.match(src,/#home114\.xp-pro-only193 #home114Modes/);
function node(){let classes=new Set();return {id:'',hidden:false,children:[],classList:{add(...x){x.forEach(v=>classes.add(v))},remove(...x){x.forEach(v=>classes.delete(v))},contains(x){return classes.has(x)}},append(x){this.children.push(x);x.parent=this},remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)},querySelector(x){return this.children.find(c=>('#'+c.id)===x)}}}
let calls=[],slot=node(),origin=node(),head=node();origin.id='home114';origin.classList.add('legacy177');origin.querySelector=s=>s==='.monthLevelHead'?head:head.querySelector(s);
let ctx=vm.createContext({home:true,slot,origin,document:{createElement:()=>node()},window:{XPHomeProjection193:on=>calls.push(on),dispatchEvent:()=>{}},Event:function(){},requestAnimationFrame:f=>f(),render:()=>{},full:()=>slot.classList.remove('zoom177')});
vm.runInContext(x('let projectionOpen193=false',"$('projectionView').onclick="),ctx);
assert.equal(ctx.projection193(true),true);assert(slot.hidden);assert(!origin.classList.contains('legacy177'));assert(origin.classList.contains('xp-pro-only193'));assert(head.querySelector('#xpBack193'));
assert.equal(ctx.projection193(false),true);assert(!slot.hidden);assert(origin.classList.contains('legacy177'));assert(!origin.classList.contains('xp-pro-only193'));assert(!head.querySelector('#xpBack193'));assert.deepEqual(calls,[true,false]);
ctx.home=false;assert.equal(ctx.projection193(true),false);assert(!slot.hidden);assert.deepEqual(calls,[true,false]);
console.log('PASS: Inicio alterna beneficio/proyecciones en exclusiva; no hay acceso duplicado ni selector de saldo; Núcleo y fondos no abren proyección.');
