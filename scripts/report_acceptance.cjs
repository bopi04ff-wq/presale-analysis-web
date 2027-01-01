// Local-only acceptance renderer. Inputs and outputs must both be outside the repo.
// node scripts/report_acceptance.cjs <private-input.json> <external-output-directory>
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const repo=path.resolve(__dirname,'..'),app=path.join(repo,'app');
const [input,output]=process.argv.slice(2).map(p=>path.resolve(p));
function external(p){return p!==repo && !p.startsWith(repo+path.sep);}
assert(input && output && external(input) && external(output),'Keep acceptance inputs and outputs outside the repo');
const config=JSON.parse(fs.readFileSync(input,'utf8')), subject=config.subject;
const read=p=>JSON.parse(fs.readFileSync(path.join(app,p),'utf8'));
const normal=s=>String(s||'').normalize('NFKC').replace(/台/g,'臺').replace(/\s/g,'');
const bare=s=>normal(s).replace(/號[一二三四五六七八九十\d]+[樓層].*$/,'號');
const index=read('data/r/index.json');
const county=index.counties.find(c=>normal(subject.address).startsWith(normal(c.n)));
assert(county,'County not found in local data');
const district=county.d.find(d=>normal(subject.address).startsWith(normal(county.n+d.n)));
assert(district,'District not found in local data');
const buildings=read('data/r/'+district.f+'.json');
const all=buildings.flatMap(b=>b.r.map(r=>({b,r})));
const selected=[];
for(const address of config.preferred || []){
  const match=all.find(x=>bare(x.b.a)===bare(address) && (!address.endsWith('二樓') || /^二層(?:$|，陽臺)/.test(x.r[14][9])) && (!address.endsWith('三樓') || /^三層(?:$|，陽臺)/.test(x.r[14][9])) && x.r[3]>0 && !(x.r[8]&index.meta.excl));
  if(match && !selected.includes(match))selected.push(match);
}
assert(selected.length===3,'The three reference transactions must be found in current local data');
const primary=selected[config.primaryIndex || 0];
for(const x of all.sort((a,b)=>b.r[0]-a.r[0])){
  if(selected.length>=9)break;
  if(!selected.includes(x) && normal(x.b.a).startsWith(normal(subject.road)) && x.r[11]==='公寓' && x.r[3]>0 && !(x.r[8]&index.meta.excl) && Math.abs(x.r[4]-Number(subject.area))/Number(subject.area)<=0.2)selected.push(x);
}
assert.equal(selected.length,9,'Need nine comparable transactions for three advice pages');
const notes={};
selected.forEach((x,i)=>{
  const r=x.r,raw=r[14],date=String(r[0]);
  notes['sample-'+i]={status:'included',reason:'',snapshot:{identity:{kind:'resale',season:r[13][0],countyCode:r[13][1],transactionId:r[13][2]},source:{built:index.meta.built,exclusionMask:index.meta.excl},query:{districtCode:district.f,county:county.n,district:district.n,buildingId:x.b.id,building:x.b.a},transaction:{address:raw[0],date:date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6,8),unitPriceManPerPing:r[3],netAreaPing:r[4],specialFlags:r[8],floor:raw[9],completionDate:raw[10],buildingType:raw[8],parkingAreaSqm:raw[4],parkingPriceNtd:raw[5]}}};
});
subject.primary='sample-'+selected.indexOf(primary);
fs.mkdirSync(output,{recursive:true});
const server=http.createServer((req,res)=>{
  const target=path.resolve(app,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!target.startsWith(app+path.sep))return res.writeHead(403).end();
  fs.readFile(target,(err,data)=>{if(err)return res.writeHead(404).end();res.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(target)] || 'application/octet-stream'}).end(data);});
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
  try{
    browser=await chromium.launch();const context=await browser.newContext({viewport:{width:1536,height:1000}}),page=await context.newPage();
    const errors=[],externalRequests=[];const base='http://127.0.0.1:'+server.address().port;
    page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base))externalRequests.push(r.url());});
    await page.addInitScript(({notes,subject})=>{localStorage.setItem('ps_case_notes_v1',JSON.stringify(notes));localStorage.setItem('ps_report_subject_v1',JSON.stringify(subject));},{notes,subject});
    await page.goto(base+'/report.html');
    await page.waitForFunction(()=>document.querySelectorAll('.table-page tbody tr').length>0 && document.querySelector('.comp.primary'));
    await page.locator('[name=confirm]').check();
    assert.equal(await page.locator('.advice-page').count(),3);
    assert.match(await page.locator('.advice-page h2').first().innerText(),/建議出價/);
    await page.emulateMedia({media:'print'});await page.evaluate(()=>document.fonts.ready);
    const geometry=await page.locator('.page').evaluateAll(pages=>pages.map((p,i)=>{
      const box=p.getBoundingClientRect(),footer=p.querySelector('.foot').getBoundingClientRect();
      const overflows=[...p.querySelectorAll('h2,.comp,.facts,tbody,.note,.subject-main,.toc,.divider,.cover,.table-key')].filter(e=>{const r=e.getBoundingClientRect();return r.right>box.right+1 || r.bottom>footer.top+1 || e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1;}).map(e=>e.className || e.tagName);
      return {page:i+1,kind:p.className,overflows};
    }));
    const tableRows=await page.locator('.table-page tbody').evaluateAll(es=>es.map(e=>e.rows.length));
    await page.pdf({path:path.join(output,'sample-report.pdf'),printBackground:true,preferCSSPageSize:true});
    for(let i=0;i<geometry.length;i++)await page.locator('.page').nth(i).screenshot({path:path.join(output,'sample-page-'+String(i+1).padStart(2,'0')+'.png')});
    await page.emulateMedia({media:'screen'});await page.setViewportSize({width:375,height:900});
    await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth,{},{timeout:3000});
    await page.locator('.editor').screenshot({path:path.join(output,'mobile-editor.png')});
    const evidence={pages:geometry.length,advicePages:3,selected:9,tableRows,geometry,errors,externalRequests,physicalIPhone:'NOT VERIFIED',sourceBuilt:index.meta.built};
    fs.writeFileSync(path.join(output,'acceptance-results.json'),JSON.stringify(evidence,null,2));
    assert.deepEqual(errors,[]);assert.deepEqual(externalRequests,[]);assert(geometry.every(p=>!p.overflows.length),JSON.stringify(geometry.filter(p=>p.overflows.length)));assert(tableRows.every(n=>n>=3));
    console.log(JSON.stringify(evidence));
  }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
