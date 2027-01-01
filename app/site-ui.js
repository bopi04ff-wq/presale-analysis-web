(function(){
  'use strict';
  // Long background explanations remain one click away; errors and live status stay visible.
  var app=document.getElementById('app');
  function simplify(){
    app.querySelectorAll('.guide>h2').forEach(function(h){var d=document.createElement('details');d.className='page-help';var summary=document.createElement('summary');summary.textContent=h.textContent;d.append(summary);h.before(d);var next=h.nextElementSibling;while(next&&next.tagName!=='H2'){var after=next.nextElementSibling;d.append(next);next=after;}h.remove();});
    app.querySelectorAll('p.lede,p.note').forEach(function(p){
      if(p.id||p.classList.contains('sample-counts')||p.closest('details,#guide,.guide')||p.textContent.length<75||p.querySelector('input,button')||/失敗|錯誤|無法|尚未|不代表|價差|未查得|缺字/.test(p.textContent)||(!p.classList.contains('lede')&&/計入|樣本/.test(p.textContent)))return;
      var d=document.createElement('details');d.className='page-help';d.innerHTML='<summary>說明</summary>';p.before(d);d.append(p);
    });
  }
  new MutationObserver(simplify).observe(app,{childList:true,subtree:true});simplify();
})();
