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
  function transaction(x){var r=x.r,raw=r[14]||[];return {address:raw[0],totalPriceNtd:raw[1],buildingAreaSqm:raw[3],parkingAreaSqm:raw[4],parkingPriceNtd:raw[5],parkingType:raw[6],buildingType:raw[8]||r[11]||x.b?.ty,floor:raw[9],completionDate:raw[10],transactionTarget:raw[11],specialFlags:r[8],mainUse:r[16],totalFloors:r[15],unitPriceManPerPing:r[3],netAreaPing:r[4]};}
  function price(t){
    var gross=Number(t.buildingAreaSqm),total=Number(t.totalPriceNtd),pa=Number(t.parkingAreaSqm),pp=Number(t.parkingPriceNtd);
    var has=/車位/.test(t.transactionTarget||'')||!!t.parkingType||pa>0||pp>0;
    if(!(gross>0&&total>0)||!/^房地/.test(t.transactionTarget||''))return null;
    if(has&&!(pa>0&&pp>0&&pa<gross&&pp<total))return null;
    return Math.round((total-(has?pp:0))/((gross-(has?pa:0))/3.305785)/1000)/10;
  }
  function category(f,total,t){if(type(t)==='透天'&&/全/.test(String(f)))return '整棟';f=floor(f);total=floor(total);return f===null?'':f<0?'地下':f===1?'一樓':total&&f===total?'頂樓':total&&f<total?'一般':'';}
  function ready(s){return !!(s.purpose&&s.type&&Number(s.area)>0&&s.parkArea!==''&&s.parkArea!=null&&Number(s.parkArea)>=0&&Number(s.area)>Number(s.parkArea)&&s.age!==''&&s.age!=null&&Number(s.age)>=0&&category(s.floor,s.floors,s.type));}
  function matches(t,s,year){
    year=year||new Date().getFullYear();var reasons=[],f=floor(t.floor),use=purpose(t.mainUse,f),net=Number(s.area)-Number(s.parkArea),size=(Number(t.buildingAreaSqm)-Number(t.parkingAreaSqm))/3.305785,y=completion(t.completionDate),age=y?year-y:null;
    if(!ready(s))reasons.push('本案條件未齊');
    if(!use||use!==s.purpose)reasons.push('用途不同或未查得');
    if(!s.type||type(t.buildingType)!==type(s.type))reasons.push('型態不同或未查得');
    if(!(net>0&&size>0&&Math.abs(size-net)/net<=0.300001))reasons.push('建坪差逾30%或未查得');
    if(age===null||s.age===''||Math.abs(age-Number(s.age))>10)reasons.push('屋齡差逾10年或未查得');
    if(!category(t.floor,t.totalFloors,t.buildingType)||category(t.floor,t.totalFloors,t.buildingType)!==category(s.floor,s.floors,s.type))reasons.push('樓層性質不同或未查得');
    if(price(t)===null)reasons.push('車位拆分或單價待確認');
    return {ok:!reasons.length,reasons:reasons,purpose:use,areaDifference:net>0?(size-net)/net:null,ageDifference:age===null?null:age-Number(s.age)};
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
  var api={select:select,facts:facts,mergeFacts:mergeFacts,purpose:purpose,type:type,floor:floor,completion:completion,transaction:transaction,price:price,category:category,ready:ready,matches:matches};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.OneAddress=api;
})(typeof window!=='undefined'?window:globalThis);
