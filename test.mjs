import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const ctx = vm.createContext({ window: {}, assert });
const html = fs.readFileSync("index.html", "utf8");
for (const [, file] of html.matchAll(/<script src="(data\/\w+\.js)"/g)) {
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx);
}
for (const name of ["coreData", "refsData"]) {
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
