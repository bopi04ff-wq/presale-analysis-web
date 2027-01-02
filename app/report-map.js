// All address matching, point selection, distances and report overlays run locally.
(function(){
  'use strict';
  var g=window.ReportGeo,esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
  var enabled=false,automatic=false,subject='',groups=[],points={},data=null,dataError=false,callback=function(){},center=[23.7,121],zoom=8,version=0;
  var categories=[['school','學校'],['medical','醫療院所'],['pharmacy','藥局'],['post','郵局'],['station','車站'],['park','公園'],['market','市場']];
  var el=function(id){return document.getElementById(id);};
  function key(a){return g.house(a) || String(a || '').trim();}
  function location(a){var p=points[key(a)];return p && g.point(p.point && p.point[0],p.point && p.point[1]) ? p : null;}
  function save(){try{localStorage.setItem('ps_report_points_v1',JSON.stringify(points));}catch(e){el('geo-status').textContent+='；此瀏覽器無法保存位置，重新整理後需重新設定。';}}
  function target(){return el('geo-target').value || key(subject);}
  function selected(){return points[target()] || null;}
  function focusTarget(){var p=selected(),view=g.areaView(target(),data && data.places,automatic);if(p){center=p.point;zoom=16;}else if(view){center=view.center;zoom=view.zoom;}else{center=[23.7,121];zoom=8;}}
  function store(p,source){if(!target()){el('geo-status').textContent='請先填完整門牌至號，再指定位置。';return;}points[target()]={point:p,source:source,date:new Date().toLocaleDateString('sv-SE')};center=p;zoom=Math.max(zoom,16);renderEditor();save();callback();}
  function update(address,table,cases){
    var old=key(subject);subject=address;
    var rows=table.map(function(x){var a=(x.r[14] || [])[0] || x.a;return {address:full(a,x.county,x.district),row:x};});
    cases.forEach(function(c){var a=full(c.t.address || c.q.building,c.q.county,c.q.district);if(!rows.some(function(r){return key(r.address)===key(a);}))rows.push({address:a});});
    groups=g.groups(rows);
    groups.forEach(function(gr){gr.highlight=cases.some(function(c){return key(full(c.t.address || c.q.building,c.q.county,c.q.district))===gr.key;});});
    var select=el('geo-target'),previous=select.value;
    var choices='<option value="'+esc(key(subject))+'">本案位置</option>'+groups.map(function(gr){return '<option value="'+esc(gr.key)+'">圖號 '+gr.id+'｜'+esc(gr.key || gr.address)+'</option>';}).join('');
    if(select.innerHTML!==choices){select.innerHTML=choices;if(old===key(subject) && Array.from(select.options).some(function(o){return o.value===previous;}))select.value=previous;}
    if(old!==key(subject)){version++;select.selectedIndex=0;focusTarget();}
    renderEditor();
  }
  function full(a,county,district){a=String(a || '');var n=window.ReportSearch.normal(a);if(county && n.indexOf(window.ReportSearch.normal(county))===0)return a;if(district && n.indexOf(window.ReportSearch.normal(district))===0)return (county || '')+a;return (county || '')+(district || '')+a;}
  function mapNumber(a,county,district){var k=key(full(a,county,district)),gr=groups.find(function(x){return x.key===k;});return gr ? gr.id+(location(k)?'':'＊') : '未查得';}
  function fit(markers,w,h){var pts=markers.filter(function(m){return m.point;}).map(function(m){return m.point;});if(!pts.length)return {center:center,zoom:zoom};var lat=(Math.min.apply(null,pts.map(p=>p[0]))+Math.max.apply(null,pts.map(p=>p[0])))/2,lon=(Math.min.apply(null,pts.map(p=>p[1]))+Math.max.apply(null,pts.map(p=>p[1])))/2;
    var z=17;while(z>7){var xy=pts.map(p=>g.project(p,z)),xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]);if(Math.max.apply(null,xs)-Math.min.apply(null,xs)<w-130 && Math.max.apply(null,ys)-Math.min.apply(null,ys)<h-130)break;z--;}
    return {center:[lat,lon],zoom:z};
  }
  function mapHTML(markers,w,h,view,callouts){
    if(!enabled || !markers.some(function(m){return m.point;}) && !view)return '<div class="report-map map-empty" style="height:'+h+'px">'+(markers.some(function(m){return m.point;})?'線上底圖已關閉':'位置未查得')+'<br><small>請在上方開啟地圖並指定位置。</small></div>';
    view=view || fit(markers,w,h);var c=g.project(view.center,view.zoom),left=c[0]-w/2,top=c[1]-h/2,tiles='',overlay='';
    for(var y=Math.floor(top/256);y<=Math.floor((top+h)/256);y++)for(var x=Math.floor(left/256);x<=Math.floor((left+w)/256);x++)tiles+='<img class="map-tile" alt="" draggable="false" referrerpolicy="no-referrer" src="https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/'+view.zoom+'/'+y+'/'+x+'" style="left:'+(x*256-left)+'px;top:'+(y*256-top)+'px">';
    var call=0;markers.forEach(function(m){if(!m.point)return;var xy=g.project(m.point,view.zoom),px=xy[0]-left,py=xy[1]-top;if(px<0 || px>w || py<0 || py>h)return;var color=m.subject?'#087b72':m.highlight?'#b98616':'#272d2b';
      if(callouts && !m.subject){var i=call++,side=i%2,cy=55+Math.floor(i/2)*42,cx=side?w-25:25;overlay+='<path d="M'+cx+','+cy+' L'+px+','+py+'" stroke="'+color+'" fill="none"/><circle cx="'+cx+'" cy="'+cy+'" r="14" fill="'+(m.highlight?'#f7cf4d':'#fff')+'" stroke="'+color+'"/><text x="'+cx+'" y="'+(cy+5)+'" text-anchor="middle" font-size="14">'+esc(m.label)+'</text><circle cx="'+px+'" cy="'+py+'" r="4" fill="'+color+'"><title>'+esc(m.title)+'</title></circle>';}
      else overlay+='<g><title>'+esc(m.title || m.label)+'</title><circle cx="'+px+'" cy="'+py+'" r="'+(m.subject?18:14)+'" fill="'+color+'" stroke="white" stroke-width="2"/><text x="'+px+'" y="'+(py+5)+'" fill="white" text-anchor="middle" font-size="13">'+esc(m.subject?'本':m.label)+'</text></g>';
    });
    var metres=100*(156543.03392*Math.cos(view.center[0]*Math.PI/180)/2**view.zoom);
    return '<div class="report-map" style="width:'+w+'px;height:'+h+'px" data-center="'+view.center.join(',')+'" data-zoom="'+view.zoom+'">'+tiles+'<svg viewBox="0 0 '+w+' '+h+'" aria-label="位置圖" role="img">'+overlay+'</svg><span class="map-north">北 ↑</span><span class="map-scale">約 '+Math.round(metres)+' 公尺</span><span class="map-state">底圖載入中…</span></div><div class="map-credit">© <a href="https://maps.nlsc.gov.tw/pro/use_clause.jsp" target="_blank" rel="noopener noreferrer">內政部國土測繪中心</a> 臺灣通用電子地圖｜取用 '+new Date().toLocaleDateString('sv-SE')+'</div>';
  }
  function hydrate(root){root.querySelectorAll('.report-map').forEach(function(box){var imgs=Array.from(box.querySelectorAll('.map-tile')),state=box.querySelector('.map-state');if(!state)return;var check=function(){var pending=imgs.filter(i=>!i.complete),bad=imgs.filter(i=>i.complete && !i.naturalWidth);state.textContent=bad.length?'底圖載入失敗，僅供點位示意':pending.length?'底圖載入中…':'';state.hidden=!state.textContent;};imgs.forEach(function(i){i.onload=check;i.onerror=check;});check();});}
  function subjectMarker(){var p=location(subject);return {point:p && p.point,subject:true,title:'本案｜'+(p?p.source:'未查得')};}
  function subjectHTML(){var p=location(subject),view=automatic&&!p?g.areaView(subject,data&&data.places,automatic):null;if(!enabled||!p&&!view)return '';return '<div class="visual-label">'+(p?'本案位置｜'+esc(p.source):'行政區概略視野，並非本案位置')+'</div>'+mapHTML(p?[subjectMarker()]:[],660,260,view)+'<p class="geo-caption">'+(p?'位置日期 '+esc(p.date)+'；請核對實際建物位置。':'座標未查得，不推估位置或距離。')+'</p>';}
  function distributionPages(page){
    if(!enabled||!groups.length)return [];
    if(!location(subject)&&!groups.some(gr=>location(gr.key))){var view=automatic?g.areaView(subject,data&&data.places,automatic):null;if(!view)return [];return [page('02 成交與出價建議','行政區參考','<h2>成交範圍｜'+esc(view.district)+'</h2><p class="sub">門牌座標未查得；僅顯示行政區概略視野，並非本案或成交位置。</p>'+mapHTML([],1396,470,view)+'<p class="geo-note">未定位圖號：'+groups.map(gr=>gr.id+'＊').join('、')+'。可在編輯區點選實際位置。</p>','distribution-page')];}
    var chunks=[];for(var i=0;i<groups.length;i+=20)chunks.push(groups.slice(i,i+20));if(!chunks.length)chunks=[[]];
    return chunks.filter(part=>location(subject)||part.some(gr=>location(gr.key))).map(function(part,i){var markers=[subjectMarker()].concat(part.map(function(gr){var p=location(gr.key);return {point:p && p.point,label:gr.id,title:gr.address,highlight:gr.highlight};})),known=part.filter(gr=>location(gr.key)).length;
      return page('02 成交與出價建議','成交位置','<h2>成交行情分布'+(i?'｜續 '+(i+1):'')+'</h2><p class="sub">本頁 '+part.length+' 個門牌，'+known+' 個已定位；同門牌共用圖號。金色為已納入成交，青綠色為本案。</p><div class="geo-layout">'+mapHTML(markers,1396,470,null,true)+'</div><p class="geo-note">圖號對照第 '+(document.querySelector('[name=rentEnabled]').checked?'06':'05')+' 章總表；＊ 表示位置未查得、未繪於地圖。'+(part.filter(gr=>!location(gr.key)).length?'未定位圖號：'+part.filter(gr=>!location(gr.key)).map(gr=>gr.id).join('、')+'。':'')+'點位來源為本地開放門牌比對或使用者指定；不代表精確戶別。</p>','distribution-page');});
  }
  function sourceFor(id){return data && data.sources.find(s=>s.id===id);}
  function rentalPages(page,rows){
    if(!rows.length)return [];
    var county=(window.ReportSearch.normal(subject).match(/^(.+?[縣市])/)||[])[1]||'',district=(window.ReportSearch.normal(subject).slice(county.length).match(/^(.+?[區鄉鎮市])/)||[])[1]||'';
    var located=rows.filter(r=>location(full(r[1],county,district)));if(!located.length)return [];
    var chunks=[];for(var i=0;i<located.length;i+=5)chunks.push(located.slice(i,i+5));
    return chunks.map(function(part,i){var markers=[subjectMarker()],known=0;
      var list=part.map(function(r,j){var a=full(r[1],county,district),p=location(a);if(p){known++;markers.push({point:p.point,label:String(j+1),title:r[1]});}return '<div><b>'+(j+1)+' '+esc(r[1])+'</b><span>'+esc(r[2])+'｜'+(r[3]==null?'':Number(r[3]).toLocaleString()+' 元／月')+'</span><small>'+(p?esc(p.source):'位置未查得，未繪點；請核對門牌位置。')+'</small></div>';}).join('');
      return page('05 租金與收租試算','位置參考','<h2>同街租約位置'+(i?'｜續 '+(i+1):'')+'</h2><p class="sub">'+known+'／'+part.length+' 筆租約已定位；未定位不猜巷道位置。整戶與分租仍須分開判讀。</p><div class="rent-location'+(enabled&&(known||location(subject))?'':' no-map')+'">'+(enabled&&(known||location(subject))?'<div>'+mapHTML(markers,820,420)+'</div>':'')+'<div class="rent-addresses">'+list+'</div></div><p class="geo-note">本頁只列已定位租約；其餘地址見租約比較表，未推估位置。底圖標示不能代替戶別確認。</p>','rent-map-page');
    });
  }
  function nearest(category,limit){
    if(!data)return [];
    var p=location(subject),local=window.ReportSearch.normal(subject),rows=data.places.filter(r=>r.category===category);
    var known=p?rows.filter(r=>r.point).map(r=>({row:r,distance:g.distance(p.point,r.point)})).filter(x=>x.distance!==null && x.distance<=3000).sort((a,b)=>a.distance-b.distance).slice(0,limit):[];
    var districtRows=rows.filter(r=>r.county && r.district && local.indexOf(window.ReportSearch.normal(r.county+r.district))===0 && (!p || !r.point));
    return known.concat(districtRows.filter(r=>!known.some(x=>x.row===r)).map(r=>({row:r,distance:null}))).slice(0,limit);
  }
  function missingFacility(category){
    if(dataError)return '生活資料載入失敗；請回上方重載後再產生報告。';
    if(!data)return '生活資料載入中…';
    var local=window.ReportSearch.normal(subject),rows=data.places.filter(r=>r.category===category),covered=rows.some(r=>r.county && r.district && local.startsWith(window.ReportSearch.normal(r.county+r.district)));
    if(!covered)return '本資料未收錄此行政區名錄。請查看地圖，或向主管機關確認；不代表附近沒有。';
    return location(subject)?'本資料在 3 公里內未查得可定位紀錄。請查看地圖並核對現況，不代表附近沒有。':'本案尚未定位，無法比較距離；請指定位置或查看同行政區名錄。';
  }
  function lifePages(page){var available=categories.filter(cat=>nearest(cat[0],1).length),groups=[];for(var i=0;i<available.length;i+=2)groups.push(available.slice(i,i+2));return groups.map(function(cats,index){var markers=[subjectMarker()],no=0,showMap=enabled&&!!location(subject),limit=showMap?1:2;
    var cards=cats.map(function(cat){var rows=nearest(cat[0],limit);return '<section class="life-card"><h3>'+cat[1]+'</h3>'+ (rows.length?rows.map(function(x){var r=x.row,s=sourceFor(r.source)||{name:'',date:''},id=String(++no);if(r.point && location(subject))markers.push({point:r.point,label:id,title:r.name});return '<div class="life-place"><b>'+id+' '+esc(r.name)+'</b><span>'+(x.distance===null?(!location(subject)?'本案尚未定位，僅列同行政區名錄':'設施未定位，僅列同行政區名錄')+'，不推估距離':'直線距離約 '+Math.round(x.distance/10)*10+' 公尺')+'</span>'+(r.address?'<small>'+esc(r.address)+'</small>':'')+'<small>'+[s.name,r.date || s.date].filter(Boolean).map(esc).join('｜')+'</small></div>';}).join(''):'<p>'+missingFacility(cat[0])+'</p>')+'</section>';}).join('');
    return page('04 生活圈與環境','生活設施參考','<h2>'+cats.map(cat=>cat[1]).join('、')+'</h2><p class="sub">有座標：3 公里內每類最多 '+limit+' 筆；無法算距離：同行政區名錄，不代表鄰近。學校不代表學區。</p><div class="life-layout'+(showMap?'':' no-map')+'">'+(showMap?'<div>'+mapHTML(markers,820,465)+'</div>':'')+'<div class="life-cards">'+cards+'</div></div><p class="geo-note">'+(showMap?'':'看屋前請核對實際路線、入口與營業狀況；需要地圖時，在上方指定本案位置並開啟底圖。<br>')+'直線距離不是步行距離。未查得不代表沒有設施；未調查噪音、嫌惡設施或災害風險，不能據此認定環境安全。</p>','life-page');});}
  function sourcesPage(page){var all=data?data.sources:[],groups=[];for(var i=0;i<all.length;i+=6)groups.push(all.slice(i,i+6));if(!groups.length)groups.push([]);return groups.map(function(list){var missing=categories.filter(cat=>!nearest(cat[0],1).length).map(cat=>cat[1]);return page('04 生活圈與環境','資料範圍與來源','<h2>生活資料的範圍與日期</h2><p class="sub">政府資料開放授權條款第 1 版｜取用／檢查 2027-01-01。資料日期不等於目前仍營業；請向主管機關確認。</p><div class="geo-sources">'+list.map(s=>'<div><b><a href="'+esc(s.page)+'" target="_blank" rel="noopener noreferrer">'+esc(s.name)+'</a></b><span>'+esc(s.coverage)+'｜'+esc(s.date)+'</span></div>').join('')+'</div>'+(missing.length?'<p class="geo-note">未列類別：'+missing.join('、')+'。'+(dataError?'生活資料載入失敗，請回編輯畫面重載。':!data?'生活資料載入中。':'本次資料未涵蓋此行政區，或無範圍內可定位紀錄；不代表附近沒有設施。')+'</p>':'')+'<p class="geo-note">門牌：臺北市、桃園市、臺南市及新竹市政府開放門牌快照，人工點位僅供參考；其他位置由使用者指定。<br>底圖：國土測繪中心 EMAP，線上圖磚依當次取用，不預載或大量下載。地圖可關閉；清單仍可閱讀。無座標的學校與設施僅列同行政區名錄。</p>','geo-sources-page');});}
  function renderEditor(){
    var p=selected();el('geo-status').textContent=p?'位置：'+p.source+'｜'+p.point.map(n=>n.toFixed(6)).join(', ')+'｜'+p.date:'位置未查得。';
    if(!p && enabled){var view=g.areaView(target(),data && data.places,automatic);el('geo-status').textContent+=view?' 概略視野，並非本案。':' 尚無概略視野。';}
    el('geo-controls').hidden=!enabled;
    if(!enabled)return;
    var canvas=el('geo-canvas'),w=Math.max(250,Math.floor(canvas.clientWidth || 700));
    canvas.innerHTML=mapHTML(p?[{point:p.point,subject:true}]:[],w,340,{center:center,zoom:zoom});hydrate(canvas);
  }
  async function autoLocate(){
    var current=++version;el('geo-status').textContent='正在比對本機開放門牌資料…';
    try{
      var list=await window.ReportSearch.get('report-data/addresses.json'),keys=Array.from(new Set([key(subject)].concat(groups.map(gr=>gr.key)))).filter(Boolean),matched=0;
      // Load the complete city before accepting a district-less address as unique.
      var rows=[],source=null;
      for(var entry of list){if(!keys.some(k=>k.startsWith(entry.county+entry.district) || entry.county==='新竹市' && k.startsWith('新竹市') && !/^新竹市(?:東區|北區|香山區)/.test(k)))continue;var file=await window.ReportSearch.get('report-data/'+entry.file);if(current!==version)return;rows=rows.concat(file.rows.map(r=>[r[0],r[1],r[2],file.source]));}
      var index=g.addressIndex(rows);
      keys.forEach(function(k){if(points[k] && points[k].source==='使用者指定')return;var p=index.get(g.house(k));if(p){var row=rows.find(r=>g.house(r[0])===g.house(k) || g.house(r[0]).replace(/^新竹市(?:東區|北區|香山區)/,'新竹市')===g.house(k));source=row[3];points[k]={point:p,source:source.name.replace(/（(?:東區|北區|香山區)）$/,'（全市比對）'),date:source.date};matched++;}});
      if(current!==version)return;var p=location(subject);if(p){center=p.point;zoom=16;}renderEditor();save();callback();el('geo-status').textContent+='；本地比對完成 '+matched+' 個位置；未查得請手動點選。';
    }catch(e){if(current===version)el('geo-status').textContent='開放門牌資料載入失敗，請重試或手動點選。';}
  }
  function init(onChange){
    callback=onChange;try{var saved=JSON.parse(localStorage.getItem('ps_report_points_v1') || '{}');if(saved && typeof saved==='object' && !Array.isArray(saved))Object.keys(saved).forEach(function(k){var p=saved[k];if(p && g.point(p.point && p.point[0],p.point && p.point[1]) && typeof p.source==='string')points[k]=p;});}catch(e){}
    el('geo-enable').onclick=function(){enabled=!enabled;el('geo-enable').textContent=enabled?'關閉線上底圖':'開啟地圖與定位';focusTarget();renderEditor();callback();};
    el('geo-target').onchange=function(){version++;focusTarget();renderEditor();};
    el('geo-set').onclick=function(){version++;var p=g.point(el('geo-lat').value,el('geo-lon').value);if(!p){el('geo-status').textContent='請輸入臺灣範圍內的有效緯度（20～27）、經度（116～124）。';return;}store(p,'使用者指定');};
    el('geo-clear').onclick=function(){version++;delete points[target()];renderEditor();save();callback();};
    el('geo-auto').onclick=autoLocate;
    el('geo-canvas').onclick=function(e){var box=e.target.closest('.report-map');if(!box)return;version++;var rect=box.getBoundingClientRect(),xy=g.project(center,zoom),p=g.unproject([xy[0]+e.clientX-rect.left-rect.width/2,xy[1]+e.clientY-rect.top-rect.height/2],zoom);p=g.point(p[0],p[1]);if(p)store(p,'使用者指定');};
    el('geo-panels').onclick=function(e){var b=e.target.closest('[data-pan],[data-zoom]');if(!b)return;if(b.dataset.zoom)zoom=Math.max(7,Math.min(18,zoom+Number(b.dataset.zoom)));else{var xy=g.project(center,zoom),d=b.dataset.pan;xy[0]+=d==='east'?180:d==='west'?-180:0;xy[1]+=d==='south'?180:d==='north'?-180:0;var p=g.unproject(xy,zoom);if(g.point(p[0],p[1]))center=p;}renderEditor();};
    el('geo-center').onclick=function(){store(center,'使用者指定');};
    el('geo-data-retry').onclick=loadData;
    window.addEventListener('resize',renderEditor);loadData();
  }
  async function loadData(){dataError=false;try{data=await window.ReportSearch.get('report-data/places.json');}catch(e){dataError=true;data=null;}el('geo-data-status').textContent=dataError?'生活資料載入失敗，請重試。':'';if(enabled){focusTarget();renderEditor();}callback();}
  async function readyToPrint(){var imgs=Array.from(document.querySelectorAll('#deck .map-tile'));await Promise.all(imgs.map(i=>i.complete?Promise.resolve():new Promise(r=>{var t=setTimeout(r,8000);var done=function(){clearTimeout(t);r();};i.addEventListener('load',done,{once:true});i.addEventListener('error',done,{once:true});})));hydrate(document.getElementById('deck'));}
  window.ReportMap={init:init,update:update,subjectHTML:subjectHTML,distributionPages:distributionPages,lifePages:lifePages,sourcesPage:sourcesPage,mapNumber:mapNumber,hydrate:hydrate,readyToPrint:readyToPrint,rentalPages:rentalPages,isLoading:function(){return !data&&!dataError;}};
  window.ReportMap.auto=async function(){automatic=true;enabled=true;el('geo-enable').textContent='關閉線上底圖';await autoLocate();focusTarget();renderEditor();callback();};
})();
