// Screenshots, visible copy and real addresses stay outside the repository.
const fs=require('fs'),path=require('path'),http=require('http'),{chromium}=require('playwright');
const root=path.resolve(process.env.TEST_APP_DIR||path.join(__dirname,'../app')),out=path.resolve(process.env.REPORT_UX_OUTPUT||path.join(process.env.TEMP,'presale-report-full/ux'));
if(out.startsWith(path.resolve(__dirname,'..')+path.sep))throw Error('Use an external output directory');
fs.mkdirSync(out,{recursive:true});
const stage=process.argv[2]||'before',server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(p,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{const rows=[];
for(const width of [375,1440]){const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
const pre=JSON.parse(fs.readFileSync(path.join(root,'data/index.json'))),resale=JSON.parse(fs.readFileSync(path.join(root,'data/r/index.json'))),dist=resale.counties[0].d[0],building=JSON.parse(fs.readFileSync(path.join(root,'data/r/'+dist.f+'.json')))[0];
for(const [name,url] of [['pre-detail','index.html#p-'+pre.projects[0].id],['resale-district','index.html#r-'+dist.f],['resale-detail','index.html#r-'+dist.f+'-'+building.id],['pre-compare','index.html#compare'],['resale-compare','index.html#r-compare'],['guide','index.html#guide'],['home','index.html'],['presale','index.html#pre'],['resale','index.html#r'],['favorites','index.html#favorites'],['report','report.html']]){
await page.goto('http://127.0.0.1:'+server.address().port+'/'+url);await page.waitForTimeout(1200);
const visible=(await page.locator('main').innerText()).replace(/\s/g,'');
rows.push({name,width,characters:[...visible].length});await page.screenshot({path:path.join(out,`${stage}-${name}-${width}.png`),fullPage:true});
await page.screenshot({path:path.join(out,`${stage}-${name}-${width}-viewport.png`)});
}await context.close();}
fs.writeFileSync(path.join(out,stage+'-copy.json'),JSON.stringify(rows,null,2));
if(stage==='research'){const page=await browser.newPage({viewport:{width:1440,height:900}});const research=[];for(const [name,url] of [['official-price','https://lvr.land.moi.gov.tw/'],['sinyi','https://www.sinyi.com.tw/buy/house']]){try{await page.goto(url,{waitUntil:'domcontentloaded',timeout:25000});await page.waitForTimeout(2000);await page.screenshot({path:path.join(out,'research-'+name+'.png')});research.push({name,url,title:await page.title()});}catch(e){research.push({name,url,error:e.message});}}fs.writeFileSync(path.join(out,'research.json'),JSON.stringify(research,null,2));}
console.log(stage+' captures complete');}finally{await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
