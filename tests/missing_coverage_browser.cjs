// Missing counties must remain usable through search, old links and local favorites.
require('./legacy_navigation.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const app=path.resolve(process.env.TEST_APP_DIR || path.join(__dirname,'../app'));
const index=JSON.parse(fs.readFileSync(path.join(app,'data/r/index.json'),'utf8'));
const missing={...index,counties:index.counties.filter(c=>c.c!=='z')};
const fid='d_0000000000000000',id='00000000',address='連江縣南竿鄉合成村10號';
const favorite={districtCode:fid,id,name:'合成村10號',county:'連江縣',district:'南竿鄉'};
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
  if(pathname==='/data/r/index.json')return res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(missing));
  const target=path.resolve(app,'.'+(pathname==='/'?'/index.html':pathname));
  if(!target.startsWith(app+path.sep))return res.writeHead(403).end();
  fs.readFile(target,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(target)]||'application/octet-stream'}).end(b));
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
  try{
    browser=await chromium.launch();const base='http://127.0.0.1:'+server.address().port;
    for(const width of [375,1440]){
      const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[],requests=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(String(r.status()));});
      page.on('request',r=>requests.push(r.url()));
      await context.route('https://**',r=>r.abort());
      await page.goto(base+'/');
      await page.locator('#home-query').fill(address);await page.locator('#home-search button').click();
      await page.waitForFunction(()=>document.querySelector('#rsearchresults')?.textContent.includes('資料期間內沒有成交'));
      assert.match(await page.locator('#rsearchresults').innerText(),/不代表未售出或沒有價值/);
      for(const hash of ['#r-'+fid,'#r-'+fid+'-'+id]){
        await page.goto(base+'/'+hash);
        await page.waitForFunction(()=>document.querySelector('#app')?.textContent.includes('資料期間內沒有成交'));
        assert(await page.locator('#app a[href="#r"]').isVisible());
      }
      await page.evaluate(f=>localStorage.setItem('ps_favorites_v1',JSON.stringify({projects:[],buildings:[f],filters:[]})),favorite);
      await page.goto(base+'/#favorites');await page.reload();
      await page.locator('a[href="#r-'+fid+'-'+id+'"]').click();
      await page.waitForFunction(()=>document.querySelector('#app')?.textContent.includes('資料期間內沒有成交'));
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ps_favorites_v1')).buildings.length),1);
      await page.goto(base+'/report.html');
      await page.locator('[name=address]').fill(address);await page.locator('#lookup-button').click();
      await page.waitForFunction(()=>document.querySelector('#lookup-status')?.textContent.includes('資料期間內沒有成交'));
      assert.match(await page.locator('#lookup-status').innerText(),/連江縣/);
      assert.equal(await page.locator('.lookup-card').count(),0);
      assert(await page.locator('#lookup-status').isVisible());
      // The empty result must not prevent another valid lookup.
      const county=missing.counties[0],district=county.d[0];
      await page.locator('[name=address]').fill(county.n+district.n+'合成路999號');await page.locator('#lookup-button').click();
      await page.locator('[data-layer="3"]').waitFor();
      assert(!requests.some(u=>u.includes(fid)||u.includes('search-v2-z.json')||u.includes(encodeURIComponent(address))));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);await context.close();
      console.log('PASS missing county '+width+'px: home search, stale district/building links, preserved favorites, report lookup and recovery');
    }
  }finally{if(browser)await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections();});}
})().catch(e=>{console.error(e);process.exitCode=1;});
