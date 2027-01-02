require('./legacy_navigation.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../app');
let fail=false;
const rows=[['2026-09-01','合成路10號','整戶',25000,30,'二層','公寓',['續租']],['2026-08-01','合成路20號','整戶',35000,40,'三層','公寓',[]],['2026-08-01','合成路30號','分租套房',9000,5,'二層','公寓',[]],['2026-07-01','合成路40號','型態未查得',null,null,'','',[]]];
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/data/rent/index.json')return res.writeHead(200).end(JSON.stringify({meta:{built:'2027-01-01'},counties:[{n:'新竹市',d:[{n:'新竹市',f:'hsinchu'}]},{n:'嘉義市',d:[{n:'嘉義市',f:'chiayi'}]},{n:'合成市',d:[{n:'合成區',f:'d_0123456789abcdef'}]}]}));
 if(['/data/rent/hsinchu.json','/data/rent/chiayi.json'].includes(url.pathname))return res.writeHead(200).end(JSON.stringify(rows.map(r=>{const copy=r.slice();copy[1]=(url.pathname.includes('hsinchu')?'新竹市':'嘉義市')+copy[1];return copy;})));
 if(url.pathname==='/data/rent/d_0123456789abcdef.json')return res.writeHead(fail?503:200).end(JSON.stringify(rows));
 const p=path.resolve(root,'.'+url.pathname);if(!p.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(p,(e,b)=>{if(e)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 for(const width of [375,1280]){const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[],outgoing=[];const base='http://127.0.0.1:'+server.address().port;
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))outgoing.push(r.url());});
 await page.addInitScript(()=>localStorage.setItem('ps_report_subject_v1',JSON.stringify({title:'合成租金驗收',address:'合成市合成區合成路12號',purpose:'住家',type:'公寓',ask:'1980',area:'30',parkArea:'0',parkPrice:'0'})));
 await page.goto(base+'/report.html');assert.equal(await page.locator('.rent-page').count(),0);
 await page.locator('[name=rentEnabled]').check();await page.waitForFunction(()=>window.ReportRent.status()==='ready');
 await page.locator('[name=rentCost]').fill('1980');await page.locator('[name=rentCost2]').fill('2100');await page.locator('[name=rentCost3]').fill('2300');await page.locator('[name=rentMonthly]').fill('35100');
 assert.match(await page.locator('.rent-hero').innerText(),/82,500/);assert.match(await page.locator('.rent-hero').innerText(),/25,000～35,000/);
 assert.equal(await page.locator('.rent-table-page tbody tr').count(),4);assert.equal(await page.locator('.rent-table-page').count(),1);assert.equal(await page.locator('.rent-map-page').count(),0);assert.match(await page.locator('.rent-page').last().innerText(),/842.4/);
 assert.match(await page.locator('.rent-page').first().innerText(),/未扣空置.*稅費.*利息/);
 await page.locator('[name=rentType]').selectOption('分租套房');assert.match(await page.locator('.rent-hero').innerText(),/9,000～9,000/);assert.doesNotMatch(await page.locator('.rent-hero').innerText(),/25,000～35,000/);
 await page.locator('[name=rentCost]').fill('');assert.equal(await page.locator('.rent-rates').count(),0);assert.doesNotMatch(await page.locator('.rent-hero').innerText(),/未查得/);
 await page.locator('[name=rentCost]').fill('1980');await page.emulateMedia({media:'print'});
 const overflow=await page.locator('.page').evaluateAll(ps=>ps.flatMap((p,i)=>{const foot=p.querySelector('.foot').getBoundingClientRect();return [...p.querySelectorAll('.rent-hero,.rent-rates,.rent-matrix,.rent-note,.rent-addresses,.toc,.toc-note')].filter(e=>e.getBoundingClientRect().bottom>foot.top-8 || e.scrollWidth>e.clientWidth+1).map(e=>[i,e.className]);}));assert.deepEqual(overflow,[]);
 if(process.env.REPORT_EXT_EVIDENCE_DIR){const out=path.resolve(process.env.REPORT_EXT_EVIDENCE_DIR);assert(!out.startsWith(path.resolve(__dirname,'..')+path.sep));fs.mkdirSync(out,{recursive:true});await page.pdf({path:path.join(out,'rental-'+width+'.pdf'),printBackground:true,preferCSSPageSize:true});await page.locator('.rent-page').first().screenshot({path:path.join(out,'rental-'+width+'.png')});}
 await page.emulateMedia({media:'screen'});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.locator('[name=address]').fill('合成市合成區查無路12號');await page.waitForFunction(()=>window.ReportRent.status()==='ready');assert.equal(await page.locator('.rent-table-page tbody tr').count(),0);assert.match(await page.locator('.rent-hero').innerText(),/未查得/);
 await page.locator('[name=address]').fill('合成市合成區合成路12號');await page.waitForFunction(()=>window.ReportRent.status()==='ready');fail=true;await page.locator('#rent-reload').click();await page.waitForFunction(()=>window.ReportRent.status()==='error');assert.match(await page.locator('.rent-hero').innerText(),/載入失敗/);fail=false;await page.locator('#rent-reload').click();await page.waitForFunction(()=>window.ReportRent.status()==='ready');

 for(const cityAddress of ['新竹市東區合成路12號','嘉義市西區合成路12號']){await page.locator('[name=address]').fill(cityAddress);await page.waitForFunction(()=>window.ReportRent.status()==='ready');assert.equal(await page.locator('.rent-table-page tbody tr').count(),4);}
 await page.locator('[name=rentEnabled]').uncheck();assert.equal(await page.locator('.rent-page').count(),0);
 await page.locator('[name=listings]').fill('合成路|2/5|30|1800|3房|https://example.invalid/private|2027-01-01|<script>合成文字</script>');
 assert.equal(await page.locator('.listing-page').count(),1);assert.match(await page.locator('.listing-page').innerText(),/開價不是成交價/);assert.match(await page.locator('.listing-page').innerText(),/車位未拆，不比較/);assert.equal(await page.locator('.listing-page script').count(),0);

 await page.locator('[name=listings]').fill('來源,網址,地址,型態,用途,樓層,總樓層,總建坪,車位坪,屋齡,開價,車位價,查閱日\n甲房仲,https://example.test/a,合成路10號,公寓,住家,2,5,30,0,36,"1,800",0,2027-01-02\n乙房仲,https://example.test/b,合成路10號,公寓,住家,二樓,5,30.2,0,36,1850,0,2027-01-02\n丙房仲,https://example.test/c,合成路10號,店面,商業,1,5,30,0,36,1900,0,2027-01-02');
 assert.equal(await page.locator('.listing-page').count(),1);assert.equal(await page.locator('.listing-page tbody tr').count(),1);assert.match(await page.locator('#listings-status').innerText(),/3 筆／2 戶/);assert.match(await page.locator('.listing-page').innerText(),/甲房仲.*1,800/s);assert.match(await page.locator('.listing-page').innerText(),/乙房仲.*1,850/s);assert.match(await page.locator('.listing-page').innerText(),/60 萬／坪/);assert.match(await page.locator('.listing-page').innerText(),/61.3 萬／坪/);
  await page.evaluate(()=>document.querySelector('.listing-edit button[data-split]').click());await page.waitForFunction(()=>document.getElementById('listings-status').textContent.includes('3 筆／3 戶'));
 const exportWait=page.waitForEvent('download');await page.locator('#listings-export').click();const exported=JSON.parse(await (await exportWait).path().then(p=>fs.readFileSync(p,'utf8')));assert.equal(exported.rows.length,3);assert.equal(exported.rows[0].ask,1800);
 await page.locator('[name=listings]').fill('');assert.equal(await page.locator('.listing-page').count(),0);assert.doesNotMatch(await page.locator('.toc').innerText(),/周邊在售/);
  await page.locator('#listings-import').setInputFiles({name:'listings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});await page.waitForFunction(()=>document.querySelector('.listing-page'));assert.equal(await page.locator('.listing-page').count(),1);assert.equal(await page.locator('.listing-page tbody tr').count(),2);
 await page.emulateMedia({media:'print'});assert.equal(await page.locator('.listing-page').count(),1);assert.deepEqual(await page.locator('.listing-page').evaluateAll(ps=>ps.filter(p=>p.querySelector('.table-key').getBoundingClientRect().bottom>p.querySelector('.foot').getBoundingClientRect().top).map(p=>p.className)),[]);assert((await page.pdf({preferCSSPageSize:true,printBackground:true})).length>10000);await page.emulateMedia({media:'screen'});
 const listingText=await page.locator('.listing-page').innerText(),slideDownload=page.waitForEvent('download');await page.locator('#pptx').click();const listingZip=await require('jszip').loadAsync(fs.readFileSync(await (await slideDownload).path())),listingSlides=Object.keys(listingZip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n));const slideText=[];for(const name of listingSlides)slideText.push(Array.from((await listingZip.file(name).async('string')).matchAll(/<a:t>([\s\S]*?)<\/a:t>/g),m=>m[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'")).join(''));assert.equal(slideText.filter(t=>t.includes('附近在售')).length,1);assert(slideText.some(t=>t.includes(listingText.replace(/\s/g,''))||t.includes('甲房仲')));

 await page.locator('[name=listings]').fill(Array.from({length:4},()=>['合成路10號','層'.repeat(60),30,1800,'格'.repeat(60),'來源'.repeat(100),'2027-01-01','屋況'.repeat(50)].join('|')).join('\n'));
 assert.equal(await page.locator('[name=listings]').evaluate(e=>e.checkValidity()),true);
 assert.equal(await page.locator('.listing-page tbody tr').count(),4);
 await page.emulateMedia({media:'print'});assert.deepEqual(await page.locator('.listing-page').evaluateAll(ps=>ps.filter(p=>p.querySelector('.table-key').getBoundingClientRect().bottom>p.querySelector('.foot').getBoundingClientRect().top).map(p=>p.className)),[]);await page.emulateMedia({media:'screen'});
 await page.locator('[name=listings]').fill('合成路|2|-1|1800||||');assert.match(await page.locator('#listings-status').innerText(),/正數/);assert.equal(await page.locator('[name=listings]').evaluate(e=>e.checkValidity()),false);
 await page.locator('[name=listings]').fill('');assert.equal(await page.locator('.listing-page').count(),0);assert.doesNotMatch(await page.locator('.toc').innerText(),/周邊在售/);
 await page.locator('[name=condition]').fill('屋況尚待確認\n'.repeat(80));assert((await page.locator('.condition-page').count())>=8);
 const photo=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR5kAAAAASUVORK5CYII=','base64');
 await page.locator('#photos').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:photo});await page.locator('[data-caption="0"]').waitFor();await page.locator('[data-caption="0"]').fill('合成照片說明');assert.match(await page.locator('.photo-page').innerText(),/合成照片說明/);
 await page.locator('[data-remove-photo="0"]').click();assert.equal(await page.locator('.photo-page').count(),0);
 await page.locator('#photos').setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('not an image')});await page.waitForFunction(()=>document.getElementById('photos-status').textContent.includes('1 張無法'));assert.equal(await page.locator('.photo-page').count(),0);
 await page.emulateMedia({media:'print'});assert.deepEqual(await page.locator('.condition-text').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().bottom>e.closest('.page').querySelector('.foot').getBoundingClientRect().top).map(e=>e.className)),[]);await page.emulateMedia({media:'screen'});
assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);await context.close();console.log('Rental browser '+width+'px PASS: types, missing data, retry, privacy, print geometry');
 }
 }finally{await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
