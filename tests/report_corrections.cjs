require('./legacy_navigation.cjs');
// Synthetic regression fixtures for the report review; never store real addresses.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),JSZip=require('jszip');
const root=path.resolve(__dirname,'../app'),code='d_0123456789abcdef';
const notes=Object.fromEntries([50,51,52,100,60].map((price,i)=>['c'+i,{status:'included',snapshot:{identity:{kind:'resale'},source:{exclusionMask:36863},query:{county:'合成市',district:'合成區',districtCode:code,building:'合成路10號'},transaction:{address:'合成市合成區合成路10號',date:'2026-12-01',floor:'二層',buildingType:'公寓',unitPriceManPerPing:price,netAreaPing:30,specialFlags:i===3?8192:i===4?1:0}}}]));
const cf=require('./comparable-fixtures.cjs');Object.values(notes).forEach(c=>c.snapshot.transaction=cf.transaction(c.snapshot.transaction));
const rentals=[['2026-09-01','合成路10號','整戶',25000,30,'二層','公寓',[]],['2026-08-01','合成路20號','獨立套房',15000,10,'','',[]],['2026-08-01','合成路30號','分租套房',9000,5,'','',[]],['2026-07-01','合成路40號','型態未查得',null,null,'','',[]]];
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost'),p=path.resolve(root,'.'+url.pathname);
 if(url.pathname==='/data/rent/index.json')return res.end(JSON.stringify({meta:{built:'2027-01-01'},counties:[{n:'合成市',d:[{n:'合成區',f:code}]}]}));
 if(url.pathname==='/data/rent/'+code+'.json')return res.end(JSON.stringify(rentals));
 if(url.pathname==='/data/r/index.json')return res.end(JSON.stringify({meta:{built:'2027-01-01'}}));
 if(url.pathname==='/data/r/'+code+'.json')return res.end(JSON.stringify([{id:'synthetic',a:'合成路10號',ty:'公寓',r:[[20261201,null,1500,50,30,'',0,null,0,'','','公寓','',[],['合成路10號','','','','','','','','公寓','','',''],'五層','住家用']]}]));
 if(!p.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(p,(e,b)=>{if(e)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b);});});
