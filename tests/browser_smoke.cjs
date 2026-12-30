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
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => { if (response.url().startsWith(base) && response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
      await context.route('https://**', route => route.abort());

      await page.goto(base);
      await page.locator('#q').waitFor();
      await page.goto(base + '#p-' + project.id);
      await page.locator('#cmpThis').waitFor();
      for (const tab of ['trend', 'sales', 'list', 'about']) {
        await page.locator('[data-tab="' + tab + '"]').click();
        assert.equal(await page.locator('[data-tab="' + tab + '"]').getAttribute('aria-selected'), 'true');
        assert.notEqual((await page.locator('#panel').innerText()).trim(), '');
      }
      await page.locator('#cmpThis').click();
      await page.locator('#go').click();
      await page.locator('.cmp-table').waitFor();
      assert((await page.locator('.cmp-table').innerText()).includes(project.n));

      // Three synthetic pairs exercise higher, lower and roughly equal prices.
      const sample = JSON.parse(JSON.stringify(buildings));
      sample[0].p = [[20250101,100,20260101,110,1,2,'2樓',30,'3/2/2'], [20250101,100,20260101,90,1,2,'2樓',30,'3/2/2'], [20250101,100,20260101,100.5,1,2,'2樓',30,'3/2/2']];
      sample[0].q = [];
      await context.route('**/data/r/' + district.f + '.json', route => route.fulfill({ json: sample }));
      await page.goto(base + '#r');
      await page.locator('#rglobalq').waitFor();
      await page.locator('#rglobalq').fill(building.a);
      const result = page.locator('#rsearchresults a[href="#r-' + district.f + '-' + building.id + '"]');
      await result.waitFor({ timeout: 30000 });
      await result.click();
      await page.locator('#rcmpthis').waitFor();
      for (const tab of ['trend', 'list', 'pair', 'about']) {
        await page.locator('[data-t="' + tab + '"]').click();
        assert.equal(await page.locator('[data-t="' + tab + '"]').getAttribute('aria-selected'), 'true');
        assert.notEqual((await page.locator('#bp').innerText()).trim(), '');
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
      await page.goto(base + '#r-' + district.f);
      await page.locator('#rage').waitFor();
      await page.locator('#rage').selectOption('unknown');
      assert((await page.locator('#rcnt').innerText()).includes('符合'));
      await page.goto(base + '#r-a_0-abcdef12');
      await page.getByText('這是舊版門牌連結').waitFor();
      assert.deepEqual(errors, []);
      await context.close();
      console.log('PASS browser ' + width + 'px: all page types, tabs, search, comparison and old links');
    }
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
