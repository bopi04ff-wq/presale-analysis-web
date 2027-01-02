// 中古屋（全台）：資料來自 data/r/index.json 與 data/r/d_<固定代碼>.json
(function () {
  'use strict';
  var R = { idx: null, districts: {}, shards: {}, searchShards: {}, searchLoading: {}, searchQ: '', searchCounty: '', searchAge: 'all', searchShown: 40, searchVersion: 0, q: '', age: 'all', ty: '全部', sort: 'cnt', shown: 40, cmp: [], legacyNotice: false, bt: { tab: 'trend', excl: true, listN: 60 } };
  var FN = { 1: '親友/配偶等', 2: '預售屋分件', 4: '協議價購', 8: '政府標售', 16: '地清/繼承標售', 32: '僅車位', 64: '含公設保留地', 128: '畸零地/都更', 256: '農舍/農作物', 512: '含租約', 1024: '地上權', 2048: '債權債務', 4096: '增建/未登記', 8192: '含裝潢家具', 16384: '毛胚', 32768: '單價缺漏' };
  var INFO = 4096 | 8192 | 16384;   // 只提醒、不排除
  function P() { return window.PS; }
  function seg(cur) {
    return '<nav class="seg" aria-label="資料類型"><a href="#pre" ' + (cur === 'pre' ? 'aria-current="page"' : '') + '>預售屋</a><a href="#r" ' + (cur === 'res' ? 'aria-current="page"' : '') + '>中古屋（全台）</a></nav>';
  }
  function tags(f) {
    var o = ''; Object.keys(FN).forEach(function (k) { if (f & k) o += '<span class="tag' + ((k & INFO) ? '' : ' flag') + '">' + FN[k] + '</span>'; }); return o;
  }
  function sh(fid) {
    if (R.shards[fid]) return Promise.resolve(R.shards[fid]);
    return P().fetchJSON('data/r/' + fid + '.json').then(function (a) { R.shards[fid] = a; return a; });
  }
  function findDist(fid) { return R.districts[fid] || null; }
  function err(e) { P().$app.innerHTML = '<p>資料載入失敗：' + P().esc(e.message) + '。請重新整理。</p>'; }
  function latestDate(buildings) {
    var latest = 0;
    buildings.forEach(function (b) { if (b) b.r.forEach(function (r) { if (r[0] > latest) latest = r[0]; }); });
    return latest || null;
  }
  function normalize(s) { return String(s || '').normalize('NFKC').replace(/台/g, '臺').replace(/巿/g, '市').replace(/\s+/g, '').toLowerCase(); }
  function searchAddress(place, address) {
    var county=normalize(place.c.n),district=normalize(place.d.n),local=normalize(address),previous;
    do { previous=local;if(local.indexOf(county)===0)local=local.slice(county.length);if(local.indexOf(district)===0)local=local.slice(district.length); } while(local!==previous);
    return county+district+local;
  }
  function ageOf(by) { var year = Number(by) + 1911, now = new Date().getFullYear(); return by && year >= 1800 && year <= now ? now - year : null; }
  function ageMatches(by, range) {
    var age = ageOf(by);
    if (range === 'all') return true;
    if (range === 'unknown') return age === null;
    if (age === null) return false;
    if (range === '40+') return age >= 40;
    var bounds = range.split('-').map(Number); return age >= bounds[0] && age <= bounds[1];
  }
  function ageOptions(current) {
    return [['all','全部屋齡'],['0-9','0～9 年'],['10-19','10～19 年'],['20-29','20～29 年'],['30-39','30～39 年'],['40+','40 年以上'],['unknown','屋齡不詳']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === current ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
  }
  function searchShard(c) {
    if (R.searchShards[c]) return Promise.resolve(R.searchShards[c]);
    if (R.searchLoading[c]) return R.searchLoading[c];
    R.searchLoading[c] = P().fetchJSON('data/r/search-v2-' + c + '.json').then(function (data) { delete R.searchLoading[c]; R.searchShards[c] = data; return data; }, function (error) { delete R.searchLoading[c]; throw error; });
    return R.searchLoading[c];
  }
  function emptyMarket(query, entries, fixedPlace) {
    var p=P(),parser=window.ReportSearch,q=parser.normal(query);
    var county=fixedPlace?fixedPlace.c:R.idx.counties.find(c=>q.startsWith(parser.normal(c.n)));
    var district=fixedPlace?fixedPlace.d:county&&county.d.find(d=>q.startsWith(parser.normal(county.n+d.n)));
    var local=parser.localAddress(q,county&&county.n,district&&district.n),road=parser.parts(local).road;
    var nearby=entries.filter(x=>x.count>0&&(!county||x.place.c.c===county.c)&&(!district||x.place.d.f===district.f));
    var same=road?nearby.filter(x=>parser.parts(parser.localAddress(x.address,x.place.c.n,x.place.d.n)).road===road):[];
    var chosen=same.length?same:district?nearby:[],label=same.length?(district?'同路段成交':'同路名成交（位置未確認）'):'附近成交（同行政區，非距離排序）';
    return '<section class="empty-market"><p class="note">'+p.noMatches()+'</p><button type="button" class="empty-report">用此地址出報告</button><h2>'+label+'</h2><p class="note estimate-notice">以下放寬屋齡與型態條件，僅供延伸查詢，不是本門牌成交。</p>'+ (chosen.slice(0,8).map(x=>'<a class="dcard" href="'+x.href+'"><div><div class="nm">'+p.esc(x.address)+'</div><div class="meta">'+p.esc(x.place.c.n+x.place.d.n)+' · 計入 '+p.n0(x.count)+' 筆</div></div><div class="px"><b>'+p.n1(x.price)+'</b> <span>萬/坪</span></div></a>').join('')||'<p class="note">未查得同路段或可辨識行政區的成交；請補上縣市／行政區，或選區查看。</p><a href="#r">選擇行政區查行情</a>')+'</section>';
  }
  function bindEmptyReport(container,address) {
    var button=container.querySelector('.empty-report');if(button)button.onclick=function(){window.OpenAddressReport(address);};
  }
  function drawSearch() {
    var p = P(), q = normalize(R.searchQ), version = ++R.searchVersion;
    var results = document.getElementById('rsearchresults'), districts = document.getElementById('rdistricts');
    if (!results || !districts) return;
    if (!q) { districts.hidden = false; results.innerHTML = ''; return; }
    districts.hidden = true;
    if (q.length < 2) { results.innerHTML = '<p class="note">請輸入至少兩個字搜尋路名或門牌。</p>'; return; }
    var counties = R.idx.counties.filter(function (c) { return !R.searchCounty || R.searchCounty === c.c; });
    var arrays = new Array(counties.length), next = 0, loaded = 0, failed = false;
    function current() { return version === R.searchVersion && location.hash === '#r' && document.getElementById('rsearchresults') === results; }
    function progress(text, value) { if (!current()) return; results.innerHTML = '<p class="loading" role="status">' + p.esc(text) + '</p><progress max="' + counties.length + '" value="' + value + '" aria-label="搜尋資料載入進度"></progress>'; }
    progress('正在載入門牌資料：0／' + counties.length + ' 個縣市', 0);
    async function worker() {
      while (current() && !failed && next < counties.length) {
        var i = next++;
        try { arrays[i] = await searchShard(counties[i].c); }
        catch (e) { failed = true; throw e; }
        if (!current() || failed) return;
        loaded++; progress('正在載入門牌資料：' + loaded + '／' + counties.length + ' 個縣市', loaded);
      }
    }
    Promise.all(Array.from({length:Math.min(2, counties.length)}, worker)).then(async function () {
      if (!current() || failed) return;
      progress('資料已載入，正在比對門牌…', counties.length);
      var found = [], total = 0;
      // 分段讓出主執行緒，輸入或變更條件可中止舊搜尋。
      for (var rows of arrays) {
        for (var start = 0; start < rows.length; start += 1500) {
          if (!current()) return;
          var end = Math.min(start + 1500, rows.length);
          for (var j = start; j < end; j++) {
            var b = rows[j], place = findDist(b[0]);
            if (place && ageMatches(b[4], R.searchAge) && searchAddress(place,b[2]).indexOf(q) !== -1) { if (total < R.searchShown) found.push({ b:b, place:place }); total++; }
          }
          await new Promise(function (resolve) { setTimeout(resolve, 0); });
        }
      }
      if (!current()) return;
      if(total)window.SearchHistory.add(R.searchQ,'resale');
      if(total===1 && R.openSingle){R.openSingle=false;location.hash='r-'+found[0].b[0]+'-'+found[0].b[1];return;}
      R.openSingle=false;
      var h = '<div class="count-line">符合 ' + p.n0(total) + ' 個門牌</div><div class="list">';
      h += found.map(function (x) { var b = x.b, age = ageOf(b[4]), sc = b[7], summary = {included:sc[0],excluded:sc[1],missing:sc[2],reasons:sc[3]};
        return '<a class="dcard" href="#r-' + b[0] + '-' + b[1] + '"><div><div class="nm">' + p.esc(b[2]) + ' ' + window.DataQuality.tag(window.DataQuality.hasMissing(b[2],x.place.c.n,x.place.d.n)) + '</div><div class="meta">' + p.esc(x.place.c.n + x.place.d.n) + ' · ' + p.esc(b[3]) + ' · ' + (age === null ? '屋齡不詳' : '屋齡約 ' + age + ' 年') + '</div><div class="meta sample-counts">單價：' + p.unitCountText(summary, FN) + '</div></div><div class="px"><b>' + p.n1(b[5]) + '</b> <span>萬/坪</span></div></a>';
      }).join('') || emptyMarket(R.searchQ,arrays.flat().map(b=>({address:b[2],place:findDist(b[0]),href:'#r-'+b[0]+'-'+b[1],price:b[5],count:b[7][0]})).filter(x=>x.place))+'<button class="more" id="rsearchclear">清除搜尋並選行政區</button>';
      h += '</div>' + (total > R.searchShown ? '<button class="more" id="rsearchmore">再顯示 40 筆（還有 ' + p.n0(total - R.searchShown) + ' 筆）</button>' : '');
      results.innerHTML = h;
      bindEmptyReport(results,R.searchQ);
      var more = document.getElementById('rsearchmore'); if (more) more.onclick = function () { R.searchShown += 40; drawSearch(); };
      var clear = document.getElementById('rsearchclear'); if (clear) clear.onclick = function () { R.searchQ = ''; R.searchShown = 40; document.getElementById('rglobalq').value = ''; drawSearch(); };
    }).catch(function () {
      if (!current()) return;
      results.innerHTML = '<p class="note">門牌資料載入失敗，尚未完成搜尋。請檢查網路並重新搜尋，或先選縣市縮小範圍。</p><button class="more" id="rsearchretry">重新搜尋</button>';
      document.getElementById('rsearchretry').onclick = drawSearch;
    });
  }

  function saveCompare() { try { localStorage.setItem('resale_cmp', JSON.stringify(R.cmp)); } catch (e) {} }
  function loadCompare() {
    try {
      var items = JSON.parse(localStorage.getItem('resale_cmp') || '[]');
      R.legacyNotice = localStorage.getItem('resale_cmp_legacy_notice') === '1';
      if (Array.isArray(items) && items.some(function (x) { return x && typeof x.f === 'string' && /^[a-z]_\d+$/.test(x.f) && !/^d_[0-9a-f]{16}$/.test(x.f); })) {
        R.legacyNotice = true;
        try { localStorage.setItem('resale_cmp_legacy_notice', '1'); } catch (e) {}
      }
      if (Array.isArray(items)) R.cmp = items.filter(function (x, i) {
        return x && typeof x.f === 'string' && typeof x.id === 'string' && /^d_[0-9a-f]{16}$/.test(x.f) && /^[0-9a-f]{8}$/.test(x.id) && findDist(x.f) && items.findIndex(function (y) { return y && y.f === x.f && y.id === x.id; }) === i;
      }).slice(0, 4);
    } catch (e) { R.cmp = []; }
  }
  function showLegacyNotice() {
    var el = document.getElementById('resaleNotice');
    el.hidden = !R.legacyNotice;
    if (!R.legacyNotice) return;
    el.innerHTML = '先前儲存的中古屋比較使用舊版行政區代碼，無法安全確認原門牌，請重新搜尋並加入比較。<button class="cmpbtn" id="rlegacyok">知道了</button>';
    document.getElementById('rlegacyok').onclick = function () {
      R.legacyNotice = false; saveCompare();
      try { localStorage.removeItem('resale_cmp_legacy_notice'); } catch (e) {}
      el.hidden = true;
    };
  }
  function selected(fid, id) { return R.cmp.some(function (x) { return x.f === fid && x.id === id; }); }
  function compareTray() {
    var t = document.getElementById('tray');
    if (!R.cmp.length || location.hash === '#r-compare') { t.hidden = true; return; }
    t.hidden = false;
    t.innerHTML = '<div class="in"><span>已選 ' + R.cmp.length + ' 棟建築</span><span><button class="clear" id="rclear">清除</button> <button id="rcompare">比較</button></span></div>';
    document.getElementById('rclear').onclick = function () { R.cmp = []; saveCompare(); compareTray(); route(location.hash.slice(1)); };
    document.getElementById('rcompare').onclick = function () { location.hash = 'r-compare'; };
  }
  function toggleCompare(fid, id) {
    var i = R.cmp.findIndex(function (x) { return x.f === fid && x.id === id; });
    if (i >= 0) R.cmp.splice(i, 1);
    else if (R.cmp.length < 4) R.cmp.push({ f: fid, id: id });
    else { window.alert('最多比較 4 棟建築'); return; }
    saveCompare(); compareTray();
  }
  function compare() {
    var p = P(), chosen = R.cmp.slice();
    if (!chosen.length) { p.$app.innerHTML = '<a class="back" href="#r">← 回中古屋列表</a><h1>中古屋比較</h1><p class="note">到建築頁按「加入比較」，最多選 4 棟。</p>'; return; }
    p.$app.innerHTML = '<a class="back" href="#r">← 回中古屋列表</a><h1>中古屋比較</h1><p class="loading">載入成交資料中…</p>';
    Promise.all(chosen.map(function (x) { return sh(x.f); })).then(function (arrays) {
      if (location.hash !== '#r-compare') return;
      var data = chosen.map(function (x, i) { return { ref: x, dist: findDist(x.f), b: arrays[i].find(function (b) { return b.id === x.id; }) }; });
      p.showDataTimes(R.idx.meta, latestDate(data.map(function (x) { return x.b; })), '已選門牌中', false);
      function row(label, value) { return '<tr><td>' + label + '</td>' + data.map(function (x) { return '<td>' + (x.b ? value(x) : '資料已更新，查無此門牌；可能資料期間內沒有成交或記載不完整') + '</td>'; }).join('') + '</tr>'; }
      function valid(x) { return x.b.r.filter(function (r) { return !(r[8] & R.idx.meta.excl); }); }
      function med(x, i) { return p.median(valid(x).map(function (r) { return r[i]; }).filter(function (v) { return typeof v === 'number' && isFinite(v) && v > 0; })); }
      var h = '<a class="back" href="#r">← 回中古屋列表</a><h1>中古屋比較</h1><p class="lede">依最近 8 季的門牌成交比較，已排除特殊交易。筆數少時，請查看個別成交。</p><div class="cmp-table"><table><thead><tr><th>項目</th>' + data.map(function (x, i) { return '<th>' + (x.b ? '<a href="#r-' + x.ref.f + '-' + x.ref.id + '">' + p.esc(x.b.a) + '</a> ' + window.DataQuality.tag(window.DataQuality.hasMissing(x.b.a,x.dist.c.n,x.dist.d.n) || x.b.r.some(function (r) { return window.DataQuality.rowHasMissing(r,'resale'); })) : '資料不存在') + '<br><button class="cmpbtn" data-remove="' + i + '">移除</button></th>'; }).join('') + '</tr></thead><tbody>';
      h += row('所在地', function (x) { return p.esc(x.dist.c.n + x.dist.d.n); });
      h += row('建物型態', function (x) { return p.esc(x.b.ty); });
      h += row('完工年份', function (x) { return x.b.by ? (x.b.by + 1911) + ' 年' : '完工年份不詳'; });
      h += row('單價計入／排除／缺漏', function (x) { var s = p.unitCounts(x.b.r, 3, 8, R.idx.meta.excl, true, true); return p.n0(s.included) + '／' + p.n0(s.excluded) + '／' + p.n0(s.missing); });
      h += row('排除原因（可重複）', function (x) { return p.unitReasons(p.unitCounts(x.b.r, 3, 8, R.idx.meta.excl, true, true), FN); });
      h += row('單價中位數', function (x) { return p.n1(med(x, 3)) + ' 萬/坪'; });
      h += row('總價中位數', function (x) { return p.n0(med(x, 2)) + ' 萬'; });
      h += row('不含車位坪數中位數', function (x) { return p.n1(med(x, 4)) + ' 坪'; });
      h += row('最近有效成交', function (x) { var dates = valid(x).map(function (r) { return r[0]; }).filter(function (v) { return v > 0; }); return dates.length ? p.ds(Math.max.apply(null, dates)) : '資料不足'; });
      h += '</tbody></table></div><p class="note">單價缺漏可能與排除筆數重疊，排除原因可重複；總價與坪數另排除無效值。門牌不等於完整社區；總價含車位、單價不含車位。不同屋齡、樓層、坪數與屋況不能直接比高低；最新成交可能尚未完成登錄。</p>';
      p.$app.innerHTML = h;
      p.$app.querySelectorAll('[data-remove]').forEach(function (button) { button.onclick = function () { var x = chosen[+button.getAttribute('data-remove')]; toggleCompare(x.f, x.id); compare(); }; });
    }).catch(function (e) { if (location.hash === '#r-compare') err(e); });
  }

  /* ---------- 首頁：縣市 → 行政區 ---------- */
  function home() {
    var p = P(), m = R.idx.meta, ms = m.months, h = seg('res') + '<h1>中古屋行情</h1><p class="lede">全台有資料的縣市共 ' + p.n0(m.rows) + ' 筆住宅成屋成交，交易日 ' + p.ml(ms[0]) + ' 起。中古屋登記資料沒有社區名稱，所以依行政區與門牌整理；預售屋首次登記、車位單賣已不計入。</p>';
    h += '<div class="row resale-search-filters"><label class="sr-only" for="rglobalcounty">搜尋範圍</label><select id="rglobalcounty" aria-label="搜尋縣市"><option value="">全部全台</option>' + R.idx.counties.map(function (c) { return '<option value="' + p.esc(c.c) + '"' + (R.searchCounty === c.c ? ' selected' : '') + '>' + p.esc(c.n) + '</option>'; }).join('') + '</select><select id="rglobalage" aria-label="搜尋屋齡">' + ageOptions(R.searchAge) + '</select></div><p class="note">可先選縣市，只載入該縣市的門牌資料。屋齡依完工年份估算；不詳者可選「屋齡不詳」。門牌僅包含資料期間有成交者。</p><div class="search"><input id="rglobalq" type="search" placeholder="搜尋路名或門牌，如德惠街12號" value="' + p.esc(R.searchQ) + '" aria-label="搜尋路名或門牌"></div><div id="rsearchresults" aria-live="polite"></div><div id="rdistricts">';
    R.idx.counties.forEach(function (c) {
      h += '<details class="county-list"><summary>' + p.esc(c.n) + '</summary><div class="list">';
      c.d.forEach(function (d) {
        h += '<a class="dcard" href="#r-' + d.f + '"><div><div class="nm">' + p.esc(d.n) + '</div><div class="meta">' + p.n0(d.b) + ' 棟建築' + (d.p ? ' · <span class="tag mrt">' + p.n0(d.p) + ' 組轉手</span>' : '') + '</div><div class="meta sample-counts">單價（圖表期間）：' + p.unitCountText(d.sc, FN) + '</div></div><div class="px"><b>' + p.n1(d.m) + '</b> <span>萬/坪</span></div><div class="spark">' + p.spark(d.s, 160, 28) + '</div></a>';
      });
      h += '</div></details>';
    });
    p.$app.innerHTML = h + '</div>';
    document.getElementById('rglobalq').addEventListener('input', p.debounce(function (e) { R.searchQ = e.target.value; R.searchShown = 40; drawSearch(); }, 200));
    document.getElementById('rglobalcounty').onchange = function (e) { R.searchCounty = e.target.value; R.searchShown = 40; drawSearch(); };
    document.getElementById('rglobalage').onchange = function (e) { R.searchAge = e.target.value; R.searchShown = 40; drawSearch(); };
    drawSearch();
  }

  /* ---------- 行政區頁：趨勢＋建築列表 ---------- */
  function district(fid) {
    var p = P(), f = findDist(fid); if (!f) { p.$app.innerHTML = '<p>找不到這個行政區，連結可能已過期。' + p.noMatches() + ' <a href="#r">回列表</a></p>'; return; }
    p.$app.innerHTML = '<a class="back" href="#r">← 回行政區列表</a><p class="loading">載入 ' + p.esc(f.c.n + f.d.n) + ' 的成交資料…</p>';
    sh(fid).then(function (arr) { if (location.hash !== '#r-' + fid) return; drawDistrict(fid, f, arr); }).catch(err);
  }
  function drawDistrict(fid, f, arr) {
    var p = P(), d = f.d, ms = R.idx.meta.months, pts = [], counts = [];
    p.showDataTimes(R.idx.meta, latestDate(arr), '本行政區', false);
    d.s.forEach(function (v, i) { counts.push(d.c[i]); if (d.c[i] > 0 && v != null) pts.push({ i: i, med: v, n: d.c[i], q1: v, q3: v }); });
    var h = '<a class="back" href="#r">← 回行政區列表</a><h1>' + p.esc(f.c.n + d.n) + ' 中古屋</h1><div class="muted small">每月單價為已排除特殊交易的中位數；每月不到 5 筆的月份不畫</div>';
    h += '<div class="tiles"><div class="tile"><div class="k">單價中位數</div><div class="v">' + p.n1(d.m) + ' <small>萬/坪</small></div></div><div class="tile"><div class="k">有效成交（全資料期間）</div><div class="v">' + p.n0(d.k) + ' <small>／ ' + p.n0(d.t) + '</small></div></div></div>';
    h += '<p class="note sample-counts">單價統計（圖表期間）：' + p.unitCountText(d.sc, FN) + '</p>';
    h += '<div class="readout" id="ro" role="status" aria-live="polite">點圖上的月份或用方向鍵選擇，看當月數字。</div><div class="chartbox" id="cb">' + p.chartHTML({ width: Math.max(300, p.$app.clientWidth || 340), labels: ms.map(p.ml), series: [{ name:f.d.n, color: 'var(--accent)', pts: pts }], bars: true, counts: counts, minN: 5, dots: true, partial: ms.length - 1, aria: f.d.n + ' 每月單價中位數' }) + '</div><p class="note">灰底為資料尚未完整的最新月份。下方灰柱＝當月有效成交筆數。</p>';
    h += '<div class="search"><input id="rq" type="search" placeholder="輸入路名或門牌，如「德惠街」" value="' + p.esc(R.q) + '" aria-label="搜尋門牌"></div>';
    var types = ['全部', '大樓', '華廈', '公寓', '透天', '套房'];
    h += '<div class="row"><div class="chips" role="group" aria-label="建物型態">' + types.map(function (t) { return '<button class="chip" data-ty="' + t + '" aria-pressed="' + (R.ty === t) + '">' + t + '</button>'; }).join('') + '</div>' +
      '<select id="rage" aria-label="屋齡">' + ageOptions(R.age) + '</select><select id="rsort" aria-label="排序">' + [['cnt', '成交筆數多到少'], ['hi', '單價高到低'], ['lo', '單價低到高'], ['age', '屋齡新到舊'], ['pair', '轉手組數多到少']].map(function (o) { return '<option value="' + o[0] + '"' + (R.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div><p class="note">屋齡以完工年份估算；不詳者可選「屋齡不詳」查看。</p>';
    h += '<div class="count-line" id="rcnt"></div><div class="list" id="rlist"></div><div id="rmore"></div>';
    p.$app.innerHTML = h;
    var byI = {}; pts.forEach(function (x) { byI[x.i] = x; });
    p.bindPick(document.getElementById('cb'), ms.length, 40, 10, Math.max(300, p.$app.clientWidth || 340), function (i) {
      var x = byI[i], monthly = [];
      arr.forEach(function (b) { b.r.forEach(function (r) { if (Math.floor(r[0] / 100) === ms[i]) monthly.push(r); }); });
      document.getElementById('ro').innerHTML = '<b>' + p.ml(ms[i]) + '</b>　' + (x ? '中位 <b class="num">' + p.n1(x.med) + '</b> 萬/坪　<span class="num">' + x.n + '</span> 筆' : (d.c[i] ? '當月只有 ' + d.c[i] + ' 筆，太少不計算。' : '目前條件下，資料期間內這個月沒有可計入單價的成交資料；不代表未售出或沒有價值。')) + '<br>單價：' + p.unitCountText(p.unitCounts(monthly, 3, 8, R.idx.meta.excl, true, true), FN);
    }, ms.map(p.ml));
    document.getElementById('rq').addEventListener('input', p.debounce(function (e) { R.q = e.target.value; R.shown = 40; drawBList(fid, arr); }, 160));
    document.getElementById('rsort').addEventListener('change', function (e) { R.sort = e.target.value; R.shown = 40; drawBList(fid, arr); });
    document.getElementById('rage').addEventListener('change', function (e) { R.age = e.target.value; R.shown = 40; drawBList(fid, arr); });
    p.$app.querySelectorAll('[data-ty]').forEach(function (b) { b.onclick = function () { R.ty = b.getAttribute('data-ty'); R.shown = 40; p.$app.querySelectorAll('[data-ty]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); drawBList(fid, arr); }; });
    drawBList(fid, arr);
  }
  function drawBList(fid, arr) {
    var p = P(), q = R.q.trim().toLowerCase(), list = [];
    arr.forEach(function (b, i) { if (R.ty !== '全部' && b.ty !== R.ty) return; if (!ageMatches(b.by, R.age)) return; if (q && normalize(b.a).indexOf(normalize(q)) < 0) return; list.push([b, i]); });
    var srt = { cnt: function (x, y) { return y[0].k - x[0].k; }, hi: function (x, y) { return (y[0].m || 0) - (x[0].m || 0); }, lo: function (x, y) { return (x[0].m == null) - (y[0].m == null) || (x[0].m || 0) - (y[0].m || 0); }, age: function (x, y) { return (y[0].by || 0) - (x[0].by || 0); }, pair: function (x, y) { return (y[0].p.length + y[0].q.length) - (x[0].p.length + x[0].q.length) || y[0].k - x[0].k; } }[R.sort];
    list.sort(srt);
    if(list.length && q)window.SearchHistory.add(findDist(fid).c.n+findDist(fid).d.n+R.q,'resale');
    document.getElementById('rcnt').textContent = '符合 ' + p.n0(list.length) + ' 棟建築（只列有成交的門牌）';
    document.getElementById('rlist').innerHTML = list.slice(0, R.shown).map(function (x) {
      var b = x[0];
      return '<a class="dcard" href="#r-' + fid + '-' + b.id + '"><div><div class="nm">' + p.esc(b.a) + ' ' + window.DataQuality.tag(window.DataQuality.hasMissing(b.a,b.ty)) + '</div><div class="meta">' + p.esc(b.ty) + (b.by ? ' · ' + (b.by + 1911) + ' 年完工' : '') + ' · ' + b.t + ' 筆成交' + ((b.p.length + b.q.length) ? ' · <span class="tag mrt">' + (b.p.length + b.q.length) + ' 組轉手</span>' : '') + '</div><div class="meta sample-counts">單價：' + p.unitCountText(b.sc, FN) + '</div></div><div class="px"><b>' + p.n1(b.m) + '</b> <span>萬/坪</span></div></a>';
    }).join('') || emptyMarket(R.q,arr.map(b=>({address:b.a,place:findDist(fid),href:'#r-'+fid+'-'+b.id,price:b.m,count:b.sc.included})),findDist(fid));
    var place=findDist(fid),query=window.ReportSearch.localAddress(R.q,place.c.n,place.d.n);
    bindEmptyReport(document.getElementById('rlist'),place.c.n+(place.d.n===place.c.n?'':place.d.n)+query);
    document.getElementById('rmore').innerHTML = list.length > R.shown ? '<button class="more" id="rmoreb">再顯示 40 棟（還有 ' + p.n0(list.length - R.shown) + ' 棟）</button>' : '';
    var mb = document.getElementById('rmoreb'); if (mb) mb.onclick = function () { R.shown += 40; drawBList(fid, arr); };
  }

  /* ---------- 建築頁 ---------- */
  function building(fid, id) {
    var p = P(), f = findDist(fid); if (!f) { p.$app.innerHTML = '<p>找不到行政區，連結可能已過期。' + p.noMatches() + ' <a href="#r">回列表</a></p>'; return; }
    p.$app.innerHTML = '<a class="back" href="#r-' + fid + '">← 回' + p.esc(f.d.n) + '</a><p class="loading">載入中…</p>';
    sh(fid).then(function (arr) { if (location.hash.indexOf('#r-' + fid + '-' + id) !== 0) return; var i = -1; arr.forEach(function (x, k) { if (x.id === id) i = k; }); if (i < 0) { p.$app.innerHTML = '<p>找不到這棟建築，連結可能已過期。' + p.noMatches() + ' <a href="#r-' + fid + '">回列表</a></p>'; return; } var saved = window.Favorites.consumeFilter('resale', id, fid); if (saved) { R.bt.filterId=id; R.bt.filters=saved.filters; R.bt.excl=saved.excludeSpecial; R.bt.tab='list'; R.bt.subject=saved.similarity ? {ask:null,area:saved.similarity.area,parking:saved.similarity.parking} : null; } drawBuilding(fid, f, arr[i], arr); }).catch(err);
  }
  function drawBuilding(fid, f, b, arr) {
    var p = P(), B = R.bt, mask = R.idx.meta.excl;
    p.showDataTimes(R.idx.meta, latestDate([b]), '本門牌', false);
    var rows = b.r.filter(function (r) { return !(B.excl && (r[8] & mask)); });
    var vals = rows.map(function (r) { return r[3]; }).filter(function (v) { return v != null && v > 0; });
    var counts = p.unitCounts(b.r, 3, 8, mask, B.excl, true);
    var h = '<a class="back" href="#r-' + fid + '">← 回' + p.esc(f.d.n) + '</a><div class="phead"><h1>' + p.esc(b.a) + '</h1><div class="muted small">' + p.esc(f.c.n + f.d.n) + ' · ' + p.esc(b.ty) + (b.by ? ' · ' + (b.by + 1911) + ' 年完工（屋齡約 ' + (new Date().getFullYear() - 1911 - b.by) + ' 年）' : '') + '</div><div class="property-actions"><button class="cmpbtn" id="rcmpthis" aria-pressed="' + selected(fid, b.id) + '">' + (selected(fid, b.id) ? '已加入比較' : '＋加入比較') + '</button> <button class="cmpbtn" id="favBuilding" aria-pressed="' + window.Favorites.hasBuilding(fid,b.id) + '">' + (window.Favorites.hasBuilding(fid,b.id) ? '已收藏門牌' : '收藏門牌') + '</button></div><span id="favorite-status" class="note" role="status"></span></div>';
    h += window.DataQuality.notice(window.DataQuality.hasMissing(b.a,b.ty,f.c.n,f.d.n) || b.r.some(function (r) { return window.DataQuality.rowHasMissing(r,'resale'); }));
    h += '<div class="tiles"><div class="tile"><div class="k">單價中位數</div><div class="v">' + p.n1(p.median(vals)) + ' <small>萬/坪</small></div></div><div class="tile"><div class="k">單價計入／全部</div><div class="v">' + p.n0(counts.included) + ' <small>／ ' + p.n0(b.r.length) + '</small></div></div></div><p class="note sample-counts">單價統計：' + p.unitCountText(counts, FN) + '</p>';
    h += verdict(f, b, arr);
    h += '<div class="row"><label class="switch"><input id="bx" type="checkbox"' + (B.excl ? ' checked' : '') + '>排除特殊交易</label></div>';
    h += '<div class="tabs" role="tablist">' + [['trend', '走勢'], ['list', '成交明細'], ['pair', '轉手價差（' + (b.p.length + b.q.length) + '）'], ['about', '說明']].map(function (t) { return '<button class="tab" role="tab" data-t="' + t[0] + '" aria-selected="' + (B.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div><div id="bp"></div>';
    p.$app.innerHTML = h;
    document.getElementById('rcmpthis').onclick = function () { toggleCompare(fid, b.id); drawBuilding(fid, f, b, arr); };
    document.getElementById('favBuilding').onclick = function () { var ok=window.Favorites.toggleBuilding(fid,b,f), button=document.getElementById('favBuilding'), on=window.Favorites.hasBuilding(fid,b.id); button.setAttribute('aria-pressed',on); button.textContent=on ? '已收藏門牌' : '收藏門牌'; document.getElementById('favorite-status').textContent=ok ? '' : '瀏覽器儲存不可用，收藏可能無法保留。'; };
    document.getElementById('bx').onchange = function (e) { B.excl = e.target.checked; drawBuilding(fid, f, b, arr); };
    p.$app.querySelectorAll('[data-t]').forEach(function (x) { x.onclick = function () { B.tab = x.getAttribute('data-t'); B.listN = 60; drawBuilding(fid, f, b, arr); }; });
    var el = document.getElementById('bp');
    ({ trend: tTrend, list: tList, pair: tPair, about: tAbout })[B.tab](el, b, rows, function () { drawBuilding(fid, f, b, arr); }, f);
  }
  var peerCache = {};
  function peerMed(fid, arr, ty) {
    var k = fid + '|' + ty; if (peerCache[k]) return peerCache[k];
    var v = [], all = [], nb = 0, mask = R.idx.meta.excl;
    arr.forEach(function (b) { if (b.ty !== ty) return; var g = false; b.r.forEach(function (r) { all.push(r); if (r[3] != null && r[3] > 0 && !(r[8] & mask)) { v.push(r[3]); g = true; } }); if (g) nb++; });
    return (peerCache[k] = { med: P().median(v), n: v.length, nb: nb, sc: P().unitCounts(all, 3, 8, mask, true, true) });
  }
  function verdict(f, b, arr) {
    var p = P(), prices = b.r.filter(function (r) { return r[3] != null && r[3] > 0 && !(r[8] & R.idx.meta.excl); }).map(function (r) { return r[3]; });
    var n = prices.length, me = p.median(prices), condition = '一句話比較固定排除特殊交易，僅計有單價的成交；同區同型態資料包含本門牌，不隨頁面開關變更。';
    var pe = peerMed(f.d.f, arr, b.ty), out;
    if (me == null) return '<div class="verdict">本門牌符合條件的成交 0 筆；同區同型態共 ' + pe.nb + ' 個門牌、' + pe.n + ' 筆，無法比較。<br><span class="muted small">' + condition + ' 本門牌：' + p.unitCountText(p.unitCounts(b.r, 3, 8, R.idx.meta.excl, true, true), FN) + ' 同區同型態：' + p.unitCountText(pe.sc, FN) + '</span></div>';
    if (pe.n < 30) out = '本門牌 ' + n + ' 筆；同區同型態（' + p.esc(b.ty) + '）共 ' + pe.nb + ' 個門牌、' + pe.n + ' 筆，不足 30 筆，無法比較。';
    else { var d = (me / pe.med - 1) * 100; out = '本門牌 ' + n + ' 筆，中位單價 <b class="num">' + p.n1(me) + '</b> 萬/坪；' + p.esc(f.d.n) + '同型態（' + p.esc(b.ty) + '）共 ' + pe.nb + ' 個門牌、' + p.n0(pe.n) + ' 筆，中位數 ' + p.n1(pe.med) + ' 萬/坪，' + (Math.abs(d) < 3 ? '兩者差不多' : (d > 0 ? '本門牌<b>高 ' : '本門牌<b>低 ') + Math.abs(d).toFixed(0) + '%</b>') + '。'; }
    var warn = n < 3 ? '這棟只有 ' + n + ' 筆有效成交，只能參考。' : (n < 8 ? '這棟有效成交 ' + n + ' 筆，樣本偏少。' : '');
    return '<div class="verdict"><b>一句話：</b>' + out + (warn ? '<br><span class="warnline">' + warn + '</span>' : '') + '<br><span class="muted small">' + condition + ' 本門牌：' + p.unitCountText(p.unitCounts(b.r, 3, 8, R.idx.meta.excl, true, true), FN) + ' 同區同型態：' + p.unitCountText(pe.sc, FN) + ' 單價差也可能來自屋齡、樓層、坪數與屋況，不一定代表貴或便宜。</span></div>';
  }
  function tTrend(el, b, rows) {
    var p = P(), ms = R.idx.meta.months, g = {}, pts = [], counts = ms.map(function () { return 0; });
    rows.forEach(function (r) { if (r[3] == null || r[3] <= 0) return; var m = Math.floor(r[0] / 100), i = ms.indexOf(m); if (i < 0) return; (g[i] = g[i] || []).push(r[3]); });
    Object.keys(g).forEach(function (k) { var a = g[k]; counts[k] = a.length; pts.push({ i: +k, med: p.median(a), n: a.length, q1: p.quant(a, .25), q3: p.quant(a, .75) }); });
    pts.sort(function (x, y) { return x.i - y.i; });
    var h = '<div class="readout" id="ro" role="status" aria-live="polite">點圖上的月份或用方向鍵選擇，看當月數字。</div><div class="chartbox" id="cb">' + p.chartHTML({ width: Math.max(300, p.$app.clientWidth || 340), labels: ms.map(p.ml), series: [{ name:b.a, color: 'var(--accent)', pts: pts }], bars: true, counts: counts, minN: 2, dots: true, partial: ms.length - 1, aria: '每月單價' }) + '</div>';
    h += '<p class="note">一棟建築每月通常只有 0～2 筆成交，所以圖上多是零星的點，不連續。單價受樓層、坪數、屋況影響，請看「成交明細」逐筆比較，不要只看單點高低。</p>';
    el.innerHTML = h;
    var byI = {}; pts.forEach(function (x) { byI[x.i] = x; });
    p.bindPick(document.getElementById('cb'), ms.length, 40, 10, Math.max(300, p.$app.clientWidth || 340), function (i) {
      var x = byI[i], monthly = b.r.filter(function (r) { return Math.floor(r[0] / 100) === ms[i]; });
      document.getElementById('ro').innerHTML = '<b>' + p.ml(ms[i]) + '</b>　' + (x ? '中位 <b class="num">' + p.n1(x.med) + '</b> 萬/坪　<span class="num">' + x.n + '</span> 筆' + (x.n < 2 ? '（只有 1 筆）' : '') : '目前條件下，資料期間內這個月沒有可計入單價的成交；不代表未售出或沒有價值。') + '<br>單價：' + p.unitCountText(p.unitCounts(monthly, 3, 8, R.idx.meta.excl, R.bt.excl, true), FN);
    }, ms.map(p.ml));
  }
  function tList(el, b, rows, redraw, place) {
    var p = P(), B = R.bt; if (B.filterId !== b.id) { B.filterId = b.id; B.filters = {}; B.subject = null; }
    var tf = window.TransactionFilter, a = tf.filter(rows, 'resale', B.filters).slice().sort(function (x, y) { return y[0] - x[0]; });
    tf.setContext({kind:'resale', source:{kind:'resale', built:R.idx.meta.built, period:{from:p.ds(R.idx.meta.date_min), to:p.ds(R.idx.meta.date_max)}, exclusionRuleVersion:'resale-2026-12-30-v1', exclusionMask:R.idx.meta.excl, flagNames:FN, unitPriceFormula:'政府單價元/平方公尺 × 3.305785 ÷ 10000 = 萬/坪，四捨五入至一位', netAreaFormula:'(建物移轉總面積平方公尺 − 車位移轉總面積平方公尺) ÷ 3.305785，四捨五入至一位'}, query:{kind:'resale', districtCode:place.d.f, buildingId:b.id, county:place.c.n, district:place.d.n, building:b.a, excludeSpecial:B.excl, filters:B.filters}, similarity:B.subject ? {areaPing:B.subject.area, tolerancePercent:20, parking:B.subject.parking} : null});
    var h = '<div>' + a.slice(0, B.listN).map(function (r) {
      return '<div class="trow"><span class="a">' + p.ds(r[0]) + '</span><span>' + p.esc(r[10] || (r[1] ? r[1] + '樓' : '')) + ' · ' + p.n1(r[4]) + ' 坪 · ' + p.esc(r[5]) + '</span><span class="n">' + p.n0(r[2]) + ' 萬</span><span class="s">' + (r[3] != null ? p.n1(r[3]) + ' 萬/坪' : '單價缺漏') + (r[6] ? ' · 含車位 ' + p.n0(r[6]) + ' 萬' : '') + (r[7] ? ' · ' + (r[7] + 1911) + ' 年完工' : '') + ' ' + tags(r[8]) + (r[9] ? '<br>備註：' + p.esc(r[9]) : '') + '</span></div>';
    }).join('') + (a.length ? '' : '<p class="note">' + p.noMatches() + '</p>') + '</div>';
    var more = a.length > B.listN ? '<button class="more" id="lm">再顯示 60 筆（還有 ' + (a.length - B.listN) + ' 筆）</button>' : '';
    h += '<p class="note info-note">單價＝（總價－車位價）÷（建物面積－車位面積），已換算為萬/坪。總價含車位。</p>';
    el.innerHTML = tf.render(rows, 'resale', B.filters, b.r.length) + '<button type="button" data-save-filter>收藏目前篩選</button><span class="note" data-filter-status role="status"></span>' + '<p><a href="report.html" data-report-entry>製作報告</a></p>' + tf.exportView() + tf.subjectView(a, 'resale', B.subject, tags, B.subjectN) + (a.length ? tf.table(a.slice(0, B.listN), 'resale', tags) + '<details><summary>原有成交明細</summary>' + h + '</details>' + more : h); tf.bind(el, B, function () { B.listN = 60; redraw(); }); tf.bindSubject(el, B, redraw); tf.bindCases(el); tf.bindExport(el); el.querySelector('[data-save-filter]').onclick = function () { var ok=window.Favorites.saveFilter({kind:'resale',districtCode:place.d.f,buildingId:b.id,name:place.c.n+place.d.n+' '+b.a,excludeSpecial:B.excl,filters:B.filters,similarity:B.subject ? {area:B.subject.area,parking:B.subject.parking} : null}); el.querySelector('[data-filter-status]').textContent=ok ? '已收藏篩選條件；本案開價不會儲存。' : '瀏覽器儲存不可用。'; }; var m = document.getElementById('lm'); if (m) m.onclick = function () { B.listN += 60; redraw(); };
  }
  function pairBlock(title, sub, list) {
    var p = P(); if (!list.length) return '';
    var gs = list.map(function (x) { return x[3] / x[1] - 1; }), up = gs.filter(function (g) { return g > .01; }).length, dn = gs.filter(function (g) { return g < -.01; }).length, md = p.median(gs);
    var h = '<h3 style="font-size:16px;margin:14px 0 2px">' + title + '（' + list.length + ' 組）</h3><div class="muted small">' + sub + '　價差中位 <b class="num">' + (md >= 0 ? '+' : '') + (md * 100).toFixed(1) + '%</b>；後次成交價較高 ' + up + ' 組、較低 ' + dn + ' 組、持平 ' + (list.length - up - dn) + ' 組（±1% 內視為持平）</div>';
    return h + list.slice().sort(function (x, y) { return y[2] - x[2]; }).map(function (x) {
      var g = x[3] / x[1] - 1, mo = Math.round((dayNum(x[2]) - dayNum(x[0])) / 30.4);
      return '<div class="pair"><div class="pt"><span>' + p.esc(x[6] || (x[5] ? x[5] + '樓' : '整棟')) + ' · ' + p.n1(x[7]) + ' 坪 · ' + p.esc(x[8]) + '</span><b class="' + (g >= 0 ? 'up' : 'dn') + '">' + (g >= 0 ? '+' : '') + (g * 100).toFixed(1) + '%</b></div>' +
        '<div class="muted small">' + p.ds(x[0]) + ' 賣 ' + p.n0(x[1]) + ' 萬 → ' + p.ds(x[2]) + ' 賣 ' + p.n0(x[3]) + ' 萬（相隔約 ' + (mo >= 24 ? (mo / 12).toFixed(1) + ' 年' : mo + ' 個月') + '，差 ' + (x[3] - x[1] >= 0 ? '+' : '') + p.n0(x[3] - x[1]) + ' 萬）' + (x[4] ? '' : ' <span class="tag flag">戶別不確定</span>') + '</div></div>';
    }).join('');
  }
  function tPair(el, b) {
    if (!b.p.length && !b.q.length) { el.innerHTML = '<p class="note">資料期間內沒有找到符合配對條件的兩次成交；不代表未售出、沒有價值或沒有其他成交。</p>'; return; }
    var h = pairBlock('二手轉二手', '前後兩次都是一般中古買賣', b.p) + pairBlock('預售登記後第一次轉手', '前一筆是預售屋登記價（多為建商賣給第一手買家），後一筆是轉手價；僅供參考', b.q);
    h += '<p class="note warn">價差不是實際賺賠：未扣仲介費、稅費、貸款利息與裝修，也無法得知兩次買賣之間是否整修、換約。預售登記價的面積與車位拆分方式和後來的買賣不一定相同，價差可能偏大。標示「戶別不確定」的，是地址只有門牌與樓層，同層同大小的不同戶可能被誤認為同一戶。</p>';
    el.innerHTML = h;
  }
  function dayNum(d) { var y = Math.floor(d / 10000), m = Math.floor(d / 100) % 100, dd = d % 100; return Date.UTC(y, m - 1, dd) / 86400000; }
  function tAbout(el, b) {
    var p = P(), fl = {}; b.r.forEach(function (r) { Object.keys(FN).forEach(function (k) { if (r[8] & k) fl[k] = (fl[k] || 0) + 1; }); });
    var h = '<h3 style="font-size:16px;margin:4px 0">這棟被標記的交易</h3>';
    var ks = Object.keys(fl); h += ks.length ? '<p>' + ks.map(function (k) { return '<span class="tag' + ((k & INFO) ? '' : ' flag') + '">' + FN[k] + ' ' + fl[k] + '</span>'; }).join('') + '</p>' : '<p class="note">沒有被標記的交易。</p>';
    h += '<div class="info-note"><h3 style="font-size:16px;margin:12px 0 4px">怎麼算</h3><ul class="note"><li>只列住宅（大樓、華廈、公寓、透天、套房）的「房地」買賣；土地、車位、店面、廠辦不列入。</li><li>「排除特殊交易」會排除：親友與配偶間、預售屋分件登記、協議價購、政府標售、地清與繼承標售、含公共設施保留地、畸零地或都更、農舍、含租約、地上權、債權債務、單價缺漏。增建、含裝潢、毛胚只提醒，不排除。</li><li>以「門牌號」當同一棟建築。同一棟若有多個門牌號，會被拆成多筆；大型社區可能分成好幾個門牌。</li><li>轉手配對：同棟、同樓層、同面積、同格局，且前後相隔 45 天以上，兩筆都不是特殊交易，才算一組。</li></ul></div>';
    el.innerHTML = h;
  }

  function route(h) {
    var m;
    P().showDataTimes(R.idx.meta, R.idx.meta.date_max, '中古屋資料', false);
    showLegacyNotice();
    compareTray();
    if (h === 'r') home();
    else if (h === 'r-compare') compare();
    else if ((m = /^r-(d_[0-9a-f]{16})-([0-9a-f]{8})$/.exec(h))) building(m[1], m[2]);
    else if ((m = /^r-(d_[0-9a-f]{16})$/.exec(h))) district(m[1]);
    else if (/^r-[a-z]_\d+(?:-[0-9a-f]{8})?$/.test(h)) P().$app.innerHTML = '<a class="back" href="#r">← 回中古屋列表</a><h1>這是舊版門牌連結</h1><p class="lede">行政區代碼已更新，舊連結無法安全確認原來的區域。請重新搜尋門牌或選擇行政區。</p>';
    else home();
  }
  function ensure(h) {
    if (R.idx) return route(h);
    P().$app.innerHTML = '<p class="loading">載入中古屋資料…</p>';
    P().fetchJSON('data/r/index.json').then(function (d) { R.idx = d; d.counties.forEach(function (c) { c.d.forEach(function (district) { R.districts[district.f] = {c:c,d:district}; }); }); loadCompare(); if (location.hash.replace(/^#/, '') === h) route(h); }).catch(err);
  }
  window.PSR = { seg: seg, route: ensure, search:function(q){R.openSingle=true;R.searchQ=q;R.searchCounty='';R.searchAge='all';R.searchShown=40;} };
})();
