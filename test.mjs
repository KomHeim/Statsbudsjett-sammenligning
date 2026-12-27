import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const ctx = vm.createContext({ window: {}, assert, console });
const html = fs.readFileSync("index.html", "utf8");
for (const [, file] of html.matchAll(/<script src="(data\/\w+\.js)"/g)) {
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx);
}
for (const name of [
  "coreData",
  "refsData",
  "staffData",
  "municipalData",
  "serviceData",
  "resultData",
]) {
  ctx[name] = JSON.parse(gunzipSync(Buffer.from(ctx.window[name], "base64")));
}
vm.runInContext(fs.readFileSync("model.js", "utf8"), ctx);
vm.runInContext(
  `
db=coreData;refs=refsData;ids=Object.keys(db.posts).map(Number);
assert.equal(ids.length,4081);
const out=sum(ids.filter(k=>k<300000)),income=sum(ids.filter(k=>k>=300000));
const expenses=sum(ids.filter(inScope)),revenue=sum(ids.filter(k=>k>=300000&&core(k)));
for(const y of years){
 assert.equal(out[y].b,income[y].b);
 assert.equal(expenses[y].b-revenue[y].b,rec(580050,y).b);
 assert.equal(out[y].r!=null,y<=2025);
 if(y<=2025)assert.ok(Math.abs(out[y].r-income[y].r)<50000);
}
assert.equal(out[2027].b,3128500229000);
assert.equal(expenses[2010].b,883096304000);
assert.equal(expenses[2027].b,2296416780000);
assert.equal(expenses[2025].r,2073070087000);
assert.equal(metrics(expenses).pct.toFixed(1),'64.0');
assert.ok(breaks(267072).includes(2017));
assert.equal(metrics(db.posts[175021]).delta,null);
assert.equal(rec(90731,2026).partial,779937559.35);
assert.equal(rec(170079,2025).r-rec(170079,2025).b,24221167000);
assert.ok(refs.posts[2027][73276][0].includes('id3175316'));
for(const [y,records] of Object.entries(db.arts)){
 for(const [k,pair] of Object.entries(records)){
 const [org,art]=pair.map(x=>Object.values(x).reduce((acc,v)=>acc+v,0));
 assert.ok(Math.abs(org-art)<0.1);
 const actual=+y===2026?rec(k,y).partial:rec(k,y).r;
 assert.ok(Math.abs(org-(actual??0))<=1000);
 }
}
for(const k of ids) assert.ok(describe([k]).name);
for(const level of ['post','chapter'])for(const income of [false,true])for(const key of ['b','r']){
 Object.assign(s,{income,level,key,b:key==='r'?2025:2027});
 const rows=groups();
 assert.equal(rows.reduce((a,r)=>a+(r.to??0),0),sum(ids.filter(inScope))[s.b][key]);
}
`,
  ctx,
);
console.log("OK · 18 budsjetter, 16 årsregnskap, 13 DFØ-filer og 4 081 koder");
vm.runInContext(fs.readFileSync("staff.js", "utf8"), ctx);
vm.runInContext(
  `
const orgs=Object.values(staffData.org);
const rows25=orgs.map(o=>o.series[2025]).filter(Boolean);
assert.equal(rows25.filter(r=>r.n>0).length,187);
assert.equal(rows25.filter(r=>r.split).length,21);
assert.equal(staffData.org['915429785'].series[2025].n,19261);
const policeSplit=(y,i)=>staffData.police['Hele politiet'][y].reduce((s,v,j)=>s+(j%3===i?v:0),0)
assert.equal((policeSplit(2025,0)-policeSplit(2024,0)).toFixed(1),'619.5');
assert.equal((policeSplit(2025,1)-policeSplit(2024,1)).toFixed(1),'-230.3');
assert.equal(workforce.explain({n:1,net:false},{n:1,net:true},1),null)
const payroll=r=>r.f+r.m+r.o
for(const o of orgs){
 for(const [a,x] of Object.entries(o.series)){
  if(!x.net)assert.ok(Math.abs(Object.values(x.posts).reduce((s,v)=>s+v,0)-payroll(x))<0.01)
  for(const [b,y] of Object.entries(o.series)){
   if(+b<=+a||!x.n||!y.n||x.net!==y.net) continue
   const parts=workforce.explain(x,y,cpi(b)/cpi(a));
   assert.ok(Math.abs(parts.reduce((s,v)=>s+v,0)-payroll(y)+payroll(x))<0.01)
  }
 }
}
for(const y of [2024,2025]){
 const p=workforce.postPay(44001,y)
 assert.ok(p.every(v=>v>0))
 const total=orgs.reduce((sum,o)=>sum+(o.series[y]?.posts[44001]||0),0)
 assert.ok(Math.abs(p[0]+p[1]+p[2]-total)<0.01)
}
`,
  ctx,
);
console.log(
  "OK · Lønn, årsverk, post 440.01 og avstemming av alle sammenlignbare årspar",
);
vm.runInContext(fs.readFileSync("municipal.js", "utf8"), ctx);
vm.runInContext(
  `
const towns=Object.values(municipalData)
assert.equal(towns.length,357)
const latestCities=towns.map(t=>t.series[2025])
assert.equal(latestCities.filter(r=>r.staff!=null).length,299)
assert.equal(latestCities.filter(r=>r.agency===0).length,116)
assert.equal(latestCities.filter(r=>r.agency==null).length,5)
assert.equal(towns.filter(t=>t.series[2024].disputed!=null).length,4)
assert.equal(municipalData["1133"].series[2024].agency,null)
assert.equal(municipalData['1560'].series[2025].agency,null)
assert.equal(municipalData['1506'].series[2025].agency,0)
assert.equal(municipalData['0301'].series[2025].agency,33404698)
assert.equal(municipalData['5001'].series[2024].agency,98277000)
assert.equal(municipalData['3101'].series[2015].code,'0101')
assert.equal(municipalData['3101'].series[2021].code,'3001')
assert.equal(municipalData['1506'].series[2019],undefined)
assert.equal(municipalData['5001'].series[2019],undefined)
assert.equal(municipalData['1508'].series[2023],undefined)
assert.equal(municipalData['1580'].series[2023],undefined)
const seen=new Set()
for (const city of towns){
 for(const [year,r] of Object.entries(city.series)){
  const key=year+'-'+r.code
  assert.ok(!seen.has(key))
  seen.add(key)
  assert.ok(r.pop>0 && r.gross>0)
  assert.equal(r.parts.reduce((sum,v)=>sum+(v??0),0),r.gross)
  assert.equal(r.sectors.length,13)
  assert.equal(municipalities.home(r,'parts'),year<2024?r.parts[7]:r.parts[8]+r.parts[9])
  if(year<2023)assert.equal(r.agency,null)
 }
}
assert.equal(Math.round(municipalData['0301'].series[2025].gross*1000/municipalData['0301'].series[2025].pop),31756)
console.log("OK · 357 kommuner, "+seen.size+" kommuneregnskap, funksjoner, vikardata og grenseendringer")
`,
  ctx,
);
vm.runInContext(fs.readFileSync("services.js", "utf8"), ctx);
vm.runInContext(
  `
const measures = serviceView.groups.flatMap(g=>g[3]);
assert.equal(serviceView.groups.length,16);
assert.equal(measures.length,56);
assert.deepEqual(measures.map(m=>m[0]).sort(), [...serviceData.keys].sort());
assert.deepEqual(Object.keys(serviceData.rows),Object.keys(municipalData));
for (const [town, {series}] of Object.entries(municipalData)) {
  const values = serviceData.rows[town];
  assert.deepEqual(Object.keys(values),Object.keys(series));
  for (const [year,row] of Object.entries(values)){
    assert.equal(row.length,56);
    assert.ok(row.every(v=>v===null||Number.isFinite(v)));
    for(const [field] of serviceView.groups){
      const amount=serviceView.cost(series[year],field);
      assert.ok(amount===null || Number.isFinite(amount));
    }
  }
}
const mol = (y,key)=>serviceData.rows["1506"][y][serviceData.keys.indexOf(key)];
assert.equal(mol(2024,"14304_8"),42);
assert.equal(mol(2025,"14304_8"),36);
assert.equal(mol(2024,"13142_0"),null);
assert.equal(mol(2025,"nurse"),62.1);
assert.equal(mol(2025,"12292_37"),102283);
assert.equal(serviceView.cost(municipalData["1506"].series[2025],"253"),508394);
assert.equal(serviceView.cost(municipalData["1506"].series[2025],6),61031);
assert.equal(serviceView.cost(municipalData["1506"].series[2025],"254"),640727);
for(const [id,boundary] of [["12280_8",2024],["12255_4",2022],["midwife",2018]]){
 const measure=measures.find(i=>i[0]===id);
 assert.ok(serviceView.split(measure,boundary-1,boundary));
 assert.ok(!serviceView.split(measure,boundary,2025));
}
console.log("OK · 56 målepunkter på 16 områder, kommunegrenser og seriebrudd");
`,
  ctx,
);
vm.runInContext(fs.readFileSync("results.js", "utf8"), ctx);
vm.runInContext(
  `
{
 const {signal,assess} = agencyResults;
 const check=(kind,x,z,unit="dager")=>signal({kind,unit,values:{2024:x,2025:z}},2024,2025);
 assert.equal(check("time",100,98),0);
 assert.equal(check("time",100,97),1);
 assert.equal(check("quality",85,85.5,"%"),0);
 assert.equal(check("error",5,5.6,"%"),-1);
 assert.equal(check("volume",0,1),1);
 assert.equal(check("backlog",1,0),1);
 assert.equal(check("backlog",undefined,0),null);
 assert.equal(check("context",1,5),null);
 const panel={costs:{2024:100,2025:100*cpi(2025)/cpi(2024)},metrics:[{kind:"time",values:{2024:6,2025:5}}]};
 const series={2024:{net:false},2025:{net:false}};
 assert.equal(assess(panel,series,2024,2025).grade,4);
 assert.equal(assess({...panel,metrics:[]},series,2024,2025).grade,null);
 assert.equal(assess({...panel,costs:{}},series,2024,2025).grade,null);
 series[2025].net=true;
 assert.equal(assess(panel,series,2024,2025).grade,null);
 assert.deepEqual(Object.keys(resultData).sort(),Object.keys(staffData.org).sort());
 let rated=0, activity=0, comparable=0, timed=0, single=0, measured=0, active=0;
 for(const [k,d] of Object.entries(resultData)){
   const org=staffData.org[k];
   assert.equal(d.name,org.name);
   assert.ok(d.task && (d.missing || d.metrics.length),k);
   for(const m of d.metrics){
     assert.ok(m.name && m.unit && m.src.startsWith("https://"),m.name);
     for(const [y,v] of Object.entries(m.values)){
       assert.ok(Number.isFinite(v) && +y>=2016 && +y<=2025,m.name);
       if(m.unit==="%")assert.ok(v>=0 && v<=100,m.name);
     }
   }
   const r=assess(d,org.series,2024,2025);
   if(r.z>0)active++;
   if(r.growth!=null)comparable++;
   if(r.grade==null){assert.ok(r.reason);continue}
   assert.ok(r.grade>=1 && r.grade<=5 && r.measured.length);
   rated++;
   measured+=r.measured.length;
   if(r.measured.length===1)single++;
   if(r.measured.every(m=>m.kind==="volume"))activity++;
   if(r.measured.some(m=>m.kind==="time"))timed++;
 }
 for(const [k,grade] of [["889640782",2],["974761076",4],["974761335",2]]){
   assert.equal(assess(resultData[k],staffData.org[k].series,2024,2025).grade,grade);
 }
 assert.equal(resultData["982583462"].costs[2025],843763863);
 assert.ok(rated>=131);
 console.log("OK · 2024–2025", {active,comparable,rated,measured,activity,timed,single});
}
`,
  ctx,
);
