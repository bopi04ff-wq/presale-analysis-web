// 逐筆條件只作用於成交明細；缺漏值不推測。
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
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
  function bind(el, state, redraw) {
    var form = el.querySelector('.transaction-filters');
    form.onsubmit = function (event) { event.preventDefault(); var next = {}; new FormData(form).forEach(function (value, key) { if (value !== '') next[key] = value; }); state.filters = next; redraw(); };
    form.querySelector('[data-reset-filters]').onclick = function () { state.filters = {}; redraw(); };
  }
  window.TransactionFilter = { filter:filtered, render:render, bind:bind };
})();
