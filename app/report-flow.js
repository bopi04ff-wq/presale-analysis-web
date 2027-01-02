// Presentation only: keep the original fields, listeners and saved-data schema.
(function(){
  'use strict';
  var form=document.getElementById('form'),editor=document.querySelector('.editor'),children=Array.from(form.children),step=1;
  var names=['本案資料','選成交','確認出價','下載'],panels=names.map(function(name,i){var p=document.createElement('section');p.className='flow-panel wide';p.dataset.reportPanel=String(i+1);p.innerHTML='<h2>'+name+'</h2>';return p;});
  function details(id,title,parent){var d=document.createElement('details');d.id=id;d.className='flow-details wide';d.innerHTML='<summary>'+title+'</summary><div class="flow-fields"></div>';parent.append(d);return d.lastElementChild;}
  var extra=details('subject-extra','補充本案資料（選填）',panels[0]),photos=details('subject-photos','照片與屋況（選填）',panels[0]);
  var help=details('subject-help','填寫說明',panels[0]),map=details('map-extra','地圖與生活圈（選填）',panels[1]);
  children.forEach(function(el){
    if(el.id==='lookup'){panels[1].insertBefore(el,panels[1].children[1]);return;}
    if(el.id==='geo-editor'){map.append(el);return;}
    if(el.querySelector('[name=confirm]')){panels[2].append(el);return;}
    if(el.id==='rent-editor'){details('rent-extra','租金試算（選填）',panels[0]).append(el);return;}
    if(el.querySelector('[name=listings]')){details('listings-extra','周邊在售（選填）',panels[0]).append(el);return;}
    if(el.querySelector('[name=purpose],[name=type],[name=area],[name=age]')){panels[0].insertBefore(el,extra.parentElement);return;}
    if(el.querySelector('[name=address],[name=title]')){panels[0].insertBefore(el,panels[0].children[1]);return;}
    if(el.querySelector('#photos,[name=condition]')||el.id==='photos-status'||el.id==='photo-details'){photos.append(el);return;}
    if(el.matches('p'))help.append(el);else extra.append(el);
  });
  form.append.apply(form,panels);
  // The panel/disclosure already names these sections.
  form.querySelectorAll('#listings-extra legend,#rent-extra legend,[data-report-panel="3"] legend').forEach(function(el){el.classList.add('sr-only');});
  var photoInput=document.getElementById('photos'),photoButton=document.createElement('button');
  photoInput.hidden=true;photoInput.parentElement.firstChild.textContent='';photoButton.type='button';photoButton.textContent='選擇照片（可多張）';photoInput.before(photoButton);photoButton.onclick=function(){photoInput.click();};
  ['title','ask','area'].forEach(n=>form.elements[n].required=false);
  form.elements.title.placeholder='選填，例如看屋分析';
  panels[2].insertAdjacentHTML('afterbegin','<p class="flow-key">參考區間，非估價。</p>');
  var actions=document.querySelector('.actions');panels[3].append(actions);
  var downloadHelp=details('download-help','下載與列印說明',panels[3]);
  Array.from(editor.querySelectorAll(':scope > .hint')).forEach(function(p,i){if(i===0)help.append(p);else downloadHelp.append(p);});
  editor.querySelector('h1').textContent='製作行情分析書';
  var nav=document.createElement('nav');nav.className='flow-nav';nav.setAttribute('aria-label','報告步驟');nav.innerHTML=names.map((n,i)=>'<button type="button" data-step="'+(i+1)+'">'+n+'</button>').join('');editor.insertBefore(nav,form);
  var bar=document.createElement('div');bar.className='flow-bar';bar.innerHTML='<button type="button" id="flow-prev">上一步</button><span id="flow-progress" role="status"></span><span id="flow-selected" role="status" hidden></span><button type="button" id="flow-next">下一步</button>';editor.append(bar);
  function selected(){var label=document.getElementById('flow-selected');label.hidden=step!==2;label.textContent='已選 '+Object.values(window.TransactionFilter.getCases()).filter(x=>x.status==='included').length+' 筆';}
  document.getElementById('lookup-results').addEventListener('casechange',selected);window.addEventListener('storage',selected);
  var status=document.getElementById('status');editor.insertBefore(status,form);
  function reveal(el){var panel=el.closest('[data-report-panel]');if(panel)show(Number(panel.dataset.reportPanel),false);for(var p=el.parentElement;p&&p!==form;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}
  function show(n,focus){step=n;document.body.dataset.reportStep=String(n);selected();if(n===2)window.ReportSearch.ensureSearch();panels.forEach((p,i)=>p.hidden=i!==n-1);nav.querySelectorAll('button').forEach((b,i)=>{if(i===n-1)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});document.getElementById('flow-prev').hidden=n===1;document.getElementById('flow-next').hidden=n===4;document.getElementById('flow-progress').textContent=n+' / 4';document.body.classList.toggle('preview-off',n!==4);try{sessionStorage.setItem('ps_report_step_v1',String(n));}catch(e){}if(focus){panels[n-1].querySelector('h2').tabIndex=-1;panels[n-1].querySelector('h2').focus();}}
  function go(n){if(n>1&&!form.elements.address.checkValidity()){reveal(form.elements.address);form.elements.address.reportValidity();return;}show(n,true);}
  nav.onclick=function(e){var b=e.target.closest('[data-step]');if(b)go(Number(b.dataset.step));};
  document.getElementById('flow-prev').onclick=e=>{if(e.detail<2)go(Math.max(1,step-1));};document.getElementById('flow-next').onclick=e=>{if(e.detail<2)go(Math.min(4,step+1));};
  form.elements.address.addEventListener('keydown',function(e){if(e.key==='Enter'){if(!form.elements.address.value.trim()){e.preventDefault();e.stopImmediatePropagation();form.elements.address.reportValidity();return;}show(2,true);}},true);
  window.ReportFlow={show:show,selected:selected,validate:function(){var invalid=form.querySelector(':invalid');if(invalid)reveal(invalid);return form.reportValidity();}};
  // Detailed explanations stay available without competing with the main action.
  form.querySelectorAll('p.hint:not([id])').forEach(function(p){if(p.closest('#subject-help'))return;var d=document.createElement('details');d.className='inline-help wide';d.innerHTML='<summary>資料說明</summary>';p.before(d);d.append(p);});
  var lookup=document.getElementById('lookup'),lookupHelp=lookup.querySelector('.inline-help');
  lookupHelp.insertAdjacentHTML('beforeend','<div id="lookup-data-description"></div>');lookup.append(lookupHelp);
  lookupHelp.insertAdjacentHTML('beforebegin','<p class="lookup-source">資料來源：內政部實價登錄</p>');
  map.insertAdjacentHTML('afterbegin','<p class="flow-key wide">開啟底圖會向國土測繪中心要圖磚，不傳門牌文字。</p>');
  try{var saved=Number(sessionStorage.getItem('ps_report_step_v1'));if(saved>=1&&saved<=4&&form.elements.address.value.trim())step=saved;}catch(e){}
  show(step,false);
})();
