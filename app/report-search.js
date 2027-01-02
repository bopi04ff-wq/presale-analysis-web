// Address input stays in the browser. Requests use only fixed district filenames.
(function (root) {
  'use strict';
  function normal(value) {
    return String(value || '').normalize('NFKC').replace(/台/g,'臺').replace(/巿/g,'市').replace(/\s/g,'').replace(/[〇零一二三四五六七八九十百千]+(?=[段巷弄號])/g,function(s){
      var digit=0,total=0,nums='零一二三四五六七八九';
      if(!/[十百千]/.test(s))return s.replace(/[〇零一二三四五六七八九]/g,function(c){return c==='〇' ? '0' : nums.indexOf(c);});
      s.split('').forEach(function(c){var unit={十:10,百:100,千:1000}[c];if(unit){total+=(digit || 1)*unit;digit=0;}else digit=nums.indexOf(c);});return String(total+digit);
    });
  }
  function parts(value) {
    var s=normal(value).replace(/^.*?里(?:\d+鄰)?(?=.+(?:路|街|大道))/,'');
    var house=s.match(/^(.+?\d+(?:之\d+)?號(?:之\d+)?)/);
    var lane=s.match(/^(.+?\d+巷(?:\d+弄)?|.+?\d+弄)/);
    var road=s.match(/^(.+?(?:大道|路|街)(?:\d+段)?)/);
    return {house:house ? house[1] : '',lane:lane ? lane[1] : '',road:road ? road[1] : ''};
  }
  function layer(subject,address) {
    var a=parts(subject),b=parts(address);
    if(a.house && a.house===b.house)return 0;
    if(a.lane && a.lane===b.lane)return 1;
    if(a.road && a.road===b.road)return 2;
    return 3;
  }
  function localAddress(value,county,district) {
    var local=normal(value),previous;county=normal(county);district=normal(district);
    do { previous=local;if(county&&local.indexOf(county)===0)local=local.slice(county.length);if(district&&local.indexOf(district)===0)local=local.slice(district.length); } while(local!==previous);
    return local;
  }
  function parse(value,index) {
    var s=normal(value), counties=index.counties || [];
    var county=counties.find(function(c){return s.indexOf(normal(c.n))===0;});
    if(!county){
      var known=['臺北市','新北市','桃園市','臺中市','臺南市','高雄市','基隆市','新竹市','嘉義市','新竹縣','苗栗縣','彰化縣','南投縣','雲林縣','嘉義縣','屏東縣','宜蘭縣','花蓮縣','臺東縣','澎湖縣','金門縣','連江縣'].find(function(n){return s.indexOf(n)===0;});
      return {error:known ? known+'：資料期間內沒有成交可列入本工具（可辨識門牌的房地）。僅保留最近 8 季，不代表未售出或沒有價值；不推估行情。' : '未辨識縣市，請填完整縣市名稱；目前資料未收錄的縣市不推估。'};
    }
    var rest=s.slice(normal(county.n).length);
    var district=county.d.slice().sort(function(a,b){return b.n.length-a.n.length;}).find(function(d){return rest.indexOf(normal(d.n))===0;});
    if(!district)district=county.d.find(function(d){return normal(d.n)===normal(county.n);});
    if(!district)return {error:'未辨識行政區或此區未查得可用房地成交；請確認完整鄉鎮市區名稱。資料僅含保留期間有可辨識門牌的房地。'};
    var local=localAddress(rest,county.n,district.n);
    if(!parts(local).house)return {error:'請補齊完整門牌至「號」；若只有地號，現有資料無法對應，不推估。'};
    return {county:county,district:district,local:local};
  }
  var cache=new Map();
  function get(url) {
    if(!cache.has(url)){
      var request=fetch(url).then(function(r){if(!r.ok)throw Error('load');if(/\.json\.gz$/.test(url)){if(typeof DecompressionStream==='undefined')throw Error('browser gzip unavailable');return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();}return r.json();}).catch(function(e){cache.delete(url);throw e;});
      cache.set(url,request);
      if(cache.size>4)cache.delete(cache.keys().next().value);
    }
    return cache.get(url);
  }
  function clearCache() { cache.clear(); }
  function init(input,onChange) {
    var status=document.getElementById('lookup-status'),results=document.getElementById('lookup-results'),button=document.getElementById('lookup-button');
    var history=[],historyStatus='', version=0, groups=[],limits=[30,30,30,30],place,index,pendingKey=null,completedKey=null,activeLayer=0;
    var tf=root.TransactionFilter,names=['同門牌','同巷弄（不含同門牌）','同路街（不含同巷弄）','同行政區（其他成交）'];
    function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
    function number(n){return n==null || n==='' || !Number.isFinite(Number(n)) || Number(n)<=0 ? '未查得' : Number(n).toLocaleString('en-US',{maximumFractionDigits:1});}
    function query(b){return {kind:'resale',districtCode:place.district.f,buildingId:b.id,county:place.county.n,district:place.district.n,building:b.a,excludeSpecial:false,filters:null};}
    function addressParts(value){var text=String(value||'').normalize('NFKC'),match=text.match(/^(.*?)([0-9一二三四五六七八九十百]+(?:之[0-9]+)?號.*)$/);return match?{context:match[1],house:match[2]}:{context:'',house:text};}
    function render() {
      var source=tf.source('resale',index.meta);
      tf.setContext({kind:'resale',source:source,query:{kind:'resale',districtCode:place.district.f,county:place.county.n,district:place.district.n}});
      results.innerHTML='<div class="lookup-layers" role="group" aria-label="成交範圍">'+groups.map((rows,i)=>'<button type="button" data-layer-tab="'+i+'" aria-pressed="'+(i===activeLayer)+'" aria-controls="lookup-layer-'+i+'">'+['同門牌','同巷弄','同路段','行政區'][i]+' '+rows.length+'</button>').join('')+'</div>'+groups.map(function(rows,i){var lastContext=addressParts(place.county.n+place.district.n+place.local).context;return '<section id="lookup-layer-'+i+'" data-layer="'+i+'" data-count="'+rows.length+'"'+(i===activeLayer?'':' hidden')+'><h3>'+names[i]+' · '+rows.length+' 筆</h3>'+(rows.length ? rows.slice(0,limits[i]).map(function(x,j){
        var r=x.r,raw=r[14] || [],age=r[7]!=null ? Math.floor(r[0]/10000)-(r[7]+1911) : null;
        if(age<0)age=null;
        var flags=Object.keys(index.meta.flags || {}).filter(function(name){return index.meta.flags[name]&r[8];});
        var fullAddress=raw[0] || x.b.a,parts=addressParts(fullAddress),house=parts.house;
        if(/號(?:之[0-9]+)?$/.test(house))house+=' '+(raw[9] || '樓層未查得');
        var context=parts.context && normal(parts.context)!==normal(lastContext) ? '<p class="lookup-context">'+esc(parts.context)+'</p>' : '';lastContext=parts.context;
        var detail='<p>完整地址：'+esc(fullAddress)+'</p><p>樓層：'+esc(raw[9] || '未查得')+'</p><p>用途：'+esc(r[16] || '未查得')+'</p><p>型態：'+esc(raw[8] || r[11] || '未查得')+'</p><p>'+esc(flags.join('、') || '未標記特殊交易')+'</p>';
        var control=tf.caseControl(r,'resale','lookup-'+i,j,{kind:'resale',source:source,query:query(x.b)}).replace('<summary>更多</summary>','<summary>更多</summary>'+detail);
        return context+'<article class="lookup-card"><strong>'+esc(house)+'</strong><p class="lookup-use">'+esc(r[16]||'用途未查得')+' · '+(x.distance!=null?Math.round(x.distance)+'m 直線':'距離未查得')+'</p><p class="lookup-meta">'+esc(String(r[0]).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1/$2/$3'))+'・'+number(r[4])+'坪・'+(age==null ? '屋齡未查得' : '屋齡'+age+'年')+'</p><p class="lookup-price"><span><b class="lookup-total">'+number(r[2])+'</b> 萬</span><span class="lookup-unit">'+number(r[3])+' 萬／坪</span></p>'+(flags.length?'<p class="lookup-flags">'+esc(flags.join('、'))+'</p>':'')+root.DataQuality.tag(root.DataQuality.rowHasMissing(r,'resale'))+control+'</article>';
      }).join('')+(rows.length>limits[i] ? '<button type="button" data-more="'+i+'">再顯示 30 筆</button>' : '') : '<p class="hint">未查得此層成交，不推估。'+(i===1 && !parts(place.local).lane ? '輸入門牌沒有巷弄。' : i===2 && !parts(place.local).road ? '輸入門牌沒有可辨識路街名。' : '')+'</p>')+'</section>';}).join('')+'<p class="case-storage" role="status"></p>';
    }
    function busy(value){button.disabled=value;button.hidden=value || completedKey===normal(input.value);results.setAttribute('aria-busy',String(value));}
    function invalidate(){version++;pendingKey=null;completedKey=null;busy(false);results.innerHTML='';document.getElementById('lookup-data-description').textContent='';status.textContent='門牌已變更，進入「選成交」自動查詢，也可按查詢或 Enter。';}
    async function search(force) {
      var value=input.value,key=normal(value);
      if(!key || pendingKey===key&&!force)return;
      var current=++version;pendingKey=key;completedKey=null;api.error=null;busy(true);results.innerHTML='';document.getElementById('lookup-data-description').textContent='';status.textContent='正在辨識門牌並載入指定行政區…';
      try{
        var idx=await get('data/r/index.json');if(current!==version)return;
        var target=parse(value,idx);if(target.error){api.error=/未查得可用房地|沒有成交可列入/.test(target.error)&&parts(value).house?'no-data':'invalid';status.textContent=target.error;return;}
        if(!/^d_[0-9a-f]{16}$/.test(target.district.f))throw Error('district');
        var buildings=await get('data/r/'+target.district.f+'.json');if(current!==version)return;
        place=target;index=idx;history=[];historyStatus='';groups=[[],[],[],[]];limits=[30,30,30,30];activeLayer=0;
        buildings.forEach(function(b){b.r.forEach(function(r){
          var address=localAddress((r[14] || [])[0] || b.a,place.county.n,place.district.n);
          groups[layer(place.local,address)].push({b:b,r:r});
        });});
        try{
          var hi=await get('report-data/buildings/index.json');if(current!==version)return;
          if(hi.districts.includes(target.district.f)){
            var hd=await get('report-data/buildings/'+target.district.f+'.json.gz');if(current!==version)return;var house=parts(target.local).house;
            Object.entries(hd.h).filter(([a])=>parts(localAddress(a,target.county.n,target.district.n)).house===house).forEach(([a,rows])=>rows.forEach(ids=>{
              var v=ids.map(i=>hd.v[i]),r=[];r[14]=[target.county.n+target.district.n+a,'','','','','','','',v[1],v[4],v[2],''];r[15]=v[3];r[16]=v[0];history.push({b:{a:a},r:r});
            }));
          }
          historyStatus=history.length?'同棟歷史屬性（推測，請確認）':'歷史屬性未查得';
        }catch(e){if(current!==version)return;historyStatus='歷史屬性載入失敗，可自行填寫';}
        if(current!==version)return;
        try{
          var entries=await get('report-data/addresses.json');if(current!==version)return;var entry=entries.find(e=>e.county===target.county.n&&e.district===target.district.n);
          if(entry){var geo=await get('report-data/'+entry.file);if(current!==version)return;var gi=root.ReportGeo.addressIndex(geo.rows),sp=gi.get(root.ReportGeo.house(value));groups.flat().forEach(x=>{var tp=gi.get(root.ReportGeo.house(x.r[14]?.[0]||target.county.n+target.district.n+x.b.a));x.distance=sp&&tp?root.ReportGeo.distance(sp,tp):null;});}
        }catch(e){/* Missing coordinates never become guessed distances. */}
        if(current!==version)return;
        groups.forEach(function(rows){rows.sort(function(a,b){return (a.distance??Infinity)-(b.distance??Infinity)||b.r[0]-a.r[0];});});
        var count=groups.reduce(function(n,rows){return n+rows.length;},0),period=tf.source('resale',idx.meta).period;
        status.textContent=place.county.n+place.district.n+' · '+(count ? '共 '+count+' 筆，分層互不重複。' : '未查得可用房地成交，不推估。')+' 成交期間 '+period.from+'～'+period.to+'；產製 '+idx.meta.built+'。僅保留最近 8 季資料；未查得不代表沒有成交。資料來源：內政部實價登錄，政府資料開放授權條款第 1 版。';
        var fullStatus=status.textContent;
        status.innerHTML='<span>'+esc(addressParts(input.value).context)+' · '+count+' 筆'+(count?'':'，未查得可用成交')+'</span>';
        document.getElementById('lookup-data-description').innerHTML='<p>'+esc(fullStatus)+'</p><p>納入／排除與原因只存此瀏覽器；清除瀏覽器資料可能遺失。</p>';
        activeLayer=Math.max(0,groups.findIndex(rows=>rows.length));
        render();
        completedKey=key;
      }catch(e){if(current===version)status.textContent='資料載入失敗，尚未完成查詢；請按「查詢門牌成交」重試。';}
      finally{if(current===version){pendingKey=null;busy(false);}}
    }
    // Automatic entry and Enter coalesce with an existing/successful lookup.
    // Retry stays available after failures or address changes.
    api.ensureSearch=function(){if(completedKey!==normal(input.value))return search();};
    api.lookup=async function(){await search(true);return completedKey===normal(input.value)?{groups:groups,history:history,historyStatus:historyStatus,place:place,index:index,context:function(b){return {kind:'resale',source:tf.source('resale',index.meta),query:query(b)};}}:null;};
    api.render=function(){if(completedKey===normal(input.value))render();};
    tf.bindCases(results);
    results.addEventListener('casechange',onChange);
    results.addEventListener('click',function(e){var b=e.target.closest('[data-more]');if(b){limits[Number(b.dataset.more)]+=30;render();}});
    results.addEventListener('click',function(e){var tab=e.target.closest('[data-layer-tab]');if(tab){activeLayer=Number(tab.dataset.layerTab);results.querySelectorAll('[data-layer]').forEach(x=>x.hidden=Number(x.dataset.layer)!==activeLayer);results.querySelectorAll('[data-layer-tab]').forEach(x=>x.setAttribute('aria-pressed',String(x===tab)));return;}var card=e.target.closest('.lookup-card');if(card&&!e.target.closest('button,input,label,details,a')&&!root.getSelection().toString()){var toggle=card.querySelector('[data-case-toggle]');if(toggle)toggle.click();}});
    input.addEventListener('input',invalidate);
    input.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();api.ensureSearch();}});
    button.onclick=search;
    root.addEventListener('storage',function(e){if(e.key==='ps_case_notes_v1' || e.key===null){tf.reloadCases();if(groups.length && results.children.length)render();}});
  }
  var api={normal:normal,parse:parse,parts:parts,localAddress:localAddress,layer:layer,get:get,clearCache:clearCache,init:init};
  if(typeof module!=='undefined' && module.exports)module.exports=api;else root.ReportSearch=api;
})(typeof window!=='undefined' ? window : globalThis);
