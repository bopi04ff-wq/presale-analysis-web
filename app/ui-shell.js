// Shared navigation and local-only search history. Existing storage keys are untouched.
(function(){
  'use strict';
  var report=!!document.querySelector('.editor'),prefix=report?'index.html':'',key='ps_recent_searches_v1';
  var icons=['<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>','<path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/>','<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>','<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 3M12 17h.01"/>'];
  var nav=document.querySelector('.saved-nav')||document.createElement('nav');nav.className='site-nav';nav.setAttribute('aria-label','網站導覽');
  icons[1]='<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>';
  nav.innerHTML=[['#','查行情'],['#my','我的'],['report.html','報告'],['#guide','教學']].map(function(x,i){return '<a href="'+(i===2?x[0]:prefix+x[0])+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+icons[i]+'</svg><span>'+x[1]+'</span></a>';}).join('');
  if(report){document.body.classList.add('report-ui');document.body.prepend(nav);}
  // One information entry per screen. Moved nodes retain their IDs and content.
  var info=document.createElement('details'),moved=[];
  info.id='pageInfo';info.innerHTML='<summary aria-label="資料說明" title="資料說明">ⓘ</summary><div id="pageInfoContent"><p>資料的「?」等字元可能有缺字；請核對官方登錄或權狀，勿自行補字。註記只存此瀏覽器，清除瀏覽器資料可能遺失。</p></div>';
  if(report)document.getElementById('form').before(info);else document.querySelector('.top').after(info);
  function collect(node){if(!node||info.contains(node))return;var marker=document.createComment('page information');node.before(marker);info.lastElementChild.append(node);moved.push({node:node,marker:marker});}
  window.PageInfo={collect:collect,prune:function(){moved=moved.filter(function(x){if(x.marker.isConnected)return true;x.node.remove();return false;});}};
  if(report){
    document.querySelectorAll('.editor .inline-help,#subject-help,#download-help').forEach(collect);
    info.lastElementChild.insertAdjacentHTML('beforeend','<p>資料來源：內政部實價登錄，依<a href="https://data.gov.tw/license" target="_blank" rel="noopener">政府資料開放授權條款第 1 版</a>提供。</p>');
  }else{
    collect(document.getElementById('topNote'));collect(document.getElementById('dataTimes'));collect(document.querySelector('.foot .page-help'));
  }
  window.addEventListener('hashchange',function(){info.open=false;});
  function active(){var n=report?2:['#my','#favorites','#backup'].includes(location.hash)?1:location.hash==='#guide'?3:0;Array.from(nav.children).forEach(function(a,i){if(i===n)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}
  window.addEventListener('hashchange',active);active();
  function read(){try{var a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.q==='string'&&x.q.length<=60&&['pre','resale'].includes(x.kind)).slice(0,6):[];}catch(e){return [];}}
  window.SearchHistory={read:read,add:function(q,kind){q=q.trim().slice(0,60);if(!q)return;try{localStorage.setItem(key,JSON.stringify([{q:q,kind:kind}].concat(read().filter(x=>x.q!==q||x.kind!==kind)).slice(0,6)));}catch(e){}},clear:function(){try{localStorage.removeItem(key);return true;}catch(e){return false;}}};
  // Reserve the measured space, including wrapped text and device safe areas.
  function reserve(){var mobile=matchMedia('(max-width: 700px)').matches;document.documentElement.style.setProperty('--nav-space',mobile?nav.getBoundingClientRect().height+'px':'0px');var bar=document.querySelector('.flow-bar')||document.querySelector('.tray:not([hidden])');document.documentElement.style.setProperty('--action-space',bar?bar.getBoundingClientRect().height+'px':'0px');}
  var observer=new ResizeObserver(reserve);observer.observe(nav);document.querySelectorAll('.flow-bar,.tray').forEach(el=>observer.observe(el));window.addEventListener('resize',reserve);reserve();
})();
