require('./legacy_navigation.cjs');
// Synthetic fixtures only: no customer addresses, photos or report artifacts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(process.env.TEST_APP_DIR || path.join(__dirname, '..', 'app'));
const code = 'd_0123456789abcdef';
const building = { id: 'synthetic', a: '合成路一段10號', ty: '公寓', r: [] };
for (let i = 0; i < 29; i++) building.r.push([20261201 - i, 2, 1500, 50 + i / 10, 30, '3/2/1', 0, 76, 0, '', '二層', '公寓', '', ['115S3','x','synthetic-' + i], ['合成市合成區合成路一段10號','15000000','150000','99','0','0','','','公寓(5樓含以下無電梯)','二層','0760101','房地']]);
const notes = {};
for (let i = 0; i < 8; i++) notes['case-' + i] = {
  status: 'included', reason: '', snapshot: {
    identity: {kind:'resale',transactionId:'synthetic-' + i,season:'115S3',countyCode:'x'},
    source: {built:'2027-01-01',exclusionMask:36863},
    query: {districtCode:code,buildingId:building.id,county:'合成市',district:'合成區',building:building.a},
    transaction: {address:'合成市合成區' + building.a,date:'2026-12-' + String(10+i).padStart(2,'0'),floor:'二層',completionDate:'0760101',buildingType:'公寓(5樓含以下無電梯)',netAreaPing:30,unitPriceManPerPing:50+i,specialFlags:0,parkingAreaSqm:'0',parkingPriceNtd:'0'}
  }
};
notes.pre = {status:'included',snapshot:{identity:{kind:'pre'},query:{},transaction:{address:'預售合成資料',unitPriceManPerPing:999}}};
notes.excluded = {...notes['case-0'],status:'excluded'};
notes.broken = null;
const subject = {title:'合成驗收案例',address:'合成市合成區合成路一段10號二樓',ask:'1800',area:'30',floor:'2',floors:'4',age:'40',road:'合成路',low:'50',high:'57',parkArea:'0',parkPrice:'0',reason:'以同街相近成交作參考。'};
const cf=require('./comparable-fixtures.cjs');building.r.forEach(cf.row);Object.values(notes).forEach(c=>{if(c?.snapshot?.identity?.kind==='resale')c.snapshot.transaction=cf.transaction(c.snapshot.transaction);});Object.assign(subject,{purpose:'住家',type:'公寓'});
let rows = building.r, failData = false;
const server = http.createServer((req,res) => {
  const url = new URL(req.url,'http://localhost');
  if (url.pathname === '/data/r/' + code + '.json') {
    if (failData) return res.writeHead(503).end();
    return res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify([{...building,r:rows}]));
  }
  if (url.pathname === '/data/r/index.json') return res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({meta:{built:'2027-01-01'}}));
  const target = path.resolve(root,'.'+decodeURIComponent(url.pathname));
  if (!target.startsWith(root + path.sep)) return res.writeHead(403).end();
  fs.readFile(target,(err,data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript'}[path.extname(target)] || 'application/octet-stream'}).end(data);
  });
});
async function run() {
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  try {
    browser = await chromium.launch();
    const base = 'http://127.0.0.1:' + server.address().port;
    for (const width of [375,1280]) {
      const context = await browser.newContext({viewport:{width,height:900}});
      const page = await context.newPage(), errors=[], outgoing=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if (!r.url().startsWith(base) && !r.url().startsWith('blob:')) outgoing.push(r.url()); assert.equal(r.method(),'GET');});
      await page.addInitScript(({notes,subject})=>{
        localStorage.setItem('ps_case_notes_v1',JSON.stringify(notes));
        localStorage.setItem('ps_report_subject_v1',JSON.stringify(subject));
      },{notes,subject});
      await page.goto(base+'/report.html');
      await page.locator('.page').first().waitFor();
      assert.match(await page.locator('#picked').innerText(),/預售.*1.*未納入/);
      await page.waitForFunction(()=>document.querySelectorAll('.table-page tbody tr').length===29);
      assert.deepEqual(await page.locator('.table-page tbody').evaluateAll(es=>es.map(e=>e.rows.length)),[10,10,9]);
      assert.match(await page.locator('.table-page thead').first().innerText(),/樓層/);
      assert.match(await page.locator('.table-page thead').first().innerText(),/圖號/);
      assert.equal(await page.locator('.comp').count(),3);
      rows=building.r.map(r=>{const x=r.slice();x[11]='大樓';return x;});
      await page.evaluate(()=>{const notes=JSON.parse(localStorage.getItem('ps_case_notes_v1'));Object.values(notes).forEach(n=>{if(n&&n.snapshot&&n.snapshot.transaction)n.snapshot.transaction.buildingType='住宅大樓(11層含以上有電梯)';});localStorage.setItem('ps_case_notes_v1',JSON.stringify(notes));});
      await page.locator('[name=type]').selectOption(rows[0][11]);
      await page.locator('#reload').click();
      await page.waitForFunction(()=>document.querySelectorAll('.table-page tbody tr').length===29,{},{timeout:4000});
      rows=building.r;
      await page.evaluate(()=>{const notes=JSON.parse(localStorage.getItem('ps_case_notes_v1'));Object.values(notes).forEach(n=>{if(n&&n.snapshot&&n.snapshot.transaction)n.snapshot.transaction.buildingType='公寓(5樓含以下無電梯)';});localStorage.setItem('ps_case_notes_v1',JSON.stringify(notes));});
      await page.locator('[name=type]').selectOption(rows[0][11]);
      await page.locator('#reload').click();
      await page.waitForFunction(()=>document.querySelectorAll('.table-page tbody tr').length===29);
      assert.match(await page.locator('.comp').first().innerText(),/同街/);
      assert.match(await page.locator('.comp').first().innerText(),/同樓層/);
      assert.match(await page.locator('.comp').first().innerText(),/屋齡差/);
      await page.locator('[name=primary]').selectOption('case-0');
      assert.match(await page.locator('.comp.primary').innerText(),/主要依據/);
      assert.match(await page.locator('.basis').first().innerText(),/50/);
      await page.locator('[name=low]').fill('50');await page.locator('[name=high]').fill('57');
      await page.locator('[name=confirm]').check();
      assert.match(await page.locator('.advice-page h2').first().innerText(),/50.*57/);
      await page.locator('[name=area]').fill('31');
      assert.equal(await page.locator('[name=confirm]').isChecked(),false);
      await page.locator('[name=low]').fill('60');
      await page.locator('[name=confirm]').check();
      assert.doesNotMatch(await page.locator('.advice-page h2').first().innerText(),/建議出價每坪/);
      await page.locator('[name=low]').fill('50');
      await page.locator('[name=parkArea]').fill('5');
      await page.locator('[name=parkPrice]').fill('');
      assert.match(await page.locator('.subject-page .unit').innerText(),/待確認/);
      await page.locator('[name=parkArea]').fill('0');
      await page.locator('[name=parkPrice]').fill('0');
      await page.locator('[name=title]').fill('合成驗收長案名測試'.repeat(3));
      await page.locator('[name=reason]').fill('合成判斷說明'.repeat(10));
      await page.locator('[name=low]').fill('899.9');
      await page.locator('[name=high]').fill('999');
      await page.locator('[name=confirm]').check();
      await page.locator('#photos').setInputFiles(Array.from({length:7},(_,i)=>({name:'synthetic-'+i+'.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#f7cf4d"/></svg>')})));
      await page.locator('.subject-photo').waitFor();
      assert.equal(await page.locator('.subject-photo').evaluate(i=>i.complete && i.naturalWidth>0),true);
      assert.equal(await page.locator('.photos img').count(),6);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      await page.emulateMedia({media:'print'});
      const overflow = await page.locator('.page').evaluateAll(pages=>pages.flatMap((p,i)=>{
        const box=p.getBoundingClientRect(), foot=p.querySelector('.foot').getBoundingClientRect();
        return [...p.querySelectorAll('h2,.comp,.facts,tbody,.note,.photos,.subject-main,.toc,.divider,.cover')].filter(e=>{const r=e.getBoundingClientRect();return r.right>box.right+1 || r.bottom>foot.top+1 || e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1;}).map(e=>[i+1,e.className || e.tagName,{client:[e.clientWidth,e.clientHeight],scroll:[e.scrollWidth,e.scrollHeight],bottom:e.getBoundingClientRect().bottom-box.top,footer:foot.top-box.top}]);
      }));
      assert.deepEqual(overflow,[]);
      const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
      assert(pdf.length>10000);
      await page.emulateMedia({media:'screen'});
      for (const count of [10,11,19,20]) {
        rows=building.r.slice(0,count);
        await page.reload();
        await page.waitForFunction(n=>document.querySelectorAll('.table-page tbody tr').length===n,count);
        const sizes=await page.locator('.table-page tbody').evaluateAll(es=>es.map(e=>e.rows.length));
        assert(sizes.every(n=>n>=3 && n<=10),String(sizes));
      }
      rows=building.r;
      failData=true;
      await page.reload();
      await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('失敗'));
      assert.match(await page.locator('.table-page').innerText(),/載入失敗/);
      failData=false;
      await page.evaluate(two=>{localStorage.setItem('ps_case_notes_v1',JSON.stringify(two));window.dispatchEvent(new StorageEvent('storage',{key:'ps_case_notes_v1'}));},{a:notes['case-0'],b:notes['case-1']});
      assert.equal(await page.locator('[name=confirm]').isDisabled(),true);
      assert.match(await page.locator('.range').innerText(),/不足 3 筆/);
      await page.evaluate(()=>{localStorage.setItem('ps_case_notes_v1','{}');window.dispatchEvent(new StorageEvent('storage',{key:'ps_case_notes_v1'}));});
      await page.waitForFunction(()=>document.querySelector('#eligibility').textContent==='樣本 0 筆，不足 3 筆。');
      assert.equal(await page.locator('[name=confirm]').isDisabled(),true);
      assert.doesNotMatch(await page.locator('#deck').innerText(),/建議出價每坪/);
      assert.deepEqual(errors,[]); assert.deepEqual(outgoing,[]);
      await context.close();
      console.log('PASS report '+width+'px: mixed sources, labels, primary, range guards, pagination, photos, print, privacy and load failure');
    }
  } finally { if(browser) await browser.close(); await new Promise(r=>server.close(r)); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
