// Exercise real generated data and all public page types before deployment.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const app = path.resolve(process.env.TEST_APP_DIR || path.join(__dirname, '..', 'app'));
const read = file => JSON.parse(fs.readFileSync(path.join(app, 'data', file), 'utf8'));
const pre = read('index.json');
const resale = read('r/index.json');
const project = pre.projects[0];
const district = resale.counties.flatMap(c => c.d)[0];
const buildings = read('r/' + district.f + '.json');
const building = buildings[0];
const formatDate = value => String(value).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const server = http.createServer((req, res) => {
  let target;
  try { target = path.resolve(app, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); }
  catch { res.writeHead(400).end(); return; }
  if (target !== app && !target.startsWith(app + path.sep)) { res.writeHead(403).end(); return; }
  if (target === app) target = path.join(app, 'index.html');
  fs.readFile(target, (error, data) => {
    if (error) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': types[path.extname(target)] || 'application/octet-stream' }).end(data);
  });
});

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch();
    const base = 'http://127.0.0.1:' + server.address().port + '/';
    for (const width of [375, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 850 } });
      const page = await context.newPage();
      const errors = [], requests = [];
      page.on('request', request => requests.push(request.url()));
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => { if (response.url().startsWith(base) && response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
      await context.route('https://**', route => route.abort());

      await page.goto(base);
      await page.locator('#q').waitFor();
      await page.locator('#q').fill('不存在的合成搜尋字串xyz');
      await page.locator('.list .note').waitFor();
      assert((await page.locator('.list .note').innerText()).includes('資料期間內沒有成交'));
      let times = await page.locator('#dataTimes').innerText();
      assert(times.includes(pre.meta.built) && times.includes(formatDate(pre.meta.date_min)) && times.includes(formatDate(pre.meta.date_max)) && times.includes('可能尚未完整'));
      await page.goto(base + '#p-' + project.id);
      await page.locator('#cmpThis').waitFor();
      assert((await page.locator('#dataTimes').innerText()).includes('本建案最近一筆成交日（含特殊交易，排除已標記解約）：' + (project.latest ? formatDate(project.latest) : '未提供')));
      for (const tab of ['trend', 'sales', 'list', 'about']) {
        await page.locator('[data-tab="' + tab + '"]').click();
        assert.equal(await page.locator('[data-tab="' + tab + '"]').getAttribute('aria-selected'), 'true');
        assert.notEqual((await page.locator('#panel').innerText()).trim(), '');
        if (tab === 'list' && await page.locator('#lm').count()) { const before = await page.locator('.transaction-table tbody tr').count(); await page.locator('#lm').click(); assert((await page.locator('.transaction-table tbody tr').count()) > before); }
      }
      await page.locator('#cmpThis').click();
      await page.locator('#go').click();
      await page.locator('.cmp-table').waitFor();
      assert((await page.locator('.cmp-table').innerText()).includes(project.n));
      assert((await page.locator('#dataTimes').innerText()).includes('已選建案中最近一筆成交日'));

      // Three synthetic pairs exercise higher, lower and roughly equal prices.
      const sample = JSON.parse(JSON.stringify(buildings));
      sample[0].p = [[20250101,100,20260101,110,1,2,'2樓',30,'3/2/2'], [20250101,100,20260101,90,1,2,'2樓',30,'3/2/2'], [20250101,100,20260101,100.5,1,2,'2樓',30,'3/2/2']];
      sample[0].q = [];
      const last = Math.max(...building.r.map(row => row[0]));
      sample[0].r = [[last,2,1200,40,30,'3/2/2',0,90,0,'','2樓','大樓','房地(土地+建物)+車位',['q','a','res1'],['合成路1號','12000000','120000','100','0','0','坡道平面','','大樓','二層','0900101','房地(土地+建物)+車位']], [last,2,1000,60,30,'3/2/2',0,90,1,'','2樓','大樓','房地(土地+建物)',['q','a','res2'],['合成路2號','10000000','100000','100','0','0','','','大樓','二層','0900101','房地(土地+建物)']], [last,2,1000,null,30,'3/2/2',0,90,32769,'','2樓','大樓','房地(土地+建物)',['q','a','res3'],['合成路3號','10000000','','100','0','0','','','大樓','二層','0900101','房地(土地+建物)']]];
      await context.route('**/data/r/' + district.f + '.json', route => route.fulfill({ json: sample }));
      await page.goto(base + '#r');
      await page.locator('#rglobalq').waitFor();
      await page.locator('#rglobalq').fill('不存在的合成搜尋字串xyz');
      await page.locator('#rsearchresults .note').waitFor({ timeout: 30000 });
      await page.waitForFunction(() => document.querySelector('#rsearchresults .note').textContent.includes('資料期間內沒有成交'));
      assert((await page.locator('#rsearchresults .note').innerText()).includes('不代表未售出或沒有價值'));
      await page.locator('#rglobalq').fill(building.a);
      const result = page.locator('#rsearchresults a[href="#r-' + district.f + '-' + building.id + '"]');
      await result.waitFor({ timeout: 30000 });
      await result.click();
      await page.locator('#rcmpthis').waitFor();
      assert((await page.locator('#dataTimes').innerText()).includes('本門牌最近一筆成交日（含特殊交易，解約未辨識）：' + formatDate(Math.max(...building.r.map(row => row[0])))));
      let resaleCounts = await page.locator('p.sample-counts').innerText();
      assert(resaleCounts.includes('計入 1 筆、排除 2 筆、單價缺漏或不可用 1 筆'));
      assert(resaleCounts.includes('親友/配偶等 2') && resaleCounts.includes('單價缺漏 1'));
      const resaleVerdict = await page.locator('.verdict').innerText();
      assert(resaleVerdict.includes('固定排除特殊交易'));
      await page.locator('#bx').click();
      resaleCounts = await page.locator('p.sample-counts').innerText();
      assert(resaleCounts.includes('計入 2 筆、排除 0 筆、單價缺漏或不可用 1 筆'));
      assert.equal(await page.locator('.verdict').innerText(), resaleVerdict);
      await page.locator('#bx').click();
      if (resale.meta.months.includes(Math.floor(last / 100))) {
        await page.locator('#cb svg').click();
        assert((await page.locator('#ro').innerText()).includes('排除原因：'));
      }
      for (const tab of ['trend', 'list', 'pair', 'about']) {
        await page.locator('[data-t="' + tab + '"]').click();
        assert.equal(await page.locator('[data-t="' + tab + '"]').getAttribute('aria-selected'), 'true');
        assert.notEqual((await page.locator('#bp').innerText()).trim(), '');
        if (tab === 'list') {
          const table = page.locator('.transaction-table');
          assert((await table.innerText()).includes('成交時屋齡'));
          assert((await table.innerText()).includes('1,200 萬') && (await table.innerText()).includes('有車位，金額待確認'));
          assert.equal(await table.locator('tbody tr').count(), 1);
          assert((await page.locator('.filter-count').innerText()).includes('原始 3 筆'));
          await page.locator('.subject-compare summary').click();
          await page.locator('.subject-form [name=ask]').fill('9876543');
          await page.locator('.subject-form [name=area]').fill('30');
          await page.locator('.subject-form [name=parking]').selectOption('yes');
          await page.locator('.subject-form button[type=submit]').click();
          assert((await page.locator('.subject-summary').innerText()).includes('待確認'));
          assert((await page.locator('.subject-compare').innerText()).includes('相近成交 1 筆'));
          const similarCase = page.locator('.subject-compare .case-control').first();
          await similarCase.locator('[value=included]').check();
          await similarCase.locator('[data-case-reason]').fill('合成測試原因');
          const mainCase = page.locator('#bp > .transaction-table-wrap .case-control').first();
          assert.equal(await mainCase.locator('[value=included]').isChecked(), true);
          assert.equal(await mainCase.locator('[data-case-reason]').inputValue(), '合成測試原因');
          await mainCase.locator('[value=excluded]').check();
          assert.equal(await similarCase.locator('[value=excluded]').isChecked(), true);
          const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-export-json]').click()]);
          const exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
          assert.equal(exported.schemaVersion, '1.0.0');
          assert.equal(exported.cases.length, 1);
          assert.equal(exported.cases[0].status, 'excluded');
          assert.equal(exported.cases[0].reason, '合成測試原因');
          assert.equal(exported.cases[0].snapshot.identity.transactionId, 'res1');
          assert.equal(exported.cases[0].snapshot.transaction.totalPriceNtd, '12000000');
          assert.equal(exported.cases[0].snapshot.transaction.remarks, null);
          assert.equal(exported.cases[0].snapshot.query.similarity.areaPing, 30);
          assert(exported.dataSources[0].built && exported.dataSources[0].period.from && exported.dataSources[0].exclusionRuleVersion);
          assert(!JSON.stringify(exported).includes('9876543'));
          sample[0].r[0][2] = 1300; sample[0].r[0][14][1] = '13000000';
          assert.equal(requests.some(url => url.includes('9876543')), false);
          assert.equal(await page.evaluate(() => JSON.stringify(localStorage).includes('9876543')), false);
          assert.equal(page.url().includes('9876543'), false);
          await page.locator('[data-reset-subject]').click();
          await page.reload(); await page.locator('[data-t=list]').click();
          const persistedCase = page.locator('#bp > .transaction-table-wrap .case-control').first();
          assert.equal(await persistedCase.locator('[value=excluded]').isChecked(), true);
          assert.equal(await persistedCase.locator('[data-case-reason]').inputValue(), '合成測試原因');
          const [again] = await Promise.all([page.waitForEvent('download'), page.locator('[data-export-json]').click()]);
          const frozen = JSON.parse(fs.readFileSync(await again.path(), 'utf8'));
          assert.equal(frozen.cases[0].snapshot.transaction.totalPriceNtd, '12000000');
          await persistedCase.locator('[data-case-clear]').click();
          assert.equal(await persistedCase.locator('[value=excluded]').isChecked(), false);
          assert.equal(await persistedCase.locator('[data-case-reason]').inputValue(), '');
          // A legacy decision outside the current filter must be recovered without inventing its original query.
          await page.evaluate(() => localStorage.setItem('ps_case_notes_v1', JSON.stringify({ [JSON.stringify(['resale','q','a','res2'])]: {status:'included',reason:'舊版合成註記'} })));
          await page.reload(); await page.locator('[data-t=list]').click();
          assert((await page.locator('[data-export-status]').innerText()).includes('舊版註記'));
          const [legacyDownload] = await Promise.all([page.waitForEvent('download'), page.locator('[data-export-json]').click()]);
          const legacy = JSON.parse(fs.readFileSync(await legacyDownload.path(), 'utf8'));
          assert.equal(legacy.cases[0].snapshot.identity.transactionId, 'res2');
          assert.equal(legacy.cases[0].snapshot.query.originalSelectionContextAvailable, false);
          assert.equal(legacy.cases[0].snapshot.transaction.totalPriceNtd, '10000000');
          await page.evaluate(() => localStorage.setItem('ps_case_notes_v1', JSON.stringify({ [JSON.stringify(['resale','q','a','missing'])]: {status:'included',reason:'找不到的合成案例'} })));
          await context.route('**/data/r/index.json', route => route.fulfill({ json: { ...resale, counties:[{...resale.counties[0], d:[district]}] } }));
          await page.reload(); await page.locator('[data-t=list]').click();
          await page.locator('[data-export-json]').click();
          await page.waitForFunction(() => document.querySelector('[data-export-status]')?.textContent.includes('無法安全補齊'));
          await context.unroute('**/data/r/index.json');
          await page.evaluate(() => localStorage.removeItem('ps_case_notes_v1'));
          await page.reload(); await page.locator('[data-t=list]').click();
          await page.locator('.transaction-filters summary').click();
          await page.locator('.transaction-filters [name=parking]').selectOption('no');
          await page.locator('.transaction-filters button[type=submit]').click();
          assert((await page.locator('.filter-count').innerText()).includes('逐筆篩選後 0 筆'));
          await page.locator('[data-reset-filters]').click();
        }
        if (tab === 'pair') {
          const text = await page.locator('#bp').innerText();
          assert(text.includes('後次成交價較高 1 組、較低 1 組、持平 1 組'));
          assert(text.includes('價差不是實際賺賠'));
          assert(text.includes('稅費') && text.includes('車位') && text.includes('裝修') && text.includes('戶別不確定'));
        }
      }
      await page.locator('#rcmpthis').click();
      await page.locator('#rcompare').click();
      await page.locator('.cmp-table').waitFor();
      assert((await page.locator('.cmp-table').innerText()).includes(building.a));
      assert((await page.locator('#dataTimes').innerText()).includes('已選門牌中最近一筆成交日'));
      await page.goto(base + '#r-' + district.f);
      await page.locator('#rage').waitFor();
      const districtLatest = buildings.reduce((latest, item) => item.r.reduce((max, row) => Math.max(max, row[0]), latest), 0);
      assert((await page.locator('#dataTimes').innerText()).includes('本行政區最近一筆成交日（含特殊交易，解約未辨識）：' + formatDate(districtLatest)));
      await page.locator('#rage').selectOption('unknown');
      assert((await page.locator('#rcnt').innerText()).includes('符合'));
      await page.goto(base + '#r-a_0-abcdef12');
      await page.getByText('這是舊版門牌連結').waitFor();
      assert.deepEqual(errors, []);
      await context.close();
      console.log('PASS browser ' + width + 'px: all page types, tabs, search, comparison and old links');

      // Different prices and special flags demonstrate that both sides use the same filters.
      const checkContext = await browser.newContext({ viewport: { width, height: 850 } });
      const checkPage = await checkContext.newPage();
      const checkErrors = [];
      checkPage.on('pageerror', error => checkErrors.push(error.message));
      const date = pre.meta.months[0] * 100 + 1;
      const syntheticProjects = Array.from({ length: 4 }, (_, i) => ({ ...project, id: String(i + 1).padStart(8, '0'), c: 'z', cn: '測試市', d: '測試區', n: '合成建案' + i, t: 10, lo: date, hi: date }));
      const row = (room, price, flag) => [date, 2, 'A', '1', 1000, price, 30, room + '/2/1', 0, '', flag, '', 'A棟1號', '住宅大樓', null, '房地(土地+建物)+車位',['q','z',room+'-'+price+'-'+flag],['合成路1號','10000000','100000','100','0','0','','完整備註','住宅大樓','二層','','房地(土地+建物)+車位']];
      const syntheticRows = [row(2, 10, 0), row(2, 30, 1), row(2, null, 257), ...Array.from({ length: 7 }, (_, i) => i ? row(3, 20, 0) : [date, 3, 'A', '2', 1000, 20, 30, '3/2/1', 0, '', 0, '', 'A棟2號','住宅大樓',null,'',['q','z','synthetic-other'],['合成路2號','10000000','100000','100','0','0','','','住宅大樓','三層','','']])];
      await checkContext.route('https://**', route => route.abort());
      await checkContext.route('**/data/index.json', route => route.fulfill({ json: { ...pre, projects: syntheticProjects } }));
      await checkContext.route('**/data/z.json', route => route.fulfill({ json: syntheticProjects.map(x => ({ id: x.id, rows: syntheticRows })) }));
      await checkPage.goto(base + '#p-' + syntheticProjects[0].id);
      await checkPage.locator('[data-room="2"]').click();
      let verdict = await checkPage.locator('.verdict').innerText();
      assert(verdict.includes('本案 1 筆') && verdict.includes('3 個建案共 3 筆') && verdict.includes('排除特殊交易'));
      let counts = await checkPage.locator('p.sample-counts').innerText();
      assert(counts.includes('計入 1 筆、排除 2 筆、單價缺漏或不可用 1 筆'));
      assert(counts.includes('親友交易 2') && counts.includes('單價缺漏 1'));
      await checkPage.locator('#cb svg').click();
      assert((await checkPage.locator('#ro').innerText()).includes('計入 1 筆、排除 2 筆、單價缺漏或不可用 1 筆'));
      await checkPage.locator('#excl').click();
      verdict = await checkPage.locator('.verdict').innerText();
      assert(verdict.includes('本案 2 筆') && verdict.includes('3 個建案共 6 筆') && verdict.includes('包含特殊交易'));
      counts = await checkPage.locator('p.sample-counts').innerText();
      assert(counts.includes('計入 2 筆、排除 0 筆、單價缺漏或不可用 1 筆'));
      await checkPage.locator('[data-room="all"]').click();
      await checkPage.locator('[data-tab="sales"]').click();
      assert((await checkPage.locator('td.e').count()) > 0);
      assert((await checkPage.locator('td.e').first().getAttribute('title')).includes('資料期間內沒有成交'));
      assert((await checkPage.locator('#panel').innerText()).includes('不代表未售出、沒有價值'));
      await checkPage.locator('[data-tab="list"]').click();
      const preTable = checkPage.locator('.transaction-table');
      assert((await preTable.innerText()).includes('特殊條件') && (await preTable.innerText()).includes('資料不足'));
      await preTable.locator('[data-table-row]').first().click();
      assert.equal(await checkPage.locator('#sheet').isVisible(), true);
      await checkPage.locator('#ok').click();
      await checkPage.locator('.subject-compare summary').click();
      await checkPage.locator('.subject-form [name=ask]').fill('1500');
      await checkPage.locator('.subject-form [name=area]').fill('30');
      await checkPage.locator('.subject-form [name=parking]').selectOption('yes');
      await checkPage.locator('.subject-form button[type=submit]').click();
      assert((await checkPage.locator('.subject-compare').innerText()).includes('相近成交 9 筆'));
      const preCases = checkPage.locator('.subject-compare .case-control');
      await preCases.nth(0).locator('[value=included]').check();
      await preCases.nth(1).locator('[data-case-reason]').fill('待確認原因');
      const [preDownload] = await Promise.all([checkPage.waitForEvent('download'), checkPage.locator('[data-export-json]').click()]);
      const preExport = JSON.parse(fs.readFileSync(await preDownload.path(), 'utf8'));
      assert.deepEqual(preExport.cases.map(x => x.status).sort(), ['confirmed','pending']);
      assert(preExport.cases.every(x => x.snapshot.identity.kind === 'pre' && x.snapshot.transaction.address && x.snapshot.transaction.unit));
      assert.equal(preExport.cases.find(x => x.status === 'pending').reason, '待確認原因');
      await preCases.nth(0).locator('[data-case-clear]').click();
      await preCases.nth(1).locator('[data-case-clear]').click();
      await checkPage.locator('[data-similar-row]').first().click();
      assert(await checkPage.locator('#sheet').isVisible());
      await checkPage.locator('#ok').click();
      await checkPage.locator('[data-reset-subject]').click();
      const region = checkPage.locator('.transaction-table-wrap');
      assert(await region.evaluate(el => el.scrollWidth >= el.clientWidth));
      await checkPage.locator('.transaction-filters summary').click();
      await checkPage.locator('[name=areaMin]').fill('29');
      await checkPage.locator('[name=areaMax]').fill('31');
      await checkPage.locator('.transaction-filters [name=parking]').selectOption('yes');
      await checkPage.locator('.transaction-filters button[type=submit]').click();
      assert((await checkPage.locator('.filter-count').innerText()).includes('逐筆篩選後 9 筆'));
      await checkPage.locator('[data-reset-filters]').click();
      await checkPage.locator('[data-room="4"]').click();
      assert((await checkPage.locator('#panel').innerText()).includes('資料期間內沒有成交'));
      await checkPage.locator('[data-tab="list"]').click();
      assert((await checkPage.locator('#panel').innerText()).includes('資料期間內沒有成交'));
      const filterResults = await checkPage.evaluate(() => {
        const f = window.TransactionFilter.filter;
        const a = [20260101,2,1200,40,30,'3/2/2',0,100,0,'','2樓','大樓','房地(土地+建物)+車位'];
        const b = [20240101,5,1200,40,40,'2/1/1',0,80,0,'','5樓','公寓','房地(土地+建物)'];
        const c = [20250101,null,1200,40,0,'',0,null,0,'','','',''];
        return [{from:'2025-01-01'}, {to:'2025-01-01'}, {areaMin:'35'}, {areaMax:'35'}, {floorMin:'4'}, {floorMax:'3'}, {ageMin:'30'}, {ageMax:'20'}, {type:'大樓'}, {layout:'3/2/2'}, {parking:'yes'}, {parking:'no'}, {parking:'unknown'}].map(v => f([a,b,c],'resale',v).length);
      });
      assert.deepEqual(filterResults, [2,2,1,1,1,1,1,1,1,1,1,1,1]);
      const boundary = await checkPage.evaluate(() => { const make = area => [20260101,2,1200,40,area,'3/2/2',0,100,0,'','2樓','大樓','房地(土地+建物)+車位']; return window.TransactionFilter.similar([23.9,24,30,36,36.1,0].map(make),'resale',{area:30,parking:'yes'}).map(r => r[4]); });
      assert.deepEqual(boundary, [24,30,36]);
      assert.deepEqual(checkErrors, []);
      await checkContext.close();
      console.log('PASS browser ' + width + 'px: matching room and special-transaction filters on both sides');

      // Save each supported favorite, back it up, and restore in a clean browser.
      const favoriteContext = await browser.newContext({ viewport: { width, height: 850 } });
      const fp = await favoriteContext.newPage(), favoriteErrors = [], favoriteRequests = [];
      fp.on('pageerror', error => favoriteErrors.push(error.message));
      fp.on('request', request => favoriteRequests.push(request.url()));
      await favoriteContext.route('https://**', route => route.abort());
      await fp.goto(base + '#p-' + project.id);
      await fp.locator('#favProject').click();
      await fp.locator('[data-tab=list]').click();
      await fp.locator('.transaction-filters summary').click();
      await fp.locator('.transaction-filters [name=areaMin]').fill('1');
      await fp.locator('.transaction-filters button[type=submit]').click();
      await fp.locator('[data-save-filter]').click();
      const firstPreCase = fp.locator('#panel > .transaction-table-wrap .case-control').first();
      await firstPreCase.locator('[data-case-favorite]').click();
      assert.equal(await firstPreCase.locator('[data-case-favorite]').getAttribute('aria-pressed'), 'true');
      const resaleBuilding = buildings.find(x => x.r.some(r => !(r[8] & resale.meta.excl)));
      await fp.goto(base + '#r-' + district.f + '-' + resaleBuilding.id);
      await fp.locator('#favBuilding').click();
      await fp.locator('[data-t=list]').click();
      await fp.locator('.transaction-filters summary').click();
      await fp.locator('.transaction-filters [name=areaMax]').fill('1000');
      await fp.locator('.transaction-filters button[type=submit]').click();
      await fp.locator('#bp > .transaction-table-wrap .case-control').first().locator('[data-case-favorite]').click();
      await fp.locator('.subject-compare summary').click();
      await fp.locator('.subject-form [name=ask]').fill('9876543');
      await fp.locator('.subject-form [name=area]').fill('30');
      await fp.locator('.subject-form button[type=submit]').click();
      await fp.locator('[data-save-filter]').click();
      await fp.goto(base + '#favorites');
      assert((await fp.locator('h1').innerText()).includes('收藏與備份'));
      assert((await fp.locator('body').innerText()).includes('建案收藏（1）'));
      assert((await fp.locator('body').innerText()).includes('門牌收藏（1）'));
      assert((await fp.locator('body').innerText()).includes('篩選收藏（2）'));
      const [backupDownload] = await Promise.all([fp.waitForEvent('download'), fp.locator('#backup-download').click()]);
      const backupBytes = fs.readFileSync(await backupDownload.path());
      const backup = JSON.parse(backupBytes.toString('utf8'));
      assert.equal(backup.backupVersion, '1.0.0');
      assert.equal(Object.keys(backup.cases).length, 2);
      assert(!backupBytes.toString('utf8').includes('9876543'));
      assert(!favoriteRequests.some(url => url.includes('9876543')));
      const beforeInvalid = await fp.evaluate(() => localStorage.getItem('ps_favorites_v1'));
      await fp.locator('#backup-file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{bad')});
      await fp.waitForFunction(() => document.querySelector('#backup-status').textContent.includes('不是有效 JSON'));
      assert.equal(await fp.evaluate(() => localStorage.getItem('ps_favorites_v1')), beforeInvalid);
      const malformed = JSON.parse(backupBytes.toString('utf8'));
      malformed.favorites.projects[0].id = '../invalid';
      await fp.locator('#backup-file').setInputFiles({name:'invalid-id.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(malformed))});
      await fp.waitForFunction(() => document.querySelector('#backup-status').textContent.includes('建案收藏格式錯誤'));
      assert.equal(await fp.evaluate(() => localStorage.getItem('ps_favorites_v1')), beforeInvalid);
      const badSnapshot = JSON.parse(backupBytes.toString('utf8'));
      delete badSnapshot.cases[Object.keys(badSnapshot.cases)[0]].snapshot.transaction.totalPriceNtd;
      await fp.locator('#backup-file').setInputFiles({name:'invalid-snapshot.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(badSnapshot))});
      await fp.waitForFunction(() => document.querySelector('#backup-status').textContent.includes('案例快照格式錯誤'));
      assert.equal(await fp.evaluate(() => localStorage.getItem('ps_favorites_v1')), beforeInvalid);
      const casesBeforeFailure = await fp.evaluate(() => localStorage.getItem('ps_case_notes_v1'));
      const more = JSON.parse(backupBytes.toString('utf8'));
      more.favorites.projects.push({id:'ffffffff',name:'合成備份',county:'測試市',district:'測試區'});
      await fp.evaluate(() => { const original = Storage.prototype.setItem; Storage.prototype.setItem = function(key, value) { if (key === 'ps_case_notes_v1') throw new Error('模擬空間不足'); return original.call(this,key,value); }; });
      await fp.locator('#backup-file').setInputFiles({name:'storage-error.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(more))});
      await fp.waitForFunction(() => document.querySelector('#backup-status').textContent.includes('未完成匯入'));
      assert.equal(await fp.evaluate(() => localStorage.getItem('ps_favorites_v1')), beforeInvalid);
      assert.equal(await fp.evaluate(() => localStorage.getItem('ps_case_notes_v1')), casesBeforeFailure);
      assert.deepEqual(favoriteErrors, []);
      await favoriteContext.close();

      const restoreContext = await browser.newContext({ viewport: { width, height: 850 } });
      const rp = await restoreContext.newPage(), restoreErrors = [];
      rp.on('pageerror', error => restoreErrors.push(error.message));
      await restoreContext.route('https://**', route => route.abort());
      await rp.goto(base + '#favorites');
      await Promise.all([rp.waitForEvent('load'), rp.locator('#backup-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:backupBytes})]);
      await rp.waitForFunction(() => document.querySelector('#backup-status')?.textContent.includes('匯入完成'));
      assert((await rp.locator('body').innerText()).includes('建案收藏（1）'));
      assert((await rp.locator('body').innerText()).includes('門牌收藏（1）'));
      assert((await rp.locator('body').innerText()).includes('案例與註記（2）'));
      await rp.locator('[data-filter-open="0"]').click();
      await rp.locator('.transaction-filters [name=areaMin]').waitFor();
      assert.equal(await rp.locator('.transaction-filters [name=areaMin]').inputValue(), '1');
      assert(!rp.url().includes('areaMin') && !rp.url().includes('9876543'));
      await rp.locator('#panel > .transaction-table-wrap .case-control').first().locator('[data-case-reason]').fill('本機新註記');
      await rp.goto(base + '#favorites');
      await Promise.all([rp.waitForEvent('load'), rp.locator('#backup-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:backupBytes})]);
      await rp.waitForFunction(() => document.querySelector('#backup-status')?.textContent.includes('匯入完成'));
      assert((await rp.locator('body').innerText()).includes('本機新註記'));
      assert((await rp.locator('body').innerText()).includes('案例與註記（2）'));
      await rp.locator('[data-filter-open="1"]').click();
      await rp.locator('.transaction-filters [name=areaMax]').waitFor();
      assert.equal(await rp.locator('.transaction-filters [name=areaMax]').inputValue(), '1000');
      assert.equal(await rp.locator('.subject-form [name=area]').inputValue(), '30');
      assert.equal(await rp.locator('.subject-form [name=ask]').inputValue(), '');
      assert((await rp.locator('.subject-summary').innerText()).includes('本案開價未提供'));
      assert.deepEqual(restoreErrors, []);
      await restoreContext.close();
      console.log('PASS browser ' + width + 'px: favorites, backup, import merge, invalid file and filter restore');
    }
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
