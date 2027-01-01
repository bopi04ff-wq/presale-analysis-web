// Real-address evidence is written ONLY to a caller-supplied directory outside repo.
// node scripts/report_map_acceptance.cjs <external-output-directory>
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),g=require('../app/report-geo.js');
const repo=path.resolve(__dirname,'..'),app=path.join(repo,'app');
assert(process.argv[2],'Supply an external output directory');const output=path.resolve(process.argv[2]);assert(output!==repo && !output.startsWith(repo+path.sep),'Artifacts must remain outside repo');fs.mkdirSync(output,{recursive:true});
const read=p=>JSON.parse(fs.readFileSync(path.join(app,p),'utf8'));
const idx=read('data/r/index.json'),county=idx.counties.find(c=>c.n==='新竹市'),district=county.d.find(d=>d.n==='東區') || county.d.find(d=>d.n==='新竹市');
const locations=read('report-data/hsinchu-east.json'),byHouse=new Map();
for(const row of locations.rows){const k=g.house(row[0]);if(!k)continue;if(byHouse.has(k) && JSON.stringify(byHouse.get(k))!==JSON.stringify(row.slice(1)))byHouse.set(k,null);else if(!byHouse.has(k))byHouse.set(k,row.slice(1));}
const buildings=read('data/r/'+district.f+'.json');
// The resale source combines Hsinchu districts and omits the district in raw addresses.
// This acceptance selects only a house that exactly exists in the official East dataset.
const full=a=>'新竹市東區'+a.replace(/^(?:新竹[巿市])+/,'').replace(/^東區/,'');
const building=buildings.find(b=>b.ty==='公寓' && byHouse.get(g.house(full((b.r[0][14]||[])[0]||b.a))) && b.r[0][3]>0 && /路|街/.test(b.a));assert(building);
const r=building.r[0],raw=r[14],address=full(raw[0]||building.a),road=building.a.match(/^.*?(?:路|街)/)[0];
const subject={title:'第3批實址功能驗收',address,ask:String(r[2]),area:String(r[4]),parkArea:'0',parkPrice:'0',road,floor:'2'};
const notes={acceptance:{status:'included',snapshot:{identity:{kind:'resale',season:r[13][0],countyCode:r[13][1],transactionId:r[13][2]},query:{county:county.n,district:district.n,districtCode:district.f,buildingId:building.id,building:building.a},source:{built:idx.meta.built,exclusionMask:idx.meta.excl},transaction:{address:raw[0]||building.a,date:String(r[0]),unitPriceManPerPing:r[3],netAreaPing:r[4],buildingType:raw[8]||r[11],floor:raw[9],completionDate:raw[10],specialFlags:r[8]}}}};
const server=http.createServer((req,res)=>{let p=path.resolve(app,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(app+path.sep))return res.writeHead(403).end();fs.readFile(p,(e,b)=>{if(e)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch();const base='http://127.0.0.1:'+server.address().port,evidence=[];
 for(const width of [375,1440]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[],external=new Set();page.setDefaultTimeout(45000);page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base))external.add(r.url());});
  await page.addInitScript(({subject,notes})=>{localStorage.setItem('ps_report_subject_v1',JSON.stringify(subject));localStorage.setItem('ps_case_notes_v1',JSON.stringify(notes));},{subject,notes});
  await page.goto(base+'/report.html');await page.waitForFunction(()=>document.querySelectorAll('.table-page tbody tr').length>0);await page.locator('#geo-auto').click();await page.waitForFunction(()=>document.querySelector('#geo-status').textContent.includes('本地比對完成'),null,{timeout:60000});console.log('PASS '+width+'px: table and local coordinates');
  assert.match(await page.locator('.subject-page').innerText(),/新竹市民政處/);await page.locator('#geo-enable').click();await page.evaluate(()=>window.ReportMap.readyToPrint());
  await page.locator('#geo-editor').screenshot({path:path.join(output,'editor-'+width+'.png')});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.emulateMedia({media:'print'});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>window.ReportMap.readyToPrint());
  const geometry=await page.locator('.page').evaluateAll(ps=>ps.map((p,i)=>({page:i+1,kind:p.className,overflow:[...p.querySelectorAll('h2,.geo-layout,.life-layout,.life-card,.life-place,.geo-note,.geo-sources,.facts,tbody,.toc,.divider')].filter(e=>{let r=e.getBoundingClientRect(),f=p.querySelector('.foot').getBoundingClientRect(),b=p.getBoundingClientRect();return r.bottom>f.top+1 || r.right>b.right+1 || e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1;}).map(e=>e.className)})));
  const tiles=await page.locator('#deck .map-tile').evaluateAll(es=>({total:es.length,loaded:es.filter(e=>e.complete&&e.naturalWidth).length}));
  if(width===1440){await page.pdf({path:path.join(output,'report-batch3.pdf'),preferCSSPageSize:true,printBackground:true});for(const selector of ['.subject-page','.distribution-page','.life-page','.geo-sources-page']){let es=page.locator(selector);for(let i=0;i<await es.count();i++)await es.nth(i).screenshot({path:path.join(output,selector.slice(1)+'-'+(i+1)+'.png')});}}
  assert([...external].every(u=>/^https:\/\/wmts\.nlsc\.gov\.tw\/wmts\/EMAP\/default\/GoogleMapsCompatible\/\d+\/\d+\/\d+$/.test(u)));
  evidence.push({width,geometry,tiles,errors,externalTileRequests:external.size,autoStatus:await page.locator('#geo-status').innerText(),tableRows:await page.locator('.table-page tbody tr').count()});
  await context.close();
 }
 fs.writeFileSync(path.join(output,'acceptance-results.json'),JSON.stringify(evidence,null,2));
 assert(evidence.every(x=>x.errors.length===0 && x.geometry.every(p=>!p.overflow.length)),'Inspect external geometry evidence');
 assert(evidence.every(x=>x.tiles.loaded===x.tiles.total && x.tiles.total>0),'Live tiles did not fully load; inspect external evidence');
 console.log('PASS real Hsinchu address: local geocoding, live government tiles, 375/1440px, report PDF and source/geometry checks');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e.message);process.exitCode=1;});
