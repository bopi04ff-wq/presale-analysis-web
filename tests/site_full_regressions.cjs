// Isolated static server for the full-site regressions and optional nationwide journey.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {spawn}=require('node:child_process');
const root=path.resolve(__dirname,'../app');
const server=http.createServer((req,res)=>{
  let target;try{target=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return;}
  if(target===root)target=path.join(root,'index.html');
  if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(target,(e,data)=>{if(e){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'}[path.extname(target)]||'application/octet-stream'}).end(data);});
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{
  const files=process.argv.includes('--journeys')?['site_full_journeys.cjs']:['site_full_adversarial.cjs','site_address_prefix.cjs'];
  for(const file of files)await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[path.join(__dirname,file)],{stdio:'inherit',env:{...process.env,SITE_TEST_URL:process.env.SITE_TEST_URL||'http://127.0.0.1:'+server.address().port+'/'}});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error(file+' exited '+code)));});
}finally{await new Promise(r=>{server.close(r);server.closeAllConnections();});}})().catch(e=>{console.error(e);process.exitCode=1;});
