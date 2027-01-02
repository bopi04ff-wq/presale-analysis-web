// Suggestions use same-origin government snapshots and local history only.
(function(){
  'use strict';
  window.AddressSuggest=function(input){
    var list=document.createElement('datalist'),version=0;list.id=input.id?input.id+'-suggest':'report-address-suggest';input.setAttribute('list',list.id);input.after(list);
    async function update(){var v=++version,q=input.value,normal=s=>String(s||'').normalize('NFKC').replace(/台/g,'臺').replace(/巿/g,'市').replace(/\s/g,'');
      var history=window.SearchHistory?window.SearchHistory.read().map(x=>x.q):[],values=history.filter(s=>normal(s).includes(normal(q)));
      function render(){if(v!==version)return;list.replaceChildren();Array.from(new Set(values)).slice(0,12).forEach(function(value){var option=document.createElement('option');option.value=value;list.append(option);});}render();
      if(!window.ReportSearch||q.length<5)return;
      try{var index=await window.ReportSearch.get('data/r/index.json'),s=normal(q),c=index.counties.find(c=>s.startsWith(normal(c.n))),d=c&&c.d.find(d=>d.n===c.n||s.startsWith(normal(c.n+d.n)));if(!d)return;
        var buildings=await window.ReportSearch.get('data/r/'+d.f+'.json');buildings.forEach(function(b){var full=c.n+(d.n===c.n?'':d.n)+window.ReportSearch.localAddress(b.a,c.n,d.n);if(normal(full).includes(s))values.push(full);});render();
      }catch(e){/* Suggestions never block typing or report generation. */}
    }
    input.addEventListener('input',update);input.addEventListener('focus',update);update();
  };
})();
