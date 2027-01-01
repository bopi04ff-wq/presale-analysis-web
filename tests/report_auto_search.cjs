// Real wizard controls, without the legacy navigation adapter. Synthetic data only.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const app=path.resolve(__dirname,'../app'),code='d_1234567890123456';
const index={meta:{built:'2027-01-01',date_min:20261218,date_max:20261218,excl:36863,flags:{}},counties:[{c:'a',n:'臺北市',d:[{n:'合成區',f:code}]}]};
const row=n=>[20261218,2,1200,40,30,'3/2/1',0,80,0,'','二樓','公寓','房地',['115S4','a',String(n)],['臺北市合成區合成路'+n+'號','12000000','121000','99.17','0','0','','','公寓','二層','0800101','房地']];
const data=[1,2].map(n=>({id:String(n),a:'合成路'+n+'號',r:[row(n)]}));
let fail=false,hold=null,requests=0;
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://local').pathname;
  if(url==='/data/r/index.json')return res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(index));
  if(url==='/data/r/'+code+'.json'){
    requests++;const respond=()=>res.writeHead(fail?503:200,{'content-type':'application/json'}).end(JSON.stringify(data));
    if(hold)hold.push(respond);else respond();return;
  }
  const target=path.resolve(app,'.'+url);if(!target.startsWith(app+path.sep))return res.writeHead(403).end();
  fs.readFile(target,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css'}[path.extname(target)]||'application/json'}).end(b));
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();
  try{for(const width of [375,1280]){
    const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));await page.route('https://**',r=>r.abort());
    await page.goto('http://127.0.0.1:'+server.address().port+'/report.html');
    await page.locator('[name=address]').fill('臺北市合成區合成路1號');
    hold=[];requests=0;await page.locator('#flow-next').click();
    await page.waitForFunction(()=>document.querySelector('#lookup-status').textContent.includes('載入指定行政區'),null,{timeout:4000});
    await page.waitForFunction(()=>document.querySelector('#lookup-results').getAttribute('aria-busy')==='true');
    assert.equal(await page.locator('#lookup-button').isEnabled(),false);
    // Re-enter while pending: one lookup, and its response must still render.
    await page.locator('#flow-prev').click();await page.locator('#flow-next').click();
    for(let i=0;!hold.length&&i<400;i++)await new Promise(r=>setTimeout(r,10));
    assert.equal(hold.length,1,'automatic lookup must reach the district endpoint');
    assert.equal(requests,1);hold.splice(0).forEach(fn=>fn());hold=null;
    await page.locator('[data-layer="0"] .lookup-card').waitFor();
    assert.equal(await page.locator('#lookup-results').getAttribute('aria-busy'),'false');
    // Same address must preserve rendered results and user expansion state.
    await page.locator('[data-layer="0"] .lookup-card').evaluate(el=>el.dataset.renderMarker='kept');
    await page.locator('#flow-prev').click();await page.locator('#flow-next').click();
    assert.equal(await page.locator('[data-layer="0"] .lookup-card').getAttribute('data-render-marker'),'kept');
    assert.equal(await page.locator('[data-layer="0"] .lookup-card').count(),1);
    await page.locator('#flow-prev').click();await page.locator('[name=address]').fill('臺北市合成區合成路2號');
    await page.locator('[name=address]').press('Enter');
    await page.waitForFunction(()=>document.querySelector('[data-layer="0"] strong')?.textContent.includes('2號'));
    assert.equal(requests,1,'same district may reuse downloaded data');
    // Restored step 2 must also query. Failed responses remain retryable.
    fail=true;await page.reload();
    await page.waitForFunction(()=>document.querySelector('#lookup-status').textContent.includes('載入失敗'));
    assert.equal(await page.locator('#lookup-button').isEnabled(),true);
    fail=false;await page.locator('#lookup-button').click();
    await page.locator('[data-layer="0"] .lookup-card').waitFor();
    assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.close();console.log('PASS automatic lookup, pending/success deduplication, changed address, Enter, reload and retry '+width);
  }}finally{if(hold)hold.splice(0).forEach(fn=>fn());await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections();});}
})().catch(e=>{console.error(e);process.exitCode=1;});
