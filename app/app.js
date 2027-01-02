// 預售屋行情簿：純前端，資料來自 data/index.json 與 data/<縣市代碼>.json
(function () {
  'use strict';
  var $app = document.getElementById('app');
  var S = { idx: null, meta: null, byId: {}, shards: {}, q: '', county: '', sort: 'cnt', min10: true, shown: 40,
            cmp: [], proj: { tab: 'trend', room: 'all', excl: true, dong: null, listN: 50 }, cmpMode: 'idx' };
  var FLAGNAME = { 1: '親友交易', 2: '店面', 4: '一樓', 8: '車位單賣', 16: '解約', 32: '安置住宅', 64: '含裝潢家具', 128: '建商地主', 256: '單價缺漏', 512: '透天整棟' };
  var COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];

  /* ---------- 小工具 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function n0(x) { return x == null ? '資料不足' : Math.round(x).toLocaleString('en-US'); }
  function n1(x) { return x == null ? '資料不足' : x.toFixed(1); }
  function noMatches() { return '查無符合目前條件的資料。可能是資料期間內沒有成交，或記載不完整；不代表未售出或沒有價值。'; }
  function median(a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function quant(a, p) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), i = (b.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return b[lo] + (b[hi] - b[lo]) * (i - lo); }
  function ds(d) { var s = String(d); return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8); }
  function showDataTimes(meta, latest, label, cancelTracked) {
    var el = document.getElementById('dataTimes');
    function date(value) { return /^\d{8}$/.test(String(value || '')) ? ds(value) : '未提供'; }
    el.textContent = '資料產製日：' + (meta.built || '未提供') + '｜資料涵蓋交易期間（含特殊交易）：' + date(meta.date_min) + ' 至 ' + date(meta.date_max) + '｜' + label + '最近一筆成交日（含特殊交易，' + (cancelTracked === false ? '解約未辨識' : '排除已標記解約') + '）：' + date(latest) + '。最近月份的登錄可能尚未完整。';
    el.innerHTML = '<details class="page-help"><summary>資料說明</summary><p>'+esc(el.textContent)+'</p></details>';
    el.hidden = false;
  }
  function ml(m) { var s = String(m); return s.slice(0, 4) + '/' + s.slice(4, 6); }
  function flagTags(f) { var o = ''; Object.keys(FLAGNAME).forEach(function (k) { if (f & k) o += '<span class="tag' + (k < 512 && k != 4 ? ' flag' : '') + '">' + FLAGNAME[k] + '</span>'; }); return o; }
  function unitCounts(rows, priceIndex, flagIndex, mask, exclude, positiveOnly) {
    var s = { total: 0, included: 0, excluded: 0, missing: 0, reasons: {} };
    rows.forEach(function (r) {
      var missing = r[priceIndex] == null || (positiveOnly && r[priceIndex] <= 0), flags = exclude ? r[flagIndex] & mask : 0;
      s.total++; if (missing) s.missing++;
      if (flags) { s.excluded++; for (var bit = 1; bit <= mask; bit *= 2) if (flags & bit) s.reasons[bit] = (s.reasons[bit] || 0) + 1; }
      else if (!missing) s.included++;
    });
    return s;
  }
  function unitReasons(s, names) {
    var keys = Object.keys(s.reasons || {});
    return keys.length ? keys.map(function (k) { return esc(names[k] || '其他') + ' ' + n0(s.reasons[k]); }).join('、') : '無';
  }
  function unitCountText(s, names) {
    if (!s) return '筆數資料未提供';
    return '計入 ' + n0(s.included) + ' 筆、排除 ' + n0(s.excluded) + ' 筆、單價缺漏或不可用 ' + n0(s.missing) + ' 筆；排除原因：' + unitReasons(s, names) + '。缺漏與排除可能重疊，排除原因可重複。';
  }
  function save() { try { localStorage.setItem('ps_cmp', JSON.stringify(S.cmp)); } catch (e) {} }
  function load() { try { var v = JSON.parse(localStorage.getItem('ps_cmp') || '[]'); if (Array.isArray(v)) S.cmp = v.filter(function (x) { return S.byId[x]; }).slice(0, 4); } catch (e) {} }
  function fetchJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }
  function shard(c) {
    if (S.shards[c]) return Promise.resolve(S.shards[c]);
    return fetchJSON('data/' + c + '.json').then(function (arr) { var m = {}; arr.forEach(function (p) { m[p.id] = p.rows; }); S.shards[c] = m; return m; });
  }
  function rowsOf(id) { var p = S.byId[id]; return shard(p.c).then(function (m) { return m[id]; }); }
  var MASK = 511;
  function roomOf(r) { return parseInt(String(r[7]).split('/')[0], 10) || 0; }
  function filt(rows, o) {
    return rows.filter(function (r) {
      if (o.excl && (r[10] & MASK)) return false;
      if (o.room !== 'all') { var k = roomOf(r); if (o.room === '1' && k > 1) return false; if (o.room === '2' && k !== 2) return false; if (o.room === '3' && k !== 3) return false; if (o.room === '4' && k < 4) return false; }
      return true;
    });
  }
  function monthStats(rows, minN) {
    var g = {};
    rows.forEach(function (r) { if (r[5] == null) return; var m = Math.floor(r[0] / 100); (g[m] = g[m] || []).push(r[5]); });
    var out = {};
    Object.keys(g).forEach(function (m) { var a = g[m]; out[m] = { n: a.length, med: median(a), q1: quant(a, .25), q3: quant(a, .75) }; });
    return out;
  }

  /* ---------- 圖 ---------- */
  function spark(series, w, h) {
    var pts = [], i, vals = series.filter(function (v) { return v != null; });
    if (vals.length < 2) return '<span class="small muted">資料不足，無走勢</span>';
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), rg = (hi - lo) || 1, d = '', pen = false, last = null;
    for (i = 0; i < series.length; i++) {
      if (series[i] == null) { pen = false; continue; }
      var x = (i / (series.length - 1)) * (w - 6) + 3, y = h - 3 - ((series[i] - lo) / rg) * (h - 6);
      d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true; last = [x, y];
    }
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linejoin="round"/><circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.6" fill="var(--accent)"/></svg>';
  }
  function chartTable(opt) {
    var valueLabel = opt.valueLabel || '單價（萬/坪）';
    var h = '<details class="chart-data"><summary>查看圖表數字表</summary><div class="chart-table-wrap" role="region" aria-label="圖表數字表，可左右捲動" tabindex="0"><table><caption>' + esc(opt.aria || '圖表') + '：月份、數值與筆數</caption><thead><tr><th scope="col">月份</th><th scope="col">資料</th><th scope="col">' + esc(valueLabel) + '</th><th scope="col">筆數</th><th scope="col">說明</th></tr></thead><tbody>';
    opt.labels.forEach(function (label, i) { opt.series.forEach(function (series, si) {
      var point = series.pts.find(function (p) { return p.i === i; }), count = point ? point.n : (opt.series.length === 1 && opt.counts ? opt.counts[i] || 0 : 0);
      var value = point && point.med != null ? n1(point.med) : (count ? '資料不足，未計算' : '資料期間內無可計算成交');
      var note = (count && count < (opt.minN || 3) ? '筆數少，不連線。' : '') + (opt.partial === i ? '最近月份可能未完整。' : '');
      h += '<tr><th scope="row">' + esc(label) + '</th><td>' + esc(series.name || ('資料 ' + (si + 1))) + '</td><td>' + value + '</td><td>' + n0(count) + '</td><td>' + (note || '無其他說明') + '</td></tr>';
    }); });
    return h + '</tbody></table></div></details>';
  }
  // series: [{color,pts:[{i,med,q1,q3,n}]}]; xs: 月份索引 0..N-1 對應 labels
  function chartHTML(opt) {
    var W = opt.width || 340, H = opt.height || 220, L = 40, R = 10, T = 8, B = 26, barH = opt.bars ? 30 : 0;
    var pw = W - L - R, ph = H - T - B - barH - (barH ? 6 : 0), N = opt.labels.length;
    var vals = [];
    opt.series.forEach(function (s) { s.pts.forEach(function (p) { if (p.med == null) return; vals.push(p.med); if (opt.band) { if (p.q1 != null) vals.push(p.q1); if (p.q3 != null) vals.push(p.q3); } }); });
    if (!vals.length) return '<p class="note">目前條件下，資料期間內沒有可畫出的單價資料；可能筆數不足或資料缺漏，不代表未售出或沒有價值。</p>' + chartTable(opt);
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * .12 || (hi * .05) || 1; lo -= pad; hi += pad;
    var step = niceStep((hi - lo) / 4); var t0 = Math.ceil(lo / step) * step, ticks = []; for (var t = t0; t <= hi; t += step) ticks.push(t);
    function X(i) { return L + (N <= 1 ? pw / 2 : (i / (N - 1)) * pw); }
    function Y(v) { return T + ph - ((v - lo) / (hi - lo)) * ph; }
    var o = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opt.aria || '單價走勢圖') + '" data-w="' + W + '">';
    ticks.forEach(function (v) { o += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text class="ax" x="' + (L - 5) + '" y="' + (Y(v) + 3.5).toFixed(1) + '" text-anchor="end">' + (step < 1 ? v.toFixed(1) : Math.round(v)) + '</text>'; });
    if (opt.partial != null) { var px = X(opt.partial) - (pw / Math.max(N - 1, 1)) / 2; o += '<rect x="' + Math.max(px, L).toFixed(1) + '" y="' + T + '" width="' + (W - R - Math.max(px, L)).toFixed(1) + '" height="' + ph + '" fill="var(--line)" opacity=".35"/>'; }
    opt.series.forEach(function (s) {
      var pts = s.pts.filter(function (p) { return p.med != null && p.n >= (opt.minN || 3); }).slice().sort(function (a, b) { return a.i - b.i; }), groups = [];
      pts.forEach(function (point) { var last = groups[groups.length - 1]; if (!last || point.i !== last[last.length - 1].i + 1) groups.push([point]); else last.push(point); });
      groups.forEach(function (group) {
        if (group.length < 2) return;
        if (opt.band && group.every(function (p) { return p.q1 != null && p.q3 != null; })) {
          var up = group.map(function (p) { return X(p.i).toFixed(1) + ' ' + Y(p.q3).toFixed(1); }), dn = group.slice().reverse().map(function (p) { return X(p.i).toFixed(1) + ' ' + Y(p.q1).toFixed(1); });
          o += '<path data-chart-band d="M' + up.join('L') + 'L' + dn.join('L') + 'Z" fill="' + s.color + '" opacity=".16"/>';
        }
        o += '<path data-chart-line d="M' + group.map(function (p) { return X(p.i).toFixed(1) + ' ' + Y(p.med).toFixed(1); }).join('L') + '" fill="none" stroke="' + s.color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      });
      s.pts.forEach(function (p) {
        if (p.med == null) return;
        var thin = p.n < (opt.minN || 3);
        o += '<circle cx="' + X(p.i).toFixed(1) + '" cy="' + Y(p.med).toFixed(1) + '" r="' + (thin ? 2.6 : (opt.dots ? 3 : 2)) + '" fill="' + (thin ? 'var(--paper)' : s.color) + '" stroke="' + s.color + '" stroke-width="1.3"/>';
      });
    });
    if (barH) {
      var cmax = Math.max.apply(null, opt.counts.map(function (c) { return c || 0; })) || 1, by = T + ph + 6, bw = Math.max(2, pw / N - 2);
      opt.counts.forEach(function (c, i) { if (c) { var hh = Math.max(1, (c / cmax) * barH); o += '<rect x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + (by + barH - hh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" fill="var(--muted)" opacity=".5"/>'; } });
    }
    var yb = H - 8, every = Math.max(1, Math.round(N / 5));
    opt.labels.forEach(function (lb, i) { if (i % every === 0 || i === N - 1) { if (i === N - 1 || N - 1 - i >= every * .6) o += '<text class="ax" x="' + X(i).toFixed(1) + '" y="' + yb + '" text-anchor="middle">' + lb + '</text>'; } });
    o += '<line id="cross" x1="0" x2="0" y1="' + T + '" y2="' + (T + ph + (barH ? barH + 6 : 0)) + '" stroke="var(--ink)" stroke-width="1" opacity="0"/>';
    o += '</svg>';
    return o + chartTable(opt);
  }
  function niceStep(r) { var p = Math.pow(10, Math.floor(Math.log10(r))), f = r / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }
  // 觸控、滑鼠與鍵盤都可選擇月份；數字表可獨立閱讀。
  function bindPick(box, N, L, R, W, cb, labels) {
    var svg = box.querySelector('svg'); if (!svg || !N) return;
    var selected = 0;
    svg.setAttribute('role', 'slider'); svg.setAttribute('tabindex', '0'); svg.setAttribute('aria-orientation', 'horizontal');
    svg.setAttribute('aria-valuemin', '1'); svg.setAttribute('aria-valuemax', String(N)); svg.setAttribute('aria-valuenow', '1');
    svg.setAttribute('aria-valuetext', (labels && labels[0] ? labels[0] : '第 1 個月份') + '；使用左右方向鍵選擇月份');
    function apply(i) {
      selected = Math.max(0, Math.min(N - 1, i));
      var pw = W - L - R, cx = L + (N <= 1 ? pw / 2 : (selected / (N - 1)) * pw), c = svg.querySelector('#cross');
      c.setAttribute('x1', cx); c.setAttribute('x2', cx); c.setAttribute('opacity', '.5');
      svg.setAttribute('aria-valuenow', String(selected + 1)); svg.setAttribute('aria-valuetext', labels && labels[selected] ? labels[selected] : '第 ' + (selected + 1) + ' 個月份'); cb(selected);
    }
    function pick(ev) { var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, pw = W - L - R; apply(Math.round(((x - L) / pw) * (N - 1))); }
    svg.addEventListener('pointerdown', pick); svg.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || e.buttons) pick(e); });
    svg.addEventListener('keydown', function (e) { var next = selected; if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next--; else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next++; else if (e.key === 'Home') next = 0; else if (e.key === 'End') next = N - 1; else return; e.preventDefault(); apply(next); });
  }

  /* ---------- 首頁 ---------- */
  function openReport(address) {
    try { sessionStorage.setItem('ps_one_address_request',address); }
    catch(e) { window.alert('本機儲存不可用，請開啟報告頁填寫門牌。');return; }
    location.href='report.html';
  }
  window.OpenAddressReport=openReport;
  function landing() {
    document.getElementById('dataTimes').hidden=true;document.getElementById('resaleNotice').hidden=true;
    var kind='resale',history=window.SearchHistory.read();
    $app.innerHTML='<section class="home-hero"><h1>今天要查哪一間？</h1><form id="home-search"><label class="sr-only" for="home-query">地址、路名或建案</label><div class="home-search-row"><input id="home-query" type="search" maxlength="60" placeholder="輸入地址或路名" autocomplete="off"><button>查行情</button></div></form><div class="home-mode" role="group" aria-label="查詢類型"><button type="button" data-home-kind="resale" aria-pressed="true">中古屋</button><button type="button" data-home-kind="pre" aria-pressed="false">預售屋</button></div></section>'+(history.length?'<section id="recent-searches" class="recent-searches"><div class="recent-head"><h2>最近查過</h2><button id="recent-clear" type="button">清除紀錄</button></div><ul>'+history.map((x,i)=>'<li><button type="button" data-recent="'+i+'"><b>'+esc(x.q)+'</b><small>'+(x.kind==='pre'?'預售屋':'中古屋')+'</small></button></li>').join('')+'</ul><p class="note" id="recent-status" role="status"></p></section>':'')+'<nav class="home-shortcuts" aria-label="快速開始"><a href="report.html"><div><b>做一份分析書給屋主</b><span>4 步驟完成</span></div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a></nav>';
    function search(q,k){if(k==='pre'){S.q=q;S.shown=40;location.hash='pre';}else{window.PSR.search(q);location.hash='r';}}
    function completeAddress(q){var n=window.ReportSearch.normal(q);return !!window.ReportSearch.parts(n).house&&/號[地下室之B\d〇零一二三四五六七八九十百千樓層Ff,，-]*$/.test(n);}
    function primary(q,k){if(completeAddress(q))openReport(q);else search(q,k);}
    var input=document.getElementById('home-query');
    document.getElementById('home-search').onsubmit=function(e){e.preventDefault();primary(input.value.trim(),kind);};
    input.oninput=function(){input.setCustomValidity('');document.querySelector('#home-search button').textContent=completeAddress(input.value)?'出報告':'查行情';};
    var market=document.createElement('a');market.id='home-market';market.href='#r';market.textContent='只查行情';document.getElementById('home-search').after(market);
    market.onclick=function(e){e.preventDefault();search(input.value.trim(),kind);};
    window.AddressSuggest(document.getElementById('home-query'));
    var reportLink=$app.querySelector('.home-shortcuts a');reportLink.querySelector('span').textContent='一個門牌，自動完成';
    reportLink.onclick=function(e){var q=input.value.trim();if(!q)return;e.preventDefault();openReport(q);};
    $app.querySelectorAll('[data-home-kind]').forEach(function(b){b.onclick=function(){kind=b.dataset.homeKind;$app.querySelectorAll('[data-home-kind]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.getElementById('home-query').placeholder=kind==='pre'?'輸入建案名稱、區域或路名':'輸入地址或路名';};});
    $app.querySelectorAll('[data-recent]').forEach(function(b){b.onclick=function(){var item=history[Number(b.dataset.recent)];search(item.q,item.kind);};});
    var clear=document.getElementById('recent-clear');if(clear)clear.onclick=function(){if(window.SearchHistory.clear())document.getElementById('recent-searches').remove();else document.getElementById('recent-status').textContent='瀏覽器無法清除紀錄，請檢查儲存設定後再試。';};
  }
  function listFiltered() {
    var q = S.q.trim().toLowerCase();
    var a = S.idx.filter(function (p) {
      if (S.min10 && p.t < 10) return false;
      if (S.county && p.c !== S.county) return false;
      if (q && (p.n + p.cn + p.d + p.a).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var cmp = { cnt: function (x, y) { return y.t - x.t; }, hi: function (x, y) { return (y.m || 0) - (x.m || 0); }, lo: function (x, y) { return (x.m == null) - (y.m == null) || (x.m || 0) - (y.m || 0); }, new: function (x, y) { return y.hi - x.hi; } }[S.sort];
    return a.sort(cmp);
  }
  function renderHome() {
    var m = S.meta, months = m.months, a = listFiltered();
    var h = window.PSR.seg('pre') + '<h1>找一個預售屋建案，看它實際賣多少</h1><p class="lede">全台 ' + n0(m.projects) + ' 個建案、' + n0(m.total) + ' 筆預售屋成交，交易日 ' + ml(months[0]) + ' 至 ' + ml(months[months.length - 1]) + '。親友交易、店面、一樓、車位單賣、解約等已另外標出，預設不計入行情。</p>';
    h += '<div class="search"><input id="q" type="search" placeholder="輸入建案名稱、區域或路名" value="' + esc(S.q) + '" aria-label="搜尋建案"></div>';
    h += '<div class="row"><select id="county" aria-label="縣市"><option value="">全部縣市</option>' + m.counties.map(function (c) { return '<option value="' + c.c + '"' + (S.county === c.c ? ' selected' : '') + '>' + c.n + '（' + c.k + '）</option>'; }).join('') + '</select>' +
      '<select id="sort" aria-label="排序">' + [['cnt', '成交筆數多到少'], ['hi', '單價高到低'], ['lo', '單價低到高'], ['new', '最近有成交']].map(function (o) { return '<option value="' + o[0] + '"' + (S.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<label class="switch"><input id="min10" type="checkbox"' + (S.min10 ? ' checked' : '') + '>只看成交 10 筆以上</label></div>';
    h += '<div class="count-line" id="cnt">符合 ' + n0(a.length) + ' 個建案</div><div class="list" id="list"></div><div id="moreWrap"></div>';
    $app.innerHTML = h;
    document.getElementById('q').addEventListener('input', debounce(function (e) { S.q = e.target.value; S.shown = 40; drawList(); }, 160));
    document.getElementById('county').addEventListener('change', function (e) { S.county = e.target.value; S.shown = 40; drawList(); });
    document.getElementById('sort').addEventListener('change', function (e) { S.sort = e.target.value; S.shown = 40; drawList(); });
    document.getElementById('min10').addEventListener('change', function (e) { S.min10 = e.target.checked; S.shown = 40; drawList(); });
    drawList();
  }
  function drawList() {
    var a = listFiltered(), el = document.getElementById('list'); if (!el) return;
    if(a.length && S.q.trim())window.SearchHistory.add(S.q,'pre');
    document.getElementById('cnt').textContent = '符合 ' + n0(a.length) + ' 個建案';
    el.innerHTML = a.slice(0, S.shown).map(function (p) {
      var on = S.cmp.indexOf(p.id) >= 0;
      return '<div class="card" data-id="' + p.id + '"><div><div class="nm"><a href="#p-' + p.id + '" style="color:inherit;text-decoration:none">' + esc(p.n) + '</a> ' + window.DataQuality.tag(window.DataQuality.hasMissing(p.n,p.a,p.cn,p.d)) + '</div><div class="meta">' + esc(p.cn + ' ' + p.d) + ' · ' + n0(p.t) + ' 筆' + (p.mrt ? ' <span class="tag mrt">本區有捷運站</span>' : '') + '</div><div class="meta sample-counts">單價：' + unitCountText(p.sc, FLAGNAME) + '</div></div>' +
        '<div class="px"><b>' + n1(p.m) + '</b> <span>萬/坪</span></div>' +
        '<div class="spark">' + (p.s ? spark(p.s, 150, 30) : '<span class="small muted">成交少於 10 筆，不畫走勢</span>') + '<span style="flex:1"></span><button class="cmpbtn" data-cmp="' + p.id + '" aria-pressed="' + on + '">' + (on ? '已加入比較' : '＋比較') + '</button></div></div>';
    }).join('') || '<p class="note">' + noMatches() + ' 試試放寬條件，或取消「只看成交 10 筆以上」。</p>';
    document.getElementById('moreWrap').innerHTML = a.length > S.shown ? '<button class="more" id="more">再顯示 40 個（還有 ' + n0(a.length - S.shown) + ' 個）</button>' : '';
    var mb = document.getElementById('more'); if (mb) mb.addEventListener('click', function () { S.shown += 40; drawList(); });
    el.querySelectorAll('[data-cmp]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); toggleCmp(b.getAttribute('data-cmp')); drawList(); }); });
    el.querySelectorAll('.card').forEach(function (c) { c.addEventListener('click', function (e) { if (e.target.closest('button,a')) return; location.hash = 'p-' + c.getAttribute('data-id'); }); });
  }
  function debounce(f, t) { var h; return function (e) { clearTimeout(h); h = setTimeout(function () { f(e); }, t); }; }
  function toggleCmp(id) {
    var i = S.cmp.indexOf(id);
    if (i >= 0) S.cmp.splice(i, 1); else { if (S.cmp.length >= 4) { toast('最多比較 4 個建案'); return; } S.cmp.push(id); }
    save(); drawTray();
  }
  function toast(t) { var s = document.getElementById('sheet'); s.hidden = false; s.innerHTML = '<div class="box"><p>' + esc(t) + '</p><button class="more" id="ok">知道了</button></div>'; document.getElementById('ok').onclick = closeSheet; }
  function closeSheet() { var s = document.getElementById('sheet'); s.hidden = true; s.innerHTML = ''; }
  function drawTray() {
    var t = document.getElementById('tray');
    if (!S.cmp.length || location.hash === '#compare') { t.hidden = true; return; }
    t.hidden = false;
    t.innerHTML = '<div class="in"><span>已選 ' + S.cmp.length + ' 個建案</span><span><button class="clear" id="clr">清除</button> <button id="go">比較</button></span></div>';
    document.getElementById('clr').onclick = function () { S.cmp = []; save(); drawTray(); route(); };
    document.getElementById('go').onclick = function () { location.hash = 'compare'; };
  }

  /* ---------- 建案頁 ---------- */
  function renderProject(id) {
    var p = S.byId[id]; if (!p) { $app.innerHTML = '<p>找不到這個建案。' + noMatches() + ' <a href="#">回首頁</a></p>'; return; }
    showDataTimes(S.meta, p.latest, '本建案');
    $app.innerHTML = '<a class="back" href="#pre">← 回建案列表</a><p class="loading">載入 ' + esc(p.n) + ' 的成交資料…</p>';
    rowsOf(id).then(function (rows) { if (location.hash !== '#p-' + id) return; var saved = window.Favorites.consumeFilter('pre', id); if (saved) { S.proj.filterId=id; S.proj.filters=saved.filters; S.proj.excl=saved.excludeSpecial; S.proj.room=saved.room; S.proj.tab='list'; S.proj.subject=saved.similarity ? {ask:null,area:saved.similarity.area,parking:saved.similarity.parking} : null; } drawProject(p, rows); }).catch(function (e) { $app.innerHTML = '<p>資料載入失敗：' + esc(e.message) + '。請重新整理。</p>'; });
  }
  function drawProject(p, rows) {
    var P = S.proj, f = filt(rows, P), vals = f.map(function (r) { return r[5]; }).filter(function (v) { return v != null; });
    var eligible = filt(rows, { excl: false, room: P.room }), counts = unitCounts(eligible, 5, 10, MASK, P.excl, false);
    var tot = f.map(function (r) { return r[4]; }), on = S.cmp.indexOf(p.id) >= 0;
    var h = '<a class="back" href="#pre">← 回建案列表</a><div class="phead"><h1>' + esc(p.n) + '</h1><div class="muted small">' + esc(p.cn + ' ' + p.d) + ' · ' + esc(p.a) + '</div><div>' + (p.mrt ? '<span class="tag mrt">本區有捷運站</span>' : '') + '<span class="tag info-note">成交 ' + ds(p.lo) + ' ～ ' + ds(p.hi) + '</span> <button class="cmpbtn" id="cmpThis" aria-pressed="' + on + '">' + (on ? '已加入比較' : '＋加入比較') + '</button> <button class="cmpbtn" id="favProject" aria-pressed="' + window.Favorites.hasProject(p.id) + '">' + (window.Favorites.hasProject(p.id) ? '已收藏建案' : '收藏建案') + '</button><span id="favorite-status" class="note" role="status"></span></div></div>';
    h += window.DataQuality.notice(window.DataQuality.hasMissing(p.n,p.a,p.cn,p.d) || rows.some(function (r) { return window.DataQuality.rowHasMissing(r,'pre'); }));
    h += '<div class="tiles"><div class="tile"><div class="k">單價中位數</div><div class="v">' + n1(median(vals)) + ' <small>萬/坪</small></div></div><div class="tile"><div class="k">單價 P10～P90</div><div class="v" style="font-size:16px">' + n1(quant(vals, .1)) + '～' + n1(quant(vals, .9)) + '</div></div>' +
      '<div class="tile"><div class="k">總價中位數</div><div class="v">' + n0(median(tot)) + ' <small>萬</small></div></div><div class="tile"><div class="k">單價計入／符合房型</div><div class="v">' + n0(counts.included) + ' <small>／ ' + n0(counts.total) + '</small></div></div></div>';
    h += '<p class="note sample-counts">單價統計（符合目前房型）：' + unitCountText(counts, FLAGNAME) + ' 其他房型未納入 ' + n0(rows.length - eligible.length) + ' 筆；總價另包含符合篩選但單價缺漏的資料。</p>';
    h += verdictPre(p, vals);
    h += '<div class="row"><label class="switch"><input id="excl" type="checkbox"' + (P.excl ? ' checked' : '') + '>排除特殊交易</label><div class="chips" role="group" aria-label="房型">' +
      [['all', '全部房型'], ['1', '套房～1房'], ['2', '2 房'], ['3', '3 房'], ['4', '4 房以上']].map(function (o) { return '<button class="chip" data-room="' + o[0] + '" aria-pressed="' + (P.room === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    h += '<div class="tabs" role="tablist">' + [['trend', '走勢'], ['sales', '銷售表'], ['list', '明細'], ['about', '說明']].map(function (t) { return '<button class="tab" role="tab" data-tab="' + t[0] + '" aria-selected="' + (P.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div><div class="panel" id="panel"></div>';
    $app.innerHTML = h;
    document.getElementById('excl').onchange = function (e) { P.excl = e.target.checked; drawProject(p, rows); };
    document.getElementById('cmpThis').onclick = function () { toggleCmp(p.id); drawProject(p, rows); };
    document.getElementById('favProject').onclick = function () { var ok = window.Favorites.toggleProject(p), button = document.getElementById('favProject'), on = window.Favorites.hasProject(p.id); button.setAttribute('aria-pressed',on); button.textContent = on ? '已收藏建案' : '收藏建案'; document.getElementById('favorite-status').textContent = ok ? '' : '瀏覽器儲存不可用，收藏可能無法保留。'; };
    $app.querySelectorAll('[data-room]').forEach(function (b) { b.onclick = function () { P.room = b.getAttribute('data-room'); drawProject(p, rows); }; });
    $app.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { P.tab = b.getAttribute('data-tab'); drawProject(p, rows); }; });
    var el = document.getElementById('panel');
    ({ trend: tabTrend, sales: tabSales, list: tabList, about: tabAbout })[P.tab](el, p, rows, f);
  }
  function verdictPre(p, vals) {
    var me = median(vals), opts = S.proj, shard = S.shards[p.c] || {};
    var room = { all: '全部房型', '1': '套房～1房', '2': '2房', '3': '3房', '4': '4房以上' }[opts.room];
    var condition = room + '、' + (opts.excl ? '排除特殊交易' : '包含特殊交易') + '；僅計有單價的成交';
    var candidates = S.idx.filter(function (x) { return x.c === p.c && x.d === p.d && x.id !== p.id && x.t >= 10 && shard[x.id]; }), eligiblePeers = [];
    candidates.forEach(function (x) { eligiblePeers = eligiblePeers.concat(filt(shard[x.id], { excl: false, room: opts.room })); });
    var peers = candidates.map(function (x) {
      var prices = filt(shard[x.id], opts).map(function (r) { return r[5]; }).filter(function (v) { return v != null; });
      return { med: median(prices), count: prices.length };
    }).filter(function (x) { return x.med != null; });
    var count = peers.reduce(function (sum, x) { return sum + x.count; }, 0), out;
    if (me == null) out = '本案符合條件且有單價的成交 0 筆；同區其他原始成交 10 筆以上的建案，符合條件者 ' + peers.length + ' 個、共 ' + count + ' 筆，無法比較。';
    else if (peers.length < 3) out = '本案 ' + vals.length + ' 筆；同區其他原始成交 10 筆以上的建案，符合條件者只有 ' + peers.length + ' 個、共 ' + count + ' 筆，不足 3 個建案，無法比較。';
    else { var pm = median(peers.map(function (x) { return x.med; })), d = (me / pm - 1) * 100; out = '本案 ' + vals.length + ' 筆，中位單價 <b class="num">' + n1(me) + '</b> 萬/坪；同區其他原始成交 10 筆以上的 ' + peers.length + ' 個建案共 ' + count + ' 筆，各建案中位數的中位數為 ' + n1(pm) + ' 萬/坪，' + (Math.abs(d) < 3 ? '兩者差不多' : (d > 0 ? '本案<b>高 ' : '本案<b>低 ') + Math.abs(d).toFixed(0) + '%</b>') + '。'; }
    var warn = vals.length > 0 && vals.length < 8 ? '本案符合條件的成交偏少。' : '';
    return '<div class="verdict"><b>一句話：</b>' + out + '<br><span class="muted small">比較條件：' + condition + '。同區候選建案單價：' + unitCountText(unitCounts(eligiblePeers, 5, 10, MASK, opts.excl, false), FLAGNAME) + ' 預售屋單價含公設，也受樓層、棟別、交屋時間影響，不一定代表貴或便宜。</span>' + (warn ? '<br><span class="warnline">' + warn + '</span>' : '') + '</div>';
  }
  function tabTrend(el, p, rows, f) {
    var P = S.proj, M = S.meta.months, i0 = M.indexOf(Math.floor(p.lo / 100)), i1 = M.indexOf(Math.floor(p.hi / 100)), labels = M.slice(i0, i1 + 1).map(ml);
    var ms = monthStats(f), pts = [], counts = [];
    for (var i = i0; i <= i1; i++) { var s = ms[M[i]]; counts.push(s ? s.n : 0); if (s) pts.push({ i: i - i0, med: s.med, q1: s.q1, q3: s.q3, n: s.n }); }
    var enough = pts.filter(function (x) { return x.n >= 3; });
    var last = M.length - 1, partial = (i1 === last) ? (i1 - i0) : null;
    var h = '<div class="readout" id="ro" role="status" aria-live="polite">點圖上的月份或用方向鍵選擇，看當月中位單價、四分位區間與筆數。</div><div class="chartbox" id="cb">' + chartHTML({ width: Math.max(300, el.clientWidth || 340), labels: labels, series: [{ name: p.n, color: 'var(--accent)', pts: pts }], band: true, bars: true, counts: counts, partial: partial, dots: true, aria: p.n + ' 每月單價中位數' }) + '</div>';
    h += '<p class="note">折線＝每月單價中位數（萬/坪），淡色帶＝該月中間一半成交的範圍，下方灰柱＝當月筆數。空心點代表當月不到 3 筆，不連線。' + (partial != null ? '灰底的最後一個月登錄尚未完整。' : '') + '</p>';
    if (enough.length >= 6) {
      var a = enough.slice(0, 3), b = enough.slice(-3), ma = median(a.map(function (x) { return x.med; })), mb = median(b.map(function (x) { return x.med; }));
      h += '<p class="note">最早 3 個有效月的中位單價 ' + n1(ma) + '，最近 3 個有效月 ' + n1(mb) + '，差 <b class="num">' + (mb >= ma ? '+' : '') + n1((mb / ma - 1) * 100) + '%</b>。預售屋常在銷售期固定牌價，高樓層賣得晚也會把中位數推高，請搭配「銷售表」看。</p>';
    } else h += '<p class="note warn">有效月份（每月 3 筆以上）只有 ' + enough.length + ' 個，走勢僅供參考。</p>';
    el.innerHTML = h;
    var ro = document.getElementById('ro'), byI = {}; pts.forEach(function (x) { byI[x.i] = x; });
    bindPick(document.getElementById('cb'), labels.length, 40, 10, Math.max(300, el.clientWidth || 340), function (i) {
      var x = byI[i], eligible = filt(rows, { excl: false, room: P.room }).filter(function (r) { return Math.floor(r[0] / 100) === M[i + i0]; });
      ro.innerHTML = '<b>' + labels[i] + '</b>　' + (x ? '中位 <b class="num">' + n1(x.med) + '</b> 萬/坪　區間 <span class="num">' + n1(x.q1) + '～' + n1(x.q3) + '</span>　<span class="num">' + x.n + '</span> 筆' + (x.n < 3 ? '（太少，僅供參考）' : '') : '目前條件下，資料期間內這個月沒有可計入單價的成交；不代表未售出或沒有價值。') + '<br>單價：' + unitCountText(unitCounts(eligible, 5, 10, MASK, P.excl, false), FLAGNAME);
    }, labels);
  }
  function natKey(s) { return String(s).replace(/\d+/g, function (d) { return ('00000' + d).slice(-5); }); }
  function tabSales(el, p, rows, f) {
    var P = S.proj, byD = {}; f.forEach(function (r) { (byD[r[2]] = byD[r[2]] || []).push(r); });
    var dongs = Object.keys(byD).sort(function (a, b) { return byD[b].length - byD[a].length; });
    if (!dongs.length) { el.innerHTML = '<p class="note">' + noMatches() + '</p>'; return; }
    if (P.dong == null || !byD[P.dong]) P.dong = dongs[0];
    var cur = byD[P.dong], withF = cur.filter(function (r) { return r[1] != null; }), noF = cur.length - withF.length;
    var h = '';
    if (dongs.length > 1) h += '<div class="chips" role="group" aria-label="棟別">' + dongs.map(function (d) { return '<button class="chip" data-dong="' + esc(d) + '" aria-pressed="' + (d === P.dong) + '">' + (d ? esc(d) + ' 棟' : '未分棟') + '（' + byD[d].length + '）</button>'; }).join('') + '</div>';
    var us = withF.map(function (r) { return r[5]; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; });
    function cls(u) { if (u == null || !us.length) return ''; var q = us.indexOf(u) / (us.length - 1 || 1); return 'r' + (q < .2 ? 1 : q < .4 ? 2 : q < .6 ? 3 : q < .8 ? 4 : 5); }
    var cols = {}, floors = {}, cell = {};
    withF.forEach(function (r) { cols[r[3]] = 1; floors[r[1]] = 1; var k = r[1] + '|' + r[3]; if (!cell[k] || cell[k].r[0] <= r[0]) cell[k] = { r: r, c: (cell[k] ? cell[k].c : 0) + 1 }; else cell[k].c++; });
    var cl = Object.keys(cols).sort(function (a, b) { return natKey(a) < natKey(b) ? -1 : 1; }), fl = Object.keys(floors).map(Number).sort(function (a, b) { return b - a; });
    if (!fl.length) { el.innerHTML = h + '<p class="note">這個建案的樓層寫法無法判讀（多為整棟透天），請看「明細」。</p>'; bindDong(el, p, rows); return; }
    h += '<div class="legend"><span>顏色＝單價</span><span class="sw" style="background:var(--ramp1)"></span>低<span class="sw" style="background:var(--ramp3)"></span><span class="sw" style="background:var(--ramp5)"></span>高<span>（' + n1(us[0]) + '～' + n1(us[us.length - 1]) + ' 萬/坪）　格內數字＝總價（萬）　<span style="color:var(--seal)">◥</span>特殊交易　斜線＝目前條件下資料期間內沒有成交紀錄</span></div>';
    h += '<div class="matrix-wrap"><table class="mx"><thead><tr><th>樓＼戶</th>' + cl.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    fl.forEach(function (fv) {
      h += '<tr><th>' + fv + 'F</th>' + cl.map(function (c) { var x = cell[fv + '|' + c]; if (!x) return '<td class="e" title="目前條件下，資料期間內沒有成交紀錄；不代表未售出或沒有價值"><span class="sr-only">目前條件下，資料期間內沒有成交紀錄；不代表未售出或沒有價值。</span></td>'; var r = x.r; return '<td><button class="' + cls(r[5]) + ((r[10] & MASK) ? ' fl' : '') + '" data-k="' + fv + '|' + esc(c) + '">' + n0(r[4]) + '</button></td>'; }).join('') + '</tr>';
    });
    h += '</tbody></table></div><p class="note">斜線格表示目前篩選條件下，資料期間內沒有成交紀錄；不代表未售出、沒有價值或該戶必然存在。也可能尚未登錄，或被目前篩選條件排除。' + (noF ? '另有 ' + noF + ' 筆樓層無法判讀，未列入表中。' : '') + '</p>';
    el.innerHTML = h; bindDong(el, p, rows);
    el.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { var x = cell[b.getAttribute('data-k')]; openSheet(x.r, x.c); }; });
  }
  function bindDong(el, p, rows) { el.querySelectorAll('[data-dong]').forEach(function (b) { b.onclick = function () { S.proj.dong = b.getAttribute('data-dong'); drawProject(p, rows); }; }); }
  function openSheet(r, dup) {
    var s = document.getElementById('sheet'); s.hidden = false;
    s.innerHTML = '<div class="box"><h2>' + esc(r[12]) + '</h2>' + window.DataQuality.notice(window.DataQuality.rowHasMissing(r,'pre')) + '<div class="muted small">' + (r[1] != null ? r[1] + ' 樓' : '樓層不明') + (dup > 1 ? '　此戶有 ' + dup + ' 筆成交，這裡顯示最新一筆' : '') + '</div><div style="margin:8px 0">' + flagTags(r[10]) + '</div><dl class="kv">' +
      '<dt>成交日</dt><dd>' + ds(r[0]) + '</dd><dt>總價（含車位）</dt><dd>' + n0(r[4]) + ' 萬</dd><dt>單價（不含車位）</dt><dd>' + (r[5] == null ? '單價資料不足' : n1(r[5]) + ' 萬/坪') + '</dd><dt>室內加公設（不含車位）</dt><dd>' + n1(r[6]) + ' 坪</dd><dt>格局 房/廳/衛</dt><dd>' + esc(r[7]) + '</dd><dt>車位</dt><dd>' + (r[8] ? esc(r[9] || '') + ' ' + n0(r[8]) + ' 萬' : '資料未提供車位金額') + '</dd></dl>' +
      (r[11] ? '<p class="small muted">登記備註：' + esc(r[11]) + '</p>' : '') + '<button class="more" id="ok">關閉</button></div>';
    document.getElementById('ok').onclick = closeSheet; s.onclick = function (e) { if (e.target === s) closeSheet(); };
  }
  function tabList(el, p, rows, f) {
    var P = S.proj; if (P.filterId !== p.id) { P.filterId = p.id; P.filters = {}; P.subject = null; }
    var tf = window.TransactionFilter, a = tf.filter(f, 'pre', P.filters).slice().sort(function (x, y) { return y[0] - x[0]; }), h = '';
    tf.setContext({kind:'pre', source:{kind:'pre', built:S.meta.built, period:{from:ds(S.meta.date_min), to:ds(S.meta.date_max)}, exclusionRuleVersion:'presale-2026-12-30-v1', exclusionMask:MASK, flagNames:FLAGNAME, unitPriceFormula:'政府單價元/平方公尺 × 3.305785 ÷ 10000 = 萬/坪，四捨五入至一位', netAreaFormula:'(建物移轉總面積平方公尺 − 車位移轉總面積平方公尺) ÷ 3.305785，四捨五入至一位'}, query:{kind:'pre', projectId:p.id, county:p.cn, district:p.d, project:p.n, excludeSpecial:P.excl, room:P.room, filters:P.filters}, similarity:P.subject ? {areaPing:P.subject.area, tolerancePercent:20, parking:P.subject.parking} : null});
    h += a.slice(0, P.listN).map(function (r, i) {
      return '<div class="tx" data-i="' + i + '"><div class="a">' + esc(r[12]) + ' ' + window.DataQuality.tag(window.DataQuality.rowHasMissing(r,'pre')) + ' <span class="muted small">' + (r[1] != null ? r[1] + 'F' : '樓層不明') + '</span></div><div class="b">' + n0(r[4]) + ' 萬</div><div class="c">' + ds(r[0]) + ' · ' + (r[5] == null ? '單價資料不足' : n1(r[5]) + ' 萬/坪') + ' · ' + n1(r[6]) + ' 坪 · ' + esc(r[7]) + ' ' + flagTags(r[10]) + '</div></div>';
    }).join('') || '<p class="note">' + noMatches() + '</p>';
    var more = a.length > P.listN ? '<button class="more" id="lm">再顯示 50 筆（還有 ' + n0(a.length - P.listN) + ' 筆）</button>' : '';
    el.innerHTML = tf.render(f, 'pre', P.filters, rows.length) + '<button type="button" data-save-filter>收藏目前篩選</button><span class="note" data-filter-status role="status"></span>' + tf.exportView() + tf.subjectView(a, 'pre', P.subject, flagTags, P.subjectN) + '<p class="note">依成交日新到舊排列，共 ' + n0(a.length) + ' 筆。</p>' + (a.length ? tf.table(a.slice(0, P.listN), 'pre', flagTags) + '<details><summary>原有成交明細</summary>' + h + '</details>' + more : h);
    tf.bind(el, P, function () { P.listN = 50; drawProject(p, rows); });
    tf.bindSubject(el, P, function () { drawProject(p, rows); });
    tf.bindCases(el); tf.bindExport(el);
    el.querySelector('[data-save-filter]').onclick = function () { var ok = window.Favorites.saveFilter({kind:'pre',projectId:p.id,name:p.cn+p.d+' '+p.n,excludeSpecial:P.excl,room:P.room,filters:P.filters,similarity:P.subject ? {area:P.subject.area,parking:P.subject.parking} : null}); el.querySelector('[data-filter-status]').textContent = ok ? '已收藏篩選條件；本案開價不會儲存。' : '瀏覽器儲存不可用。'; };
    var similar = tf.similar(a, 'pre', P.subject);
    el.querySelectorAll('[data-similar-row]').forEach(function (button) { button.onclick = function () { openSheet(similar[+button.getAttribute('data-similar-row')], 1); }; });
    el.querySelectorAll('[data-table-row]').forEach(function (button) { button.onclick = function () { openSheet(a[+button.getAttribute('data-table-row')], 1); }; });
    var lm = document.getElementById('lm'); if (lm) lm.onclick = function () { P.listN += 50; drawProject(p, rows); };
    el.querySelectorAll('.tx').forEach(function (t) { t.onclick = function () { openSheet(a[+t.getAttribute('data-i')], 1); }; });
  }
  function tabAbout(el, p, rows) {
    var cnt = {}; rows.forEach(function (r) { Object.keys(FLAGNAME).forEach(function (k) { if (r[10] & k) cnt[k] = (cnt[k] || 0) + 1; }); });
    var h = '<div class="prose"><h3>這個建案的特殊交易</h3><p>共 ' + n0(rows.length) + ' 筆，其中計入行情 ' + n0(rows.filter(function (r) { return !(r[10] & MASK); }).length) + ' 筆。</p>';
    h += Object.keys(cnt).length ? '<p>' + Object.keys(cnt).map(function (k) { return '<span class="tag' + (k < 512 && k != 4 ? ' flag' : '') + '">' + FLAGNAME[k] + ' ' + cnt[k] + '</span>'; }).join('') + '</p>' : '<p class="muted">沒有被標記的交易。</p>';
    h += '<div class="info-note"><h3>怎麼看這些數字</h3><p><b>單價</b>是不含車位的房屋單價，換算成萬元／坪（1 坪＝3.3058 平方公尺）。<b>總價</b>含車位。</p><p><b>特殊交易</b>依登記備註與欄位判斷：備註註明親友或員工等特殊關係、店面、一樓、單賣車位、已申報解約、安置住宅、總價含裝潢家具、建商與地主之間的交易。有申報才看得到，沒申報的無從得知。</p><p><b>中位數</b>比平均數不容易被極端值拉動；每月不到 3 筆時不連線，只畫空心點。</p>';
    h += '<h3>目前沒有的功能</h3><p><b>轉手賺賠</b>：政府預售屋資料只登錄預售合約，無法可靠辨識轉手，所以不提供。<br><b>捷運步行範圍地圖</b>：資料沒有建案座標，目前只標示「本區有捷運站」，尚不能算步行距離。</p>';
    h += '<h3>資料範圍</h3><p>實價登錄預售屋交易日 ' + ml(S.meta.months[0]) + ' 至 ' + ml(S.meta.months[S.meta.months.length - 1]) + '，約每 10 天更新，近期月份登錄尚未完整。建案以「縣市＋區＋建案名稱」區分。</p></div></div>';
    el.innerHTML = h;
  }

  /* ---------- 比較頁 ---------- */
  function renderCompare() {
    var ids = S.cmp.filter(function (x) { return S.byId[x]; });
    if (ids.length) showDataTimes(S.meta, Math.max.apply(null, ids.map(function (id) { return S.byId[id].latest || 0; })) || null, '已選建案中');
    if (!ids.length) { $app.innerHTML = '<a class="back" href="#pre">← 回建案列表</a><h1>建案比較</h1><p class="lede">還沒有選建案。回列表按「＋比較」，最多選 4 個。</p>'; return; }
    $app.innerHTML = '<a class="back" href="#pre">← 回建案列表</a><h1>建案比較</h1><p class="loading">載入資料中…</p>';
    Promise.all(ids.map(rowsOf)).then(function (all) { if (location.hash !== '#compare') return; drawCompare(ids, all); });
  }
  function drawCompare(ids, all) {
    var M = S.meta.months, data = ids.map(function (id, k) {
      var p = S.byId[id], f = filt(all[k], { excl: true, room: 'all' }), vals = f.map(function (r) { return r[5]; }).filter(function (v) { return v != null; }), ms = monthStats(f), pts = [], allPts = [];
      M.forEach(function (m, i) { var s = ms[m]; if (s) { allPts.push({ i: i, med: s.med, n: s.n }); if (s.n >= 3) pts.push({ i: i, med: s.med, n: s.n }); } });
      var rc = {}; f.forEach(function (r) { var k2 = r[7].split('/')[0] + '房'; rc[k2] = (rc[k2] || 0) + 1; });
      var main = Object.keys(rc).sort(function (a, b) { return rc[b] - rc[a]; })[0] || '資料不足';
      var pk = all[k].filter(function (r) { return r[8] > 0 && !(r[10] & 8); }).map(function (r) { return r[8]; });
      var ok = pts.slice(0, 3), nw = pts.slice(-3), chg = pts.length >= 6 ? median(nw.map(function (x) { return x.med; })) / median(ok.map(function (x) { return x.med; })) - 1 : null;
      return { p: p, missing: window.DataQuality.hasMissing(p.n,p.a,p.cn,p.d) || all[k].some(function (r) { return window.DataQuality.rowHasMissing(r,'pre'); }), f: f, vals: vals, sc: unitCounts(all[k], 5, 10, MASK, true, false), pts: pts, allPts: allPts, main: main, pk: median(pk), cancel: p.x / p.t, chg: chg, area: median(f.map(function (r) { return r[6]; })), tot: median(f.map(function (r) { return r[4]; })), color: COLORS[k] };
    });
    var series = data.map(function (d) {
      var base = d.pts.length ? d.pts[0].med : null;
      return { name:d.p.n, color: d.color, pts: d.allPts.map(function (x) { return { i: x.i, n: x.n, med: S.cmpMode === 'idx' ? (base ? x.med / base * 100 : null) : x.med }; }) };
    });
    var h = '<a class="back" href="#pre">← 回建案列表</a><h1>建案比較</h1><p class="lede">以下數字都已排除特殊交易，每月不到 3 筆只顯示數字及空心點，不連線。</p><div class="row"><div class="chips"><button class="chip" data-mode="idx" aria-pressed="' + (S.cmpMode === 'idx') + '">指數（各建案第一個有效月＝100）</button><button class="chip" data-mode="abs" aria-pressed="' + (S.cmpMode === 'abs') + '">實際單價（萬/坪）</button></div></div>';
    h += '<div class="chartbox" id="cb">' + chartHTML({ width: 340, labels: M.map(ml), series: series, dots: false, valueLabel: S.cmpMode === 'idx' ? '指數（首個有效月＝100）' : '單價（萬/坪）', aria: '建案單價走勢比較' }) + '</div>';
    h += '<div class="legend">' + data.map(function (d) { return '<span><i class="dot" style="background:' + d.color + '"></i>' + esc(d.p.n) + '</span>'; }).join('') + '</div>';
    function row(label, fn) { return '<tr><td>' + label + '</td>' + data.map(function (d) { return '<td class="num">' + fn(d) + '</td>'; }).join('') + '</tr>'; }
    h += '<div class="cmp-table"><table><thead><tr><th>比較項目</th>' + data.map(function (d) { return '<th><i class="dot" style="background:' + d.color + '"></i><a href="#p-' + d.p.id + '" style="color:inherit;text-decoration:none">' + esc(d.p.n) + '</a> ' + window.DataQuality.tag(d.missing) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      row('所在', function (d) { return esc(d.p.cn + d.p.d); }) + row('單價計入／排除／缺漏', function (d) { return n0(d.sc.included) + '／' + n0(d.sc.excluded) + '／' + n0(d.sc.missing); }) + row('排除原因（可重複）', function (d) { return unitReasons(d.sc, FLAGNAME); }) + row('單價中位數 萬/坪', function (d) { return '<b>' + n1(median(d.vals)) + '</b>'; }) +
      row('單價 P10～P90', function (d) { return n1(quant(d.vals, .1)) + '～' + n1(quant(d.vals, .9)); }) + row('總價中位數 萬', function (d) { return n0(d.tot); }) + row('室內加公設中位數 坪', function (d) { return n1(d.area); }) +
      row('主力房型', function (d) { return d.main; }) + row('車位中位價 萬', function (d) { return d.pk == null ? '資料不足' : n0(d.pk); }) + row('已申報解約率', function (d) { return (d.cancel * 100).toFixed(1) + '%'; }) +
      row('近期對最早 3 個有效月', function (d) { return d.chg == null ? '資料不足' : (d.chg >= 0 ? '+' : '') + (d.chg * 100).toFixed(1) + '%'; }) + row('本區有捷運站', function (d) { return d.p.mrt ? '是' : '否'; }) +
      '</tbody></table></div><p class="note">單價缺漏可能與排除筆數重疊，排除原因可重複。不同建案的樓層、坪數組合不同，單價中位數不能直接當作誰貴誰便宜，請搭配主力房型、坪數一起看。</p>';
    $app.innerHTML = h;
    $app.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { S.cmpMode = b.getAttribute('data-mode'); drawCompare(ids, all); }; });
  }

  function renderGuide() {
    document.getElementById('tray').hidden = true; document.getElementById('dataTimes').hidden = true; document.getElementById('resaleNotice').hidden = true;
    $app.innerHTML = '<a class="back" href="#">← 回首頁</a><article class="guide"><h1>新手指南</h1><p class="lede">找成交，比條件；行情僅供參考。</p>' +
      '<h2>資料來源與授權</h2><p>資料來源：內政部實價登錄，依<a href="https://data.gov.tw/license" target="_blank" rel="noopener">政府資料開放授權條款第 1 版</a>提供；本服務整理結果僅供參考。</p><h2>第一次使用</h2><ol><li><strong>找資料：</strong><a href="#pre">預售屋</a>搜尋建案；<a href="#r">中古屋</a>搜尋全台路名或門牌，可先選縣市減少載入量，也可先選行政區。沒有搜尋結果不代表未售出。</li>' +
      '<li><strong>看期間與筆數：</strong>先看資料涵蓋期間、產製日及最近成交日；最新月份可能尚未完整，樣本少時要更小心。圖表可用方向鍵選月份，或展開數字表。</li>' +
      '<li><strong>逐筆比較：</strong>開啟成交明細，用日期、坪數、樓層、屋齡、型態、格局與車位條件縮小範圍，查看特殊交易標記。</li>' +
      '<li><strong>整理案例：</strong>可填入本案開價與坪數，查看相近成交；逐筆標記納入、排除及原因。開價不會上傳、儲存或放進網址。</li>' +
      '<li><strong>保存或交接：</strong>匯出案例給報告工具，或到<a href="#favorites">收藏與備份</a>保存建案、門牌、案例及篩選。備份與案例 JSON 用途不同。</li></ol>' +
      '<h2>常見名詞</h2><dl class="guide-terms">' +
      '<dt>中位數</dt><dd>把數字由小到大排好，取中間位置；例如 10、20、100 的中位數是 20。它不是平均數；樣本組成或筆數改變時，中位數也可能改變。</dd>' +
      '<dt>權狀坪數與不含車位坪數</dt><dd>權狀記載可能包含主建物、附屬建物及共有部分，車位是否合併記載需看個別資料。本工具的不含車位坪數，是建物移轉總面積減車位移轉面積，再換算成坪並四捨五入；與實際權狀或室內使用面積不一定相同。</dd>' +
      '<dt>車位拆分</dt><dd>總價可能包含車位；車位金額或面積缺漏、為零或無法分拆時，不能推定沒有車位，也不能可靠推算本案單價。畫面會標示待確認，應向交易資料及權狀查證。</dd>' +
      '<dt>特殊交易</dt><dd>系統依公開資料欄位及備註等規則標記親友、店面、解約等情況；不同資料類型的排除規則不完全相同。規則可能漏判，沒有標記不保證交易條件一般。</dd>' +
      '<dt>轉手價差</dt><dd>後次與前次成交價的差額不是實際獲利或損失；稅費、仲介費、裝修、貸款成本及車位差異都可能影響結果，同戶配對也可能不確定。</dd></dl>' +
      '<p class="note">本工具整理政府公開資料，僅供參考；名稱或地址的「?」等字元可能代表缺字，請核對官方資料，不要自行補字。交易前請核對完整登錄、權狀與實際屋況。</p></article>';
  }

  /* ---------- 路由 ---------- */
  function route() {
    var h = location.hash.replace(/^#/, ''); window.scrollTo(0, 0); closeSheet();
    if (!S.idx) return;
    if (h === 'my') { window.AgentCard.draw(); return; }
    if (h === 'favorites' || h === 'backup') { window.Favorites.draw(); return; }
    if (h === 'guide') { renderGuide(); return; }
    if (h === 'r' || h.indexOf('r-') === 0) { document.getElementById('tray').hidden = true; document.getElementById('dataTimes').hidden = true; window.PSR.route(h); return; }
    document.getElementById('resaleNotice').hidden = true;
    showDataTimes(S.meta, S.meta.date_latest, '預售屋資料');
    if (h.indexOf('p-') === 0) renderProject(h.slice(2));
    else if (h === 'compare') renderCompare();
    else if (!h || h==='home') landing();
    else renderHome();
    drawTray();
  }
  window.PS = { $app: $app, esc: esc, n0: n0, n1: n1, noMatches: noMatches, median: median, quant: quant, ds: ds, ml: ml, unitCounts: unitCounts, unitReasons: unitReasons, unitCountText: unitCountText, showDataTimes: showDataTimes, chartHTML: chartHTML, bindPick: bindPick, spark: spark, fetchJSON: fetchJSON, closeSheet: closeSheet, debounce: debounce };
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  fetchJSON('data/index.json').then(function (d) {
    S.meta = d.meta; S.idx = d.projects; d.projects.forEach(function (p) { S.byId[p.id] = p; });
    load();
    document.getElementById('topNote').textContent = '資料更新 ' + d.meta.built;
    document.getElementById('footBuilt').textContent = '預售屋資料產製日：' + d.meta.built + '；共 ' + n0(d.meta.total) + ' 筆、' + n0(d.meta.projects) + ' 個建案。';
    route();
  }).catch(function (e) { $app.innerHTML = '<p>資料載入失敗：' + esc(e.message) + '。請重新整理頁面。</p>'; });
})();
