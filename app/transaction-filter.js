// 逐筆條件只作用於成交明細；缺漏值不推測。
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  var caseStore = Object.create(null), storageOK = true;
  try {
    var saved = JSON.parse(localStorage.getItem('ps_case_notes_v1') || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) Object.keys(saved).forEach(function (key) { var item = saved[key]; if (item && typeof item === 'object') caseStore[key] = { status: item.status === 'included' || item.status === 'excluded' ? item.status : '', reason: typeof item.reason === 'string' ? item.reason.slice(0, 300) : '' }; });
  } catch (e) { storageOK = false; }
  function caseKey(r, kind) {
    var id = kind === 'pre' ? r[16] : r[13];
    return Array.isArray(id) && id.length === 3 && id.every(function (x) { return typeof x === 'string' && x.length; }) ? JSON.stringify([kind].concat(id)) : null;
  }
  function caseControl(r, kind, prefix, i) {
    var key = caseKey(r, kind); if (!key) return '交易識別資料不足，無法安全註記';
    var item = caseStore[key] || { status:'', reason:'' }, name = prefix + '-' + i;
    return '<div class="case-control" data-case-key="' + esc(key) + '"><fieldset><legend class="sr-only">本筆納入或排除</legend><label><input type="radio" name="' + name + '" value="included" data-case-status' + (item.status === 'included' ? ' checked' : '') + '>納入</label><label><input type="radio" name="' + name + '" value="excluded" data-case-status' + (item.status === 'excluded' ? ' checked' : '') + '>排除</label></fieldset><label>原因<input type="text" maxlength="300" data-case-reason value="' + esc(item.reason) + '"></label><button type="button" data-case-clear>清除此筆</button></div>';
  }
  function bindCases(el) {
    function sync(key) {
      var item = caseStore[key] || { status:'', reason:'' };
      el.querySelectorAll('[data-case-key]').forEach(function (box) {
        if (box.getAttribute('data-case-key') !== key) return;
        box.querySelectorAll('[data-case-status]').forEach(function (radio) { radio.checked = radio.value === item.status; });
        var reason = box.querySelector('[data-case-reason]'); if (reason !== document.activeElement) reason.value = item.reason;
      });
    }
    function save(key, patch) {
      var item = caseStore[key] || { status:'', reason:'' }; Object.keys(patch).forEach(function (k) { item[k] = patch[k]; });
      if (!item.status && !item.reason) delete caseStore[key]; else caseStore[key] = item;
      try { localStorage.setItem('ps_case_notes_v1', JSON.stringify(caseStore)); storageOK = true; } catch (e) { storageOK = false; }
      el.querySelectorAll('.case-storage').forEach(function (notice) { notice.textContent = storageOK ? '納入／排除與原因只存此瀏覽器；清除瀏覽器資料可能遺失。' : '瀏覽器儲存不可用，註記僅保留在目前頁面，重新整理會遺失。'; });
      sync(key);
    }
    el.addEventListener('change', function (event) { var target = event.target, box = target.closest('[data-case-key]'); if (box && target.hasAttribute('data-case-status')) save(box.getAttribute('data-case-key'), { status:target.value }); });
    el.addEventListener('input', function (event) { var target = event.target, box = target.closest('[data-case-key]'); if (box && target.hasAttribute('data-case-reason')) save(box.getAttribute('data-case-key'), { reason:target.value }); });
    el.addEventListener('click', function (event) { var target = event.target, box = target.closest('[data-case-key]'); if (box && target.hasAttribute('data-case-clear')) { event.preventDefault(); save(box.getAttribute('data-case-key'), { status:'', reason:'' }); } });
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
      input('from','成交日（起）','date') + input('to','成交日（迄）','date') + input('areaMin','坪數（最小）','number','0.1') + input('areaMax','坪數（最大）','number','0.1') + input('floorMin','樓層（最低）','number','1') + input('floorMax','樓層（最高）','number','1') + input('ageMin','成交時屋齡（最小）','number','1') + input('ageMax','成交時屋齡（最大）','number','1') + options('type','建物型態',choices('type')) + options('layout','格局（房／廳／衛）',choices('layout')) + options('parking','車位', [['yes','有車位'],['no','無車位'],['unknown','不詳']]) + '</div><div class="filter-actions"><button type="submit">套用篩選</button><button type="button" data-reset-filters>清除條件</button></div><p class="note">坪數為不含車位面積；屋齡以成交年份減完工年份概估。欄位缺漏不會符合數值條件；預售屋多未提供完工年份。車位依交易標的判斷，其他標示不詳。</p></details><p class="note filter-count">原始 ' + sourceTotal + ' 筆；既有特殊交易及房型條件後 ' + rows.length + ' 筆；逐筆篩選後 ' + count + ' 筆。篩選僅影響成交明細。</p></form>';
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
      return '<tr><td>' + date(x.date) + '</td><td>' + number(pre ? r[4] : r[2], ' 萬') + '</td><td>' + number(pre ? r[5] : r[3], ' 萬/坪') + '</td><td>' + (x.floor == null ? '不詳或整棟' : esc(x.floor) + ' 樓') + '</td><td>' + (x.age == null ? '不詳' : '約 ' + x.age + ' 年') + '</td><td>' + number(x.area, ' 坪') + '</td><td>' + esc(parking) + '</td><td>' + flags + (note ? '<br>備註（節錄）：' + esc(note) : '') + '</td><td>' + caseControl(r, kind, buttonAttr ? 'similar' : 'main', i) + '</td>' + (pre ? '<td><button type="button" ' + (buttonAttr || 'data-table-row') + '="' + i + '">查看細節</button></td>' : '') + '</tr>';
    }).join('');
    return h + '</tbody></table></div><p class="note case-storage">' + (storageOK ? '納入／排除與原因只存此瀏覽器；清除瀏覽器資料可能遺失。' : '瀏覽器儲存不可用，註記僅保留在目前頁面，重新整理會遺失。') + '</p><p class="note">總價含車位；單價及坪數不含車位。成交時屋齡按完工年份估算；車位金額未申報或無法拆分時待確認。特殊條件依資料及現有規則標記。</p>';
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
    var h = '<section class="subject-compare"><details' + (subject ? ' open' : '') + '><summary>本案與相近成交</summary><form class="subject-form"><div class="filter-grid"><label>本案開價（萬）<input name="ask" type="number" min="0.01" step="0.01" required value="' + (subject ? esc(subject.ask) : '') + '"></label><label>本案不含車位坪數<input name="area" type="number" min="0.01" step="0.01" required value="' + (subject ? esc(subject.area) : '') + '"></label><label>車位條件<select name="parking">' + [['','不限定'],['yes','有車位'],['no','無車位'],['unknown','不詳']].map(function (x) { return '<option value="' + x[0] + '"' + (subject && subject.parking === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label></div><div class="filter-actions"><button type="submit">查看相近成交</button><button type="button" data-reset-subject>清除本案</button></div></form><p class="note">資料只留在目前瀏覽器頁面，不上傳、不放網址；關閉或重新整理頁面後清除。相近條件為本案坪數上下 20%，車位依選擇篩選，並沿用目前明細篩選；僅供人工比較，不提供估價或合理價結論。</p>';
    if (subject) {
      h += '<div class="subject-summary"><strong>本案開價 ' + esc(subject.ask) + ' 萬</strong>｜不含車位 ' + esc(subject.area) + ' 坪｜車位：' + names[subject.parking] + '｜單價與車位拆分：待確認</div><p class="note">相近成交 ' + matches.length + ' 筆；坪數 ' + (subject.area * 0.8).toFixed(2) + '～' + (subject.area * 1.2).toFixed(2) + ' 坪。</p>';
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
    form.onsubmit = function (event) { event.preventDefault(); var next = {}; new FormData(form).forEach(function (value, key) { if (value !== '') next[key] = value; }); state.filters = next; redraw(); };
    form.querySelector('[data-reset-filters]').onclick = function () { state.filters = {}; redraw(); };
  }
  window.TransactionFilter = { filter:filtered, render:render, bind:bind, table:table, similar:similar, subjectView:subjectView, bindSubject:bindSubject, bindCases:bindCases };
})();
