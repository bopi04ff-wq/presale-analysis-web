const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
async function scenario(delayed){
  const A='d_1111111111111111',B='d_2222222222222222',nodes={};
  const element=()=>({value:'',listeners:{},children:[],addEventListener(n,f){this.listeners[n]=f;},setAttribute(){}});
  const input=element();let release,markStarted;
  const gate=new Promise(r=>release=r),started=new Promise(r=>markStarted=r);
  const idx={meta:{built:'2027-01-02'},counties:[{n:'臺北市',d:[{n:'甲區',f:A},{n:'乙區',f:B}]}]};
  const history=(house,use)=>({v:[use,'公寓','0900101','五層','三層'],h:{[house]:[[0,1,2,3,4]]}});
  const json=value=>({ok:true,json:async()=>value});
  const window={addEventListener(){},TransactionFilter:{source:()=>({period:{from:'2025',to:'2027'}}),setContext(){},bindCases(){},caseControl:()=>''},DataQuality:{tag:()=>'',rowHasMissing:()=>false},ReportGeo:{house:x=>x,addressIndex:rows=>new Map(rows),distance:(a,b)=>Math.abs(a-b)}};
  const address='臺北市乙區合成路2號',row=Array(17).fill('');row[0]=20261201;row[14]=Array(12).fill('');row[14][0]=address;
  const context={window,document:{getElementById:id=>nodes[id]??=element()},Response,DecompressionStream,fetch:async url=>{
    if(url==='data/r/index.json')return json(idx);
    if(url.startsWith('data/r/'))return json(delayed==='geo'?[{a:address,r:[row]}]:[]);
    if(url==='report-data/buildings/index.json')return json({districts:[A,B]});
    if(url.includes(A+'.json.gz')){if(delayed==='history'){markStarted();await gate;}return new Response(zlib.gzipSync(JSON.stringify(history('合成路1號','辦公用'))));}
    if(url.includes(B+'.json.gz'))return new Response(zlib.gzipSync(JSON.stringify(history('合成路2號','住家用'))));
    if(url==='report-data/addresses.json')return json([{county:'臺北市',district:'甲區',file:'a.json'},{county:'臺北市',district:'乙區',file:'b.json'}]);
    if(url==='report-data/a.json'){if(delayed==='geo'){markStarted();await gate;}return json({rows:[['臺北市甲區合成路1號',100],[address,900]]});}
    return json({rows:[[address,200]]});
  }};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../app/report-search.js'),'utf8'),context);
  window.ReportSearch.init(input,()=>{});input.value='臺北市甲區合成路1號';const old=window.ReportSearch.lookup();await started;
  input.value=address;input.listeners.input();const current=await window.ReportSearch.lookup();
  const snapshot=()=>JSON.stringify({uses:Array.from(current.history,x=>x.r[16]),distance:current.groups.flat().map(x=>x.distance)});
  const before=snapshot();assert.deepEqual(Array.from(current.history,x=>x.r[16]),['住家用']);
  if(delayed==='geo')assert.equal(current.groups.flat()[0].distance,0);
  release();await old;assert.equal(snapshot(),before,'stale '+delayed+' must not mutate latest lookup');
}
(async()=>{await scenario('history');await scenario('geo');console.log('PASS stale history and coordinates cannot mutate newer lookup');})().catch(e=>{console.error(e);process.exitCode=1;});
