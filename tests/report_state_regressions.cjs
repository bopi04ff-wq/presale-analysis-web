require('./legacy_navigation.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../app');
const server=http.createServer((req,res)=>{let p=path.resolve(root,'.'+new URL(req.url,'http://local').pathname);if(p===root)p=path.join(root,'index.html');if(!p.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(p,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch(),failures=[];try{for(const width of [375,1440]){const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),base='http://127.0.0.1:'+server.address().port;
await context.route('https://**',r=>r.abort());
await page.goto(base+'/report.html');await page.locator('[name=address]').fill('合成市合成區合成路1號');await page.locator('[name=rentEnabled]').check();await page.reload();
try{assert.equal(await page.locator('[name=rentEnabled]').isChecked(),true);console.log('PASS rental checkbox persistence '+width);}catch(e){failures.push('rental checkbox persistence '+width);}
// Unchecking must also survive a reload, without restoring consent to an offer.
await page.locator('[name=rentEnabled]').uncheck();await page.reload();assert.equal(await page.locator('[name=rentEnabled]').isChecked(),false);assert.equal(await page.locator('[name=confirm]').isChecked(),false);
const index=JSON.parse(fs.readFileSync(path.join(root,'data/index.json'),'utf8'));
await page.goto(base+'/#p-'+index.projects[0].id);await page.locator('[data-tab=list]').click();await page.locator('.transaction-filters summary').click();
for(const [lo,hi,a,b] of [['areaMin','areaMax','50','20'],['floorMin','floorMax','8','2'],['ageMin','ageMax','40','10'],['from','to','2026-01-01','2025-01-01']]){
await page.locator('.transaction-filters [name='+lo+']').fill(a);await page.locator('.transaction-filters [name='+hi+']').fill(b);await page.locator('.transaction-filters [type=submit]').click();
try{assert.equal(await page.locator('.transaction-filters [name='+hi+']').evaluate(e=>e.validity.valid),false);console.log('PASS reversed filter '+lo+' '+width);}catch(e){failures.push('reversed filter '+lo+' '+width);}
await page.locator('[data-reset-filters]').click();await page.locator('.transaction-filters summary').click();
}
await context.close();}}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections();});}assert.deepEqual(failures,[]);})().catch(e=>{console.error(e);process.exitCode=1;});
