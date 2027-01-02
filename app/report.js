// Browser-only report. Selection snapshots and customer inputs never leave this device.
(function () {
  'use strict';
  var FLAGS = {1:'親友交易',2:'預售分件',4:'協議價購',8:'政府標售',16:'繼承標售',32:'僅車位',64:'含公設保留地',128:'畸零地／都更',256:'農舍',512:'含租約',1024:'地上權',2048:'債權債務',4096:'有增建／未登記',8192:'含裝潢家具',16384:'毛胚',32768:'單價缺漏',65536:'持分交易',131072:'車位拆分未明'};
  var INFO = 4096 | 8192 | 16384, WIDTH = 1536, HEIGHT = 864;
  var form = document.getElementById('form'), deck = document.getElementById('deck'), status = document.getElementById('status');
  var photos = [], photoCaptions = [], photoVersion = 0, photoLoading = false, exporting = false, cases = [], table = [], built = '', district = '', tableType = '', tableMessage = '', skippedPre = 0, skippedOther = 0, tableVersion = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function positive(v) { return v !== null && v !== '' && Number.isFinite(Number(v)) && Number(v) > 0; }
  function num(v,d) { return v == null || v === '' || !Number.isFinite(Number(v)) ? '未查得' : Number(v).toLocaleString('en-US',{maximumFractionDigits:d == null ? 2 : d}); }
  function val(name) { return String(form.elements[name].value || '').trim(); }
  function normal(s) { return String(s || '').normalize('NFKC').replace(/台/g,'臺').replace(/\s/g,''); }
  function buildingType(s) { var t=String(s || '').split(/[（(]/)[0];return {'住宅大樓':'大樓','透天厝':'透天'}[t] || t; }
  function tag(text,kind) { return '<span class="tag '+(kind || '')+'">'+esc(text)+'</span>'; }
  function tags(flags) { return Object.keys(FLAGS).filter(function(k){return flags & k;}).map(function(k){return tag(FLAGS[k],(k & INFO) ? 'info' : 'warn');}).join(''); }
  function readCases(live) {
    skippedPre = 0; skippedOther = 0;
    try {
      var saved = live || (window.TransactionFilter.reportKeys()?window.TransactionFilter.getCases():JSON.parse(localStorage.getItem('ps_case_notes_v1') || '{}'));
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return [];
      return Object.keys(saved).filter(function(k){
        var c=saved[k], s=c && c.snapshot;
        if (!c || c.status !== 'included') return false;
        if (s && s.identity && s.identity.kind === 'pre') { skippedPre++; return false; }
        if (!(s && s.identity && s.identity.kind === 'resale' && s.transaction && s.query)) { skippedOther++; return false; }
        return true;
      }).map(function(k){var c=saved[k],s=c.snapshot;return {key:k,t:Object.assign({},s.transaction,{unitPriceManPerPing:window.OneAddress.price(s.transaction)}),q:s.query.recoveredFrom || s.query,source:s.source || {},reason:String(c.reason || '')};})
        .sort(function(a,b){return String(b.t.date || '').localeCompare(String(a.t.date || ''));});
    } catch(e) { skippedOther++; return []; }
  }
  function address(c) { return c.q.building || c.t.address || '地址未查得'; }
  function roadOf(s) { var m=normal(s).replace(/^.*?[區鄉鎮](?=[^縣市]*?(?:路|街|大道))/,'').replace(/^[^路街]{1,3}里/,'').match(/^(.+?(?:大道|路|街))/); return m ? m[1] : ''; }
  function floorNumber(s) {
    s=normal(s).replace(/[樓層]$/,'');
    if (/^-?\d+$/.test(s)) return Number(s);
    if (!/^[一二三四五六七八九十]+$/.test(s)) return null;
    var digits='零一二三四五六七八九', parts=s.split('十');
    return parts.length===2 ? (parts[0] ? digits.indexOf(parts[0]) : 1)*10+(parts[1] ? digits.indexOf(parts[1]) : 0) : s.length===1 ? digits.indexOf(s) : null;
  }
  function buildingAddress(s) { return normal(s).replace(/([號])(?:地下)?[一二三四五六七八九十百\d]+[樓層].*$/,'$1'); }
  function completionYear(v) {
    var s=String(v || '').replace(/[-/]/g,'');
    if (!/^\d{7,8}$/.test(s)) return null;
    var y=Number(s.slice(0,-4))+(s.length===7 ? 1911 : 0);
    return y>=1900 && y<=new Date().getFullYear() ? y : null;
  }
  function subjectNet() {
    if (!positive(val('area')) || val('parkArea')==='') return null;
    var n=Number(val('area'))-Number(val('parkArea')); return n>0 ? n : null;
  }
  function subject(){return Object.fromEntries(['address','purpose','type','area','parkArea','age','floor','floors'].map(n=>[n,val(n)]));}
  function sameUse(t){return !!val('purpose')&&window.OneAddress.purpose(t.mainUse,window.OneAddress.floor(t.floor))===val('purpose');}
  function comparison(c) {
    var result=window.OneAddress.matches(c.t,subject()),out=[];
    if(sameUse(c.t))out.push(val('purpose'));
    if(buildingType(c.t.buildingType)===val('type'))out.push('同型態');
    if(roadOf(address(c))===roadOf(val('address')))out.push('同街');
    if(result.areaDifference!==null)out.push('建坪差 '+Math.round(result.areaDifference*100)+'%');
    if(result.ageDifference!==null)out.push('屋齡差 '+result.ageDifference+' 年');
    return out;
  }
  var comparisonResult=null, comparisonSubject='';
  function currentComparison(){return comparisonSubject===JSON.stringify(subject())?comparisonResult:null;}
  function comparisonProfile(){return currentComparison()?.profile||{area:.3,age:10,months:24,asOf:new Date().toISOString()};}
  function comparisonNotice(){var result=currentComparison();return result?[result.relaxations.length?'已放寬：'+result.relaxations.join('；')+'。可信度較低。':'',result.reason].filter(Boolean).join(' '):'';}
  function eligible(c) {
    var mask=Number.isInteger(c.source.exclusionMask)?c.source.exclusionMask:36863;
    return !(c.t.specialFlags&(mask|65536))&&window.OneAddress.matches(c.t,subject(),undefined,comparisonProfile()).ok;
  }
  function qualified() {
    var rows=cases.filter(eligible),prices=rows.map(c=>Number(c.t.unitPriceManPerPing)).sort((a,b)=>a-b);
    if(prices.length>=3){var mid=(prices[Math.floor((prices.length-1)/2)]+prices[Math.ceil((prices.length-1)/2)])/2;rows=rows.filter(c=>Math.abs(Number(c.t.unitPriceManPerPing)-mid)<=mid*.2);}
    var main=rows.find(c=>c.key===val('primary'));if(main)rows=[main].concat(rows.filter(c=>c!==main));
    return rows;
  }
  function candidates(){return qualified().slice(0,3);}
  function priceStats() {
    var prices=candidates().map(c=>c.t.unitPriceManPerPing).filter(positive).map(Number).sort((a,b)=>a-b);
    return {count:prices.length,low:prices[0],high:prices[prices.length-1],mid:prices.length?(prices[Math.floor((prices.length-1)/2)]+prices[Math.ceil((prices.length-1)/2)])/2:null};
  }
  function outlier(c,stats) { return stats.count>=3 && positive(c.t.unitPriceManPerPing) && Math.abs(Number(c.t.unitPriceManPerPing)-stats.mid)*100>stats.mid*20; }
  function wideRange() { return positive(val('low')) && positive(val('high')) && (Number(val('high'))-Number(val('low')))*100>Number(val('low'))*20; }
  function primaryCase() { return cases.find(function(c){return c.key===val('primary') && eligible(c);}); }
  function subjectUnit() {
    var ask=Number(val('ask')), net=subjectNet(), pp=Number(val('parkPrice')), pa=Number(val('parkArea'));
    if (!(ask>0 && net>0) || val('parkPrice')==='' || ((pa>0)!==(pp>0)) || pp>=ask) return null;
    return (ask-pp)/net;
  }
  function page(section,right,body,kind) { return {html:(section ? '<div class="head"><span>'+section+'</span><span>'+right+'</span></div>' : '')+body,kind:kind || ''}; }
  function divider(no,title,note) { return page(no+' '+title,'分章首頁','<div class="divider"><em>'+no+'</em><div>'+title+'<small>'+note+'</small></div></div>','chapter-page'); }
  function inlineCondition(){return !val('ask')&&val('condition').length<=160;}
  function subjectPage() {
    var unit=subjectUnit(), visual=window.ReportMap.subjectHTML(), facts=[];var summary='<div class="subject-summary"><span>本案用途</span><b>'+esc(val('purpose')||'待確認')+'</b><span>建物型態</span><b>'+esc(val('type')||'待確認')+'</b><p>開價未提供；仍可比較同類成交。</p>'+(inlineCondition()&&val('condition')?'<p class="subject-condition">'+esc(val('condition'))+'</p>':'')+'</div>';
    if(val('area'))facts.push(['登記建坪',num(val('area'))+' 坪']);
    if(val('floor')&&val('floors'))facts.push(['所在／總樓層',val('floor')+'／'+val('floors')+' 樓']);
    else if(val('floor'))facts.push(['所在樓層',val('floor')+' 樓']);
    else if(val('floors'))facts.push(['總樓層',val('floors')+' 樓']);
    if(val('land'))facts.push(['土地坪數',num(val('land'))+' 坪']);
    if(val('age')!=='')facts.push(['屋齡','約 '+num(val('age'),1)+' 年']);

    return page('01 本案基本資料','', '<h2>'+esc(val('title') || '本案基本資料')+'</h2>'+(val('address')?'<p class="sub">'+esc(val('address'))+'</p>':'')+'<div class="subject-main'+(visual?'':' no-map')+'"><div>'+(val('ask')?'<p class="price-label">本案開價</p><div class="price">'+num(val('ask'))+'<small>萬元</small></div><div class="unit">'+(unit ? num(unit)+' 萬／坪' : '單價待確認')+'</div><p class="small">'+(unit ? '依輸入開價與扣車位坪數換算。' : '車位坪數、車位價不明時，不推算單價。')+'</p>':summary)+(val('layout')?'<p class="small">格局：'+esc(val('layout'))+'</p>':'')+'</div>'+(visual?'<div class="subject-visual">'+visual+'</div>':'')+'</div>'+(facts.length?'<div class="facts" style="grid-template-columns:repeat('+facts.length+',1fr)">'+facts.map(function(f){return '<div><span>'+f[0]+'</span><b>'+esc(f[1])+'</b></div>';}).join('')+'</div>':'')+'<p class="small">'+esc(form.dataset.autoFacts || '本案資料由使用者輸入，請核對權狀與現況；不是官方估價。')+'</p>','subject-page');
  }
  function balanced(items,max) {
    if (!items.length) return [];
    var n=Math.ceil(items.length/max), size=Math.floor(items.length/n), extra=items.length%n, at=0;
    return Array.from({length:n},function(_,i){var count=size+(i<extra ? 1 : 0), part=items.slice(at,at+count);at+=count;return part;});
  }
  function advicePages() {
    var rows=candidates(),stats=priceStats(),low=Number(val('low')),high=Number(val('high')),ok=rows.length>=3&&form.elements.confirm.checked&&low>0&&high>=low;
    var shown=rows.map(c=>{var t=c.t,match=window.OneAddress.matches(t,subject()),warnings=window.OneAddress.warnings(t,subject());return '<div class="comp'+(c.key===val('primary')?' primary':'')+'"><div class="comp-detail"><b>'+esc(address(c))+'</b><span>'+esc([t.floor,t.date,t.mainUse].filter(Boolean).join('・'))+'</span><div class="comp-tags">'+comparison(c).map(x=>tag(x)).join('')+'</div><p class="comp-reason">像在哪：同用途、同型態、同樓層性質<br>差在哪：建坪 '+Math.round(match.areaDifference*100)+'%，屋齡 '+match.ageDifference+' 年'+(warnings.length?'<br><strong class="comp-warning">注意：'+esc(warnings.join('；'))+'</strong>':'')+'</p>'+(c.reason?'<p>'+esc(c.reason)+'</p>':'')+'</div><div class="comp-value"><strong>'+num(t.unitPriceManPerPing,1)+'</strong><span>主要依據</span></div></div>';}).join('');
    var box=ok?'<span>使用者確認出價區間</span><div class="range-value"><b>'+num(low,1)+'–'+num(high,1)+'</b><span>萬／坪</span></div>':rows.length>=3?'<span>可比成交中位數</span><div class="range-value"><b>'+num(stats.mid,1)+'</b><span>萬／坪</span></div>':'<span>可比成交不足 3 筆</span>';
    var why=rows.length<3?esc(currentComparison()?.reason||'本案條件未齊或合格成交不足，不提供區間。'):ok?'同用途主要依據，仍須核對屋況及個別差異。':'區間待確認；參考區間，非估價。';
    var shop=val('type')==='店面'||val('purpose')==='一樓店面';
    return [page('02 成交與出價建議','價格判讀','<h2>'+(ok?'本案建議出價每坪 '+num(low,1)+'～'+num(high,1)+' 萬':'相近成交比較')+'</h2><div class="advice"><div class="range">'+box+(primaryCase()?'<div class="basis">成交依據 '+num(primaryCase().t.unitPriceManPerPing)+' 萬／坪</div>':'')+'<p>'+why+(wideRange()?'<br>上下限差距超過 20%，請核對。':'')+'</p><p>主要依據 '+rows.length+' 筆</p></div><div class="comps"><h3><span>條件接近的成交</span><span>單價（萬／坪）</span></h3>'+(shown||'<div class="comp-empty"><b>為什麼沒有區間？</b><p>'+esc(currentComparison()?.reason||'請補齊本案條件並查詢成交。')+'</p>'+(currentComparison()?.attempts.length?'<small>最後一段篩選後剩餘筆數（'+esc(currentComparison().attempts.at(-1).scope)+'）</small><ol>'+currentComparison().attempts.at(-1).steps.filter(x=>x.key!=="subject").map(x=>'<li>'+esc(x.label)+'：'+x.remaining+' 筆</li>').join('')+'</ol>':'')+'</div>')+'</div></div><div class="note"><b>參考方式</b><span>'+esc(comparisonNotice()||val('reason')||'依同用途、型態、建坪、屋齡及樓層性質篩選。')+'<small>參考區間，非估價。不同用途、特殊／持分、車位拆分不明及偏離中位數逾20%未計入。'+(shop?' 僅供參考、店面價差大。缺少臨路、面寬資料，請現場核對。':'')+'</small></span></div>','advice-page')];
  }
  function tablePages() {
    var section=(form.elements.rentEnabled.checked?'06':'05')+' 成交總表', hasMap=window.ReportMap.distributionPages(page).length>0;
    if (!table.length) return [page(section,'逐筆成交','<h2>成交總表</h2><div class="empty-table"><div class="empty-count"><b>0</b><span>筆可列成交</span></div><div class="empty-info"><strong>本次沒有可列的成交資料</strong><p>'+esc(tableMessage || '本次未查得可列成交。')+'</p><small>只列出有資料的成交。可回前面補正已確認的用途、型態或路街資料，再重新查詢；未查得的欄位不會推定，也不會補造成交。</small></div></div>','table-page')];
    var display=window.OneAddress.closest(table,subject(),undefined,30);
    return balanced(display,10).map(function(group,i){
      var rows=group.map(function(x){var r=x.r, raw=r[14] || [], c={t:{address:raw[0],floor:raw[9] || r[10],completionDate:raw[10],netAreaPing:r[4],mainUse:r[16],buildingType:raw[8],totalFloors:r[15],buildingAreaSqm:raw[3],parkingAreaSqm:raw[4]},q:{building:x.a,county:x.county,district:x.district}};
        return '<tr><td>'+esc(String(r[0] || '').replace(/^(\d{4})(\d{2})(\d{2})$/,'$1/$2/$3') || '未查得')+'</td><td>'+esc(x.a)+'<small>'+esc(r[16]||'用途未查得')+'</small></td><td>'+esc(raw[9] || r[10] || (r[1]!=null ? r[1]+'樓' : '未查得'))+'</td><td>'+num(r[4])+'</td><td>'+num(r[2],0)+'</td><td>'+(positive(r[3]) ? num(r[3]) : '未查得')+'</td><td class="map-placeholder">'+esc(window.ReportMap.mapNumber(raw[0] || x.a,x.county,x.district))+'</td><td>'+comparison(c).map(function(t){return tag(t);}).join('')+tags(r[8])+'</td></tr>';
      }).join('');
      return page(section,'逐筆成交','<h2>'+esc(val('road'))+esc(tableType)+'成交表'+(i ? '｜續 '+(i+1) : '')+'</h2><p class="sub">'+esc(district)+'・'+esc(val('purpose'))+'、同路街、同型態，共 '+table.length+' 筆，列出最相近 '+display.length+' 筆（最多 30 筆）；依可比條件、坪數差、屋齡差、日期排序。'+(hasMap?'圖號對照第 02 章成交分布。':'圖號供辨識同一門牌；本次未繪製成交分布圖。')+'</p><table><colgroup><col class="date-col"><col class="address-col"><col class="floor-col"><col class="area-col"><col class="total-col"><col class="unit-col"><col class="map-col"><col></colgroup><thead><tr><th>成交日</th><th>地址</th><th>樓層</th><th>建坪¹</th><th>總價（萬）</th><th>單價（萬／坪）</th><th>圖號</th><th>比較標籤</th></tr></thead><tbody>'+rows+'</tbody></table><p class="table-key">¹ 建坪不含車位；總價含車位。單價扣除車位面積與價款；拆分不明標示待確認。＊ 表示該圖號尚未定位。</p>','table-page');
    });
  }
  function draw() {
    window.ReportMap.update(val('address'),table.filter(x=>eligible({t:window.OneAddress.transaction(x),source:{exclusionMask:36863}})),candidates());
    var advice=advicePages(), tables=tablePages(), photoPages=[], maps=window.ReportMap.distributionPages(page), life=window.ReportMap.lifePages(page);
    if(photos.length)photoPages.push(page('01 本案基本資料','物件照片','<div class="single-photo"><img class="subject-photo" src="'+photos[0]+'" alt="使用者提供的物件照片"></div><p class="photo-caption">'+esc(photoCaptions[0]||'使用者提供；拍攝日期與屋況請自行核對。')+'</p>','photo-page'));
    for(var i=1;i<photos.length;i+=4) photoPages.push(page('01 本案基本資料','物件照片','<div class="photos">'+photos.slice(i,i+4).map(function(u,j){return '<figure><img src="'+u+'" alt="使用者提供的物件照片"><figcaption>'+esc(photoCaptions[i+j]||'使用者提供')+'</figcaption></figure>';}).join('')+'</div>','photo-page'));
    if(val('condition')&&!inlineCondition()){var lines=val('condition').split(/\r?\n/).flatMap(line=>line.match(/.{1,45}/gu)||['']);balanced(lines,10).forEach(function(part,i){photoPages.push(page('01 本案基本資料','屋況說明','<h2>屋況與現場說明'+(i?'｜續 '+(i+1):'')+'</h2><p class="sub">使用者提供，未經本工具查證；待確認事項請另向屋主或專業人員核實。</p><div class="condition-text">'+esc(part.join('\n'))+'</div>','condition-page'));});}
    var chapters=[['01','本案基本資料','門牌、登記面積與開價',[subjectPage()].concat(photoPages)],['02','成交與出價建議','可比成交、出價區間與分布',advice.concat(maps)],['04','生活圈與環境','政府開放資料與直線距離',life.concat(window.ReportMap.sourcesPage(page))],[form.elements.rentEnabled.checked?'06':'05','成交總表','最相近三十筆以內與比較條件',tables]];
    var rental=window.ReportRent.pages(page);if(rental.length)chapters.splice(chapters.length-1,0,['05','租金與收租試算','租約比較與毛投報情境',rental]);
    var listings=window.ReportListings.pages(page,val('listings'),subject(),priceStats());if(listings.length)chapters.splice(2,0,['03','周邊在售物件','手動刊登資料，開價不是成交價',listings]);
    var start=3;chapters.forEach(function(c){c[4]=start;start+=(c[0]==='03'?0:1)+c[3].length;});
    var card=window.AgentCard.read();if(!window.AgentCard.complete(card))card=null;
    var pages=[page('','','<div class="cover"><i></i><b>'+esc(val('title') || '案名未填')+'</b>'+(val('address')?'<p class="cover-address">'+esc(val('address'))+'</p>':'')+'</div>'+(card?'<div class="agent-cover"><i></i><span>'+esc(window.AgentCard.cover(card))+'</span></div>':''),'cover-page'),page('','','<h2>簡報目錄</h2><div class="toc">'+chapters.map(function(c){return '<div><em>'+c[0]+'</em><span><b>'+c[1]+'</b><small>'+c[2]+'</small></span><strong>'+String(c[4]).padStart(2,'0')+'</strong></div>';}).join('')+'</div><p class="toc-note">依本次已填資料編排；租金章為選填，成交總表依序編號。</p>','toc-page')];
    chapters.forEach(function(c){if(c[0]!=='03')pages.push(divider(c[0],c[1],c[2]));pages=pages.concat(c[3]);});
    if(card)pages.push(page('','','<h2>聯絡我</h2><div class="agent-contact"><div class="agent-identity">'+(card.photo?'<img class="agent-portrait" src="'+card.photo+'" alt="名片照片">':'')+'<div class="agent-details"><h3>'+esc(card.name)+'</h3>'+(card.title?'<p>'+esc(card.title)+'</p>':'')+'<p class="agent-company">'+esc(card.company)+'</p>'+(card.shop?'<p>'+esc(card.shop)+'</p>':'')+'<p class="agent-mobile">'+esc(card.mobile)+'</p>'+(card.license?'<p>營業員證號：'+esc(card.license)+'</p>':'')+(card.line?'<p>LINE ID：'+esc(card.line)+'</p>':'')+'</div></div>'+(card.qr?'<div class="agent-qr"><img src="'+card.qr+'" alt="LINE QR"><p>LINE</p></div>':'')+'</div>','agent-contact-page'));
    pages[pages.length-1].html+='<div class="agent-brand">以實價行情簿製作</div>';
    var date=new Date().toLocaleDateString('sv-SE').replace(/-/g,'/');
    var sources=Array.from(new Set(cases.map(function(c){return c.source.built;}).filter(Boolean)));
    if (built && sources.indexOf(built)<0) sources.push(built);
    var source='資料來源：內政部實價登錄・政府資料開放授權條款第 1 版'+(sources.length ? '｜資料產製 '+sources.join('、') : '');
    deck.innerHTML=pages.map(function(p,n){return '<div class="frame"><section class="page '+p.kind+'">'+p.html+'<div class="foot"><div><span>'+date+'｜'+(p.source ? esc(p.source) : p.kind==='cover-page' || p.kind==='toc-page' || p.kind==='chapter-page' || p.kind==='life-page' || p.kind==='geo-sources-page' ? '政府開放資料依頁面標示'  : source)+'</span>'+(p.kind==='advice-page' ? '<small>同用途、同型態；一樓、頂樓、地下分開。放寬條件見本頁說明；缺欄位不計入。</small>' : '')+'</div><b>'+String(n+1).padStart(2,'0')+'</b></div></section></div>';}).join('');
    compactTables();
    // Long user titles and wide price ranges must stay inside their fixed print slots.
    deck.querySelectorAll('.page h2,.range-value b,.agent-cover span').forEach(function(el){
      var size=parseFloat(getComputedStyle(el).fontSize);
      while(el.scrollWidth>el.clientWidth+1 && size>(el.closest('.agent-cover')?10:24)){size--;el.style.fontSize=size+'px';}
    });
    deck.querySelectorAll('.agent-details').forEach(function(el){var size=23;while(el.scrollHeight>540&&size>16){size--;el.style.setProperty('--card-size',size+'px');}});
    window.ReportMap.hydrate(deck);
    scale();
  }
  // Omit optional empty columns; keep identities, error notices and coverage explanations.
  function compactTables() {
    deck.querySelectorAll('.table-page table,.listing-table,.rent-table-page table').forEach(function(table){
      var rows=Array.from(table.tBodies[0].rows),heads=Array.from(table.tHead.rows[0].cells);
      rows.forEach(r=>Array.from(r.cells).forEach(c=>{
        if(/^(未查得|樓層未查得|日期未查得)$/.test(c.textContent.trim()))c.textContent='';
      }));
      for(var i=heads.length-1;i>=0;i--){if(rows.every(r=>!r.cells[i].textContent.trim())){
        heads[i].remove();rows.forEach(r=>r.cells[i].remove());var cols=table.querySelectorAll('col');if(cols[i])cols[i].remove();
      }}
    });
  }
  function scale() { var k=document.getElementById('preview-size').value==='read'?1:Math.min(1,(document.documentElement.clientWidth-16)/WIDTH);deck.querySelectorAll('.frame').forEach(function(f){f.style.width=WIDTH*k+'px';f.style.height=HEIGHT*k+'px';f.firstChild.style.transform='scale('+k+')';}); }
  document.getElementById('preview-size').addEventListener('change',scale);
  function loadTable() {
    var version=++tableVersion, road=roadOf(val('road'));
    table=[];district='';built='';tableType='';status.textContent='';
    tableMessage=cases.length&&!road?'未查得可辨識路街名，無法建立同路街成交總表。':'請先納入中古成交並填寫總表路街名。';
    if (!cases.length || !road) { draw(); return; }
    var main=primaryCase() || cases[0], code=main.q.districtCode;
    if (!/^d_[0-9a-f]{16}$/.test(code || '')) { tableMessage='成交缺少行政區快照，無法建立總表；請回原門牌重新納入。';status.textContent=tableMessage;draw();return; }
    tableMessage='總表資料載入中…';status.textContent=tableMessage;draw();
    Promise.all(['data/r/'+code+'.json','data/r/index.json'].map(window.ReportSearch.get)).then(function(res){
      if(version!==tableVersion)return;
      var selected=res[0].find(function(b){return b.id===main.q.buildingId;});
      tableType=val('type');
      if (!tableType) {tableMessage='未查得建物型態，無法建立同型態總表。';status.textContent=tableMessage;draw();return;}
      built=res[1].meta.built;
      res[0].forEach(function(b){if(roadOf(b.a)===road)b.r.forEach(function(r){if(sameUse(window.OneAddress.transaction({r:r,b:b}))&&buildingType(r[11] || b.ty)===tableType)table.push({a:b.a,r:r,county:main.q.county,district:main.q.district});});});
      table.forEach(x=>{x.r=x.r.slice();x.r[3]=window.OneAddress.price(window.OneAddress.transaction(x));});table.sort(function(a,b){return b.r[0]-a.r[0];});
      district=(main.q.county || '')+(main.q.district || '');
      tableMessage='總表查無這個路街的同型態成交，請檢查路街名。';status.textContent=table.length ? '' : tableMessage;draw();
    }).catch(function(){if(version===tableVersion){tableMessage='總表資料載入失敗，請按「重載成交資料」再試。';status.textContent=tableMessage;draw();}});
  }
  function save() { var o={};new FormData(form).forEach(function(v,k){if(k!=='confirm' && typeof v==='string')o[k]=v;});try{localStorage.setItem('ps_report_subject_v1',JSON.stringify(o));}catch(e){status.textContent='瀏覽器無法儲存本案，重新整理後需重新填寫。';} }
  function refreshControls() {
    var previous=val('primary'), available=qualified();
    form.elements.primary.innerHTML='<option value="">尚未指定</option>'+available.map(function(c){return '<option value="'+esc(c.key)+'">'+esc(address(c)+' '+(c.t.floor || '')+'｜'+(c.t.date || '')+'｜'+num(c.t.unitPriceManPerPing)+' 萬／坪')+'</option>';}).join('');
    form.elements.primary.value=previous;
    ['low','high','confirm'].forEach(function(n){form.elements[n].disabled=available.length<3;});
    if(available.length<3){form.elements.confirm.checked=false;form.elements.low.value='';form.elements.high.value='';}
    form.elements.high.setCustomValidity(val('low') && val('high') && Number(val('high'))<Number(val('low')) ? '上限不得低於下限。' : '');
    var stats=priceStats(), flagged=cases.filter(c=>c.t.specialFlags).length, unusual=cases.filter(c=>outlier(c,stats)).length;
    document.getElementById('price-reference').innerHTML=stats.count?['最低','中位','最高'].map(function(label,i){return '<div><span>'+label+'</span><strong>'+num([stats.low,stats.mid,stats.high][i],1)+'</strong><small>萬／坪</small></div>';}).join(''):'';
    document.getElementById('sample-warning').textContent=comparisonNotice()+' '+Array.from(new Set(candidates().flatMap(c=>window.OneAddress.warnings(c.t,subject())))).join('；')+' '+(unusual?'離群 '+unusual+' 筆；':'')+(flagged?'特殊標籤 '+flagged+' 筆，請核對。':'');
    document.getElementById('range-warning').textContent=wideRange()?'上下限差逾 20%，請核對。':'';
    document.getElementById('eligibility').textContent=available.length<3?'樣本 '+available.length+' 筆，不足 3 筆。':'可用樣本 '+available.length+' 筆';
  }
  function refreshCases(live) {
    cases=readCases(live);
    document.getElementById('picked').innerHTML=(skippedPre ? '<p>預售 '+skippedPre+' 筆未納入；僅支援中古屋。</p>' : '')+(skippedOther ? '<p>'+skippedOther+' 筆資料不完整，未納入。</p>' : '');
    if(!val('road') && cases.length)form.elements.road.value=roadOf(address(cases[0]));
    form.elements.confirm.checked=false;refreshControls();loadTable();
  }
  function photoControls(){
    var box=document.getElementById('photo-details');
    box.innerHTML=photos.map(function(u,i){return '<div class="photo-control" draggable="true" data-photo="'+i+'"><img src="'+u+'" draggable="false" alt="照片 '+(i+1)+' 預覽"><label>照片 '+(i+1)+' 說明<input data-caption="'+i+'" maxlength="80" value="'+esc(photoCaptions[i]||'')+'"></label><div class="photo-actions"><button data-photo-move="'+i+'" data-to="'+(i-1)+'" type="button"'+(i===0?' disabled':'')+'>往前</button><button data-photo-move="'+i+'" data-to="'+(i+1)+'" type="button"'+(i===photos.length-1?' disabled':'')+'>往後</button><button data-photo-move="'+i+'" data-to="0" type="button">設封面</button><button data-remove-photo="'+i+'" type="button">移除照片 '+(i+1)+'</button></div></div>';}).join('');
    box.oninput=function(e){if(e.target.dataset.caption!==undefined){photoCaptions[Number(e.target.dataset.caption)]=e.target.value;draw();}};
    function move(from,to){if(to<0||to>=photos.length||from===to)return;photos.splice(to,0,photos.splice(from,1)[0]);photoCaptions.splice(to,0,photoCaptions.splice(from,1)[0]);photoControls();draw();}
    box.onclick=function(e){if(e.target.dataset.removePhoto!==undefined){var i=Number(e.target.dataset.removePhoto);URL.revokeObjectURL(photos[i]);photos.splice(i,1);photoCaptions.splice(i,1);photoControls();draw();}else if(e.target.dataset.photoMove!==undefined)move(Number(e.target.dataset.photoMove),Number(e.target.dataset.to));};
    var dragged=null;
    box.ondragstart=function(e){var card=e.target.closest('[data-photo]');if(!card)return;dragged=Number(card.dataset.photo);e.dataTransfer.setData('text/plain',String(dragged));e.dataTransfer.effectAllowed='move';};
    box.ondragover=function(e){if(dragged!==null)e.preventDefault();};
    box.ondrop=function(e){e.preventDefault();var card=e.target.closest('[data-photo]');if(card&&dragged!==null)move(dragged,Number(card.dataset.photo));dragged=null;};
    box.ondragend=function(){dragged=null;};
  }
  function init() {
    var saved={};try{saved=JSON.parse(localStorage.getItem('ps_report_subject_v1') || '{}') || {};}catch(e){}
    Object.keys(saved).forEach(function(k){var el=form.elements[k];if(el && el.type!=='checkbox' && el.type!=='file' && k!=='primary'){var value=k==='type'?window.OneAddress.type(saved[k]):String(saved[k]);if(k==='type'&&value&&!Array.from(el.options).some(o=>o.value===value))el.add(new Option(value,value));el.value=value;}});
    form.elements.rentEnabled.checked=saved.rentEnabled==='on';
    window.ReportMap.init(draw);
    window.ReportRent.init(form,draw);
    window.ReportListings.init(form,function(){save();draw();});
    refreshCases();
    window.ReportSearch.init(form.elements.address,function(){refreshCases(window.TransactionFilter.getCases());});
    if(saved.primary){form.elements.primary.value=String(saved.primary);loadTable();}
    window.ReportEditor={subject:subject,comparison:currentComparison,setComparison:function(result){comparisonResult=result;comparisonSubject=JSON.stringify(subject());},candidates:candidates,refresh:function(){refreshCases(window.TransactionFilter.getCases());save();},draw:draw,save:save,offer:function(){var available=candidates(),prices=available.map(c=>Number(c.t.unitPriceManPerPing)).sort((a,b)=>a-b);if(prices.length<3){form.elements.low.value='';form.elements.high.value='';refreshControls();return false;}form.elements.low.value=prices[0].toFixed(1);form.elements.high.value=prices[prices.length-1].toFixed(1);var changedPrimary=form.elements.primary.value!==available[0].key;form.elements.primary.value=available[0].key;form.elements.confirm.checked=false;refreshControls();save();if(changedPrimary)loadTable();else draw();return true;},ready:async function(){var start=Date.now();while(tableMessage==='總表資料載入中…'||window.ReportRent.status()==='loading'||window.ReportMap.isLoading()){if(Date.now()-start>15000)break;await new Promise(r=>setTimeout(r,50));}},count:function(){return cases.length;}};
    form.addEventListener('input',function(e){
      if(e.target.id==='photos' || e.target.closest('#photo-details') || e.target.closest('#lookup') || e.target.closest('#geo-editor'))return;
      if(e.target.name!=='confirm')form.elements.confirm.checked=false;
      refreshControls();save();
      window.ReportRent.update();
      if(['road','primary','purpose','type','area','parkArea','floor','floors','age'].includes(e.target.name))loadTable();else draw();
    });
    form.addEventListener('submit',function(e){e.preventDefault();});
    document.getElementById('photos').addEventListener('change',async function(e){
      photoLoading=true;var version=++photoVersion,next=[],rejected=0,files=Array.from(e.target.files);document.getElementById('photos-status').textContent='正在本機處理照片…';
      for(var f of files.slice(0,20)){
        if(!/^image\//.test(f.type) || f.size>20*1024*1024){rejected++;continue;}
        var url=URL.createObjectURL(f);
        try{var img=new Image();img.src=url;await img.decode();var ratio=Math.min(1,1920/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);var blob=await new Promise(r=>canvas.toBlob(r,'image/png'));if(!blob)throw Error('image');next.push(URL.createObjectURL(blob));}catch(err){rejected++;}finally{URL.revokeObjectURL(url);}
      }
      if(version!==photoVersion){next.forEach(URL.revokeObjectURL);return;}
      photoLoading=false;photos.forEach(URL.revokeObjectURL);photos=next;photoCaptions=next.map(()=> '');document.getElementById('photos-status').textContent='已加入 '+photos.length+' 張；'+(rejected+Math.max(0,files.length-20))+' 張無法使用或超過限制。';photoControls();draw();
    });
    document.getElementById('reload').onclick=function(){window.TransactionFilter.reloadCases();window.ReportSearch.clearCache();refreshCases();};
    async function output(kind){
      if(exporting || !(window.ReportFlow?window.ReportFlow.validate():form.reportValidity()))return;
      exporting=true;form.inert=true;document.getElementById('print').disabled=true;document.getElementById('pptx').disabled=true;document.getElementById('reload').disabled=true;
      try{
        await window.AgentCard.beforeDownload();draw();
        status.textContent='正在準備完整報告，等待資料與照片…';
        var start=Date.now();
        while(photoLoading || tableMessage==='總表資料載入中…' || window.ReportRent.status()==='loading' || window.ReportMap.isLoading()){
          if(Date.now()-start>15000)throw Error('資料或照片尚未完成載入，請重載後再試。');
          await new Promise(r=>setTimeout(r,50));
        }
        await window.ReportMap.readyToPrint();await document.fonts.ready;
        if(!(window.ReportFlow?window.ReportFlow.validate():form.reportValidity()))return;
        await Promise.all(Array.from(deck.querySelectorAll('.agent-contact img')).map(img=>img.decode()));
        if(kind==='pdf'){status.textContent='';window.print();}
        else{status.textContent='正在本機產生可編輯 PowerPoint…';var pptx=await window.ReportPptx.build(deck);await pptx.writeFile({fileName:'行情分析書.pptx',compression:true});status.textContent='PowerPoint 已產生，請查看瀏覽器下載。';}
      }catch(e){status.textContent='輸出未完成：'+e.message;}finally{exporting=false;form.inert=false;document.getElementById('print').disabled=false;document.getElementById('pptx').disabled=false;document.getElementById('reload').disabled=false;}
    }
    document.getElementById('print').onclick=function(){return output('pdf');};
    document.getElementById('pptx').onclick=function(){return output('pptx');};
    window.addEventListener('storage',function(e){if(e.key==='ps_case_notes_v1' || e.key===null){window.TransactionFilter.reloadCases();refreshCases();}});
    window.addEventListener('resize',scale);
    window.addEventListener('agentcardchange',draw);
    window.addEventListener('storage',function(e){if(e.key===window.AgentCard.key||e.key===null)draw();});
  }
  init();
})();
