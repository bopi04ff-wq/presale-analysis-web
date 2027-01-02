// Shared, conservative comparable rules. Missing facts never become matches.
(function(root){
  'use strict';
  function type(value){return String(value||'').split(/[（(]/)[0].replace('住宅大樓','大樓').replace('透天厝','透天');}
  function number(value){
    var s=String(value??'').normalize('NFKC').replace(/[樓層Ff]$/,'');
    if(/^-?\d+$/.test(s))return String(Number(s));
    if(!/^[一二三四五六七八九十百]+$/.test(s))return '';
    var digits='零一二三四五六七八九',p=s.split('十');
    return p.length===2?String((p[0]?digits.indexOf(p[0]):1)*10+(p[1]?digits.indexOf(p[1]):0)):s.length===1?String(digits.indexOf(s)):'';
  }
  function floor(value){var s=String(value??'').normalize('NFKC').replace(/[,，、]騎樓$/,''),m=s.match(/^(地下(?:室)?|B)(.+)$/i);return m?number(m[2])? -Number(number(m[2])):null:number(s)!==''?Number(number(s)):null;}
  function purpose(value,f){
    var s=String(value||'').replace(/\s/g,'');
    if(/住商|住工|住辦|兼|、|，|\//.test(s))return '';
    if(/工業|工廠|廠房|廠辦/.test(s))return '工業';
    if(/店舖|店鋪|店面|商業|辦公|商辦|事務所|商場/.test(s))return f===1?'一樓店面':'辦公商業';
    if(/住家|住宅|集合住宅|國民住宅|農舍/.test(s))return '住家';
    return '';
  }
  function completion(value){var s=String(value||'').replace(/[-/]/g,'');if(!/^\d{5,8}$/.test(s))return null;var y=Number(s.slice(0,-4))+(s.length<8?1911:0);return y>=1900&&y<=new Date().getFullYear()?y:null;}
  function transaction(x){var r=x.r,raw=r[14]||[];return {date:r[0],address:raw[0],totalPriceNtd:raw[1],buildingAreaSqm:raw[3],parkingAreaSqm:raw[4],parkingPriceNtd:raw[5],parkingType:raw[6],buildingType:raw[8]||r[11]||x.b?.ty,floor:raw[9],completionDate:raw[10],transactionTarget:raw[11],specialFlags:r[8],mainUse:r[16],totalFloors:r[15],unitPriceManPerPing:r[3],netAreaPing:r[4]};}
  function price(t){
    var gross=Number(t.buildingAreaSqm),total=Number(t.totalPriceNtd),pa=Number(t.parkingAreaSqm),pp=Number(t.parkingPriceNtd);
    var has=/車位/.test(t.transactionTarget||'')||!!t.parkingType||pa>0||pp>0;
    if(!(gross>0&&total>0)||!/^房地/.test(t.transactionTarget||''))return null;
    if(has&&!(pa>0&&pp>0&&pa<gross&&pp<total))return null;
    return Math.round((total-(has?pp:0))/((gross-(has?pa:0))/3.305785)/1000)/10;
  }
  function category(f,total,t){if(type(t)==='透天'&&/全/.test(String(f)))return '整棟';f=floor(f);total=floor(total);return f===null?'':f<0?'地下':f===1?'一樓':total&&f===total?'頂樓':total&&f<total?'一般':'';}
  function ready(s){return !!(s.purpose&&s.type&&Number(s.area)>0&&s.parkArea!==''&&s.parkArea!=null&&Number(s.parkArea)>=0&&Number(s.area)>Number(s.parkArea)&&s.age!==''&&s.age!=null&&Number(s.age)>=0&&category(s.floor,s.floors,s.type));}
  function matches(t,s,year,profile){
    profile=profile||{area:.3,age:10};year=year||new Date().getFullYear();var reasons=[],f=floor(t.floor),use=purpose(t.mainUse,f),net=Number(s.area)-Number(s.parkArea),size=(Number(t.buildingAreaSqm)-Number(t.parkingAreaSqm))/3.305785,y=completion(t.completionDate),age=y?year-y:null;
    if(!ready(s))reasons.push('本案條件未齊');
    if(!use||use!==s.purpose)reasons.push('用途不同或未查得');
    if(!s.type||type(t.buildingType)!==type(s.type))reasons.push('型態不同或未查得');
    if(!(net>0&&size>0&&Math.abs(size-net)/net<=profile.area+.000001))reasons.push('建坪差逾'+Math.round(profile.area*100)+'%或未查得');
    if(age===null||s.age===''||Math.abs(age-Number(s.age))>profile.age)reasons.push('屋齡差逾'+profile.age+'年或未查得');
    if(!category(t.floor,t.totalFloors,t.buildingType)||category(t.floor,t.totalFloors,t.buildingType)!==category(s.floor,s.floors,s.type))reasons.push('樓層性質不同或未查得');
    if(price(t)===null)reasons.push('車位拆分或單價待確認');
    if(profile.months&&!recent(t,profile.months,profile.asOf))reasons.push('成交超過'+profile.months+'個月或日期未查得');
    return {ok:!reasons.length,reasons:reasons,purpose:use,areaDifference:net>0?(size-net)/net:null,ageDifference:age===null?null:age-Number(s.age)};
  }
  function asDate(value){return value instanceof Date?value:typeof value==='number'?new Date(value,0,1):value?new Date(value):new Date();}
  function saleDate(t){var s=String(t.date||'').replace(/[-/]/g,'');if(!/^\d{8}$/.test(s))return null;var d=new Date(Number(s.slice(0,4)),Number(s.slice(4,6))-1,Number(s.slice(6)));return d.getFullYear()===Number(s.slice(0,4))&&d.getMonth()===Number(s.slice(4,6))-1&&d.getDate()===Number(s.slice(6))?d:null;}
  function recent(t,months,now){var d=saleDate(t),end=asDate(now),start=new Date(end);end.setHours(23,59,59,999);start.setMonth(start.getMonth()-months);start.setHours(0,0,0,0);return !!d&&d>=start&&d<=end;}
  function warnings(t,s,now){var m=matches(t,s,asDate(now).getFullYear()),out=[];if(Math.abs(m.areaDifference)>.200001)out.push('坪數差超過 20%');if(saleDate(t)&&!recent(t,24,now))out.push('成交超過 2 年');return out;}
  function similarity(t,s,now){var m=matches(t,s,asDate(now).getFullYear());return [m.ok&&!(t.specialFlags&233471)?0:1,Math.abs(m.areaDifference??Infinity),Math.abs(m.ageDifference??Infinity),-(saleDate(t)?.getTime()||0)];}
  function closest(rows,s,now,limit){return rows.slice().sort((a,b)=>{var aa=similarity(transaction(a),s,now),bb=similarity(transaction(b),s,now);for(var i=0;i<aa.length;i++){if(aa[i]!==bb[i])return aa[i]<bb[i]?-1:1;}return 0;}).slice(0,limit);}
  function missing(s){return ['purpose','type','area','parkArea','age','floor','floors'].filter(n=>s[n]===''||s[n]==null).map(n=>({purpose:'用途',type:'型態',area:'建坪',parkArea:'車位坪數',age:'屋齡',floor:'樓層',floors:'總樓層'})[n]);}
  // Choose a nearby triple that also passes the report's own median check.
  function stableTriple(rows){
    if(rows.length<3)return rows;var prices=rows.map(x=>price(transaction(x))),best=null,first=prices.slice(0,3).sort((a,b)=>a-b);
    if(first.every(p=>Math.abs(p-first[1])<=first[1]*.2))return rows.slice(0,3);
    prices.forEach((mid,m)=>{for(var reverse of [false,true]){var low=i=>i!==m&&prices[i]>=mid*.8&&prices[i]<=mid,high=i=>i!==m&&prices[i]>=mid&&prices[i]<=mid*1.2;
      var first=prices.findIndex((_,i)=>(reverse?high:low)(i)),second=prices.findIndex((_,i)=>i!==first&&(reverse?low:high)(i));
      if(first<0||second<0)continue;var indices=[m,first,second].sort((a,b)=>a-b);
      if(!best||indices.some((v,i)=>v<best[i]&&indices.slice(0,i).every((n,j)=>n===best[j])))best=indices;
    }});return best?best.map(i=>rows[i]):rows.slice(0,2);
  }
  // Every attempt records a sequential funnel; counts are not overlapping reasons.
  function analyze(groups,s,mask,now){
    now=asDate(now);var year=now.getFullYear(),seen=new Set(),all=[];
    groups.forEach((g,layer)=>g.forEach(x=>{var id=x.r[13];if(!Array.isArray(id)||id.length!==3||x.r[14]?.length!==12)return;var key=JSON.stringify(id);if(!seen.has(key)){seen.add(key);all.push({...x,layer:layer});}}));
    var base={area:.3,age:10,months:24,asOf:now.toISOString()},attempts=[],result={rows:[],profile:base,attempts:attempts,relaxations:[],confidence:'一般',reason:''};
    var stages=groups.map((_,layer)=>({...base,layer:layer}));
    [{age:15},{age:20},{age:20,area:.4},{age:20,area:.5},{age:20,area:.5,months:30},{age:20,area:.5,months:36}].forEach(p=>stages.push({...base,...p,layer:Math.max(0,groups.length-1)}));
    for(var p of stages){
      var rows=all.filter(x=>x.layer<=p.layer),steps=[];
      function keep(key,label,predicate){var before=rows.length;rows=rows.filter(predicate);steps.push({key:key,label:label,before:before,removed:before-rows.length,remaining:rows.length});}
      keep('purpose','同用途',x=>!!s.purpose&&purpose(x.r[16],floor(x.r[14][9]))===s.purpose);
      keep('type','同型態',x=>!!s.type&&type(transaction(x).buildingType)===type(s.type));
      keep('special','非特殊／持分',x=>!(x.r[8]&(mask|65536)));
      keep('price','單價與車位可拆分',x=>price(transaction(x))!==null);
      keep('area','建坪差 ≤'+Math.round(p.area*100)+'%',x=>!matches(transaction(x),s,year,p).reasons.some(r=>r.startsWith('建坪')));
      keep('age','屋齡差 ≤'+p.age+' 年',x=>!matches(transaction(x),s,year,p).reasons.some(r=>r.startsWith('屋齡')));
      keep('floor','同樓層性質',x=>!!category(s.floor,s.floors,s.type)&&category(x.r[14][9],x.r[15],x.r[14][8])===category(s.floor,s.floors,s.type));
      keep('date','成交 '+p.months+' 個月內',x=>recent(transaction(x),p.months,now));
      keep('subject','本案條件完整',()=>ready(s));
      var prices=rows.map(x=>price(transaction(x))).sort((a,b)=>a-b),mid=prices.length?(prices[Math.floor((prices.length-1)/2)]+prices[Math.ceil((prices.length-1)/2)])/2:0;
      keep('outlier','單價偏離中位數 ≤20%',x=>prices.length<3||Math.abs(price(transaction(x))-mid)<=mid*.2);
      rows.sort((a,b)=>a.layer-b.layer||(a.distance??Infinity)-(b.distance??Infinity)||b.r[0]-a.r[0]);
      attempts.push({scope:['同門牌','同巷弄','同路街','同行政區'][p.layer]||'同行政區',profile:p,steps:steps});
      result.rows=stableTriple(rows);result.profile=p;
      if(result.rows.length>=3)break;
    }
    var p=result.profile;if(p.layer>=3)result.relaxations.push('範圍：同街→同行政區');if(p.age>10)result.relaxations.push('屋齡差：10→'+p.age+' 年');if(p.area>.3)result.relaxations.push('坪數差：30→'+Math.round(p.area*100)+'%');if(p.months>24)result.relaxations.push('成交年限：24→'+p.months+' 個月（限已載入八季發布批次）');
    result.confidence=result.relaxations.length?'較低':'一般';
    if(!ready(s)){result.relaxations=[];result.confidence='不足';result.reason='本案'+(missing(s).length?'缺少'+missing(s).join('／'):'條件待確認')+'；不提供區間。';}
    else if(result.rows.length<3){var last=attempts.at(-1),step=last?.steps.find(x=>x.remaining<3);result.reason='合格成交 '+result.rows.length+' 筆，不足 3 筆；'+(step?step.label+'後僅 '+step.remaining+' 筆。':'未查得資料。')+'未查得不代表沒有成交。';}
    return result;
  }
  function factState(address,rows,year){
    var m=String(address).normalize('NFKC').match(/號(?:之\d+)?[\s,，]*(地下(?:室)?|B)?([\d一二三四五六七八九十]+)[樓層Ff]/),out={floor:m?(m[1]?'-':'')+number(m[2]):''};
    var all=rows.map(transaction),same=all.filter(t=>out.floor!==''&&floor(t.floor)===Number(out.floor)),pool=same.length?same:all;
    var conflicts=[];
    function unique(values,key){values=Array.from(new Set(values));if(values.filter(v=>v!==''&&v!=null).length>1)conflicts.push(key);return values.length===1&&values[0]!==''&&values[0]!=null?values[0]:null;}
    var ty=unique(pool.map(t=>type(t.buildingType)),'type'),fl=unique(pool.map(t=>number(t.totalFloors)),'floors'),yr=unique(pool.map(t=>completion(t.completionDate)),'age'),use=unique(pool.map(t=>purpose(t.mainUse,floor(t.floor))),'purpose');
    if(ty)out.type=ty;if(fl)out.floors=fl;if(yr&&yr<=year)out.age=String(year-yr);if(use)out.purpose=use;
    return {values:out,conflicts:conflicts};
  }
  function facts(address,rows,year){return factState(address,rows,year).values;}
  function mergeFacts(address,pools,year){
    var values=facts(address,[],year),sources={floor:'輸入地址'},blocked=new Set();
    pools.forEach(([rows,label])=>{var found=factState(address,rows,year);found.conflicts.forEach(n=>{if(!values[n])blocked.add(n);});Object.keys(found.values).forEach(n=>{if(!values[n]&&!blocked.has(n)&&found.values[n]){values[n]=found.values[n];sources[n]=label;}});});
    return {values:values,sources:sources,conflicts:Array.from(blocked)};
  }
  function select(groups,subject,mask,year){
    if(ready(subject))return analyze(groups,subject,mask,year).rows;
    var seen=new Set(),out=[],accepted=[],complete=ready(subject);
    for(var layer=0;layer<groups.length;layer++){
      var rows=groups[layer].filter(x=>!(x.r[8]&(mask|65536))).filter(x=>{var t=transaction(x);return complete?matches(t,subject,year).ok:subject.purpose&&purpose(t.mainUse,floor(t.floor))===subject.purpose&&(!subject.type||type(t.buildingType)===type(subject.type));}).slice();
      rows.sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity)||b.r[0]-a.r[0]);
      rows.forEach(x=>{var id=x.r[13];if(!Array.isArray(id)||id.length!==3||!x.r[14]||x.r[14].length!==12)return;var key=JSON.stringify(id);if(!seen.has(key)){seen.add(key);out.push({...x,layer:layer});}});
      accepted=out;
      if(complete&&out.length>=3){var prices=out.map(x=>price(transaction(x))).sort((a,b)=>a-b),mid=(prices[Math.floor((prices.length-1)/2)]+prices[Math.ceil((prices.length-1)/2)])/2;accepted=out.filter(x=>Math.abs(price(transaction(x))-mid)<=mid*0.2);}
      if(accepted.length>=3)break;
    }
    return accepted.slice(0,3);
  }
  var api={analyze:analyze,closest:closest,warnings:warnings,missing:missing,select:select,facts:facts,mergeFacts:mergeFacts,purpose:purpose,type:type,floor:floor,completion:completion,transaction:transaction,price:price,category:category,ready:ready,matches:matches};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.OneAddress=api;
})(typeof window!=='undefined'?window:globalThis);