async function parity(page){
 const source=await page.locator('.page').evaluateAll(ps=>ps.map(p=>p.innerText.replace(/\s/g,'')));
 const waiting=page.waitForEvent('download');await page.locator('#pptx').click();const zip=await JSZip.loadAsync(fs.readFileSync(await (await waiting).path()));
 const slides=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/slide(\d+)/)[1]- +b.match(/slide(\d+)/)[1]);assert.equal(slides.length,source.length);
 for(let i=0;i<slides.length;i++){const xml=await zip.file(slides[i]).async('string'),text=Array.from(xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g),m=>m[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'")).join('').replace(/\s/g,'');assert.equal(text,source[i],'PPTX parity '+(i+1));}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 for(const width of [375,1280]){const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[],outgoing=[],base='http://127.0.0.1:'+server.address().port;
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))outgoing.push(r.url());});
 await page.addInitScript(notes=>{localStorage.setItem('ps_case_notes_v1',JSON.stringify(notes));localStorage.setItem('ps_report_subject_v1',JSON.stringify({title:'合成退回修正驗收',address:'合成市合成區合成路10號',ask:'1800',area:'30',floor:'2',purpose:'住家',type:'公寓',age:'36',floors:'5',road:'合成路',parkArea:'0',parkPrice:'0'}));},notes);
 await page.goto(base+'/report.html');await page.waitForFunction(()=>document.querySelector('.table-page tbody tr'));
 for(const name of ['low','high'])assert.equal(await page.locator('[name='+name+']').inputValue(),'');
 assert.deepEqual(await page.locator('#price-reference strong').allTextContents(),['50','51','52']);
 assert.deepEqual(await page.locator('#price-reference span').allTextContents(),['最低','中位','最高']);
 assert.match(await page.locator('#sample-warning').innerText(),/離群.*特殊/);
 assert.equal(await page.locator('.comp-value strong').filter({hasText:'100'}).count(),0,'outlier excluded from primary bases');
 assert.equal(await page.locator('.subject-visual,.distribution-page .map-empty,.rent-map-page').count(),0);
 assert.doesNotMatch(await page.locator('.subject-page').innerText(),/未查得|土地坪數|格局/);
 assert.doesNotMatch(await page.locator('.table-page thead').innerText(),/樓層/);
 assert.doesNotMatch(await page.locator('.table-page').innerText(),/對照第 02 章成交分布/);
 assert.match(await page.locator('#geo-editor').innerText(),/開啟地圖與定位.*本案位置/s);
 const geoHelp=page.locator('#pageInfo .inline-help').filter({hasText:'定位不到時'});await geoHelp.locator('summary').click();assert.match(await geoHelp.innerText(),/開啟地圖與定位.*本案位置.*點選/s);await page.locator('#pageInfo>summary').click();
 await page.locator('[name=low]').fill('50');await page.locator('[name=high]').fill('60');assert.equal(await page.locator('#range-warning').innerText(),'');
 await page.locator('[name=high]').fill('60.1');assert.match(await page.locator('#range-warning').innerText(),/差逾 20%/);
 await page.locator('[name=confirm]').check();assert.match(await page.locator('.advice-page').first().innerText(),/超過 20%/);
 await page.locator('[name=high]').fill('49');assert.equal(await page.locator('[name=high]').evaluate(e=>e.checkValidity()),false);
 await page.locator('[name=low]').fill('');await page.locator('[name=high]').fill('');
 await page.locator('[name=rentEnabled]').check();await page.waitForFunction(()=>window.ReportRent.status()==='ready');
 assert.equal(await page.locator('.rent-map-page').count(),0);
 assert.equal(await page.locator('.rent-table-page').count(),1,'small rental types share one page');assert.equal(await page.locator('.rent-table-page tbody tr').count(),4);
 assert.doesNotMatch(await page.locator('.rent-page').allTextContents().then(x=>x.join('')),/未查得/);
 assert.equal(await page.locator('.rent-rates,.rent-matrix').count(),0,'missing calculation inputs omit empty output');
 await page.locator('[name=rentCost]').fill('2000');await page.locator('[name=rentMonthly]').fill('30000');
 assert.match(await page.locator('.rent-hero').innerText(),/83,334/);assert.doesNotMatch(await page.locator('.rent-rates').innerText(),/\d\.\d/);
 assert.equal(await page.locator('.rent-matrix').first().locator('th').count(),2,'only supplied costs appear');
 assert.deepEqual(await page.locator('.toc em').allTextContents(),['01','02','04','05','06']);
 assert.match(await page.locator('.rent-page .head').first().innerText(),/^05 /);assert.match(await page.locator('.table-page .head').first().innerText(),/^06 /);
 const toc=await page.locator('.toc>div').evaluateAll(es=>es.map(e=>({no:e.querySelector('em').textContent,index:+e.querySelector('strong').textContent-1})));for(const c of toc)assert.equal(await page.locator('.page').nth(c.index).locator('.divider em').innerText(),c.no);
 await page.locator('[name=listings]').fill('合成物件|||||||');assert.doesNotMatch(await page.locator('.listing-page').innerText(),/未查得|未提供/);assert.equal(await page.locator('.listing-page th').count(),1);
 await page.emulateMedia({media:'print'});
 const overflow=await page.locator('.page').evaluateAll(ps=>ps.flatMap((p,i)=>{const foot=p.querySelector('.foot').getBoundingClientRect(),box=p.getBoundingClientRect();return [...p.querySelectorAll('h2,.subject-main,.facts,tbody,.note,.rent-hero,.rent-rates,.rent-matrix,.toc,.table-key,.range,.comp')].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>foot.top-3||r.right>box.right-40||e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2;}).map(e=>[i,e.className||e.tagName]);}));assert.deepEqual(overflow,[]);
 assert((await page.pdf({preferCSSPageSize:true,printBackground:true})).length>10000);await page.emulateMedia({media:'screen'});await parity(page);
 // A located rental remains usable even if the subject has no coordinate; only located rows appear.
 await page.locator('#geo-lat').fill('25.1');await page.locator('#geo-lon').fill('121.5');await page.locator('#geo-set').click();
 await page.locator('[name=address]').fill('合成市合成區合成路99號');await page.waitForFunction(()=>window.ReportRent.status()==='ready');
 assert.equal(await page.locator('.subject-visual').count(),0);assert.equal(await page.locator('.rent-map-page').count(),1);assert.equal(await page.locator('.rent-addresses>div').count(),1);assert.equal(await page.locator('.rent-table-page tbody tr').count(),4);
 await page.locator('#geo-target').selectOption('合成市合成區合成路10號');await page.locator('#geo-clear').click();assert.equal(await page.locator('.rent-map-page').count(),0);
 await page.locator('[name=rentEnabled]').uncheck();assert.match(await page.locator('.table-page .head').innerText(),/^05 /);assert.doesNotMatch(await page.locator('.toc').innerText(),/租金/);await parity(page);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);await context.close();console.log('PASS report corrections '+width+'px: manual range, warnings, omissions, grouped rentals, numbering, PDF and PPTX parity');
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
