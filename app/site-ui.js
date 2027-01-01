(function(){
  'use strict';
  // Long background explanations remain one click away; errors and live status stay visible.
  var app=document.getElementById('app');
  app.addEventListener('click',function(e){var row=e.target.closest('.transaction-table tbody tr');if(row&&!e.target.closest('button,input,label,details,a')&&!window.getSelection().toString()){var toggle=row.querySelector('[data-case-toggle]');if(toggle)toggle.click();}});
  function simplify(){
    window.PageInfo.prune();
    app.querySelectorAll('.info-note').forEach(window.PageInfo.collect);
    app.querySelectorAll('.readout').forEach(function(ro){if(!/^點圖/.test(ro.textContent))return;var p=document.createElement('p');p.textContent=ro.textContent;ro.before(p);window.PageInfo.collect(p);ro.textContent='';});
    app.querySelectorAll('.verdict:not(details .verdict)').forEach(function(p){var d=document.createElement('details');d.className='page-help';d.innerHTML='<summary>資料說明</summary>';p.before(d);d.append(p);});
    app.querySelectorAll('.transaction-table').forEach(function(table){var labels=Array.from(table.querySelectorAll('thead th')).map(x=>x.textContent);table.querySelectorAll('tbody tr').forEach(function(row){Array.from(row.cells).forEach(function(cell,i){if(!cell.dataset.label)cell.dataset.label=labels[i]||'';});});});
    app.querySelectorAll('.guide>h2').forEach(function(h){var d=document.createElement('details');d.className='page-help';var summary=document.createElement('summary');summary.textContent=h.textContent;d.append(summary);h.before(d);var next=h.nextElementSibling;while(next&&next.tagName!=='H2'){var after=next.nextElementSibling;d.append(next);next=after;}h.remove();});
    app.querySelectorAll('p.lede,p.note').forEach(function(p){
      if(p.id||p.matches('[aria-live],[role=status],.case-storage,.missing-notice,.filter-count,.estimate-notice')||p.closest('details,.guide,.transaction-filters,.saved-list')||p.querySelector('input,button')||/^(還沒有|尚未|尚無|查無|資料載入失敗|門牌資料載入失敗|目前條件下|未查得|資料期間內沒有|請輸入|有效月份|這個建案的樓層寫法無法|沒有被標記|到建築頁)/.test(p.textContent))return;
      var d=p.previousElementSibling;
      if(!d||!d.classList.contains('page-help')){d=document.createElement('details');d.className='page-help';d.innerHTML='<summary>資料說明</summary>';p.before(d);}
      d.append(p);
    });
    app.querySelectorAll('.page-help').forEach(function(d){if(!d.closest('.guide'))window.PageInfo.collect(d);});
  }
  new MutationObserver(simplify).observe(app,{childList:true,subtree:true});simplify();
})();
