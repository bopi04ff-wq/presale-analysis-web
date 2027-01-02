require('./legacy_navigation.cjs');
// Synthetic inputs only. Actual data/PDF acceptance artifacts belong outside the repo.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../app');
const server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(p,(e,b)=>{if(e)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const base='http://127.0.0.1:'+server.address().port;
 for(const width of [375,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),outgoing=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base))outgoing.push(r.url());});
  await page.route('https://wmts.nlsc.gov.tw/**',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('ps_report_subject_v1',JSON.stringify({title:'合成地圖驗收',address:'臺北市合成區合成路10號',ask:'1800',area:'30',parkArea:'0',parkPrice:'0'})));
  await page.goto(base+'/report.html');
  assert.equal(await page.locator('#geo-enable').count(),1,'map editor must exist');
  await page.locator('#geo-enable').click();
  await page.locator('#geo-lat').fill('25.12');await page.locator('#geo-lon').fill('121.51');await page.locator('#geo-set').click();
  assert.match(await page.locator('#geo-status').innerText(),/使用者/);
  assert.equal(await page.locator('.subject-page .report-map').count(),1);
  assert.equal(await page.locator('.life-page').count(),3);
  await page.waitForFunction(()=>document.querySelector('.life-page').textContent.includes('直線距離'));
  assert.match(await page.locator('#deck').innerText(),/學校不代表學區/);
  assert.doesNotMatch(await page.locator('#deck').innerText(),/步行約|步行生活圈/);
  await page.waitForFunction(()=>document.querySelector('.subject-page .map-state').textContent.includes('失敗'));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('[name=address]').fill('臺北市合成區合成路20號');
  assert.equal(await page.locator('.subject-page .report-map').count(),0);
  assert.doesNotMatch(await page.locator('#deck').innerText(),/直線距離約 [\d,]+ 公尺/);
  await page.locator('#geo-set').click();
  await page.locator('#geo-canvas').click({position:{x:140,y:120}});
  assert.match(await page.locator('#geo-status').innerText(),/使用者/);
  await page.locator('#geo-clear').click();assert.match(await page.locator('#geo-status').innerText(),/未查得/);
  await page.locator('#geo-lat').fill('0');await page.locator('#geo-set').click();assert.match(await page.locator('#geo-status').innerText(),/有效/);
  await page.locator('#geo-lat').fill('25.12');await page.locator('#geo-set').click();
  // Dense Taipei government data must fit every child, not merely its capped parent.
  await page.locator('[name=address]').fill('臺北市大安區合成路20號');
  await page.locator('#geo-lat').fill('25.03');await page.locator('#geo-lon').fill('121.54');await page.locator('#geo-set').click();
  await page.emulateMedia({media:'print'});
  const clippedCards=await page.locator('.life-page').evaluateAll(ps=>ps.flatMap((p,i)=>{const footer=p.querySelector('.foot').getBoundingClientRect();return [...p.querySelectorAll('.life-card,.life-place')].filter(e=>e.getBoundingClientRect().bottom>footer.top-15).map(e=>[i,e.className]);}));assert.deepEqual(clippedCards,[],'all facility cards must fit above footer');
  if(process.env.REPORT_MAP_EVIDENCE_DIR){const out=path.resolve(process.env.REPORT_MAP_EVIDENCE_DIR),repo=path.resolve(__dirname,'..');assert(out!==repo && !out.startsWith(repo+path.sep));fs.mkdirSync(out,{recursive:true});await page.locator('.life-page').first().screenshot({path:path.join(out,'dense-life-'+width+'.png')});if(width===1280)await page.pdf({path:path.join(out,'dense-taipei.pdf'),preferCSSPageSize:true,printBackground:true});}
  await page.emulateMedia({media:'screen'});
  await page.route('**/report-data/addresses.json',r=>r.fulfill({json:[{county:'新竹市',district:'東區',file:'synthetic.json'}]}));
  await page.route('**/report-data/synthetic.json',async r=>{await new Promise(resolve=>setTimeout(resolve,200));return r.fulfill({json:{source:{name:'合成開放門牌',date:'2027-01-01'},rows:[['新竹市東區合成路10號',24.8,121]]}});});
  await page.evaluate(()=>ReportSearch.clearCache());await page.locator('[name=address]').fill('新竹市新竹市合成路10號2Ｆ之3');await page.locator('#geo-auto').click();
  await page.waitForFunction(()=>document.querySelector('#geo-status').textContent.includes('本地比對完成 1'));
  assert.match(await page.locator('.subject-page').innerText(),/合成開放門牌/);
  await page.locator('#geo-clear').click();await page.locator('#geo-auto').click();await page.locator('[name=address]').fill('新竹市東區合成路99號');
  await page.waitForTimeout(300);assert.equal(await page.locator('.subject-page .report-map').count(),0);
  // Unparseable or range addresses still support explicitly chosen manual points.
  await page.locator('[name=address]').fill('臺北市合成區合成路1～3號');await page.locator('#geo-set').click();
  assert.match(await page.locator('.subject-page').innerText(),/使用者指定/);
  await page.locator('[name=address]').fill('臺北市合成區合成路20號');await page.locator('#geo-set').click();
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('.life-place span,.life-place small,.life-place b').evaluateAll(es=>es.every(e=>parseFloat(getComputedStyle(e).fontSize)>=16)),true);
  const overflow=await page.locator('.page').evaluateAll(ps=>ps.flatMap((p,i)=>{let foot=p.querySelector('.foot').getBoundingClientRect();return [...p.querySelectorAll('.geo-layout,.life-layout,.geo-note,.toc')].filter(e=>e.getBoundingClientRect().bottom>foot.top || e.scrollWidth>e.clientWidth+1).map(e=>[i,e.className]);}));assert.deepEqual(overflow,[]);
  const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});assert(pdf.length>20000);
  assert(outgoing.every(u=>/^https:\/\/wmts\.nlsc\.gov\.tw\/wmts\/EMAP\/default\/GoogleMapsCompatible\/\d+\/\d+\/\d+$/.test(u)),outgoing.join('\n'));
  assert.deepEqual(errors,[]);await context.close();console.log('PASS map '+width+'px: point input/click, address invalidation, missing coordinates, failed tiles, print, privacy');
 }
 // Distribution numbers, same-house grouping, source escaping and loaded tile rendering.
 const context=await browser.newContext({viewport:{width:1280,height:1000}}),page=await context.newPage();
 const code='d_0123456789abcdef',buildings=Array.from({length:23},(_,i)=>({id:'b'+i,a:'合成路'+(i+1)+'號',ty:'公寓',r:[[20261201,2,1500,50,30,'3/2/1',0,76,0,'','二層','公寓','',['115S3','x','s'+i],['合成市合成區合成路'+(i+1)+'號','15000000','150000','99','0','0','','','公寓','二層','0760101','房地']]]}));
 buildings[0].r.push([...buildings[0].r[0]]);
 const notes={a:{status:'included',snapshot:{identity:{kind:'resale'},query:{county:'合成市',district:'合成區',districtCode:code,buildingId:'b0',building:'合成路1號'},source:{built:'2027-01-01'},transaction:{address:'合成市合成區合成路1號',date:'2026-12-01',unitPriceManPerPing:50,netAreaPing:30,buildingType:'公寓',floor:'二層'}}}};
 const cf=require('./comparable-fixtures.cjs');buildings.forEach(b=>b.r.forEach(cf.row));Object.values(notes).forEach(c=>c.snapshot.transaction=cf.transaction({...c.snapshot.transaction,completionDate:'0760101'}));
 const points=Object.fromEntries(buildings.map((b,i)=>['合成市合成區'+b.a,{point:[25.12+i/10000,121.51+(i%3)/1000],source:'使用者指定',date:'2027-01-01'}]));
 await page.addInitScript(({notes,points})=>{localStorage.setItem('ps_case_notes_v1',JSON.stringify(notes));localStorage.setItem('ps_report_points_v1',JSON.stringify(points));localStorage.setItem('ps_report_subject_v1',JSON.stringify({title:'合成圖號驗收',purpose:'住家',type:'公寓',age:'40',floors:'5',floor:'2',address:'合成市合成區合成路1號',ask:'1500',area:'30',road:'合成路',parkArea:'0',parkPrice:'0'}));},{notes,points});
 await page.route('**/data/r/'+code+'.json',r=>r.fulfill({json:buildings}));await page.route('**/data/r/index.json',r=>r.fulfill({json:{meta:{built:'2027-01-01'}}}));
 await page.route('https://wmts.nlsc.gov.tw/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#ddd"/></svg>'}));
 await page.route('**/report-data/places.json',r=>r.fulfill({json:{sources:[{id:'test',name:'合成政府資料',page:'https://data.gov.tw/',date:'2027-01-01',coverage:'合成驗收',license:'政府資料開放授權條款第 1 版'}],places:[{source:'test',category:'school',name:'<img src=x onerror=alert(1)>合成校',address:'合成區合成路',point:[25.1201,121.51]}]}}));
 await page.goto(base+'/report.html');await page.waitForFunction(()=>document.querySelectorAll('.table-page tbody tr').length===24);await page.locator('#geo-enable').click();
 assert.equal(await page.locator('.distribution-page').count(),2);
 const ids=await page.locator('.table-page .map-placeholder').allTextContents();assert.equal(ids[0],ids[1]);assert.equal(new Set(ids).size,23);assert(ids.every(x=>!x.includes('＊')));
 assert.equal(await page.locator('.life-cards img').count(),0);assert.match(await page.locator('.life-cards').first().innerText(),/<img/);
 await page.evaluate(()=>window.ReportMap.readyToPrint());assert.equal(await page.locator('#deck .map-state:visible').count(),0);
 const hiddenNumbers=await page.locator('.distribution-page .report-map').evaluateAll(boxes=>boxes.flatMap(box=>{const north=box.querySelector('.map-north').getBoundingClientRect();return [...box.querySelectorAll('svg text')].filter(t=>{const r=t.getBoundingClientRect();return r.left<north.right && r.right>north.left && r.top<north.bottom && r.bottom>north.top;}).map(t=>t.textContent);}));assert.deepEqual(hiddenNumbers,[],'north indicator must not obscure a map number');
 await page.locator('[name=rentEnabled]').check();assert.match(await page.locator('.distribution-page .geo-note').first().innerText(),/第 06 章/);await page.locator('[name=rentEnabled]').uncheck();assert.match(await page.locator('.distribution-page .geo-note').first().innerText(),/第 05 章/);
 const toc=await page.locator('.toc>div').evaluateAll(es=>es.map(e=>({chapter:e.querySelector('em').textContent,page:Number(e.querySelector('strong').textContent)})));
 for(const c of toc)assert.match(await page.locator('.page').nth(c.page-1).innerText(),new RegExp(c.chapter));
 await context.close();console.log('PASS distribution: 23 house numbers, duplicate grouping, 2 pages, table references, TOC, safe text and loaded tiles');
}finally{await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
