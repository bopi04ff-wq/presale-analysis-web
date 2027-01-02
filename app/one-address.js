// Pure local selection rules. No network, storage, prices or floor guesses.
(function(root){
  'use strict';
  function type(value){return String(value||'').split(/[（(]/)[0].replace('住宅大樓','大樓').replace('透天厝','透天');}
  function number(value){
    var s=String(value||'').replace(/[樓層Ff]$/,'');
    if(/^\d+$/.test(s))return String(Number(s));
    if(!/^[一二三四五六七八九十]+$/.test(s))return '';
    var digits='零一二三四五六七八九',p=s.split('十');
    return p.length===2?String((p[0]?digits.indexOf(p[0]):1)*10+(p[1]?digits.indexOf(p[1]):0)):s.length===1?String(digits.indexOf(s)):'';
  }
  function facts(address,rows,year){
    var m=String(address).normalize('NFKC').match(/號(?:之\d+)?(?:[\s,，]*)(地下(?:室)?|B)?([\d一二三四五六七八九十]+)[樓層Ff]/),out={floor:m?(m[1]?'-':'')+number(m[2]):''};
    var x=rows.slice().sort((a,b)=>b.r[0]-a.r[0])[0];if(!x)return out;
    var raw=x.r[14]||[],t=type(raw[8]||x.r[11]||x.b.ty),floors=number(x.r[15]);
    if(t)out.type=t;if(floors)out.floors=floors;
    var completion=String(raw[10]||'').replace(/[-/]/g,''),y=/^\d{7,8}$/.test(completion)?Number(completion.slice(0,-4))+(completion.length===7?1911:0):null;
    if(y>=1900&&y<=year)out.age=String(year-y);
    return out;
  }
  function select(groups,subject,mask){
    var seen=new Set(),out=[],area=Number(subject.area),wanted=type(subject.type),net=subject.parkArea!=null&&String(subject.parkArea).trim()!==''&&Number(subject.parkArea)>=0;
    if(net)area-=Number(subject.parkArea);
    function rank(x){var raw=x.r[14]||[],t=type(raw[8]||x.r[11]||x.b.ty),size=net?Number(x.r[4]):Number(raw[3])/3.305785;return [wanted&&t!==wanted?1:0,area>0&&!(size>0&&Math.abs(size-area)/area<=0.3)?1:0];}
    groups.forEach(function(rows,layer){rows.filter(x=>!(x.r[8]&mask)).slice().sort(function(a,b){var aa=rank(a),bb=rank(b);return aa[0]-bb[0]||aa[1]-bb[1]||b.r[0]-a.r[0];}).forEach(function(x){var id=x.r[13];if(!Array.isArray(id)||id.length!==3||!(x.r[14]&&x.r[14].length===12))return;var key=JSON.stringify(id);if(out.length<8&&!seen.has(key)){seen.add(key);out.push({b:x.b,r:x.r,layer:layer});}});});return out;
  }
  var api={select:select,facts:facts};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.OneAddress=api;
})(typeof window!=='undefined'?window:globalThis);
