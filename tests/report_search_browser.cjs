require('./legacy_navigation.cjs');
// Synthetic fixtures; no real addresses or customer data in test output.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const app=path.resolve(__dirname,'../app'), code='d_1234567890123456', other='d_abcdef1234567890';
function row(id,address,flags=0) {return [20261210,2,1200,40,30,'3/2/1',0,80,flags,'','二樓','公寓','房地(土地+建物)',['115S3','a',id],[address,'12000000','121000','99.17','0','0','','','公寓(5樓含以下無電梯)','二層','0800101','房地(土地+建物)']];}
const data=[['1','合成路1段12巷3弄10號'],['2','合成路1段12巷3弄11號'],['3','合成路1段12巷4弄10號'],['4','另一街10號']].map(([id,a],i)=>({id,a,ty:'公寓',r:[row(id,'臺北市合成區'+a,i===1 ? 1 : 0)]}));
// Legacy building groups can contain house-number suffixes; classify raw transactions.
data[0].r.push(row('suffix','臺北市合成區合成區合成路1段12巷3弄10號之1'));
// Some official rows omit county and start with the district name.
data[1].r[0][14][0]='合成區合成路1段12巷3弄11號';
data[2].r[0][2]=0;data[2].r[0][3]=null;data[2].r[0][4]=0;
data[2].r[0][14][1]='';data[2].r[0][14][2]='';data[2].r[0][14][3]='';
data[3].r=Array.from({length:55},(_,i)=>row('district-'+i,'臺北市合成區另一街10號'));
const meta={built:'2027-01-01',date_min:20250101,date_max:20261231,excl:36863,flags:{親友:1}};
const index={meta,counties:[{c:'a',n:'臺北市',d:[{n:'合成區',f:code},{n:'空白區',f:other}]}]};
let failure=false,delay=0;
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://local');
  if(url.pathname==='/data/r/index.json')return res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(index));
  if(url.pathname==='/data/r/'+code+'.json')return setTimeout(()=>res.writeHead(failure?503:200,{'content-type':'application/json'}).end(JSON.stringify(data)),delay);
  if(url.pathname==='/data/r/'+other+'.json')return res.writeHead(200,{'content-type':'application/json'}).end('[]');
  const target=path.resolve(app,'.'+url.pathname);if(!target.startsWith(app+path.sep))return res.writeHead(403).end();
  fs.readFile(target,(e,bytes)=>e?res.writeHead(404).end():res.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css'}[path.extname(target)]||'application/json'}).end(bytes));
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
  try{
    browser=await chromium.launch();const base='http://127.0.0.1:'+server.address().port;
    for(const width of [375,1280]){
      const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),requests=[],errors=[];
      page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
      await page.goto(base+'/report.html');
      assert.equal(await page.locator('#lookup-button').count(),1,'report must offer inline address lookup');
      await page.locator('[name=address]').fill('台北市合成區合成路一段１２巷３弄１０號二樓');
      if(width===375)await page.locator('[name=address]').press('Enter');else await page.locator('#lookup-button').click();
      await page.locator('[data-layer="0"] .lookup-card').waitFor();
      assert.deepEqual(await page.locator('[data-layer]').evaluateAll(es=>es.map(e=>Number(e.dataset.count))),[1,2,1,55]);
      assert.match(await page.locator('[data-layer="1"]').innerText(),/10號之1/);
      const card=page.locator('[data-layer="0"] .lookup-card');
      await card.locator('.case-more summary').click();assert.match(await card.innerText(),/30.*坪/);assert.match(await card.innerText(),/二層/);assert.match(await card.innerText(),/35.*年/);assert.match(await card.innerText(),/公寓/);
      assert.match(await page.locator('[data-layer="1"]').innerText(),/親友/);
      assert.match(await page.locator('[data-layer="2"] .lookup-total').innerText(),/未查得/);
      assert.match(await page.locator('[data-layer="2"] .lookup-meta').innerText(),/未查得坪/);
      assert.equal(await page.locator('[data-layer="3"] .lookup-card').count(),30);
      await page.locator('[data-layer="3"] [data-more]').click();
      assert.equal(await page.locator('[data-layer="3"] .lookup-card').count(),55);
      await card.locator('[value=included]').check();
      await page.waitForFunction(()=>document.querySelector('#flow-selected').textContent==='已選 1 筆');
      const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ps_case_notes_v1')));
      const key=JSON.stringify(['resale','115S3','a','1']);
      assert.equal(saved[key].snapshot.identity.transactionId,'1');assert.equal(saved[key].snapshot.query.buildingId,'1');
      assert.equal(saved[key].snapshot.transaction.totalPriceNtd,'12000000');
      await card.locator('[data-case-favorite]').click();
      await card.locator('[value=excluded]').check();
      await page.waitForFunction(()=>document.querySelector('#eligibility').textContent==='樣本 0 筆，不足 3 筆。');
      assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem('ps_case_notes_v1'))[key].favorite,key),true);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual([...new Set(requests.filter(u=>u.includes('/data/')).map(u=>new URL(u).pathname))].sort(),['/data/r/'+code+'.json','/data/r/index.json'].sort());
      assert(requests.every(u=>u.startsWith(base)),'no external requests');
      assert(requests.every(u=>!u.includes('?')),'address must not enter URL');
      await page.locator('[name=address]').fill('臺北市合成區不存在街999號');await page.locator('#lookup-button').click();
      await page.waitForFunction(()=>document.querySelector('[data-layer="0"]')?.dataset.count==='0');
      assert.match(await page.locator('[data-layer="0"]').innerText(),/未查得/);
      await page.locator('[name=address]').fill('臺北市未知區測試路10號');await page.locator('#lookup-button').click();
      assert.match(await page.locator('#lookup-status').innerText(),/行政區/);assert.equal(await page.locator('.lookup-card').count(),0);
      await page.locator('[name=address]').fill('臺北市空白區測試路10號');await page.locator('#lookup-button').click();
      await page.waitForFunction(()=>document.querySelector('#lookup-status').textContent.includes('未查得'));
      assert.equal(await page.locator('.lookup-card').count(),0);
      assert.deepEqual(errors,[]);await context.close();
      console.log('PASS report lookup '+width+'px: layers, selection snapshots, favorites, pagination, missing data and scoped requests');
    }
    const context=await browser.newContext(),page=await context.newPage();await page.goto(base+'/report.html');
    failure=true;await page.locator('[name=address]').fill('臺北市合成區合成路1段12巷3弄10號');await page.locator('#lookup-button').click();
    await page.waitForFunction(()=>document.querySelector('#lookup-status').textContent.includes('載入失敗'));
    failure=false;delay=350;await page.locator('#lookup-button').click();
    await page.locator('[name=address]').fill('臺北市空白區測試路10號');await page.locator('#lookup-button').click();
    await page.waitForTimeout(500);assert.equal(await page.locator('.lookup-card').count(),0);
    await page.locator('[name=address]').fill('臺北市合成區合成路1段12巷3弄10號');await page.locator('#lookup-button').click();
    await page.locator('.lookup-card').first().waitFor();
    await page.evaluate(()=>{Storage.prototype.setItem=function(){throw Error('storage full');};});
    await page.locator('[data-layer="0"] [value=included]').check();
    assert.match(await page.locator('.case-storage').innerText(),/儲存不可用/);
    assert.equal(await page.locator('#flow-selected').textContent(),'已選 1 筆');
    await context.close();console.log('PASS report lookup retry, stale response and storage failure');
  }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
