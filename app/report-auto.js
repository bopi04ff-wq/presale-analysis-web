// One explicit action composes the existing report; manual editing stays available.
(function(){
  'use strict';
  var form=document.getElementById('form'),input=form.elements.address,tf=window.TransactionFilter,state=null,running=false,revision=0,lastData=null;
  var button=document.createElement('button');button.type='button';button.id='one-address-generate';button.className='wide primary';button.textContent='一鍵產生報告';input.closest('label').after(button);
  var status=document.createElement('p');status.id='auto-status';status.className='auto-status';status.setAttribute('role','status');document.querySelector('.flow-nav').before(status);
  var source=document.createElement('p');source.id='subject-autofill';source.className='wide';document.querySelector('#subject-extra .flow-fields').prepend(source);
  if(window.PageInfo)window.PageInfo.collect(source);
  var note=document.createElement('p');note.id='auto-offer-note';note.className='wide';document.getElementById('eligibility').after(note);
  var pending=document.createElement('p');pending.id='auto-offer-pending';pending.className='wide';pending.innerHTML='<span></span> <button type="button">確認區間</button>';document.querySelector('[data-report-panel="4"] h2').after(pending);pending.hidden=true;
  var summary=document.createElement('div');summary.id='report-result-summary';summary.className='wide';summary.hidden=true;summary.innerHTML='<span>成交參考區間，非估價</span><strong></strong><p></p><small></small>';
  pending.before(summary);
  var missingBox=document.createElement('section');missingBox.id='missing-fields';missingBox.className='wide';missingBox.hidden=true;missingBox.innerHTML='<h3>補這幾欄就能出價</h3><div></div>';summary.before(missingBox);
  var edit=document.createElement('button');edit.type='button';edit.id='report-edit';edit.textContent='修改本案／成交／區間';document.querySelector('.actions').after(edit);edit.onclick=function(){window.ReportFlow.show(1,true);window.scrollTo(0,0);};
  function resultSummary(){
    summary.hidden=!state;if(!state)return;
    var rows=window.ReportEditor.candidates(),prices=rows.map(c=>window.OneAddress.price(c.t));
    summary.querySelector('strong').textContent=prices.length>=3?Math.min(...prices).toFixed(1)+'～'+Math.max(...prices).toFixed(1)+' 萬／坪':'未查得足夠樣本';
    summary.querySelector('p').textContent='同用途可比成交 '+prices.length+' 筆';
    var result=window.ReportEditor.comparison();summary.querySelector('small').textContent=[result?.relaxations.length?'已放寬：'+result.relaxations.join('；')+'。可信度較低。':'',result?.reason||(prices.length>=3?'主要依據最低至最高，請確認。':'條件未齊或不足 3 筆，不推估區間；仍可下載。')].filter(Boolean).join(' ');
  }
  var audit=document.createElement('details');audit.id='comparable-audit';audit.className='wide';document.getElementById('eligibility').after(audit);
  function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  function showAudit(result){audit.innerHTML='<summary>查看逐層篩選與放寬</summary>'+result.attempts.map(a=>'<details><summary>'+esc(a.scope)+' · 屋齡差 '+a.profile.age+' 年／坪數差 '+Math.round(a.profile.area*100)+'%／'+a.profile.months+' 個月內</summary><table><thead><tr><th>條件</th><th>篩掉</th><th>剩餘</th></tr></thead><tbody>'+a.steps.map(s=>'<tr><td>'+esc(s.label)+'</td><td>'+s.removed+'</td><td>'+s.remaining+'</td></tr>').join('')+'</tbody></table></details>').join('');}
  var labels={purpose:'用途',type:'型態',age:'屋齡',floors:'總樓層'};
  function save(){if(!state)return;state.keys=tf.reportKeys();try{localStorage.setItem('ps_one_address_v1',JSON.stringify(state));}catch(e){status.textContent+='；本機儲存失敗';}}
  function describe(){if(!state)return;source.textContent=Object.keys(labels).map(n=>labels[n]+'：'+(form.elements[n].value?form.elements[n].value+'（'+(state.facts[n]===form.elements[n].value?(state.factSources?.[n]||'依實價登錄帶入，請確認'):'自行填寫')+'）':(state.factSources?.[n]||'未查得'))).join('；');form.dataset.autoFacts=source.textContent;var help=document.getElementById('type-help');help.textContent=state.typeOptions?.length?'歷史型態記載：'+state.typeOptions.join('／')+'。請核對權狀、使照或原始登錄後在上方選一種；無法確認可留空下載參考。型態名稱不代表用途，工業用不得改選辦公用途。':'型態依權狀、使照或原始登錄確認；用途另外核對，不能由型態推定。';}
  function renderMissing(){
    if(!state){missingBox.hidden=true;return;}
    var names=['purpose','type','area','parkArea','age','floor','floors'],missing=names.filter(n=>form.elements[n].value==='');
    var type=form.elements.type;
    (state.typeOptions||[]).forEach(value=>{if(value&&!Array.from(type.options).some(o=>o.value===value))type.add(new Option(value,value));});
    if(missingBox.dataset.address!==state.address){missingBox.dataset.address=state.address;var fields=missingBox.lastElementChild;fields.replaceChildren();missing.forEach(n=>{var label=form.elements[n].closest('label').cloneNode(true),control=label.querySelector('input,select');label.dataset.missingField=n;label.querySelector('small')?.remove();control.removeAttribute('name');control.dataset.missingFieldControl=n;control.value=form.elements[n].value;control.addEventListener('input',copy);control.addEventListener('change',copy);fields.append(label);});}
    function copy(e){var n=e.currentTarget.dataset.missingFieldControl,source=form.elements[n];source.value=e.currentTarget.value;source.dispatchEvent(new Event('input',{bubbles:true}));}
    missingBox.querySelectorAll('[data-missing-field]').forEach(label=>{var n=label.dataset.missingField;label.hidden=form.elements[n].value!=='';var control=label.querySelector('[data-missing-field-control]');if(control&&control.value!==form.elements[n].value)control.value=form.elements[n].value;});
    missingBox.hidden=missing.length===0;
  }
  function offer(){if(!state)return;if(state.autoOffer)window.ReportEditor.offer();sliders();save();}
  function select(data){var stored=tf.getCases(),groups=data.groups.map(rows=>rows.filter(x=>stored[JSON.stringify(['resale'].concat(x.r[13]))]?.status!=='excluded'));var subject=window.ReportEditor.subject(),result=window.OneAddress.analyze(groups,subject,data.index.meta.excl);window.ReportEditor.setComparison(result);showAudit(result);return window.OneAddress.ready(subject)?result.rows:window.OneAddress.select(groups,subject,data.index.meta.excl);}
  pending.querySelector('button').onclick=function(){form.elements.confirm.checked=true;form.elements.confirm.dispatchEvent(new Event('input',{bubbles:true}));};
  ['low','high'].forEach(function(n){var range=document.createElement('input');range.type='range';range.min='0.1';range.max='999';range.step='0.1';range.id='offer-'+n+'-slider';range.setAttribute('aria-label',n==='low'?'每坪下限滑桿':'每坪上限滑桿');form.elements[n].after(range);range.oninput=function(){form.elements[n].value=range.value;form.elements[n].dispatchEvent(new Event('input',{bubbles:true}));};});
  function sliders(){['low','high'].forEach(n=>{var r=document.getElementById('offer-'+n+'-slider');r.disabled=form.elements[n].disabled;r.value=form.elements[n].value||'0.1';r.setAttribute('aria-valuetext',(form.elements[n].value||'未查得')+' 萬／坪');});note.textContent=state&&form.elements.low.value?(state.autoOffer?'系統帶入':'自行修改')+'，請確認；參考區間，非估價。':'';pending.hidden=!state||!form.elements.low.value||form.elements.confirm.checked||form.elements.confirm.disabled;pending.firstElementChild.textContent=form.elements.low.value+'～'+form.elements.high.value+' 萬／坪，待確認';resultSummary();}sliders();
  function setSummary(rows,data){
    status.textContent=rows.length?['同門牌','同巷弄','同路段','行政區'].map((n,i)=>{var count=rows.filter(x=>x.layer===i).length;return count?n+' '+count+' 筆':'';}).filter(Boolean).join(' · '):'未查得可用成交；仍可下載報告。';
      if(!window.OneAddress.ready(window.ReportEditor.subject())){var missing=['purpose','type','area','parkArea','age','floor','floors'].filter(n=>form.elements[n].value==='').map(n=>({purpose:'用途',type:'型態',area:'建坪',parkArea:'車位坪數',age:'屋齡',floor:'樓層',floors:'總樓層'})[n]);status.textContent+='；'+(missing.length?'請補'+missing.join('／'):'條件待確認')+'，不算區間。';}if(data&&data.historyStatus==='歷史屬性載入失敗，可自行填寫')status.textContent+='；'+data.historyStatus;state.summary=status.textContent;
  }
  async function generate(){
    if(running||!input.value.trim()){input.reportValidity();return;}
    var current=++revision,address=input.value;running=true;button.disabled=true;button.setAttribute('aria-busy','true');status.textContent='正在產生：查詢成交…';
    if(!state){tf.reportSelection([]);state={address:address,facts:{},autoOffer:!form.elements.low.value&&!form.elements.high.value,autoSelection:true,pending:true,keys:[]};window.ReportEditor.refresh();save();}
    try{
      var data=await window.ReportSearch.lookup();if(current!==revision)return;
      if(!data&&window.ReportSearch.error==='no-data')data={groups:[[],[],[],[]],place:{local:address.replace(/^.{2,3}[縣市].{1,4}[區鄉鎮市]/,'')},index:{meta:{excl:36863}},context:function(){return null;}};
      if(!data){status.textContent=document.getElementById('lookup-status').textContent;return;}
      var same=state&&window.ReportSearch.normal(state.address)===window.ReportSearch.normal(address),autoOffer=same?state.autoOffer:!form.elements.low.value&&!form.elements.high.value;
      if(state&&!same){Object.keys(state.facts).forEach(n=>{if(form.elements[n]&&form.elements[n].value===state.facts[n])form.elements[n].value='';});form.elements.road.value='';form.elements.low.value='';form.elements.high.value='';}
      var engine=window.OneAddress,year=new Date().getFullYear(),facts=engine.facts(address,[],year),sources={floor:'輸入門牌'},targetFloor=engine.floor(facts.floor);
      var pools=[
        [data.groups[0].filter(x=>targetFloor!==null&&engine.floor(engine.transaction(x).floor)===targetFloor),'同門牌同樓層，請確認'],
        [(data.history||[]).filter(x=>targetFloor!==null&&engine.floor(engine.transaction(x).floor)===targetFloor),'同棟歷史同樓層，推測請確認'],
        [data.groups[0],'同門牌其他樓層，推測請確認'],
        [data.history||[],'同棟歷史，推測請確認']
      ];
      var merged=engine.mergeFacts(address,pools,year);facts=merged.values;sources=merged.sources;merged.conflicts.forEach(n=>{sources[n]='資料有衝突，請自行確認';});
      var filled=same?Object.assign({},state.facts):{};
      if(!form.elements.title.value)form.elements.title.value='行情分析書';
      Object.keys(facts).forEach(n=>{if(form.elements[n]&&!form.elements[n].value){form.elements[n].value=facts[n];filled[n]=facts[n];}});
      var rows=select(data);
      if(!same||state.autoSelection!==false)tf.autoInclude(rows,data.context);lastData=data;state={address:address,facts:filled,factSources:sources,autoOffer:autoOffer,autoSelection:same?state.autoSelection:true,keys:tf.reportKeys(),typeOptions:merged.conflicts.includes('type')?Array.from(new Set(pools.flatMap(p=>p[0]).map(x=>engine.type(engine.transaction(x).buildingType)).filter(Boolean))):[]};
      form.elements.road.value=window.ReportSearch.parts(data.place.local).road||'';
      if(form.elements.purpose.value!=='住家')form.elements.rentEnabled.checked=false;window.ReportEditor.refresh();window.ReportRent.update();window.ReportSearch.render();describe();offer();save();
      status.textContent='正在產生：總表、生活圈與租金…';await window.ReportEditor.ready();if(current!==revision)return;
      await window.ReportMap.auto();if(current!==revision)return;
      setSummary(rows,data);renderMissing();resultSummary();if(window.SearchHistory)window.SearchHistory.add(address,'resale');window.ReportFlow.show(4,true);window.scrollTo(0,0);save();
    }catch(e){status.textContent='產生未完成，請重試。';}finally{running=false;button.disabled=false;button.removeAttribute('aria-busy');}
  }
  button.onclick=generate;
  input.addEventListener('input',function(){revision++;if(state&&window.ReportSearch.normal(state.address)!==window.ReportSearch.normal(input.value)){Object.keys(state.facts).forEach(n=>{if(form.elements[n]&&form.elements[n].value===state.facts[n])form.elements[n].value='';});if(state.autoOffer){form.elements.low.value='';form.elements.high.value='';}form.elements.road.value='';tf.reportSelection([]);lastData=null;state={address:input.value,facts:{},autoOffer:!form.elements.low.value&&!form.elements.high.value,autoSelection:true,pending:true,keys:[]};window.ReportEditor.refresh();describe();offer();save();}status.textContent='門牌已變更，請重新產生。';});
  form.addEventListener('input',async function(e){if(!state||e.target===input)return;delete state.facts[e.target.name];if(['low','high'].includes(e.target.name))state.autoOffer=false;if(['area','parkArea','type','purpose','age','floor','floors'].includes(e.target.name)&&!running){if(!lastData){var current=revision,data=await window.ReportSearch.lookup();if(current!==revision||!data)return;lastData=data;}var rows=select(lastData);if(state.autoSelection!==false)tf.autoInclude(rows,lastData.context);window.ReportEditor.refresh();window.ReportSearch.render();window.ReportFlow.selected();setSummary(rows,lastData);}if(['floor','floors','age','area','parkArea','type','purpose'].includes(e.target.name)){offer();}else{sliders();}describe();renderMissing();window.ReportEditor.draw();save();});
  document.getElementById('lookup-results').addEventListener('casechange',function(){if(state)state.autoSelection=false;offer();window.ReportFlow.selected();});
  try{var saved=JSON.parse(localStorage.getItem('ps_one_address_v1')||'null');if(saved&&Array.isArray(saved.keys)&&saved.address===input.value){state=saved;var savedSubject=JSON.parse(localStorage.getItem('ps_report_subject_v1')||'{}'),savedRange={low:savedSubject.low,high:savedSubject.high};tf.reportSelection(state.keys);window.ReportEditor.refresh();describe();offer();if(!state.pending){window.ReportRent.update();window.ReportSearch.lookup().then(data=>{if(!data||state.address!==input.value)return;lastData=data;var rows=select(data);if(state.autoSelection!==false)tf.autoInclude(rows,data.context);window.ReportEditor.refresh();if(!state.autoOffer&&window.ReportEditor.candidates().length>=3&&Number(savedRange.low)>0&&Number(savedRange.high)>=Number(savedRange.low)){['low','high'].forEach(n=>{form.elements[n].value=savedRange[n];form.elements[n].dispatchEvent(new Event('input',{bubbles:true}));});}offer();return window.ReportEditor.ready();}).then(()=>window.ReportMap.auto());status.textContent=state.summary||'';}}}catch(e){}
  window.AddressSuggest(input);
  try{var requested=sessionStorage.getItem('ps_one_address_request');if(requested){sessionStorage.removeItem('ps_one_address_request');input.value=requested;input.dispatchEvent(new Event('input',{bubbles:true}));generate();}}catch(e){}
})();
