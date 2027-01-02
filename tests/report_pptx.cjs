require('./legacy_navigation.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),JSZip=require('jszip');
const root=path.resolve(__dirname,'../app');
const server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(p,(e,b)=>{if(e)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{const page=await browser.newPage({viewport:{width:1280,height:900}}),base='http://127.0.0.1:'+server.address().port,errors=[],outgoing=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))outgoing.push(r.url());});
await page.goto(base+'/report.html');assert.equal(await page.locator('#pptx').count(),1,'editable PowerPoint button must exist');
for(const [k,v] of Object.entries({title:'合成PowerPoint驗收',address:'合成市合成區合成路10號',ask:'1980',area:'30',parkArea:'0',parkPrice:'0',listings:'合成路|2/5|30|1800|3房|手動來源|2027-01-01|測試',condition:'屋況待確認，沒有上傳。'}))await page.locator('[name='+k+']').fill(v);
await page.waitForFunction(()=>!document.getElementById('geo-data-status').textContent.includes('載入中'));
await page.locator('#photos').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR5kAAAAASUVORK5CYII=','base64')});await page.locator('[data-caption="0"]').waitFor();await page.locator('[data-caption="0"]').fill('合成圖說');
const source=await page.locator('.page').evaluateAll(ps=>ps.map(p=>p.innerText.replace(/\s/g,'')));
const downloadPromise=page.waitForEvent('download');await page.locator('#pptx').click();const download=await downloadPromise;const file=await download.path(),zip=await JSZip.loadAsync(fs.readFileSync(file));
const slides=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>Number(a.match(/slide(\d+)/)[1])-Number(b.match(/slide(\d+)/)[1]));assert.equal(slides.length,source.length);
const decode=t=>t.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'");
for(let i=0;i<slides.length;i++){const xml=await zip.file(slides[i]).async('string');const text=Array.from(xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g),m=>decode(m[1])).join('').replace(/\s/g,'');assert.equal(text,source[i],'visible text parity slide '+(i+1));assert(xml.includes('<p:sp>'),'native editable shapes must exist');}
assert(Object.keys(zip.files).some(n=>n.startsWith('ppt/media/')&&!zip.files[n].dir),'local photo embedded');assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);
if(process.env.REPORT_EXT_EVIDENCE_DIR){const out=path.resolve(process.env.REPORT_EXT_EVIDENCE_DIR);assert(!out.startsWith(path.resolve(__dirname,'..')+path.sep));fs.mkdirSync(out,{recursive:true});await download.saveAs(path.join(out,'editable-synthetic.pptx'));await page.emulateMedia({media:'print'});await page.pdf({path:path.join(out,'editable-synthetic.pdf'),printBackground:true,preferCSSPageSize:true});await page.emulateMedia({media:'screen'});}

// Synthetic tile responses verify canvas export without contacting a map provider.
await page.route('https://wmts.nlsc.gov.tw/**',r=>r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'image/png'},body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR5kAAAAASUVORK5CYII=','base64')}));
await page.locator('#geo-enable').click();await page.locator('#geo-lat').fill('25.12');await page.locator('#geo-lon').fill('121.51');await page.locator('#geo-set').click();await page.evaluate(()=>window.ReportMap.readyToPrint());
const maps=await page.locator('#deck .report-map svg').count();assert(maps>0);
const mapDownload=page.waitForEvent('download');await page.locator('#pptx').click();const mapped=await mapDownload,mapZip=await JSZip.loadAsync(fs.readFileSync(await mapped.path()));
assert(Object.keys(mapZip.files).filter(n=>n.startsWith('ppt/media/')&&!mapZip.files[n].dir).length>=maps,'map and photo images embedded');assert.deepEqual(errors,[]);
console.log('Editable PPTX download, every-slide text parity, page count and no external requests PASS');
}finally{await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
