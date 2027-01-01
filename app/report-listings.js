// Deliberately accepts a small manual table, never fetches listing URLs.
(function(root){
  'use strict';
  function parse(text){
    var rows=[],errors=[];
    String(text||'').split(/\r?\n/).forEach(function(line,i){
      if(!line.trim())return;
      var a=line.split(line.includes('\t')?'\t':'|').map(s=>s.trim());
      if(i===0 && /路段|地址/.test(a[0]) && /樓層/.test(a[1]))return;
      if(a.length<2 || a.length>8){errors.push('第 '+(i+1)+' 行請依 8 欄順序，用 Tab 或 | 分隔。');return;}
      while(a.length<8)a.push('');
      if(!a[0] || a.some((v,j)=>v.length>(j===5?200:j===7?100:60))){errors.push('第 '+(i+1)+' 行路段必填，其他欄位文字請縮短。');return;}
      var area=a[2]===''?null:Number(a[2].replace(/,/g,'')),ask=a[3]===''?null:Number(a[3].replace(/,/g,''));
      if((area!==null&&(!Number.isFinite(area)||area<=0)) || (ask!==null&&(!Number.isFinite(ask)||ask<=0))){errors.push('第 '+(i+1)+' 行坪數／開價請填正數，不明留空。');return;}
      if(a[6] && (!/^\d{4}-\d{2}-\d{2}$/.test(a[6]) || !Number.isFinite(Date.parse(a[6])) || new Date(a[6]).toISOString().slice(0,10)!==a[6])){errors.push('第 '+(i+1)+' 行查閱日請用有效的 YYYY-MM-DD。');return;}
      rows.push({address:a[0],floor:a[1],area:area,ask:ask,layout:a[4],source:a[5],date:a[6],note:a[7],unit:area&&ask?ask/area:null});
    });
    if(rows.length>60)errors.push('最多 60 筆在售物件，請刪減後再輸出。');
    return {rows:rows.slice(0,60),errors:errors};
  }
  var api={parse:parse};if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  function num(v){return v==null?'未查得':v.toLocaleString('en-US',{maximumFractionDigits:2});}
  api.pages=function(page,text){
    var parsed=parse(text),input=document.querySelector('[name=listings]');input.setCustomValidity(parsed.errors.join(' '));
    document.getElementById('listings-status').textContent=parsed.errors.length?parsed.errors.join(' '):parsed.rows.length?'已讀取 '+parsed.rows.length+' 筆手動在售；請確認來源與查閱日。':'未貼入在售資料，第 03 章會自動省略。';
    var pages=[],groups=[],group=[],height=0;
    // Conservative wrapping budget: preserve every character, split before the footer.
    parsed.rows.forEach(function(r){
      var widths=[11,4,4,6,6,5],values=[r.address,r.floor,num(r.area),num(r.ask),num(r.unit),r.layout];
      var rowHeight=Math.max(56,...values.map((v,j)=>Math.ceil(String(v||'未查得').length/widths[j])*23+18),Math.ceil((r.source||'來源未提供').length/30)*20+24+Math.ceil(r.note.length/30)*23+18);
      if(group.length && (group.length>=4 || height+rowHeight>450)){groups.push(group);group=[];height=0;}
      group.push(r);height+=rowHeight;
    });if(group.length)groups.push(group);
    for(var i=0;i<groups.length;i++){var rows=groups[i];
      pages.push(page('03 周邊在售物件','手動刊登比較','<h2>周邊在售比較'+(i?'｜續 '+(i+1):'')+'</h2><p class="sub">使用者手動提供；開價不是成交價。未查證在售狀態、未自動去除同戶重複刊登。</p><table class="listing-table"><colgroup><col style="width:225px"><col style="width:90px"><col style="width:90px"><col style="width:130px"><col style="width:125px"><col style="width:120px"><col></colgroup><thead><tr><th>公開路段／物件</th><th>樓層</th><th>建坪</th><th>開價（萬）</th><th>開價／坪</th><th>格局</th><th>來源、日期與說明</th></tr></thead><tbody>'+rows.map(r=>'<tr>'+[r.address,r.floor||'未查得',num(r.area),num(r.ask),num(r.unit),r.layout||'未查得'].map(v=>'<td>'+esc(v)+'</td>').join('')+'<td><small>'+esc(r.source||'來源未提供')+'<br>'+esc(r.date||'查閱日未提供')+'</small>'+(r.note?'<br>'+esc(r.note):'')+'</td></tr>').join('')+'</tbody></table><p class="table-key">開價單價＝刊登總價 ÷ 刊登建坪，未扣車位；不能與扣車位成交單價直接比較。不以在售開價計入第 02 章出價樣本。</p>','listing-page'));
    }
    return pages;
  };
  root.ReportListings=api;
})(typeof window!=='undefined'?window:globalThis);
