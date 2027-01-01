// Government rental data and all customer calculations stay in this browser.
(function(root){
  'use strict';
  var search=typeof module!=='undefined' && module.exports ? require('./report-search.js') : root.ReportSearch;
  function pos(v){return v!=='' && v!=null && Number.isFinite(Number(v)) && Number(v)>0;}
  function yieldRate(rent,cost){return pos(rent)&&pos(cost)?Number(rent)*12/(Number(cost)*100):null;}
  function requiredRent(cost,rate){return pos(cost)&&pos(rate)?Number(cost)*10000*Number(rate)/100/12:null;}
  function investmentLimit(rent,rate){return pos(rent)&&pos(rate)?Number(rent)*12/(Number(rate)*100):null;}
  function street(s,county){s=search.normal(s);while(county && s.startsWith(county))s=s.slice(county.length);var m=s.replace(/^.*?[區鄉鎮](?=.+(?:路|街|大道))/,'').match(/^(.+?(?:路|街|大道)(?:\d+段)?)/);return m?m[1]:'';}
  function select(rows,address,type,county){county=search.normal(county || (search.normal(address).match(/^(.{2,3}?[縣市])/)||[])[1] || '');var road=street(address,county);return road?rows.filter(r=>street(r[1],county)===road && (!type || r[2]===type)):[];}
  var api={yieldRate:yieldRate,requiredRent:requiredRent,investmentLimit:investmentLimit,select:select};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  var form,changed,rows=[],meta=null,message='',version=0,last='',state='idle';
  var esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  var num=v=>v==null?'未查得':Number(v).toLocaleString('en-US',{maximumFractionDigits:2});
  var val=n=>form.elements[n].value, enabled=()=>form.elements.rentEnabled.checked;
  var note='毛投報率＝月租 × 12 ÷ 總投入；假設全年滿租，未扣空置、管理、修繕、稅費、利息。不是保證收益。';
  function update(){
    var address=val('address');if(!enabled())return;
    if(last===address && state!=='idle')return;last=address;rows=[];meta=null;state='loading';message='租賃資料載入中…';var v=++version;changed();
    search.get('data/rent/index.json').then(function(index){
      if(v!==version)return;meta=index.meta;var n=search.normal(address),c=index.counties.find(c=>n.startsWith(search.normal(c.n))),d=c&&c.d.find(d=>n.startsWith(search.normal(d.n===c.n?c.n:c.n+d.n)));
      if(!d){state='ready';message='未查得此縣市／行政區的住宅租賃資料，請核對完整門牌。';changed();return;}
      return search.get('data/rent/'+d.f+'.json').then(function(data){if(v!==version)return;rows=select(data,address,null,c.n);state='ready';message=rows.length?'同路街（含段）租約 '+rows.length+' 筆；不代表全部市場。':'本期同路街（含段）未查得住宅租約；未用其他路段代替。';changed();});
    }).catch(function(){if(v===version){state='error';message='租賃資料載入失敗，請按「重載租賃資料」。';changed();}});
  }
  function pages(page){
    if(!enabled())return [];
    var type=val('rentType'),sample=rows.filter(r=>r[2]===type && pos(r[3]) && !r[7].includes('特殊關係')),amounts=sample.map(r=>r[3]).sort((a,b)=>a-b);
    var cost=val('rentCost'),rent=val('rentMonthly'),rates=[3,4,5,6,7],tag='05 租金與收租試算',out=[];
    function make(title,sub,body){return page(tag,'租約與情境','<h2>'+title+'</h2><p class="sub">'+esc(sub)+'</p>'+body+'<div class="note rent-note"><b>計算口徑</b><span>'+note+'</span></div>','rent-page');}
    function cell(v){return v==null?'':esc(v);}
    function money(v){return v==null?'':num(v);}
    var reference='<div><span>同路街 '+esc(type)+' 租約範圍</span>'+(amounts.length?'<strong>'+num(amounts[0])+'～'+num(amounts.at(-1))+' 元／月</strong><p>'+sample.length+' 筆有月租且非特殊關係租約；未控制樓層、面積、設備與租期。</p>':'')+'<p>'+esc(message)+'</p></div>';
    var threshold=pos(cost)?'<div><span>5% 毛投報所需月租</span><b>'+num(Math.ceil(requiredRent(cost,5)))+'</b><span>元／月｜投入 '+num(cost)+' 萬元</span></div>':'';
    out.push(make(esc(type)+(pos(cost)?'收租，先看 5% 的租金門檻':'租金參考'),'試算基礎為自行輸入的總投入；不自動將開價當作成交價。','<div class="rent-hero'+(threshold?'':' single')+'">'+threshold+reference+'</div>'+(threshold?'<div class="rent-rates">'+rates.map(r=>'<div><span>'+r+'%</span><b>'+num(Math.ceil(requiredRent(cost,r)))+' 元／月</b></div>').join('')+'</div><p class="table-key">月租門檻無條件進位至整數元。</p>':'<p class="geo-note">填寫總投入後才列租金門檻及成本試算。</p>')));
    var types=['整戶','獨立套房','分租套房','分租雅房','分層出租','型態未查得'];
    var ordered=rows.slice().sort((a,b)=>types.indexOf(a[2])-types.indexOf(b[2])),count=Math.ceil(ordered.length/7),size=count?Math.floor(ordered.length/count):0,extra=count?ordered.length%count:0,at=0;
    for(var i=0;i<count;i++){
      var group=ordered.slice(at,at+size+(i<extra?1:0));at+=group.length;
      out.push(page(tag,'資料比較','<h2>同街租約比較'+(i?'｜續 '+(i+1):'')+'</h2><p class="sub">各出租型態合併排版、逐筆標示；整戶與房間租金須分開判讀，不混合計算。月租含車位不扣價。</p><table><colgroup><col style="width:130px"><col style="width:360px"><col style="width:110px"><col style="width:100px"><col style="width:135px"><col style="width:95px"><col></colgroup><thead><tr><th>訂約日</th><th>地址</th><th>出租型態</th><th>樓層</th><th>月租（元）</th><th>坪數</th><th>條件提示</th></tr></thead><tbody>'+group.map(r=>'<tr>'+[r[0],r[1],r[2]==='型態未查得'?'':r[2],r[5],money(r[3]),money(r[4]),r[7].join('、')].map(v=>'<td>'+cell(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table><p class="table-key">坪數依租賃登錄總面積，可能含車位及共用空間；不是室內實坪。空白欄位為未提供；型態不明不可視為整戶。'+(meta&&meta.built?'資料產製 '+esc(meta.built)+'。':'')+'</p>','rent-table-page'));
    }
    out=out.concat(root.ReportMap.rentalPages(page,rows));
    var costs=[cost,val('rentCost2'),val('rentCost3')].filter(pos),median=amounts.length?(amounts[Math.floor((amounts.length-1)/2)]+amounts[Math.ceil((amounts.length-1)/2)])/2:null;
    var rentLevels=Array.from(new Set(amounts.length?[amounts[0],median,amounts.at(-1)]:[]));
    if(costs.length && rentLevels.length)out.push(make('不同租金與成本，毛投報率差多少？',type+'：取同路街月租最低／中位／最高值；樣本可能條件不同，僅為算式情境。','<table class="rent-matrix"><thead><tr><th>月租（元）</th>'+costs.map(c=>'<th>投入 '+num(c)+' 萬元</th>').join('')+'</tr></thead><tbody>'+rentLevels.map(r=>'<tr><td>'+num(r)+'</td>'+costs.map(c=>'<td>'+num(yieldRate(r,c))+'%</td>').join('')+'</tr>').join('')+'</tbody></table>'));
    if(pos(rent))out.push(make('依月租情境反推投入上限',type+'；月租 '+num(rent)+' 元由使用者輸入，不視為本案可實現租金。','<table class="rent-matrix"><thead><tr><th>目標毛投報</th><th>總投入上限（萬元）</th>'+(pos(cost)?'<th>與輸入總投入的差額（萬元）</th>':'')+'</tr></thead><tbody>'+rates.map(r=>{var cap=investmentLimit(rent,r);return '<tr><td>'+r+'%</td><td>'+num(cap)+'</td>'+(pos(cost)?'<td>'+(cap>=Number(cost)?'餘額 ':'超出 ')+num(Math.abs(cap-Number(cost)))+'</td>':'')+'</tr>';}).join('')+'</tbody></table>'));
    out.forEach(function(p){p.source='資料來源：內政部實價登錄租賃｜政府資料開放授權條款第 1 版'+(meta&&meta.built?'｜產製 '+meta.built:'')+'｜住宅租約最近八季發布，非全部市場';});
    return out;
  }
  api.init=function(f,cb){form=f;changed=cb;document.getElementById('rent-reload').onclick=function(){state='idle';search.clearCache();update();};};
  api.update=update;api.pages=pages;api.status=()=>state;
  root.ReportRent=api;
})(typeof window!=='undefined'?window:globalThis);
