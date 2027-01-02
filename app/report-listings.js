// Local-only listing intake. URLs are data: this module never requests them.
(function(root){
  'use strict';
  var MAX=60, LIMIT=100000;
  var labels={address:['路段/社區','地址/社區','公開路段/物件','地址','路段','門牌'],community:['社區名稱','社區'],type:['建物型態','建物類型','房屋類型','型態','類型'],purpose:['主要用途','用途'],floor:['所在樓層','所在/總樓層','樓層'],floors:['總樓層'],area:['建物登記坪數','建物登記','建物坪數','登記建坪','建物總坪','總建坪','權狀坪數','權狀','建坪','坪數'],parkArea:['車位坪數','車位坪','車位面積'],age:['屋齡'],ask:['開價(萬)','開價（萬）','總價(萬)','總價（萬）','開價','總價','售價'],parkPrice:['車位價款','車位價格','車位價'],layout:['格局'],source:['來源','房仲'],url:['物件網址','網址','連結'],date:['最後看到日','查閱日','更新日期'],note:['說明','備註'],verification:['核實狀態'],listingId:['物件編號']};
  var numeric=['area','parkArea','age','ask','parkPrice'];
  var required=['source','url','address','type','purpose','floor','floors','area','parkArea','age','ask'];
  var aliases=Object.entries(labels).flatMap(([k,vs])=>vs.map(v=>[v,k])).sort((a,b)=>b[0].length-a[0].length);
  function plain(v){return String(v==null?'':v).normalize('NFKC').trim();}
  function key(v){return plain(v).replace(/台/g,'臺').replace(/\s/g,'');}
  function escapeRE(v){return v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
  function field(v){var s=plain(v).replace(/[：:]$/,'').replace(/\s/g,'');return aliases.find(a=>key(a[0])===key(s))?.[1]||'';}
  function url(v){try{var u=new URL(plain(v));return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:'';}catch(e){return '';}}
  function amount(v,k){
    if(v==null||plain(v)===''||/^(?:面議|不詳|未知|待確認|--?|無資料)$/.test(plain(v)))return null;
    var s=plain(v).replace(/^約/,'').replace(/\([^)]*\)|（[^）]*）/g,'').replace(/,/g,'').replace(/\s/g,''),m=s.match(/^(\d+(?:\.\d+)?)(億|萬元?|元|坪|年)?$/);
    if(!m)return null;
    if((k==='area'||k==='parkArea')&&m[2]&&!['坪'].includes(m[2]) || k==='age'&&m[2]&&m[2]!=='年' || ['ask','parkPrice'].includes(k)&&m[2]&&!/億|萬|元/.test(m[2]))return null;
    var n=Number(m[1]);if(m[2]==='億')n*=10000;if(m[2]==='元')n/=10000;
    return Number.isFinite(n)&&n>=0&&(!['area','ask'].includes(k)||n>0)?n:null;
  }
  function validDate(v){var s=plain(v).replace(/\//g,'-');return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:'';}
  function purpose(v){var s=key(v);return ({'住宅':'住家','住家用':'住家','住宅用':'住家','商業用':'商業','辦公室':'辦公','辦公用':'辦公','店舖':'店面','店鋪':'店面','工廠':'工業','工業用':'工業','廠房':'工業'})[s]||s;}
  function type(v){var s=key(v).split(/[（(]/)[0];return ({'住宅大樓':'大樓','電梯大樓':'大樓','透天厝':'透天'})[s]||s;}
  function floorKey(v){var s=key(v).replace(/[樓層Ff]$/,'');if(/^\d+$/.test(s))return String(Number(s));var digits='零一二三四五六七八九';if(/^[一二三四五六七八九]$/.test(s))return String(digits.indexOf(s));if(/^[一二三四五六七八九]?十[一二三四五六七八九]?$/.test(s)){var p=s.split('十');return String((p[0]?digits.indexOf(p[0]):1)*10+(p[1]?digits.indexOf(p[1]):0));}return s;}
  function clean(o){
    var r={};Object.keys(labels).forEach(k=>r[k]=numeric.includes(k)?amount(o[k],k):plain(o[k]).slice(0,k==='url'?1000:k==='note'?300:120));
    r.url=url(r.url);r.date=validDate(r.date);r.type=type(r.type);r.purpose=purpose(r.purpose);
    r.floor=r.floor.replace(/樓之/g,'之');
    var floors=r.floor.match(/^(.+?)\s*[/／]\s*(?:共)?\s*([\d一二三四五六七八九十]+)\s*[樓層Ff]?$/);
    if(floors){r.floor=floors[1];if(!r.floors)r.floors=floors[2];}
    r.floor=floorKey(r.floor);r.floors=floorKey(r.floors);
    if(!r.source&&r.url){var host=new URL(r.url).hostname;var known=[[/sinyi\.com\.tw$/,'信義房屋'],[/yungching\.com\.tw$/,'永慶房屋'],[/591\.com\.tw$/,'591'],[/hbhousing\.com\.tw$/,'住商不動產'],[/housefun\.com\.tw$/,'好房網'],[/u-trust\.com\.tw$/,'有巢氏']];r.source=known.find(p=>p[0].test(host))?.[1]||host;}
    r.verification=['使用者提供','開過物件頁','僅摘要'].includes(r.verification)?r.verification:'使用者提供';
    r.separate=o.separate===true;
    // `unit` is the legacy gross display value, never a comparable unit price.
    r.unit=r.area&&r.ask?r.ask/r.area:null;
    r.netUnit=r.area&&r.ask&&r.parkArea!==null&&r.parkPrice!==null&&r.parkArea<r.area&&r.parkPrice<r.ask&&((r.parkArea===0&&r.parkPrice===0)||(r.parkArea>0&&r.parkPrice>0))?(r.ask-r.parkPrice)/(r.area-r.parkArea):null;
    return r;
  }
  function csv(text,delimiter){
    var rows=[],row=[],cell='',quoted=false;
    for(var i=0;i<text.length;i++){var c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(!quoted&&(c===delimiter||c==='\n')){row.push(cell.trim());cell='';if(c==='\n'){rows.push(row);row=[];}}else if(c!=='')cell+=c;}
    if(cell||row.length){row.push(cell.trim());rows.push(row);}return {rows:rows,unclosed:quoted};
  }
  function parse(text){
    var raw=plain(text),rows=[],errors=[],unparsed=[];
    if(!raw)return {rows:rows,errors:errors,unparsed:unparsed};
    if(raw.length>LIMIT)return {rows:[],errors:['貼上內容超過 100,000 字，請分批。'],unparsed:[]};
    var first=raw.split('\n')[0],delim=first.includes('\t')?'\t':first.includes('|')?'|':first.includes(',')?',':null;
    var table=delim?csv(raw,delim):null,header=table?table.rows[0].map(field):[],mapped=header.filter(Boolean).length>=2;
    var legacy=table&&!mapped&&delim!==','&&!/[：:]/.test(first.replace(/https?:\/\/\S+/g,''));
    if(mapped||legacy){
      if(table.unclosed)errors.push('CSV 引號未閉合，請核對。');
      table.rows.slice(mapped?1:0).forEach(function(cells,i){
        if(cells.every(c=>!c))return;
        if(cells.filter(Boolean).length&&cells.filter(Boolean).every(c=>/^:?-+:?$/.test(c)))return;
        var o={};if(legacy){if(cells.length<2||cells.length>8){errors.push('第 '+(i+1)+' 行欄數不符。');return;}['address','floor','area','ask','layout','source','date','note'].forEach((k,j)=>o[k]=cells[j]||'');}
        else {header.forEach((k,j)=>{if(k)o[k]=cells[j]||'';});if(cells.length!==header.length)errors.push('第 '+(i+2)+' 行欄數不符，請核對。');}
        numeric.forEach(k=>{if(o[k]&&amount(o[k],k)===null&&!/面議|不詳|未知|待確認|--/.test(o[k]))errors.push('第 '+(i+1)+' 筆 '+labels[k][0]+' 請填正數（車位／屋齡可為 0），已留空。');});
        if(o.date&&!validDate(o.date))errors.push('第 '+(i+1)+' 筆查閱日無效，已留空。');
        rows.push(clean(o));
      });
    }else{
      var current={},conflicts=new Set(),pending='',lastURL=false;
      function put(k,v){v=plain(v).replace(/^[：:]\s*/,'');if(!v)return;if(k==='address'&&current[k]&&(v.includes(current[k])||current[k].includes(v))){if(v.length>current[k].length)current[k]=v;return;}if(current[k]&&key(current[k])!==key(v)){conflicts.add(k);return;}current[k]=v;}
      function flush(){if(Object.keys(current).some(k=>!['source','note'].includes(k))){conflicts.forEach(k=>{current[k]='';errors.push(labels[k][0]+' 出現不同值，已留空。');});rows.push(clean(current));}current={};conflicts=new Set();pending='';lastURL=false;}
      var labelPattern=aliases.map(a=>escapeRE(plain(a[0]))).join('|');
      var rx=new RegExp('(^|[\\s|｜;；•●,，])('+labelPattern+')(?:\\s*[:：]\\s*|\\s+)(.*?)(?=(?:[\\s|｜;；•●,，](?:'+labelPattern+')(?:\\s*[:：]\\s*|\\s+))|$)','g');
      function loose(line){
        var found=false,m;
        m=line.match(/(?:^|\s)(?:台灣)?(?:[\u3400-\u9fff\d]{1,24})(?:路|街|大道)(?:\d+(?:號|巷|弄|段|之\d+)?)*/);
        if(m){put('address',m[0].trim());found=true;}
        m=line.match(/電梯大樓|住宅大樓|透天厝?|華廈|公寓|一樓店面|店面|辦公商業大樓|辦公大樓/);
        if(m){var t=m[0];if(t==='一樓店面'){put('type','店面');put('floor','1');put('purpose','商業');}else put('type',t);found=true;}
        m=line.match(/(?:B\d+|地下\s*\d+|\d+)\s*樓?(?:\s*之\s*\d+)?\s*[/／]\s*\d+\s*樓?/i);
        if(m){put('floor',m[0]);found=true;}else {m=line.match(/(?:B\d+|地下\s*\d+|\d+)\s*樓\s*之\s*\d+/i);if(m){put('floor',m[0]);found=true;}}
        var areas=/主建物/.test(line)?[]:[...line.matchAll(/(?:建物坪數|建物登記|總建坪|建坪|權狀坪數)?\s*([\d,.]+)\s*坪/g)];
        areas.forEach(function(a){var before=line.slice(Math.max(0,a.index-8),a.index);if(/車位\s*$/.test(before))put('parkArea',a[1]+'坪');else if(!current.area)put('area',a[1]+'坪');found=true;});
        m=line.match(/(?:屋齡\s*)?約?\s*([\d,.]+)\s*年/);if(m){put('age',m[1]+'年');found=true;}
        var prices=[...line.matchAll(/([\d,]+(?:\.\d+)?)\s*(億|萬(?:元)?|元)(?:\s*[（(][^）)]*[）)])?/g)];
        if(prices.length){put('ask',prices[0][1]+prices[0][2]);found=true;if(prices.length>1){errors.push('同一物件有多個價格（'+prices.map(p=>p[0].trim()).join('、')+'），已採較低價格；原價請確認。');}}
        m=line.match(/住家用?|住宅用?|工業用?|商業用?|辦公室|店面|廠房/);if(m){put('purpose',m[0]);found=true;}
        return found;
      }
      raw.split('\n').forEach(function(original){
        var line=original.trim();if(!line){return;}
        if(line.startsWith('首頁'))flush();
        if(/^(?:[-=]{3,}|\d+[.)、]|[①②③④⑤⑥⑦⑧⑨⑩])/.test(line)){flush();line=line.replace(/^(?:[-=]{3,}|\d+[.)、]|[①②③④⑤⑥⑦⑧⑨⑩])\s*/,'');}
        if(!line)return;
        var site=line.match(/^(信義房屋|永慶房屋|永慶不動產|住商不動產|有巢氏|好房網|591|台灣房屋|中信房屋|東森房屋|21世紀)(?:\s.*)?$/);
        if(site){if(current.address||current.area||current.ask||current.url)flush();put('source',site[1]);return;}
        if(current.address&&!line.includes(current.address)&&/(?:^|\s)(?:台灣)?[\u3400-\u9fff\d]{1,24}(?:路|街|大道)/.test(line))flush();
        var only=field(line);if(only){if(only==='address'&&current.address)flush();pending=only;return;}
        if(pending){put(pending,line);pending='';return;}
        var hits=[...line.matchAll(rx)];
        if(hits.length){
          if(lastURL || hits.some(m=>field(m[2])==='address'&&current.address&&!line.includes(current.address))||hits.some(m=>field(m[2])==='source'&&current.source&&(current.area||current.ask)))flush();
          hits.forEach(m=>put(field(m[2]),m[3]));return;
        }
        if(loose(line))return;
        var u=line.match(/https?:\/\/[^\s<>"「」]+/);if(u){if(current.url&&current.url!==u[0])flush();put('url',u[0].replace(/[，。；)]$/,''));lastURL=true;return;}
        if(/^(?:\d[\d,.]*\s*(?:億|萬元?|元))$/.test(line)){put('ask',line);return;}
        if(/^[\d.]+\s*坪$/.test(line)){put('area',line);return;}
        if(/^[\d.]+\s*年$/.test(line)){put('age',line);return;}
        if(/^[\d一二三四五六七八九十]+\s*\/\s*\d+\s*[樓層Ff]?$/.test(line)){put('floor',line);return;}
        if(/^(公寓|華廈|住宅大樓|電梯大樓|大樓|透天厝?|辦公商業大樓)$/.test(line)){put('type',line);return;}
        if(/^(住家用?|住宅|辦公室?|店面|廠房|工業)$/.test(line)){put('purpose',line);return;}
        if(!current.address&&/^[\u3400-\u9fff\d巷弄段之-]+(?:路|街|大道)[\u3400-\u9fff\d巷弄段之-]*(?:號)?$/.test(line)){put('address',line);return;}
        unparsed.push(line);
      });flush();
    }
    if(rows.length>MAX)errors.push('最多 60 筆；超出的內容仍在貼上欄，請分批。');
    if(!rows.length&&raw)errors.push('未辨識出物件；可按「新增一筆」補欄位。');
    return {rows:rows.slice(0,MAX),errors:errors,unparsed:unparsed};
  }
  function classify(r,subject,today){
    function use(v,f){v=purpose(v);if(/住辦|住商|兼|、|\//.test(v))return '';if(['辦公','商業','辦公商業'].includes(v))return f==='1'?'一樓店面':'辦公商業';if(v==='店面')return f==='1'?'一樓店面':'';return v;}
    var listedUse=use(r.purpose,r.floor),subjectUse=use(subject.purpose,subject.floor);
    if(subjectUse&&listedUse&&listedUse!==subjectUse)return '不同用途';
    if(subject.type&&r.type&&type(r.type)!==type(subject.type))return '不同型態';
    if(!r.date)return '待核';
    var days=(Date.parse(today||new Date().toLocaleDateString('sv-SE'))-Date.parse(r.date))/86400000;
    if(days>30)return '上次看到';
    if(days<0||!r.area||!r.ask||!r.type||!listedUse||!subjectUse||!subject.type||(!r.address&&!r.community)||r.verification==='僅摘要')return '待核';
    return '同類';
  }
  function compatible(a,b){return ['purpose','type','floor','floors','community','listingId'].every(k=>!a[k]||!b[k]||(k==='listingId'&&a.source!==b.source)||key(a[k])===key(b[k]));}
  function similar(a,b){return !!(a.address||a.community)&&key(a.address||a.community)===key(b.address||b.community)&&a.floor&&b.floor&&a.floor===b.floor&&a.floors&&a.floors===b.floors&&a.area!==null&&b.area!==null&&Math.abs(a.area-b.area)<=.5&&a.age!==null&&b.age!==null&&Math.abs(a.age-b.age)<=1;}
  function same(a,b){return !a.separate&&!b.separate&&compatible(a,b)&&((a.url&&a.url===b.url&&key(a.address)===key(b.address))||(a.source&&b.source&&a.source!==b.source&&/\d+(?:之\d+)?號/.test(a.address)&&similar(a,b)&&a.purpose&&b.purpose&&a.type&&b.type));}
  function group(rows){
    var groups=[];rows.forEach(function(r,i){var g=groups.find(g=>g.offers.every(o=>same(o,r)));if(g){g.offers.push(r);g.indices.push(i);}else groups.push({offers:[r],indices:[i],possible:false});});
    groups.forEach((g,i)=>g.possible=groups.some((h,j)=>j!==i&&g.offers.some(a=>h.offers.some(b=>compatible(a,b)&&similar(a,b)))));return groups;
  }
  function gap(r,stats){
    if(r.netUnit==null||!stats||stats.count<3||!(stats.low>0)||!(stats.high>=stats.low))return '';
    var lo=(r.netUnit/stats.high-1)*100,hi=(r.netUnit/stats.low-1)*100;
    if(lo>0)return '高於 '+num(lo)+'%～'+num(hi)+'%';
    if(hi<0)return '低於 '+num(-hi)+'%～'+num(-lo)+'%';
    return '區間內';
  }
  function encode(rows){return JSON.stringify({listingCollectionVersion:1,rows:rows.map(clean)},null,2);}
  function decode(text){
    if(String(text).length>500000)throw Error('備份過大');var o=JSON.parse(text);
    if(!o||o.listingCollectionVersion!==1||!Array.isArray(o.rows)||o.rows.length>MAX)throw Error('不是在售備份');
    return o.rows.map(function(r){if(!r||typeof r!=='object'||Array.isArray(r))throw Error('物件格式錯誤');Object.keys(labels).forEach(k=>{if(r[k]!=null&&(typeof r[k]!=='string'&&typeof r[k]!=='number'||String(r[k]).length>(k==='url'?1000:k==='note'?300:120)))throw Error('欄位格式錯誤');if(numeric.includes(k)&&r[k]!=null&&r[k]!==''&&amount(r[k],k)===null)throw Error('數字錯誤');});if(r.url&&!url(r.url)||r.date&&!validDate(r.date))throw Error('網址或日期錯誤');return clean(r);});
  }
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  function num(v){return v==null?'':Number(v).toLocaleString('en-US',{maximumFractionDigits:1});}
  var api={parse:parse,clean:clean,group:group,classify:classify,gap:gap,encode:encode,decode:decode};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  var form,input,state,editor,status,callback,lastText=null,rows=[],problems=[],uiKey='';
  function sync(text){
    if(text===lastText)return;
    var p=parse(text);rows=p.rows;problems=p.errors;lastText=text;
    try{var saved=JSON.parse(state.value||'null');if(saved&&saved.text===text)rows=decode(JSON.stringify(saved.data));}catch(e){problems.push('本機在售資料損壞，已改讀貼上原文。');}
    persist();uiKey='';
  }
  function persist(){state.value=JSON.stringify({text:lastText,data:JSON.parse(encode(rows))});}
  function refresh(){persist();uiKey='';callback();}
  function renderEditor(subject){
    var signature=JSON.stringify([rows,subject.purpose,subject.type]);if(signature===uiKey)return;uiKey=signature;
    var groups=group(rows),counts={};rows.forEach(r=>{var c=classify(r,subject);counts[c]=(counts[c]||0)+1;});
    var missing=required.filter(k=>rows.some(r=>r[k]==null||r[k]===''));
    status.textContent=(rows.length?rows.length+' 筆／'+groups.length+' 戶・'+Object.entries(counts).map(([k,v])=>k+' '+v).join('、')+(missing.length?'・缺 '+missing.map(k=>labels[k][0]).join('、'):''):'')+(problems.length?'・'+problems.join(' '):'');
    document.getElementById('listings-errors').textContent=problems.join(' ');
    var opened=new Set(Array.from(editor.querySelectorAll('details[open] [data-listing]')).map(e=>Number(e.dataset.listing)));
    editor.innerHTML=groups.map(function(g){var first=g.offers[0];return '<details class="listing-edit"'+(g.indices.some(i=>opened.has(i))?' open':'')+'><summary>'+esc(first.address||first.community||'未命名物件')+' · '+g.offers.length+' 家 · '+esc(classify(first,subject))+(g.possible?' · 可能重複':'')+'</summary>'+(g.offers.length>1?'<button type="button" data-split="'+g.indices.join(',')+'">拆開這戶</button>':'')+g.offers.map(function(r,j){var i=g.indices[j];return '<div class="listing-fields" data-listing="'+i+'">'+Object.keys(labels).filter(k=>k!=='verification').map(k=>'<label>'+esc(({address:'路段／門牌',type:'型態',area:'總建坪',ask:'開價（萬）',parkPrice:'車位價（萬）',date:'查閱日',url:'網址'})[k]||labels[k][0])+'<input data-field="'+k+'" value="'+esc(r[k])+'" '+(numeric.includes(k)?'inputmode="decimal"':'')+' maxlength="'+(k==='url'?1000:k==='note'?300:120)+'"></label>').join('')+'<label>核實狀態<select data-field="verification">'+['使用者提供','開過物件頁','僅摘要'].map(v=>'<option'+(v===r.verification?' selected':'')+'>'+v+'</option>').join('')+'</select></label><label class="check"><input type="checkbox" data-field="separate"'+(r.separate?' checked':'')+'>獨立一戶</label><button type="button" data-remove="'+i+'">移除這筆</button></div>';}).join('')+'</details>';}).join('');
  }
  api.init=function(f,changed){
    form=f;input=form.elements.listings;state=form.elements.listingsData;editor=document.getElementById('listings-editor');status=document.getElementById('listings-status');callback=changed;
    editor.addEventListener('input',e=>e.stopPropagation());
    editor.addEventListener('change',function(e){var k=e.target.dataset.field,card=e.target.closest('[data-listing]');if(!k||!card)return;var i=Number(card.dataset.listing),v=e.target.type==='checkbox'?e.target.checked:e.target.value;var next=clean({...rows[i],[k]:v});if(numeric.includes(k)&&v!==''&&next[k]===null||k==='url'&&v&&!next.url||k==='date'&&v&&!next.date){document.getElementById('listings-errors').textContent='欄位無效，請修正或留空。';e.target.setCustomValidity('請修正或留空');e.target.reportValidity();return;}e.target.setCustomValidity('');rows[i]=next;problems=[];refresh();});
    editor.addEventListener('click',function(e){if(e.target.dataset.split){e.target.dataset.split.split(',').forEach(i=>rows[Number(i)].separate=true);refresh();}if(e.target.dataset.remove!==undefined){rows.splice(Number(e.target.dataset.remove),1);refresh();}});
    document.getElementById('listings-add').onclick=function(){if(rows.length>=MAX){document.getElementById('listings-errors').textContent='最多 60 筆。';return;}rows.push(clean({}));refresh();editor.lastElementChild.open=true;editor.lastElementChild.querySelector('input').focus();};
    document.getElementById('listings-export').onclick=function(){var u=URL.createObjectURL(new Blob([encode(rows)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='附近在售.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
    document.getElementById('listings-import').onchange=async function(e){var f=e.target.files[0];if(!f)return;try{if(f.size>500000)throw Error('備份過大');var imported=decode(await f.text());rows=imported;lastText='';input.value='';problems=[];refresh();}catch(err){document.getElementById('listings-errors').textContent='匯入失敗：'+err.message+'；原資料保留。';}finally{e.target.value='';}};
  };
  api.pages=function(page,text,subject,stats){
    subject=subject||{};sync(text);input.setCustomValidity(problems.join(' '));renderEditor(subject);if(!rows.length)return [];
    var groups=group(rows),counts={},usable=[];groups.forEach(g=>{var matches=g.offers.filter(r=>classify(r,subject)==='同類');var c=matches.length?'同類':classify(g.offers[0],subject);counts[c]=(counts[c]||0)+1;if(matches.length)usable.push({...g,offers:matches});});
    var shown=usable.slice(0,6),omitted=usable.length-shown.length;
    var body='<h2>附近在售</h2><p class="sub">使用者提供・開價不是成交價・位置僅依文字，請核對是否鄰近。</p>';
    body+='<p class="listing-summary">'+Object.entries(counts).map(([k,n])=>esc(k)+' '+n+' 戶').join('　')+'</p>';
    if(shown.length){body+='<table class="listing-table"><thead><tr><th>路段／社區</th><th>條件</th><th>各家開價（萬）</th><th>扣車位單價／差距</th></tr></thead><tbody>'+shown.map(g=>{var r=g.offers[0];return '<tr><td>'+esc((r.address||r.community).slice(0,38))+(g.possible?'<small>可能重複，待核</small>':'')+'</td><td>'+esc([r.type,r.floor?(r.floor+'/'+(r.floors||'?')+' 樓'):'',num(r.area)+' 坪',r.age!==null?num(r.age)+' 年':''].filter(Boolean).join('・'))+'</td><td>'+g.offers.slice(0,2).map(o=>'<div>'+esc((o.source||'使用者').slice(0,16))+' '+num(o.ask)+(o.url?' <a href="'+esc(o.url)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">來源</a>':'')+'<small>'+esc(o.date)+'</small></div>').join('')+(g.offers.length>2?'<small>另 '+(g.offers.length-2)+' 家，見本機清單</small>':'')+'</td><td>'+g.offers.slice(0,2).map(o=>'<div>'+(o.netUnit!==null?num(o.netUnit)+' 萬／坪':'車位未拆，不比較')+'<small>'+esc(gap(o,stats))+'</small></div>').join('')+'</td></tr>';}).join('')+'</tbody></table>';}
    else body+='<table class="listing-table"><thead><tr><th>待核／其他分類</th></tr></thead><tbody>'+groups.slice(0,6).map(g=>'<tr><td>'+esc((g.offers[0].address||g.offers[0].community||'未命名物件').slice(0,60))+' · '+esc(classify(g.offers[0],subject))+' · '+(g.offers[0].netUnit===null?'車位未拆，不比較':'未列入同類比較')+'</td></tr>').join('')+'</tbody></table>';
    body+='<p class="table-key">'+(stats&&stats.count>=3?'同類成交 '+num(stats.low)+'～'+num(stats.high)+' 萬／坪；差距以此區間兩端計算。':'合格成交不足 3 筆，不比較價差。')+' 開價單價＝（總價－車位價）÷（總建坪－車位坪）。不計入成交區間。'+(omitted?'另 '+omitted+' 戶未列於本頁。':'')+' 完整欄位、來源與其他分類保留本機，可匯出。</p>';
    var result=page('03 周邊在售物件','使用者提供',body,'listing-page');result.source='使用者提供的刊登資料；本工具未查證在售狀態';return [result];
  };
  root.ReportListings=api;
})(typeof window!=='undefined'?window:globalThis);
