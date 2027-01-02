// 逐筆條件只作用於成交明細；缺漏值不推測。
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  var caseStore = Object.create(null), storageOK = true, currentContext = null, viewSnapshots = Object.create(null);
  var reportKeys=null;
  function scopedCases(){var copy=JSON.parse(JSON.stringify(caseStore));if(reportKeys)Object.keys(copy).forEach(function(k){if(copy[k].status==='included'&&!reportKeys.has(k))copy[k].status='';});return copy;}
  function reportSelection(keys){reportKeys=keys?new Set(keys):null;}
  function autoInclude(rows,context){var keys=[];rows.forEach(function(x){var key=caseKey(x.r,'resale'),s=snapshot(x.r,'resale','auto',context(x.b));if(!key||!s)return;var old=caseStore[key]||{};if(old.status==='excluded')return;caseStore[key]=Object.assign({},old,{status:'included',snapshot:s});keys.push(key);});persistCases();reportSelection(keys);return keys;}
  function reloadCases() {
  caseStore = Object.create(null);
  try {
    var saved = JSON.parse(localStorage.getItem('ps_case_notes_v1') || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) Object.keys(saved).forEach(function (key) { var item = saved[key]; if (item && typeof item === 'object') caseStore[key] = { status: item.status === 'included' || item.status === 'excluded' ? item.status : '', reason: typeof item.reason === 'string' ? item.reason.slice(0, 300) : '', favorite: item.favorite === true, snapshot: item.snapshot && item.snapshot.identity && item.snapshot.transaction && item.snapshot.source && item.snapshot.query ? item.snapshot : null }; });
  } catch (e) { storageOK = false; }
  }
  reloadCases();
  function caseKey(r, kind) {
    var id = kind === 'pre' ? r[16] : r[13];
    return Array.isArray(id) && id.length === 3 && id.every(function (x) { return typeof x === 'string' && x.length; }) ? JSON.stringify([kind].concat(id)) : null;
  }
  function setContext(context) { currentContext = JSON.parse(JSON.stringify(context)); viewSnapshots = Object.create(null); }
  function snapshot(r, kind, prefix, context) {
    var ctx = context || currentContext;
    var id = kind === 'pre' ? r[16] : r[13], raw = kind === 'pre' ? r[17] : r[14];
    if (!ctx || ctx.kind !== kind || !Array.isArray(raw) || raw.length !== 12 || !Array.isArray(id) || id.length !== 3) return null;
    function value(v) { return v === '' || v == null ? null : String(v); }
    var date = String(r[0]), query = JSON.parse(JSON.stringify(ctx.query));
    if (prefix === 'similar' && ctx.similarity) query.similarity = ctx.similarity;
    return { capturedAt:new Date().toISOString(), identity:{kind:kind, season:id[0], countyCode:id[1], transactionId:id[2]}, source:ctx.source, query:query,
      transaction:{mainUse:kind==='resale' ? value(r[16]) : null,totalFloors:kind==='resale' ? value(r[15]) : null,date:date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6,8), qualityFlags:window.DataQuality.rowHasMissing(r,kind) || window.DataQuality.hasMissing(ctx.query.project,ctx.query.building,ctx.query.county,ctx.query.district) ? ['source_missing_character'] : [], address:value(raw[0]), totalPriceNtd:value(raw[1]), officialUnitPriceNtdPerSqm:value(raw[2]), buildingAreaSqm:value(raw[3]), parkingAreaSqm:value(raw[4]), parkingPriceNtd:value(raw[5]), parkingType:value(raw[6]), remarks:value(raw[7]), buildingType:value(raw[8]), floor:value(raw[9]), completionDate:value(raw[10]), transactionTarget:value(raw[11]), unit:kind === 'pre' ? (r[12] || null) : (r[10] || null), layout:kind === 'pre' ? r[7] : r[5], unitPriceManPerPing:kind === 'pre' ? r[5] : r[3], netAreaPing:kind === 'pre' ? r[6] : r[4], specialFlags:kind === 'pre' ? r[10] : r[8]} };
  }
  function persistCases() { try { localStorage.setItem('ps_case_notes_v1', JSON.stringify(caseStore)); storageOK = true; } catch (e) { storageOK = false; } return storageOK; }
  function legacySource(kind, meta) {
    var names = {}; Object.keys(meta.flags || {}).forEach(function (name) { names[meta.flags[name]] = name; });
    function date(n) { var s = String(n); return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8); }
    return {kind:kind, built:meta.built, period:{from:date(meta.date_min), to:date(meta.date_max)}, exclusionRuleVersion:(kind === 'pre' ? 'presale' : 'resale')+'-2026-12-30-v1', exclusionMask:kind === 'pre' ? meta.mask : meta.excl, flagNames:names, unitPriceFormula:kind==='resale'?'(總價元－車位總價元) ÷ ((建物面積－車位面積) ÷ 3.305785) ÷ 10000；車位拆分不明不計入':'政府單價元/平方公尺 × 3.305785 ÷ 10000 = 萬/坪，四捨五入至一位', netAreaFormula:'(建物移轉總面積平方公尺 − 車位移轉總面積平方公尺) ÷ 3.305785，四捨五入至一位'};
  }
  async function recoverLegacy(status) {
    var pending = Object.keys(caseStore).filter(function (key) { return !caseStore[key].snapshot; }), groups = Object.create(null);
    pending.forEach(function (key) { try { var id = JSON.parse(key); if (Array.isArray(id) && id.length === 4 && (id[0] === 'pre' || id[0] === 'resale') && /^[a-z]$/.test(id[2])) (groups[id[0] + '|' + id[2]] = groups[id[0] + '|' + id[2]] || []).push(key); } catch (e) {} });
    async function get(path) { var response = await fetch(path); if (!response.ok) throw new Error('資料載入失敗'); return response.json(); }
    var indexes = {};
    for (var group of Object.keys(groups)) {
      var parts = group.split('|'), kind = parts[0], county = parts[1], wanted = groups[group];
      status.textContent = '正在補齊舊版案例快照：' + kind + ' / ' + county + '，請稍候。';
      if (!indexes[kind]) indexes[kind] = await get(kind === 'pre' ? 'data/index.json' : 'data/r/index.json');
      var index = indexes[kind], source = legacySource(kind, index.meta);
      function capture(r, query) {
        var key = caseKey(r, kind); if (wanted.indexOf(key) < 0) return;
        var recovered = snapshot(r, kind, 'main', {kind:kind,source:source,query:query}); if (!recovered) return;
        recovered.query = {kind:kind,originalSelectionContextAvailable:false,recoveredFrom:query}; caseStore[key].snapshot = recovered;
        wanted.splice(wanted.indexOf(key), 1);
      }
      if (kind === 'pre') {
        var projects = await get('data/' + county + '.json'), byId = {};
        index.projects.forEach(function (p) { if (p.c === county) byId[p.id] = p; });
        projects.forEach(function (group) { var p = byId[group.id]; if (!p) return; group.rows.forEach(function (r) { capture(r,{kind:'pre',projectId:p.id,county:p.cn,district:p.d,project:p.n,filters:null}); }); });
      } else {
        var countyData = index.counties.find(function (c) { return c.c === county; });
        if (countyData) for (var district of countyData.d) {
          if (!wanted.length) break;
          var buildings = await get('data/r/' + district.f + '.json');
          buildings.forEach(function (b) { b.r.forEach(function (r) { capture(r,{kind:'resale',districtCode:district.f,buildingId:b.id,county:countyData.n,district:district.n,building:b.a,filters:null}); }); });
        }
      }
      persistCases();
    }
    return Object.keys(caseStore).filter(function (key) { return !caseStore[key].snapshot; });
  }
  function exportView() { return '<div class="case-export"><button type="button" data-export-json>匯出案例</button><p class="note" data-export-status aria-live="polite"></p></div>'; }
  function bindExport(el) {
    var button = el.querySelector('[data-export-json]'), status = el.querySelector('[data-export-status]');
    function refresh() { var keys = Object.keys(caseStore), missing = keys.filter(function (k) { return !caseStore[k].snapshot; }).length, incomplete = keys.filter(function (k) { return window.DataQuality.snapshotHasMissing(caseStore[k].snapshot); }).length; status.textContent = (missing ? missing + ' 筆舊版註記缺快照，匯出時補齊。' : '') + (incomplete ? incomplete + ' 筆來源可能缺字，請核對。' : ''); }
    button.onclick = async function () {
      var exportContext = currentContext, keys = Object.keys(caseStore); if (!keys.length) { status.textContent = '尚無註記案例，請先逐筆納入、排除或填寫原因。'; return; }
      if (keys.some(function (k) { return !caseStore[k].snapshot; })) {
        button.disabled = true; try { var missing = await recoverLegacy(status); if (missing.length) { status.textContent = '有 ' + missing.length + ' 筆舊版註記在目前資料中找不到，無法安全補齊；未下載。原資料可能已超出保留期間。'; return; } } catch (e) { status.textContent = '補齊舊版註記失敗，請檢查網路後重試；未下載。'; return; } finally { button.disabled = false; }
      }
      var cases = keys.map(function (key) { var item = caseStore[key], frozen = JSON.parse(JSON.stringify(item.snapshot)), flags = Array.isArray(frozen.transaction.qualityFlags) ? frozen.transaction.qualityFlags.slice() : []; if (window.DataQuality.snapshotHasMissing(frozen) && flags.indexOf('source_missing_character') < 0) flags.push('source_missing_character'); frozen.transaction.qualityFlags = flags; return {status:item.status === 'included' ? 'confirmed' : item.status === 'excluded' ? 'excluded' : 'pending', reason:item.reason, snapshot:frozen}; });
      var sources = []; cases.forEach(function (item) { var json = JSON.stringify(item.snapshot.source); if (!sources.some(function (x) { return JSON.stringify(x) === json; })) sources.push(item.snapshot.source); });
      var query = JSON.parse(JSON.stringify(exportContext.query)); if (exportContext.similarity) query.similarity = exportContext.similarity;
      var result = { schemaVersion:'1.0.0', exportedAt:new Date().toISOString(), dataSources:sources, currentQuery:query, cases:cases };
      var url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], {type:'application/json;charset=utf-8'})), a = document.createElement('a');
      a.href = url; a.download = '實價行情簿-案例.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
      var incomplete = cases.filter(function (item) { return window.DataQuality.snapshotHasMissing(item.snapshot); }).length; status.textContent = '已下載 ' + cases.length + ' 筆案例；檔案只產生在此瀏覽器，請自行保管。' + (incomplete ? '其中 ' + incomplete + ' 筆來源可能缺字，請核對官方資料。' : '');
    };
    el.addEventListener('casechange', refresh); refresh();
  }
  function caseControl(r, kind, prefix, i, context) {
    var key = caseKey(r, kind); if (!key) return '交易識別資料不足，無法安全註記';
    var item = (reportKeys?scopedCases():caseStore)[key] || { status:'', reason:'' }, name = prefix + '-' + i, candidate = snapshot(r, kind, prefix, context);
    if (candidate) { viewSnapshots[key + '|' + prefix] = candidate; if (caseStore[key] && !item.snapshot) { candidate.query = {kind:kind, originalSelectionContextAvailable:false, recoveredFrom:(context || currentContext).query}; item.snapshot = candidate; persistCases(); } }
    return '<div class="case-control" data-case-key="' + esc(key) + '" data-case-origin="' + prefix + '"><button type="button" class="case-toggle" data-case-toggle aria-pressed="'+(item.status==='included')+'" aria-label="'+(item.status==='included'?'取消納入':'納入成交')+'">'+(item.status==='included'?'✓':'＋')+'</button><span class="case-state">'+(item.status==='excluded'?'已排除':item.favorite?'已收藏':'')+'</span><details class="case-more"><summary>更多</summary><fieldset><legend class="sr-only">本筆納入或排除</legend><label><input type="radio" name="' + name + '" value="included" data-case-status' + (item.status === 'included' ? ' checked' : '') + '>納入</label><label><input type="radio" name="' + name + '" value="excluded" data-case-status' + (item.status === 'excluded' ? ' checked' : '') + '>排除</label></fieldset><label>原因<input type="text" maxlength="300" data-case-reason value="' + esc(item.reason) + '"></label><button type="button" data-case-favorite aria-pressed="' + !!item.favorite + '">' + (item.favorite ? '已收藏案例' : '收藏案例') + '</button> <button type="button" data-case-clear>清除註記</button></details></div>';
  }
  function bindCases(el) {
    function sync(key) {
      var item = (reportKeys?scopedCases():caseStore)[key] || { status:'', reason:'' };
      el.querySelectorAll('[data-case-key]').forEach(function (box) {
        if (box.getAttribute('data-case-key') !== key) return;
        box.querySelectorAll('[data-case-status]').forEach(function (radio) { radio.checked = radio.value === item.status; });
        var reason = box.querySelector('[data-case-reason]'); if (reason !== document.activeElement) reason.value = item.reason;
        var favorite = box.querySelector('[data-case-favorite]'); favorite.setAttribute('aria-pressed', !!item.favorite); favorite.textContent = item.favorite ? '已收藏案例' : '收藏案例';
        var toggle=box.querySelector('[data-case-toggle]');toggle.setAttribute('aria-pressed',item.status==='included');toggle.setAttribute('aria-label',item.status==='included'?'取消納入':'納入成交');toggle.textContent=item.status==='included'?'✓':'＋';
        box.querySelector('.case-state').textContent=item.status==='excluded'?'已排除':item.favorite?'已收藏':'';
      });
    }
    function save(key, patch, origin) {
      var item = caseStore[key] || { status:'', reason:'' }; Object.keys(patch).forEach(function (k) { item[k] = patch[k]; });
      if (!item.status && !item.reason && !item.favorite) delete caseStore[key]; else { if (!item.snapshot && viewSnapshots[key + '|' + origin]) item.snapshot = viewSnapshots[key + '|' + origin]; caseStore[key] = item; }
      if(reportKeys&&Object.prototype.hasOwnProperty.call(patch,'status')){if(patch.status==='included')reportKeys.add(key);else reportKeys.delete(key);}
      persistCases(); el.dispatchEvent(new CustomEvent('casechange',{detail:{key:key}}));
      el.querySelectorAll('.case-storage').forEach(function (notice) { notice.textContent = storageOK ? '' : '瀏覽器儲存不可用，註記僅保留在目前頁面，重新整理會遺失。'; });
      sync(key);
    }
    el.addEventListener('change', function (event) { var target = event.target, box = target.closest('[data-case-key]'); if (box && target.hasAttribute('data-case-status')) save(box.getAttribute('data-case-key'), { status:target.value }, box.getAttribute('data-case-origin')); });
    el.addEventListener('input', function (event) { var target = event.target, box = target.closest('[data-case-key]'); if (box && target.hasAttribute('data-case-reason')) save(box.getAttribute('data-case-key'), { reason:target.value }, box.getAttribute('data-case-origin')); });
    el.addEventListener('click',function(event){var toggle=event.target.closest('[data-case-toggle]');if(!toggle)return;event.preventDefault();var box=toggle.closest('[data-case-key]'),key=box.dataset.caseKey;save(key,{status:toggle.getAttribute('aria-pressed')==='true'?'':'included'},box.dataset.caseOrigin);});
    el.addEventListener('click', function (event) { var target = event.target, box = target.closest('[data-case-key]'); if (box && target.hasAttribute('data-case-favorite')) { event.preventDefault(); var key = box.getAttribute('data-case-key'); save(key, {favorite:!(caseStore[key] && caseStore[key].favorite)}, box.getAttribute('data-case-origin')); } else if (box && target.hasAttribute('data-case-clear')) { event.preventDefault(); save(box.getAttribute('data-case-key'), { status:'', reason:'' }, box.getAttribute('data-case-origin')); } });
  }
  function attributes(r, kind) {
    var pre = kind === 'pre', year = pre ? r[14] : r[7], transaction = pre ? r[15] : r[12];
    var built = Number(year) + 1911, age = year && built <= Math.floor(r[0] / 10000) ? Math.floor(r[0] / 10000) - built : null;
    var area = pre ? r[6] : r[4];
    return { date:r[0], area:area > 0 ? area : null, floor:!pre && r[1] === 0 ? null : r[1], age:age, type:(pre ? r[13] : r[11]) || '', layout:(pre ? r[7] : r[5]) || '', parking:!transaction ? 'unknown' : transaction.indexOf('車位') >= 0 ? 'yes' : transaction === '房地(土地+建物)' ? 'no' : 'unknown' };
  }
  function filtered(rows, kind, values) {
    function bound(v, min, max) { return (!min && !max) || (typeof v === 'number' && isFinite(v) && (!min || v >= Number(min)) && (!max || v <= Number(max))); }
    return rows.filter(function (r) {
      var x = attributes(r, kind), from = Number((values.from || '').replace(/-/g, '')), to = Number((values.to || '').replace(/-/g, ''));
      return (!from || x.date >= from) && (!to || x.date <= to) && bound(x.area, values.areaMin, values.areaMax) && bound(x.floor, values.floorMin, values.floorMax) && bound(x.age, values.ageMin, values.ageMax) && (!values.type || x.type === values.type) && (!values.layout || x.layout === values.layout) && (!values.parking || x.parking === values.parking);
    });
  }
  function render(rows, kind, values, sourceTotal) {
    function input(name, label, type, step) { return '<label>' + label + '<input name="' + name + '" type="' + type + '"' + (step ? ' step="' + step + '"' : '') + ' value="' + esc(values[name] || '') + '"></label>'; }
    function options(name, label, entries) { return '<label>' + label + '<select name="' + name + '"><option value="">全部</option>' + entries.map(function (item) { return '<option value="' + esc(item[0]) + '"' + (values[name] === item[0] ? ' selected' : '') + '>' + esc(item[1]) + '</option>'; }).join('') + '</select></label>'; }
    var attrs = rows.map(function (r) { return attributes(r, kind); });
    function choices(key) { return Array.from(new Set(attrs.map(function (x) { return x[key]; }).filter(Boolean))).sort().map(function (x) { return [x,x]; }); }
    var count = filtered(rows, kind, values).length;
    return '<form class="transaction-filters"><details' + (Object.keys(values).length ? ' open' : '') + '><summary>篩選逐筆成交</summary><div class="filter-grid">' +
      input('from','成交日（起）','date') + input('to','成交日（迄）','date') + input('areaMin','坪數（最小）','number','0.1') + input('areaMax','坪數（最大）','number','0.1') + input('floorMin','樓層（最低）','number','1') + input('floorMax','樓層（最高）','number','1') + input('ageMin','成交時屋齡（最小）','number','1') + input('ageMax','成交時屋齡（最大）','number','1') + options('type','建物型態',choices('type')) + options('layout','格局（房／廳／衛）',choices('layout')) + options('parking','車位', [['yes','有車位'],['no','無車位'],['unknown','不詳']]) + '</div><div class="filter-actions"><button type="submit">套用篩選</button><button type="button" data-reset-filters>清除條件</button></div><p class="note info-note">坪數為不含車位面積；屋齡以成交年份減完工年份概估。欄位缺漏不會符合數值條件；預售屋多未提供完工年份。車位依交易標的判斷，其他標示不詳。</p></details><p class="note info-note">原始 ' + sourceTotal + ' 筆；既有特殊交易及房型條件後 ' + rows.length + ' 筆；逐筆篩選後 ' + count + ' 筆。篩選僅影響成交明細。匯出案例包含所有已註記案例及原始資料快照。</p><p class="note filter-count">' + count + ' 筆</p></form>';
  }
  function table(rows, kind, flagTags, buttonAttr) {
    var pre = kind === 'pre';
    function number(v, suffix) { return typeof v === 'number' && isFinite(v) && v > 0 ? v.toLocaleString('en-US', { maximumFractionDigits: 1 }) + suffix : '資料不足'; }
    function date(v) { var t = String(v); return t.slice(0,4) + '-' + t.slice(4,6) + '-' + t.slice(6,8); }
    var h = '<div class="transaction-table-wrap" role="region" aria-label="逐筆比較表，可左右捲動" tabindex="0"><table class="transaction-table"><thead><tr><th scope="col">成交日</th><th scope="col">總價</th><th scope="col">單價</th><th scope="col">樓層</th><th scope="col">成交時屋齡</th><th scope="col">不含車位坪數</th><th scope="col">車位</th><th scope="col">特殊條件</th><th scope="col">納入／排除與原因</th>' + (pre ? '<th scope="col">查看</th>' : '') + '</tr></thead><tbody>';
    h += rows.map(function (r, i) {
      var x = attributes(r, kind), amount = pre ? r[8] : r[6], parking = x.parking === 'yes' ? '有車位' : x.parking === 'no' ? '無車位（依交易標的）' : '待確認';
      if (x.parking === 'yes') parking += amount > 0 ? '，' + number(amount, ' 萬') : '，金額待確認';
      var flags = flagTags(pre ? r[10] : r[8]) || '未標記';
      var note = pre ? r[11] : r[9];
      return '<tr><td>' + date(x.date) + '</td><td>' + number(pre ? r[4] : r[2], ' 萬') + '</td><td>' + number(pre ? r[5] : r[3], ' 萬/坪') + '</td><td>' + (x.floor == null ? '不詳或整棟' : esc(x.floor) + ' 樓') + '</td><td>' + (x.age == null ? '不詳' : '約 ' + x.age + ' 年') + '</td><td>' + number(x.area, ' 坪') + '</td><td>' + esc(parking) + '</td><td>' + flags + (note ? '<br>備註（節錄）：' + esc(note) : '') + ' ' + window.DataQuality.tag(window.DataQuality.rowHasMissing(r,kind)) + '</td><td>' + caseControl(r, kind, buttonAttr ? 'similar' : 'main', i) + '</td>' + (pre ? '<td><button type="button" ' + (buttonAttr || 'data-table-row') + '="' + i + '">查看細節</button></td>' : '') + '</tr>';
    }).join('');
    return h + '</tbody></table></div><p class="note case-storage">' + (storageOK ? '' : '瀏覽器儲存不可用，註記僅保留在目前頁面，重新整理會遺失。') + '</p><p class="note">總價含車位；單價及坪數不含車位。成交時屋齡按完工年份估算；車位金額未申報或無法拆分時待確認。特殊條件依資料及現有規則標記。</p>';
  }
  function similar(rows, kind, subject) {
    if (!subject) return [];
    return rows.filter(function (r) {
      var x = attributes(r, kind);
      return x.area !== null && x.area >= subject.area * 0.8 && x.area <= subject.area * 1.2 && (!subject.parking || x.parking === subject.parking);
    });
  }
  function subjectView(rows, kind, subject, tags, limit) {
    var matches = similar(rows, kind, subject), names = { yes:'有車位', no:'無車位', unknown:'不詳', '':'不限定' };
    var h = '<section class="subject-compare"><details' + (subject ? ' open' : '') + '><summary>本案與相近成交</summary><form class="subject-form"><div class="filter-grid"><label>本案開價（萬）<input name="ask" type="number" min="0.01" step="0.01" required value="' + (subject ? esc(subject.ask) : '') + '"></label><label>本案不含車位坪數<input name="area" type="number" min="0.01" step="0.01" required value="' + (subject ? esc(subject.area) : '') + '"></label><label>車位條件<select name="parking">' + [['','不限定'],['yes','有車位'],['no','無車位'],['unknown','不詳']].map(function (x) { return '<option value="' + x[0] + '"' + (subject && subject.parking === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label></div><div class="filter-actions"><button type="submit">查看相近成交</button><button type="button" data-reset-subject>清除本案</button></div></form><p class="note estimate-notice">僅供比較，非估價。</p><p class="note info-note">資料只留在目前瀏覽器頁面，不上傳、不放網址；關閉或重新整理頁面後清除。相近條件為本案坪數上下 20%，車位依選擇篩選，並沿用目前明細篩選；僅供人工比較，不提供估價或合理價結論。</p>';
    if (subject) {
      h += '<div class="subject-summary"><strong>' + (subject.ask == null ? '本案開價未提供（不儲存）' : '本案開價 ' + esc(subject.ask) + ' 萬') + '</strong>｜不含車位 ' + esc(subject.area) + ' 坪｜車位：' + names[subject.parking] + '｜單價與車位拆分：待確認</div><p class="note">相近成交 ' + matches.length + ' 筆；坪數 ' + (subject.area * 0.8).toFixed(2) + '～' + (subject.area * 1.2).toFixed(2) + ' 坪。</p>';
      h += matches.length ? table(matches.slice(0, limit || 50), kind, tags, 'data-similar-row') + (matches.length > (limit || 50) ? '<button type="button" class="more" data-more-similar>再顯示 50 筆相近成交</button>' : '') : '<p class="note">目前條件下資料期間內沒有符合的成交；不代表未售出或沒有價值。可放寬逐筆或車位條件。</p>';
    }
    return h + '</details></section>';
  }
  function bindSubject(el, state, redraw) {
    var form = el.querySelector('.subject-form');
    form.onsubmit = function (event) { event.preventDefault(); var data = new FormData(form), ask = Number(data.get('ask')), area = Number(data.get('area')); if (!isFinite(ask) || !isFinite(area) || ask <= 0 || area <= 0) return; state.subject = { ask:ask, area:area, parking:data.get('parking') }; state.subjectN = 50; redraw(); };
    form.querySelector('[data-reset-subject]').onclick = function () { state.subject = null; redraw(); };
    var more = el.querySelector('[data-more-similar]'); if (more) more.onclick = function () { state.subjectN = (state.subjectN || 50) + 50; redraw(); };
  }
  function bind(el, state, redraw) {
    var form = el.querySelector('.transaction-filters');
    function validateBounds() {
      [['from','to'],['areaMin','areaMax'],['floorMin','floorMax'],['ageMin','ageMax']].forEach(function(pair) {
        var lower=form.elements[pair[0]],upper=form.elements[pair[1]],a=lower.value,b=upper.value;
        var reversed=a!=='' && b!=='' && (lower.type==='date' ? a>b : Number(a)>Number(b));
        upper.setCustomValidity(reversed ? '範圍前後顛倒，請將上限改為不小於下限；日期結束日不能早於開始日。' : '');
      });
    }
    form.addEventListener('input',validateBounds);
    form.onsubmit = function (event) { event.preventDefault(); validateBounds(); if(!form.reportValidity())return; var next = {}; new FormData(form).forEach(function (value, key) { if (value !== '') next[key] = value; }); state.filters = next; redraw(); };
    form.querySelector('[data-reset-filters]').onclick = function () { state.filters = {}; redraw(); };
  }
  window.TransactionFilter = { filter:filtered, render:render, bind:bind, table:table, similar:similar, subjectView:subjectView, bindSubject:bindSubject, bindCases:bindCases, setContext:setContext, exportView:exportView, bindExport:bindExport, getCases:function () { return JSON.parse(JSON.stringify(caseStore)); }, setFavorite:function (key, value) { var item = caseStore[key]; if (!item) return; item.favorite = value; if (!item.favorite && !item.status && !item.reason) delete caseStore[key]; return persistCases(); }, removeCase:function (key) { delete caseStore[key]; return persistCases(); } };
  window.TransactionFilter.caseControl = caseControl;
  window.TransactionFilter.source = legacySource;
  window.TransactionFilter.reloadCases = reloadCases;
  window.TransactionFilter.getCases=scopedCases;
  window.TransactionFilter.reportSelection=reportSelection;
  window.TransactionFilter.autoInclude=autoInclude;
  window.TransactionFilter.reportKeys=function(){return reportKeys?Array.from(reportKeys):null;};
})();
