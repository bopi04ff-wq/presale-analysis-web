require('../tests/legacy_navigation.cjs');
// Real-address acceptance: all detailed output must be outside this public repository.
// node scripts/report_nationwide_acceptance.cjs <external-output-directory>
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const repo=path.resolve(__dirname,'..'),app=path.join(repo,'app'),output=process.argv[2] && path.resolve(process.argv[2]);
assert(output && path.relative(repo,output).startsWith('..'),'Output must be outside the repo');
fs.mkdirSync(output,{recursive:true});
assert(!fs.realpathSync(output).toLowerCase().startsWith(repo.toLowerCase()+path.sep),'Do not use a link into the repo');
const read=p=>JSON.parse(fs.readFileSync(path.join(app,p),'utf8'));
const index=read('data/r/index.json');
const codes=new Set(index.counties.map(c=>c.c));
assert.equal(codes.size,index.counties.length,'Duplicate counties');
assert([...codes].every(c=>'abcdefghijkmnopqtuvwxz'.includes(c)),'Unknown counties');
assert([...'abcdefghijkmnopqtuv'].every(c=>codes.has(c)),'Missing mainland counties');
const samples=index.counties.map(c=>{
  const d=c.d[0],buildings=read('data/r/'+d.f+'.json'),b=buildings.find(b=>/號/.test(b.a));
  assert(b,'County lacks an address sample: '+c.n);
  let local=b.r.slice().sort((a,b)=>b[0]-a[0])[0][14][0].normalize('NFKC').replace(/台/g,'臺').replace(/巿/g,'市').replace(/\s/g,'');
  if(local.startsWith(c.n))local=local.slice(c.n.length);
  while(local.startsWith(d.n))local=local.slice(d.n.length);
  return {county:c.n,district:d.n,code:c.c,districtCode:d.f,buildingId:b.id,address:c.n+d.n+local};
});
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://local'),p=path.resolve(app,'.'+decodeURIComponent(url.pathname));
  if(!p.startsWith(app+path.sep))return res.writeHead(403).end();
  fs.readFile(p,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b));
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const results=[];
  try{
    browser=await chromium.launch();const base='http://127.0.0.1:'+server.address().port;
    for(const width of [375,1440])for(const sample of samples){
      const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),requests=[],errors=[];
      page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(e.message));
      await page.goto(base+'/report.html');
      await page.locator('[name=address]').fill(sample.address);await page.locator('#lookup-button').click();
      await page.locator('[data-layer="0"] .lookup-card').first().waitFor();
      const counts=await page.locator('[data-layer]').evaluateAll(es=>es.map(e=>Number(e.dataset.count)));
      assert(counts[0]>0,'Same-house group must contain a transaction');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const dataRequests=[...new Set(requests.filter(u=>u.includes('/data/')).map(u=>new URL(u).pathname))].sort();
      assert.deepEqual(dataRequests,['/data/r/'+sample.districtCode+'.json','/data/r/index.json'].sort());
      assert(requests.every(u=>u.startsWith(base) && !u.includes('?')),'No address in requests or external traffic');
      await page.screenshot({path:path.join(output,sample.code+'-'+width+'.png'),fullPage:false});
      const card=page.locator('[data-layer="0"] .lookup-card').first();
      if(['a','z'].includes(sample.code))await card.screenshot({path:path.join(output,sample.code+'-'+width+'-card.png')});
      await card.locator('[value=included]').check();
      const notes=await page.evaluate(()=>JSON.parse(localStorage.getItem('ps_case_notes_v1'))),snapshot=Object.values(notes)[0].snapshot;
      assert.equal(snapshot.identity.countyCode,sample.code);assert.equal(snapshot.query.districtCode,sample.districtCode);
      await page.goto(base+'/index.html#r-'+snapshot.query.districtCode+'-'+snapshot.query.buildingId);
      await page.locator('[data-t="list"]').click();
      await page.locator('#bx').uncheck();
      await page.locator('[data-case-status][value=included]:checked').first().waitFor();
      const dl=page.waitForEvent('download');await page.locator('[data-export-json]').click();const download=await dl;
      const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
      assert.equal(exported.cases[0].snapshot.identity.transactionId,snapshot.identity.transactionId);
      assert.equal(exported.cases[0].snapshot.transaction.address,snapshot.transaction.address);
      assert.deepEqual(errors,[]);
      results.push({...sample,width,counts,dataRequests,exportIdentity:exported.cases[0].snapshot.identity,result:'PASS'});
      await context.close();console.log('PASS '+sample.county+' '+width+'px: lookup, legacy link and JSON identity');
    }
    fs.writeFileSync(path.join(output,'acceptance-results.json'),JSON.stringify(results,null,2));
    console.log('PASS '+samples.length+' available counties x 2 viewports; private evidence saved outside repo');
  }catch(e){fs.writeFileSync(path.join(output,'failure.txt'),String(e.stack));throw Error('Nationwide acceptance failed; see private failure.txt');}
  finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
