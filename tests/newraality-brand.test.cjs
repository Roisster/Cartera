const test=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('newralitee: identity consistently visible, three logo placements, routes and storage retained',()=>{
 const html=read('index.html'),sw=read('sw.js'),manifest=JSON.parse(read('manifest.webmanifest'));
 a.equal(manifest.name,'newralitee');a.equal(manifest.short_name,'newralitee');a.equal(manifest.start_url,'./#inicio');a.equal(manifest.scope,'./');
 a.match(html,/<title>newralitee<\/title>/);
 a.match(html,/apple-mobile-web-app-title" content="newralitee"/);
 a.equal((html.match(/class="nr-mark"/g)||[]).length,3);
 a.equal((html.match(/class="nr-word">newralitee</g)||[]).length,2);
 a.match(html,/id='navX110'|id="navX110"/);a.match(html,/href="#neural"/);a.match(html,/href="#radar"/);
 a.match(html,/motorPatrimonial\.xperity\.cma\.v1/);
 a.match(read('xp-nomina.js'),/xperity\.nomina105\.plazo/);
 a.match(read('proyeccion.js'),/xperity-referencias-v1/);
 a.match(read('xp-envios.js'),/@xperity\.local/);
 for(const u of ['manifest.webmanifest?v=26','icon-180.png?v=25','xp-envios.js?v=120s10ui26','xp-nomina.js?v=122s10ui26','proyeccion.js?v=16']){a.ok(html.includes(u),u);a.ok(sw.includes(u),u)}
 for(const icon of manifest.icons){const buf=fs.readFileSync(path.join(__dirname,'..',icon.src));const expected=Number(icon.sizes.split('x')[0]);a.equal(buf.readUInt32BE(16),expected);a.equal(buf.readUInt32BE(20),expected);}
});
