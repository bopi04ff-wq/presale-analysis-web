// Explicit UI A journey; deliberately does not use the legacy navigation adapter.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../app'),out=path.join(os.tmpdir(),'presale-ui-a');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{let p=path.resolve(root,'.'+new URL(req.url,'http://local').pathname);if(p===root)p=path.join(root,'index.html');if(!p.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(p,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json'}[path.extname(p)]||'application/octet-stream'}).end(b));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
for(const width of [375,1280]){const page=await browser.newPage({viewport:{width,height:900},colorScheme:'dark'}),base='http://127.0.0.1:'+server.address().port;const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**',r=>r.abort());
await page.goto(base);await page.locator('#home-query').waitFor();
assert.equal(await page.locator('.site-nav a').count(),4,'four shared navigation items');
assert.equal(await page.locator('.site-nav svg').count(),4);
assert.equal(await page.locator('body').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 250, 244)');
const contrast=await page.evaluate(()=>{function l(hex){const c=hex.trim().slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];}function ratio(a,b){const x=l(a),y=l(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}const s=getComputedStyle(document.documentElement),v=k=>s.getPropertyValue(k);return {button:ratio(v('--accent'),'#ffffff'),muted:ratio(v('--muted'),v('--paper')),soft:ratio(v('--muted'),v('--soft')),ink:ratio(v('--ink'),v('--paper'))};});
assert(Object.values(contrast).every(r=>r>=4.5),'all shared body text pairs meet AA');
const targets=await page.locator('.site-nav a,#home-search button,.home-mode button').evaluateAll(es=>es.map(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})));assert(targets.every(r=>r.w>=44&&r.h>=44));
assert.equal(await page.locator('#recent-searches').count(),0);
const project=JSON.parse(fs.readFileSync(path.join(root,'data/index.json'))).projects.find(p=>p.t>=10);await page.locator('[data-home-kind=pre]').click();await page.locator('#home-query').fill(project.n);await page.locator('#home-search button').click();await page.locator('#list .card').first().waitFor();
await page.goto(base);await page.locator('[data-recent]').waitFor();assert((await page.locator('#recent-searches').innerText()).includes(project.n));
await page.locator('#recent-clear').click();assert.equal(await page.locator('#recent-searches').count(),0);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await page.screenshot({path:path.join(out,`${width}-home.png`),fullPage:true});
await page.locator('[data-home-kind=pre]').click();await page.locator('#home-search button').click();await page.locator('#q').waitFor();assert.equal(await page.locator('#q').inputValue(),'','empty search still browses presale');await page.goto(base);await page.locator('#home-search button').click();await page.locator('#rdistricts .county-list').first().waitFor();assert.equal(await page.locator('#rglobalq').inputValue(),'','empty search still browses resale');assert.deepEqual(errors,[]);await page.close();
console.log('PASS UI A shell and local recent searches '+width);
}
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections();});}})().catch(e=>{console.error(e);process.exitCode=1;});
