// 本機收藏與備份：不送出資料，也不把篩選條件放進網址。
(function () {
  'use strict';
  var KEY = 'ps_favorites_v1', CASES = 'ps_case_notes_v1', RESTORE = 'ps_restore_filter_v1';
  var filterKeys = ['from','to','areaMin','areaMax','floorMin','floorMax','ageMin','ageMax','type','layout','parking'];
  var empty = function () { return {projects:[], buildings:[], filters:[]}; };
  var data = empty(), storageError = false;
  try { var stored = JSON.parse(localStorage.getItem(KEY) || 'null'); if (stored) data = validateFavorites(stored); } catch (e) { storageError = true; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function str(v, max) { return typeof v === 'string' && v.length <= max; }
  function cleanFilters(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('篩選格式錯誤');
    var out = {}; Object.keys(v).sort().forEach(function (k) { if (filterKeys.indexOf(k) < 0 || !str(v[k], 100)) throw Error('篩選條件格式錯誤'); if (v[k] !== '') out[k] = v[k]; }); return out;
  }
  function validProject(p) { return p && /^[0-9a-f]{8}$/.test(p.id) && str(p.name, 200) && str(p.county, 80) && str(p.district, 80); }
  function validBuilding(p) { return p && /^d_[0-9a-f]{16}$/.test(p.districtCode) && /^[0-9a-f]{8}$/.test(p.id) && str(p.name, 200) && str(p.county, 80) && str(p.district, 80); }
  function cleanFilter(f) {
    if (!f || (f.kind !== 'pre' && f.kind !== 'resale') || !str(f.name, 400) || typeof f.excludeSpecial !== 'boolean') throw Error('收藏篩選格式錯誤');
    if (f.kind === 'pre' && (!/^[0-9a-f]{8}$/.test(f.projectId) || !['all','1','2','3','4'].includes(f.room))) throw Error('建案篩選格式錯誤');
    if (f.kind === 'resale' && (!/^d_[0-9a-f]{16}$/.test(f.districtCode) || !/^[0-9a-f]{8}$/.test(f.buildingId))) throw Error('門牌篩選格式錯誤');
    var result = {kind:f.kind,name:f.name,excludeSpecial:f.excludeSpecial,filters:cleanFilters(f.filters)};
    if (f.similarity != null) { if (typeof f.similarity.area !== 'number' || !isFinite(f.similarity.area) || f.similarity.area <= 0 || !['','yes','no','unknown'].includes(f.similarity.parking)) throw Error('相近條件格式錯誤'); result.similarity={area:f.similarity.area,parking:f.similarity.parking}; }
    if (f.kind === 'pre') { result.projectId=f.projectId; result.room=f.room; }
    else { result.districtCode=f.districtCode; result.buildingId=f.buildingId; }
    return result;
  }
  function filterKey(f) { return JSON.stringify([f.kind,f.projectId || '',f.districtCode || '',f.buildingId || '',f.excludeSpecial,f.room || '',f.filters,f.similarity || null]); }
  function validateFavorites(v) {
    if (!v || !Array.isArray(v.projects) || !Array.isArray(v.buildings) || !Array.isArray(v.filters) || v.projects.length+v.buildings.length+v.filters.length > 10000) throw Error('收藏資料格式錯誤');
    var out=empty(), seen=new Set();
    v.projects.forEach(function (p) { if (!validProject(p) || seen.has('p'+p.id)) throw Error('建案收藏格式錯誤'); seen.add('p'+p.id); out.projects.push({id:p.id,name:p.name,county:p.county,district:p.district}); });
    v.buildings.forEach(function (p) { var k='b'+p.districtCode+'|'+p.id; if (!validBuilding(p) || seen.has(k)) throw Error('門牌收藏格式錯誤'); seen.add(k); out.buildings.push({districtCode:p.districtCode,id:p.id,name:p.name,county:p.county,district:p.district}); });
    v.filters.forEach(function (f) { var clean=cleanFilter(f), k=filterKey(clean); if (seen.has(k)) throw Error('重複的篩選收藏'); seen.add(k); out.filters.push(clean); });
    return out;
  }
  function validSnapshot(s, id) {
    function obj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
    function optionalString(v) { return v === null || str(v, 4000); }
    function optionalNumber(v) { return v === null || (typeof v === 'number' && isFinite(v)); }
    if (!obj(s) || !str(s.capturedAt, 50) || !obj(s.identity) || !obj(s.source) || !obj(s.query) || !obj(s.transaction)) return false;
    if (s.identity.kind!==id[0] || s.identity.season!==id[1] || s.identity.countyCode!==id[2] || s.identity.transactionId!==id[3]) return false;
    var source=s.source, t=s.transaction, fields=['address','totalPriceNtd','officialUnitPriceNtdPerSqm','buildingAreaSqm','parkingAreaSqm','parkingPriceNtd','parkingType','buildingType','floor','completionDate','transactionTarget','unit','layout'];
    return source.kind===id[0] && str(source.built,50) && obj(source.period) && str(source.period.from,20) && str(source.period.to,20) && str(source.exclusionRuleVersion,100) && Number.isInteger(source.exclusionMask) && source.exclusionMask>=0 && obj(source.flagNames) && str(source.unitPriceFormula,500) && str(source.netAreaFormula,500) && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && fields.every(function (k) { return Object.prototype.hasOwnProperty.call(t,k) && optionalString(t[k]); }) && t.remarks===null && (t.qualityFlags === undefined || (Array.isArray(t.qualityFlags) && t.qualityFlags.every(function (flag) { return str(flag,100); }))) && optionalNumber(t.unitPriceManPerPing) && optionalNumber(t.netAreaPing) && Number.isInteger(t.specialFlags) && t.specialFlags>=0;
  }
  function validateCases(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length > 10000) throw Error('案例資料格式錯誤');
    var out=Object.create(null);
    Object.keys(v).forEach(function (key) {
      var id; try { id=JSON.parse(key); } catch (e) { throw Error('案例識別格式錯誤'); }
      var item=v[key];
      if (!Array.isArray(id) || id.length !== 4 || !['pre','resale'].includes(id[0]) || !id.slice(1).every(function (x) { return str(x, 200) && x.length; }) || JSON.stringify(id)!==key || !item || !['','included','excluded'].includes(item.status) || !str(item.reason,300) || (item.favorite !== undefined && typeof item.favorite !== 'boolean')) throw Error('案例資料格式錯誤');
      var snap=item.snapshot;
      if (snap != null) {
        if (!validSnapshot(snap,id)) throw Error('案例快照格式錯誤');
      }
      out[key]={status:item.status,reason:item.reason,favorite:item.favorite === true,snapshot:snap || null};
    }); return out;
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(data)); storageError=false; return true; } catch (e) { storageError=true; return false; } }
  function hasProject(id) { return data.projects.some(function (x) { return x.id === id; }); }
  function hasBuilding(fid,id) { return data.buildings.some(function (x) { return x.districtCode === fid && x.id === id; }); }
  function toggleProject(p) { var i=data.projects.findIndex(function (x) { return x.id===p.id; }); if (i<0) data.projects.push({id:p.id,name:p.n,county:p.cn,district:p.d}); else data.projects.splice(i,1); return persist(); }
  function toggleBuilding(fid,b,place) { var i=data.buildings.findIndex(function (x) { return x.districtCode===fid && x.id===b.id; }); if (i<0) data.buildings.push({districtCode:fid,id:b.id,name:b.a,county:place.c.n,district:place.d.n}); else data.buildings.splice(i,1); return persist(); }
  function saveFilter(f) { var item=cleanFilter(f), key=filterKey(item); if (!data.filters.some(function (x) { return filterKey(x)===key; })) data.filters.push(item); return persist(); }
  function consumeFilter(kind,id,fid) {
    try { var s=sessionStorage.getItem(RESTORE); if (!s) return null; var f=cleanFilter(JSON.parse(s)); if (f.kind!==kind || (kind==='pre' ? f.projectId!==id : f.buildingId!==id || f.districtCode!==fid)) return null; sessionStorage.removeItem(RESTORE); return f; } catch (e) { return null; }
  }
  function pathForFilter(f) { return f.kind==='pre' ? '#p-'+f.projectId : '#r-'+f.districtCode+'-'+f.buildingId; }
  function pathForCase(item) {
    var q=item.snapshot && item.snapshot.query; if (q && q.originalSelectionContextAvailable===false) q=q.recoveredFrom;
    if (q && q.kind==='pre' && /^[0-9a-f]{8}$/.test(q.projectId)) return '#p-'+q.projectId;
    if (q && q.kind==='resale' && /^d_[0-9a-f]{16}$/.test(q.districtCode) && /^[0-9a-f]{8}$/.test(q.buildingId)) return '#r-'+q.districtCode+'-'+q.buildingId;
    return '';
  }
  function downloadBackup() {
    var card=window.AgentCard.read();if(window.AgentCard.error()){document.getElementById('backup-status').textContent=window.AgentCard.error();return;}
    var backup={backupVersion:'1.0.0',exportedAt:new Date().toISOString(),favorites:data,cases:window.TransactionFilter.getCases(),agentCard:card};
    var blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json;charset=utf-8'}); if (blob.size>100*1024*1024) { document.getElementById('backup-status').textContent='備份超過 100 MB 匯入上限，請先整理收藏。'; return; }
    var url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url;a.download='實價行情簿-本機備份.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);
  }
  async function importBackup(file) {
    if (!file || file.size>100*1024*1024) throw Error('請選擇 100 MB 以內的備份檔。');
    var backup; try { backup=JSON.parse(await file.text()); } catch (e) { throw Error('檔案不是有效 JSON。'); }
    if (!backup || backup.backupVersion!=='1.0.0') throw Error('備份版本不支援。');
    var incoming=validateFavorites(backup.favorites), newCases=validateCases(backup.cases);
    var incomingCard=backup.agentCard===undefined?null:await window.AgentCard.prepare(backup.agentCard);
    // Decode images first, then reread storage: another tab may have saved while decoding.
    var oldFav=localStorage.getItem(KEY),oldCases=localStorage.getItem(CASES),oldCard=localStorage.getItem(window.AgentCard.key);
    var merged=validateFavorites(oldFav===null?empty():JSON.parse(oldFav)),existing=validateCases(oldCases===null?{}:JSON.parse(oldCases));
    var keepCard=false;try{keepCard=oldCard!==null&&window.AgentCard.normalize(JSON.parse(oldCard))!==null;}catch(e){}
    incoming.projects.forEach(function (x) { if (!merged.projects.some(function (v) { return v.id===x.id; })) merged.projects.push(x); });
    incoming.buildings.forEach(function (x) { if (!merged.buildings.some(function (v) { return v.districtCode===x.districtCode && v.id===x.id; })) merged.buildings.push(x); });
    incoming.filters.forEach(function (x) { if (!merged.filters.some(function (v) { return filterKey(v)===filterKey(x); })) merged.filters.push(x); });
    Object.keys(newCases).forEach(function (key) { if (!Object.prototype.hasOwnProperty.call(existing,key)) existing[key]=newCases[key]; });
    try { localStorage.setItem(KEY,JSON.stringify(merged)); localStorage.setItem(CASES,JSON.stringify(existing)); if(!keepCard&&incomingCard)localStorage.setItem(window.AgentCard.key,JSON.stringify(incomingCard)); }
    catch (e) { try { if (oldFav===null) localStorage.removeItem(KEY); else localStorage.setItem(KEY,oldFav); if (oldCases===null) localStorage.removeItem(CASES); else localStorage.setItem(CASES,oldCases); if(oldCard===null)localStorage.removeItem(window.AgentCard.key);else localStorage.setItem(window.AgentCard.key,oldCard); } catch (ignored) {} throw Error('瀏覽器儲存空間不足或無法使用；未完成匯入。'); }
    try { sessionStorage.setItem('ps_backup_notice','備份匯入完成；同一筆已有資料時保留目前版本。'); } catch (e) {}
    location.reload();
  }
  function draw() {
    var app=window.PS.$app,cases=window.TransactionFilter.getCases(),caseKeys=Object.keys(cases);
    document.getElementById('tray').hidden=true; document.getElementById('dataTimes').hidden=true; document.getElementById('resaleNotice').hidden=true;
    var backupMode=location.hash==='#backup';
    var h='<h1>我的</h1>'+window.AgentCard.tabs(backupMode?'backup':'favorites')+'<p class="lede">資料只存此瀏覽器；備份含名片與圖片，不含本案開價。同筆保留目前版本。請妥善保管備份。</p><section data-my-panel="backup"'+(backupMode?'':' hidden')+'><div class="row"><button type="button" id="backup-download">下載備份</button><div class="backup-import"><button type="button" id="backup-import">匯入備份</button><input id="backup-file" type="file" accept="application/json,.json" aria-label="匯入備份" hidden></div></div></section><p class="note" id="backup-status" role="status"></p><section data-my-panel="favorites"'+(backupMode?' hidden':'')+'>';
    h+='<h2>建案收藏（'+data.projects.length+'）</h2><div class="saved-list">'+(data.projects.map(function(x,i){return '<div><a href="#p-'+x.id+'">'+esc(x.county+x.district+' '+x.name)+'</a> '+window.DataQuality.tag(window.DataQuality.hasMissing(x.county,x.district,x.name))+' <button data-project-remove="'+i+'">移除收藏</button></div>';}).join('') || '<p class="note">尚未收藏建案。</p>')+'</div>';
    h+='<h2>門牌收藏（'+data.buildings.length+'）</h2><div class="saved-list">'+(data.buildings.map(function(x,i){return '<div><a href="#r-'+x.districtCode+'-'+x.id+'">'+esc(x.county+x.district+' '+x.name)+'</a> '+window.DataQuality.tag(window.DataQuality.hasMissing(x.county,x.district,x.name))+' <button data-building-remove="'+i+'">移除收藏</button></div>';}).join('') || '<p class="note">尚未收藏門牌。</p>')+'</div>';
    h+='<h2>篩選收藏（'+data.filters.length+'）</h2><div class="saved-list">'+(data.filters.map(function(x,i){return '<div><button data-filter-open="'+i+'">套用篩選</button> '+esc(x.name)+' '+window.DataQuality.tag(window.DataQuality.hasMissing(x.name))+' <span class="small muted">'+esc(JSON.stringify(x.filters))+'</span> <button data-filter-remove="'+i+'">移除</button></div>';}).join('') || '<p class="note">尚未收藏篩選條件。</p>')+'</div>';
    h+='<h2>案例與註記（'+caseKeys.length+'）</h2><div class="saved-list">'+(caseKeys.map(function(key,i){var item=cases[key], snap=item.snapshot, t=snap && snap.transaction, path=pathForCase(item), label=t ? (t.date+' '+(t.address || '地址未提供')) : '舊版註記：快照未補齊';return '<div><strong>'+esc(label)+'</strong> '+window.DataQuality.tag(window.DataQuality.snapshotHasMissing(snap))+' '+(item.favorite ? '<span class="tag">已收藏</span> ' : '')+'<span>'+esc(item.status==='included'?'納入':item.status==='excluded'?'排除':'待確認')+'</span>'+(item.reason ? '<p class="note">原因：'+esc(item.reason)+'</p>' : '')+(t ? '<p class="note">總價：'+esc(t.totalPriceNtd || '未提供')+' 元；資料為選取時快照。</p>' : '')+(path ? '<a href="'+path+'">前往原位置</a> ' : '')+(item.favorite ? '<button data-case-unfavorite="'+i+'">取消收藏</button> ' : '')+'<button data-case-remove="'+i+'">移除註記及快照</button></div>';}).join('') || '<p class="note">尚無收藏案例或註記。</p>')+'</div>';
    app.innerHTML=h+'</section>';
    var status=document.getElementById('backup-status'); try { status.textContent=sessionStorage.getItem('ps_backup_notice') || (storageError ? '瀏覽器儲存不可用，收藏可能無法保留。' : ''); sessionStorage.removeItem('ps_backup_notice'); } catch(e) {}
    document.getElementById('backup-download').onclick=downloadBackup;
    document.getElementById('backup-import').onclick=function(){document.getElementById('backup-file').click();};
    document.getElementById('backup-file').onchange=async function(e){try{await importBackup(e.target.files[0]);}catch(error){status.textContent=error.message;} e.target.value='';};
    app.querySelectorAll('[data-project-remove]').forEach(function(b){b.onclick=function(){data.projects.splice(+b.dataset.projectRemove,1);persist();draw();};});
    app.querySelectorAll('[data-building-remove]').forEach(function(b){b.onclick=function(){data.buildings.splice(+b.dataset.buildingRemove,1);persist();draw();};});
    app.querySelectorAll('[data-filter-remove]').forEach(function(b){b.onclick=function(){data.filters.splice(+b.dataset.filterRemove,1);persist();draw();};});
    app.querySelectorAll('[data-filter-open]').forEach(function(b){b.onclick=function(){var f=data.filters[+b.dataset.filterOpen];try{sessionStorage.setItem(RESTORE,JSON.stringify(f));location.hash=pathForFilter(f);}catch(e){status.textContent='瀏覽器暫存不可用，無法套用篩選。';}};});
    app.querySelectorAll('[data-case-unfavorite]').forEach(function(b){b.onclick=function(){if (!window.TransactionFilter.setFavorite(caseKeys[+b.dataset.caseUnfavorite],false)) storageError=true;draw();};});
    app.querySelectorAll('[data-case-remove]').forEach(function(b){b.onclick=function(){if (!window.TransactionFilter.removeCase(caseKeys[+b.dataset.caseRemove])) storageError=true;draw();};});
  }
  window.Favorites={draw:draw,hasProject:hasProject,hasBuilding:hasBuilding,toggleProject:toggleProject,toggleBuilding:toggleBuilding,saveFilter:saveFilter,consumeFilter:consumeFilter};
})();
