/* XP-REC por fondo (X15, modelo V). EXPERIMENTAL: solo informa. No genera órdenes ni entra en S70/VIX.
   Estima, por ISIN, la distribución del VL a 5, 21 y 63 días laborables y la probabilidad de bajar del precio medio de compra,
   contando solo los VL a los que se puede comprar: el de dos laborables después del último conocido y los siguientes.
   La predicción direccional por ISIN (modelo D) no mejoró a V en la validación de X15 y no se usa aquí.
   Cuantiles congelados con el panel del proyecto, 04/2003–12/2021. La reserva 2022–2026 no se ha usado. */
(function(host){
'use strict';
const enNode=typeof module!=='undefined'&&module.exports,C=enNode?require('./rec-caida.js'):host.XpRecCaida;
// calendario-orden.js se carga después: se busca al usarlo, no al cargar.
const cal=()=>enNode?require('./calendario-orden.js'):host.XpOrdenX11;
const VERSION='REC-FONDO-V-v1',KEY='xp.rec.fondos.v1',RETRASO=2,MIN_VARIACIONES=12,HUECO=10,CERO='0'.repeat(64);
// s0: volatilidad diaria histórica. sube: frecuencia con la que el VL acabó más alto. r y m: percentiles 0 a 100, en milésimas de volatilidad·√plazo, de la variación final y del punto más bajo.
const D={
 IE000ZYRH0Q7:{s0:0.00983,h:{5:{sube:0.5792,r:[-10245,-4080,-3379,-2928,-2532,-2343,-2165,-2009,-1891,-1761,-1623,-1486,-1402,-1312,-1215,-1134,-1064,-1008,-937,-871,-824,-772,-726,-667,-619,-576,-531,-489,-433,-397,-357,-311,-280,-237,-190,-158,-123,-98,-64,-32,-8,25,59,91,123,153,176,203,233,264,284,314,339,368,396,419,452,481,508,541,568,591,619,648,679,708,742,763,798,824,850,878,907,935,963,996,1024,1059,1098,1139,1175,1221,1254,1290,1330,1368,1409,1445,1505,1561,1625,1702,1772,1819,1906,1969,2088,2235,2423,2726,4504],m:[-10245,-4527,-3597,-3125,-2864,-2616,-2463,-2302,-2180,-2071,-1974,-1897,-1815,-1728,-1646,-1598,-1508,-1449,-1397,-1342,-1290,-1241,-1195,-1151,-1102,-1062,-1026,-988,-952,-912,-878,-853,-821,-789,-751,-726,-689,-658,-629,-599,-575,-547,-523,-493,-468,-445,-421,-392,-374,-355,-338,-310,-291,-273,-249,-222,-197,-175,-153,-129,-111,-92,-69,-52,-34,-19,3,23,44,60,78,97,119,142,161,185,204,226,247,271,292,320,352,381,405,438,472,507,547,583,615,662,716,763,810,868,961,1057,1177,1352,2478]},
  21:{sube:0.6238,r:[-13033,-3739,-2786,-2357,-2115,-1916,-1719,-1561,-1445,-1310,-1193,-1098,-1010,-944,-874,-788,-742,-698,-651,-603,-555,-514,-469,-431,-397,-356,-323,-293,-268,-238,-203,-171,-139,-99,-71,-49,-22,3,28,55,88,115,137,163,191,208,231,249,270,296,324,351,370,389,417,447,471,493,517,548,571,594,619,643,672,699,722,747,772,796,819,838,863,888,918,943,975,1012,1051,1090,1126,1154,1187,1214,1258,1288,1322,1356,1403,1449,1508,1559,1604,1657,1707,1803,1930,2032,2142,2360,3086],m:[-13033,-4375,-3595,-3144,-2860,-2585,-2312,-2124,-2001,-1913,-1831,-1749,-1648,-1576,-1501,-1460,-1415,-1370,-1318,-1281,-1239,-1208,-1165,-1127,-1093,-1067,-1041,-1009,-977,-953,-927,-895,-876,-848,-817,-789,-764,-741,-721,-698,-674,-658,-626,-601,-582,-560,-538,-513,-493,-475,-462,-441,-427,-410,-397,-380,-363,-348,-327,-310,-293,-281,-266,-250,-229,-217,-194,-178,-164,-150,-133,-113,-98,-86,-70,-54,-42,-24,-12,5,21,37,52,69,84,101,117,136,151,172,195,214,236,265,298,330,371,420,497,594,1209]},
  63:{sube:0.6971,r:[-8689,-3508,-2673,-2229,-1971,-1725,-1577,-1430,-1307,-1189,-1071,-993,-911,-831,-754,-688,-628,-567,-509,-465,-419,-364,-322,-285,-238,-198,-168,-125,-88,-48,-2,35,70,99,136,168,200,231,259,294,327,352,372,393,413,439,462,483,509,537,557,577,597,613,634,653,674,695,717,740,760,783,802,822,848,866,885,907,932,957,978,1004,1031,1055,1077,1099,1126,1157,1186,1218,1244,1275,1306,1346,1368,1399,1433,1473,1512,1572,1615,1668,1722,1782,1838,1906,1971,2061,2161,2302,3098],m:[-11105,-5065,-3524,-3010,-2717,-2476,-2300,-2140,-2035,-1945,-1858,-1772,-1700,-1622,-1548,-1481,-1403,-1324,-1273,-1219,-1165,-1139,-1104,-1071,-1037,-1011,-978,-948,-918,-891,-861,-839,-818,-795,-768,-748,-724,-704,-684,-664,-646,-626,-613,-596,-574,-555,-540,-521,-507,-493,-470,-451,-436,-424,-412,-396,-383,-367,-346,-331,-313,-302,-290,-274,-260,-248,-237,-225,-211,-199,-186,-174,-163,-153,-141,-129,-115,-103,-92,-80,-67,-54,-44,-31,-20,-8,6,18,33,46,60,72,85,100,119,140,172,210,244,310,698]}}},
 IE000QAZP7L2:{s0:0.011651,h:{5:{sube:0.5535,r:[-9540,-3922,-3226,-2870,-2576,-2383,-2218,-2041,-1894,-1765,-1662,-1570,-1455,-1380,-1300,-1222,-1156,-1087,-1033,-963,-902,-870,-802,-763,-701,-646,-612,-573,-531,-490,-441,-406,-372,-341,-305,-269,-241,-210,-175,-138,-95,-65,-33,-3,39,67,103,134,159,194,220,251,277,299,333,358,392,425,458,485,513,545,585,614,644,679,715,754,794,827,864,897,924,957,1004,1033,1065,1099,1130,1172,1220,1256,1298,1344,1375,1422,1474,1531,1602,1653,1744,1820,1888,1980,2083,2179,2330,2499,2719,3043,4123],m:[-10223,-4334,-3543,-3131,-2838,-2640,-2507,-2364,-2266,-2156,-2048,-1929,-1846,-1754,-1688,-1621,-1549,-1483,-1429,-1360,-1312,-1269,-1225,-1175,-1147,-1106,-1056,-1023,-984,-956,-925,-906,-873,-842,-814,-783,-746,-716,-686,-659,-631,-605,-579,-556,-535,-508,-482,-456,-431,-412,-389,-362,-337,-312,-296,-275,-254,-234,-214,-194,-173,-152,-132,-105,-81,-59,-39,-15,9,35,53,79,107,128,157,185,210,235,270,285,324,352,377,412,441,474,505,545,600,643,677,723,771,812,864,937,1016,1102,1211,1422,2759]},
  21:{sube:0.6069,r:[-6625,-3978,-3150,-2685,-2367,-2099,-1907,-1707,-1593,-1479,-1378,-1293,-1222,-1138,-1064,-995,-921,-858,-806,-764,-712,-674,-633,-596,-553,-510,-463,-430,-390,-351,-307,-270,-224,-187,-161,-119,-92,-65,-26,7,37,75,103,128,155,179,216,235,262,290,317,343,370,398,430,459,488,517,539,570,599,629,649,677,698,724,748,779,803,827,858,893,918,944,972,1009,1030,1066,1098,1121,1155,1194,1234,1262,1305,1340,1391,1433,1477,1520,1586,1629,1699,1770,1862,1967,2046,2164,2335,2564,4849],m:[-6625,-4456,-3882,-3341,-3062,-2789,-2533,-2382,-2219,-2089,-1987,-1885,-1770,-1674,-1596,-1528,-1474,-1419,-1362,-1311,-1257,-1217,-1181,-1149,-1109,-1078,-1040,-1010,-986,-952,-920,-886,-853,-822,-796,-766,-732,-711,-689,-663,-642,-620,-601,-584,-567,-545,-525,-509,-486,-467,-456,-439,-422,-406,-386,-370,-353,-340,-324,-308,-294,-277,-264,-249,-238,-222,-212,-194,-177,-159,-146,-130,-116,-101,-85,-70,-58,-41,-27,-9,8,26,42,64,85,104,119,138,164,180,208,234,265,303,328,363,402,447,500,587,976]},
  63:{sube:0.6645,r:[-6239,-4034,-2945,-2446,-2174,-2036,-1867,-1750,-1656,-1530,-1419,-1325,-1222,-1146,-1084,-996,-926,-842,-742,-647,-564,-496,-454,-413,-366,-317,-267,-231,-192,-159,-127,-90,-53,-21,5,38,69,104,131,156,183,215,234,264,293,331,362,385,414,449,483,508,533,558,578,598,627,655,677,710,736,763,788,818,848,872,910,934,960,996,1020,1051,1082,1105,1140,1175,1196,1225,1254,1282,1314,1338,1373,1407,1435,1465,1501,1545,1586,1632,1681,1732,1801,1863,1945,2027,2119,2256,2394,2621,3712],m:[-7738,-5372,-4046,-3424,-2993,-2661,-2455,-2346,-2234,-2139,-2057,-1957,-1867,-1804,-1737,-1670,-1612,-1545,-1485,-1418,-1367,-1317,-1267,-1225,-1178,-1132,-1091,-1049,-1000,-959,-926,-891,-853,-822,-785,-756,-722,-695,-672,-648,-627,-607,-587,-572,-548,-530,-512,-491,-474,-453,-433,-419,-405,-388,-377,-366,-351,-337,-324,-312,-299,-284,-273,-263,-252,-239,-226,-218,-207,-195,-183,-171,-160,-149,-141,-131,-124,-109,-94,-82,-71,-60,-48,-36,-22,-11,4,17,30,45,61,78,96,114,136,170,189,219,257,309,563]}}},
 IE00B42W4L06:{s0:0.010657,h:{5:{sube:0.5722,r:[-10399,-4250,-3426,-3092,-2655,-2392,-2205,-2039,-1926,-1741,-1657,-1556,-1422,-1354,-1279,-1174,-1109,-1046,-984,-929,-868,-810,-754,-708,-663,-611,-563,-517,-479,-438,-404,-370,-334,-285,-255,-225,-197,-158,-121,-81,-43,-15,15,41,84,119,155,184,214,240,270,297,325,348,377,407,439,468,497,527,559,587,618,646,687,718,750,778,807,845,876,892,922,956,991,1027,1060,1094,1130,1168,1212,1251,1280,1319,1359,1416,1473,1529,1584,1642,1697,1749,1811,1879,1951,2060,2169,2335,2498,2857,5172],m:[-10399,-4520,-3703,-3243,-2916,-2678,-2445,-2317,-2211,-2109,-1987,-1907,-1826,-1732,-1685,-1623,-1568,-1508,-1443,-1373,-1333,-1293,-1233,-1183,-1146,-1102,-1064,-1023,-981,-948,-911,-885,-857,-826,-797,-767,-730,-707,-687,-652,-623,-595,-570,-539,-515,-487,-464,-442,-421,-401,-371,-346,-319,-290,-268,-249,-225,-201,-176,-152,-124,-104,-86,-64,-43,-19,0,24,48,68,90,109,130,157,181,206,225,248,271,296,320,348,379,410,441,470,497,530,569,609,647,680,732,784,845,902,964,1049,1170,1346,2805]},
  21:{sube:0.6152,r:[-15090,-4443,-3553,-2858,-2360,-2076,-1858,-1710,-1500,-1381,-1266,-1174,-1071,-992,-933,-866,-806,-761,-696,-652,-604,-558,-514,-474,-435,-400,-368,-331,-304,-273,-235,-199,-173,-142,-119,-96,-67,-36,-3,21,53,83,105,131,161,188,215,248,273,299,325,351,375,400,429,450,478,501,533,552,578,608,630,649,668,691,723,752,775,802,833,859,889,919,944,971,1007,1044,1073,1109,1142,1185,1224,1254,1289,1331,1377,1436,1480,1527,1594,1649,1726,1796,1860,1957,2068,2191,2322,2561,3563],m:[-15471,-5417,-4027,-3550,-3144,-2812,-2503,-2327,-2150,-2045,-1874,-1776,-1693,-1614,-1554,-1490,-1428,-1378,-1333,-1288,-1245,-1209,-1172,-1141,-1103,-1062,-1026,-996,-959,-937,-905,-878,-853,-825,-810,-786,-765,-744,-723,-699,-674,-655,-636,-618,-599,-577,-560,-536,-518,-493,-476,-460,-439,-424,-404,-384,-369,-351,-338,-323,-306,-288,-275,-260,-246,-233,-218,-201,-188,-172,-151,-131,-119,-101,-86,-65,-52,-33,-17,-1,17,35,48,66,88,102,118,137,154,170,194,221,250,273,306,348,387,441,503,581,1369]},
  63:{sube:0.6848,r:[-11787,-4317,-3458,-2901,-2428,-2171,-1952,-1776,-1564,-1362,-1207,-1093,-953,-867,-786,-732,-678,-619,-552,-508,-455,-404,-346,-300,-253,-214,-187,-141,-108,-82,-43,-10,23,52,82,120,142,167,187,212,245,274,298,325,348,370,394,422,460,486,504,529,553,571,598,623,654,679,703,725,755,782,812,834,863,889,915,942,965,985,1019,1044,1070,1104,1132,1165,1191,1221,1248,1275,1306,1336,1370,1416,1446,1490,1533,1576,1625,1666,1720,1796,1854,1935,2026,2127,2193,2284,2433,2611,3279],m:[-15957,-6738,-4156,-3541,-3139,-2880,-2631,-2477,-2326,-2201,-2036,-1917,-1814,-1706,-1586,-1511,-1436,-1378,-1317,-1251,-1213,-1176,-1133,-1094,-1060,-1030,-989,-964,-932,-908,-883,-858,-832,-811,-785,-760,-738,-716,-699,-678,-662,-643,-622,-597,-576,-559,-540,-523,-509,-486,-473,-455,-442,-425,-409,-396,-379,-366,-352,-336,-323,-307,-294,-277,-267,-251,-238,-225,-211,-198,-184,-170,-162,-149,-137,-126,-114,-103,-89,-74,-62,-49,-34,-23,-12,4,20,29,46,59,70,85,97,115,137,158,185,218,262,322,790]}}},
 IE00B18GC888:{s0:0.002038,h:{5:{sube:0.5842,r:[-12351,-3434,-2778,-2425,-2205,-2059,-1915,-1781,-1614,-1508,-1419,-1317,-1235,-1150,-1064,-1000,-930,-872,-813,-758,-693,-637,-590,-551,-509,-470,-423,-396,-360,-321,-285,-246,-207,-181,-146,-103,-61,0,0,0,24,80,133,164,191,215,249,275,301,328,354,389,420,450,478,510,535,558,594,629,663,694,720,745,774,811,840,870,907,939,973,1017,1052,1096,1130,1157,1200,1245,1275,1313,1351,1399,1428,1466,1508,1565,1609,1672,1724,1788,1860,1935,2021,2118,2243,2369,2495,2677,2949,3285,6412],m:[-12374,-3653,-3073,-2682,-2395,-2224,-2111,-2015,-1895,-1812,-1715,-1622,-1555,-1474,-1411,-1358,-1290,-1249,-1206,-1154,-1118,-1085,-1048,-1015,-973,-924,-890,-856,-831,-796,-769,-742,-711,-687,-652,-628,-594,-569,-549,-532,-501,-477,-449,-419,-395,-369,-347,-330,-310,-282,-260,-241,-217,-197,-181,-168,-154,-129,-101,-77,-23,0,0,0,0,0,44,77,94,126,153,175,189,214,231,252,273,296,327,354,377,395,417,439,473,496,522,548,589,625,662,706,750,805,860,928,1028,1133,1273,1486,3793]},
  21:{sube:0.6728,r:[-10571,-3584,-3014,-2452,-2141,-1908,-1742,-1604,-1437,-1354,-1242,-1168,-1048,-967,-867,-794,-726,-669,-604,-555,-516,-462,-427,-378,-343,-298,-245,-199,-169,-129,-88,-56,-2,27,61,87,127,166,204,242,276,307,329,358,395,425,455,487,510,540,568,588,629,656,678,707,730,766,797,829,855,880,910,942,967,992,1025,1058,1083,1113,1140,1170,1202,1234,1267,1298,1325,1348,1375,1407,1440,1483,1522,1563,1605,1643,1688,1733,1786,1843,1911,1978,2065,2176,2296,2400,2526,2679,2874,3334,5043],m:[-10571,-4211,-3477,-2902,-2534,-2235,-2041,-1922,-1843,-1738,-1656,-1570,-1509,-1433,-1385,-1293,-1243,-1192,-1140,-1106,-1057,-1020,-984,-928,-895,-866,-836,-809,-773,-746,-718,-689,-662,-642,-620,-597,-574,-551,-535,-514,-496,-475,-455,-435,-420,-404,-387,-372,-357,-344,-328,-315,-301,-282,-269,-260,-243,-229,-208,-193,-176,-164,-148,-133,-120,-106,-92,-83,-77,-67,-49,-26,0,0,0,0,22,44,66,80,92,106,117,131,149,166,185,201,217,241,257,287,309,338,368,405,441,489,566,689,1851]},
  63:{sube:0.7189,r:[-7816,-3366,-2804,-2447,-2166,-1944,-1720,-1482,-1371,-1243,-1131,-1022,-948,-846,-768,-714,-660,-585,-521,-465,-402,-339,-268,-218,-171,-128,-82,-45,3,59,108,150,197,233,266,304,337,369,401,440,479,515,542,576,609,642,679,714,752,785,826,853,886,918,949,983,1030,1067,1107,1145,1191,1234,1268,1309,1349,1397,1448,1491,1529,1563,1605,1650,1680,1727,1773,1805,1850,1887,1921,1944,1983,2025,2059,2101,2144,2192,2237,2289,2342,2402,2469,2542,2596,2678,2767,2874,2996,3194,3460,4076,5893],m:[-7918,-4116,-3245,-2935,-2684,-2491,-2315,-2164,-1992,-1826,-1717,-1637,-1573,-1479,-1409,-1337,-1248,-1176,-1116,-1073,-1022,-982,-935,-896,-863,-817,-779,-742,-710,-673,-650,-622,-602,-582,-559,-532,-514,-494,-476,-453,-433,-413,-395,-379,-367,-354,-343,-327,-314,-303,-290,-279,-263,-249,-241,-230,-219,-208,-200,-190,-179,-166,-157,-149,-138,-127,-117,-106,-97,-87,-76,-68,-57,-50,-45,-38,-26,0,0,0,0,24,38,48,55,65,75,84,103,114,125,140,154,172,190,210,237,263,305,379,836]}}}
};

const enPercentil=(q,p)=>{const x=p*100,i=Math.min(99,Math.floor(x));return (q[i]+(q[i+1]-q[i])*(x-i))/1000};
// Proporción de resultados pasados por debajo de z.
function acumulada(q,z){
 z*=1000;if(z<=q[0])return 0;if(z>=q[100])return 1;
 let i=0;while(q[i+1]<z)i++;return (i+(z-q[i])/(q[i+1]-q[i]))/100;
}
// cierres: [{f,value}] del fondo, en orden. pm: precio medio de compra, o null.
function estimar(isin,cierres,pm){
 const d=D[isin],n=cierres.length-1;
 if(!d||n<0||cierres.some((p,i)=>!(p.value>0)||(i>0&&!(C.indice(p.f)>C.indice(cierres[i-1].f)))))return null;
 let desde=0;for(let i=1;i<=n;i++)if(C.indice(cierres[i].f)-C.indice(cierres[i-1].f)>HUECO)desde=i;
 const u=cierres[n],max=cierres.reduce((a,p)=>p.value>=a.value?p:a),tras=cierres.filter(p=>p.f>=max.f),min=tras.reduce((a,p)=>p.value<a.value?p:a);
 const o={version:VERSION,isin,f:u.f,vl:u.value,pm:pm>0?pm:null,max:max.value,fMax:max.f,caida:100*(u.value/max.value-1),min:min.value,fMin:min.f,variaciones:n-desde,minimo:MIN_VARIACIONES,hueco:desde?cierres[desde].f:null,horizontes:[]};
 o.detectada=100*(min.value/max.value-1)<=-C.UMBRAL+1e-9;
 if(o.variaciones<MIN_VARIACIONES)return o;
 const s=Math.sqrt(C.varianzas(cierres,d.s0)[n]);o.sigma=s;o.pesoPropio=1-C.LAMBDA**(C.indice(u.f)-C.indice(cierres[0].f));
 o.rebote=100*(u.value/min.value-1);o.umbralRebote=100*(Math.exp(s*Math.sqrt(21))-1);
 // R1: acertó el 61 % de las señales de X15; no alcanzó el 70 % exigido.
 o.posibleRecuperacion=o.detectada&&o.rebote>=o.umbralRebote;
 o.horizontes=[5,21,63].map(h=>{const q=d.h[h],e=s*Math.sqrt(h),vl=(t,p)=>u.value*Math.exp(enPercentil(q[t],p)*e);
  return {h,p10:vl('r',.1),p50:vl('r',.5),p90:vl('r',.9),bajo50:Math.min(u.value,vl('m',.5)),bajo10:Math.min(u.value,vl('m',.1)),sube:q.sube,
   bajaPm:o.pm&&u.value>=o.pm?acumulada(q.m,Math.log(o.pm/u.value)/e):null,sinMinimoNuevo:o.detectada?1-acumulada(q.m,Math.log(min.value/u.value)/e):null}});
 return o;
}
// ── Registro de predicciones ────────────────────────────────────────────
// Cada fila se escribe una vez y lleva la huella de la anterior: cambiar o quitar una rompe la cadena. No impide borrar todo el navegador; por eso viaja en la exportación.
const K=[],H0=[];for(let n=2;K.length<64;n++){let p=true;for(let i=2;i*i<=n;i++)if(n%i===0){p=false;break}if(p){if(H0.length<8)H0.push((Math.sqrt(n)%1)*2**32|0);K.push((Math.cbrt(n)%1)*2**32|0)}}
function sha256(t){
 const H=H0.slice();
 const b=[...unescape(encodeURIComponent(t))].map(c=>c.charCodeAt(0)),l=b.length*8;b.push(128);while(b.length%64!==56)b.push(0);for(let i=7;i>=0;i--)b.push(Math.floor(l/2**(8*i))&255);
 const R=(x,n)=>x>>>n|x<<32-n;
 for(let o=0;o<b.length;o+=64){const w=[];for(let i=0;i<64;i++)w[i]=i<16?b[o+4*i]<<24|b[o+4*i+1]<<16|b[o+4*i+2]<<8|b[o+4*i+3]:(R(w[i-2],17)^R(w[i-2],19)^w[i-2]>>>10)+w[i-7]+(R(w[i-15],7)^R(w[i-15],18)^w[i-15]>>>3)+w[i-16]|0;
  let [a,B,c,d,e,f,g,h]=H;for(let i=0;i<64;i++){const x=h+(R(e,6)^R(e,11)^R(e,25))+(e&f^~e&g)+K[i]+w[i]|0,y=(R(a,2)^R(a,13)^R(a,22))+(a&B^a&c^B&c)|0;h=g;g=f;f=e;e=d+x|0;d=c;c=B;B=a;a=x+y|0}
  [a,B,c,d,e,f,g,h].forEach((x,i)=>H[i]=H[i]+x|0)}
 return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
}
const huella=r=>{const {huella:_,...x}=r;return sha256(JSON.stringify(x))};
const integro=L=>Array.isArray(L)&&L.every((r,i)=>r&&r.previa===(i?L[i-1].huella:CERO)&&r.huella===huella(r));
// null: ilegible o alterado. En ese caso no se añade nada, para no tapar el problema.
// La cadena se comprueba entera cada vez que el texto guardado cambia; si es idéntico al último comprobado, no se repite.
let comprobado='[]';
function leer(storage){try{const t=storage.getItem(KEY)||'[]',L=JSON.parse(t);if(t!==comprobado){if(!integro(L))return null;comprobado=t}return L}catch{return null}}
const red=(x,n=6)=>x===null?null:+x.toPrecision(n);
// Guarda la primera predicción de cada fondo y cierre. Corregir después el VL no la cambia.
function registrar(storage,estimaciones,ahora){
 const L=leer(storage);if(!L)return null;let nuevas=0;
 for(const e of estimaciones){
  if(!e?.horizontes.length||L.some(r=>r.isin===e.isin&&r.f>=e.f))continue;
  const r={n:L.length+1,emitida:ahora,modelo:VERSION,isin:e.isin,f:e.f,vl:e.vl,pm:red(e.pm,8),sigma:red(e.sigma),variaciones:e.variaciones,min:e.detectada?e.min:null,
   h:e.horizontes.map(x=>[x.h,red(x.p10),red(x.p50),red(x.p90),red(x.bajo50),red(x.bajo10),red(x.sube),red(x.bajaPm),red(x.sinMinimoNuevo)]),previa:L.length?L.at(-1).huella:CERO};
  if(tablas.has(r.isin)&&Number.isFinite(e.sigma)&&e.sigma>0)r.entre=curva(r.isin,e.sigma);
  r.huella=huella(r);L.push(r);nuevas++;
 }
 if(nuevas)try{storage.setItem(KEY,JSON.stringify(L))}catch{return null}
 return L;
}
// Compara las predicciones guardadas a h días con lo ocurrido. Las emitidas cuando ya se podía conocer parte del resultado no cuentan.
function evaluar(L,isin,cierres,h=21){
 const o={guardadas:0,tardias:0,cumplidas:0,pm:{n:0,previsto:null,real:null},rango:{n:0,dentro:null}};let ps=0,ys=0,den=0;
 for(const r of L){
  if(r.isin!==isin)continue;o.guardadas++;
  // En sesiones: un festivo o un domingo no hacen tardía una predicción.
  if(cal().sesionesEntre(r.f,r.emitida.slice(0,10))>RETRASO){o.tardias++;continue}
  const t=cierres.findIndex(p=>p.f===r.f),w=t<0?null:C.ventana(cierres,t,RETRASO,RETRASO+h),x=r.h.find(y=>y[0]===h);if(!w||!x)continue;
  o.cumplidas++;const fin=w.at(-1).value;o.rango.n++;if(fin>=x[1]&&fin<=x[3])den++;
  if(x[7]!==null){o.pm.n++;ps+=x[7];ys+=Number(w.some(p=>p.value<r.pm))}
 }
 if(o.rango.n)o.rango.dentro=den/o.rango.n;if(o.pm.n){o.pm.previsto=ps/o.pm.n;o.pm.real=ys/o.pm.n}
 return o;
}
// La distribución es la del VL FINAL, nunca la del mínimo de la ventana.
// Entre dos nudos, el modelo IC1 interpola cada cuantil en log-VL.
// Se sellan antes del resultado las tres escalas y la versión de la tabla
// por ISIN. Esta representación fija las 59 distribuciones sin guardar
// 5959 números por fondo y cierre. Los registros antiguos no se amplían.
const PLAZOS=[5,21,63],original={
 IE000ZYRH0Q7:'5fb1bb7c5985abd4f333bc3701d10593c7b4b1e8097305ed0d0e17b03e050f63',
 IE000QAZP7L2:'4beebe4a97495e7543ffce890efcb71704faf4d3a73d895991631c042c1fd8e7',
 IE00B42W4L06:'9d3173ac309b2a93b2561275f5fe5e33310310ed3a179dc3959b29b50d97125b',
 IE00B18GC888:'68f92cd81e288304c883b7c50a498bbf925d556f90f3fbb47518f31a8510370d'
};
const tablas=new Map(Object.keys(D).map(i=>[i,sha256(JSON.stringify(PLAZOS.map(h=>D[i].h[h].r)))]));
function curva(isin,sigma){
 return {v:'IC1',tabla:tablas.get(isin),escala:PLAZOS.map(h=>red(sigma*Math.sqrt(h),10))};
}
const fechaValida=f=>typeof f==='string'&&/^\d{4}-\d\d-\d\d$/.test(f)&&Number.isFinite(Date.parse(f))&&new Date(f).toISOString().slice(0,10)===f;
const positiva=v=>Number.isFinite(v)&&v>0;
function entreCompras(storage,isin,a,b){
 if(!tablas.has(isin)||!fechaValida(a?.day)||!fechaValida(b?.day)||a.day>=b.day||![a.value,b.value].every(positiva))return null;
 const log=leer(storage);
 if(!log)return {reason:'No se pudo verificar el registro de XP-REC.'};
 // Corte al final del día de la ejecución anterior en Madrid. No elegir
 // entre varias emisiones según la fecha o el resultado de la segunda.
 let r,issued;
 for(let j=log.length-1;j>=0;j--){
  const q=log[j];
  if(q.isin!==isin||!fechaValida(q.f)||q.f>a.day||!/^\d{4}-\d\d-\d\dT.*Z$/.test(q.emitida)||!Number.isFinite(Date.parse(q.emitida)))continue;
  const d=new Date(q.emitida).toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
  if(d<q.f||d>a.day||C.indice(a.day)-C.indice(q.f)>RETRASO)continue;
  r=q;issued=d;break;
 }
 if(!r)return {reason:'Sin previsión previa reciente para este fondo.'};
 const k=C.indice(b.day)-C.indice(r.f),h=k-RETRASO;
 const fail={reason:'Sin previsión para ese plazo.',issued,origin:r.f};
 if(h<5||h>63||!Number.isInteger(h)||r.modelo!==VERSION||!positiva(r.vl)||!positiva(r.sigma)||!Array.isArray(r.h))return fail;
 const exact=PLAZOS.includes(h),c=r.entre;
 if(!exact&&!c)return fail;
 if(c?(c.v!=='IC1'||c.tabla!==tablas.get(isin)||!Array.isArray(c.escala)||!c.escala.every(positiva)):tablas.get(isin)!==original[isin])return fail;
 const lo=exact?h:h<21?5:21,hi=exact?h:h<21?21:63;
 function knot(t){
  const archive=r.h.find(x=>Array.isArray(x)&&x[0]===t);
  if(!archive)return null;
  const scale=c?c.escala[PLAZOS.indexOf(t)]:r.sigma*Math.sqrt(t);
  const pts=D[isin].h[t].r.map(z=>z*scale/1000);
  // Solo recuperar la distribución si reproduce los percentiles originales.
  if(![10,50,90].every((p,i)=>positiva(archive[1+i])&&Math.abs(r.vl*Math.exp(pts[p])/archive[i+1]-1)<.00002))return null;
  return pts;
 }
 const x=knot(lo),y=exact?x:knot(hi);
 if(!x||!y)return fail;
 const q=exact?x:x.map((z,i)=>z+(y[i]-z)*(h-lo)/(hi-lo));
 const cdf=v=>acumulada(q,Math.log(v/r.vl)/1000);
 const move=v=>b.value<a.value?cdf(v):1-cdf(v);
 return {issued,origin:r.f,days:k,interpolated:!exact,median:r.vl*Math.exp(q[50]),
   direction:b.value===a.value?null:move(a.value),tail:b.value===a.value?null:move(b.value)};
}
const api=Object.freeze({VERSION,KEY,entreCompras,estimar,registrar,leer,integro,evaluar,sha256});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else host.XpRecFondos=api;
})(typeof globalThis!=='undefined'?globalThis:this);
