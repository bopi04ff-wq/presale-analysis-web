// First-use journeys without the legacy navigation adapter. Private evidence stays in TEMP.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const engine=process.env.TEST_BROWSER||'chromium',browserType=require('playwright')[engine];
assert(browserType,'Unknown TEST_BROWSER');
const JSZip = require('jszip');
const root = path.resolve(__dirname, '../app');
const base = process.env.SITE_TEST_URL || 'http://127.0.0.1:18765/';
const live = base.startsWith('https:');
const out = path.join(os.tmpdir(), 'presale-site-full', live ? 'public' : (process.env.SITE_TEST_RUN || 'nationwide'));
fs.mkdirSync(out, { recursive: true });
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const index = read('data/r/index.json');
assert.equal(index.counties.length, 22);
const samples = index.counties.map(c => {
  const d = c.d.find(d => d.sc.included > 0) || c.d[0];
  const b = read('data/r/' + d.f + '.json').find(b => /號/.test(b.a) && b.r.some(r => r[3] && !(r[8] & index.meta.excl)));
  assert(b, c.n + ' address sample');
  let local=b.a.normalize('NFKC').replace(/台/g,'臺').replace(/巿/g,'市').replace(/\s/g,'');
  if(local.startsWith(c.n))local=local.slice(c.n.length);
  while(local.startsWith(d.n))local=local.slice(d.n.length);
  return { county: c.n, code: c.c, district: d.n, f: d.f, id: b.id, address: c.n + d.n + local };
});
const results = [];
(async () => {
  const browser = await browserType.launch();
  try {
    const selected=live?samples.slice(0,1):samples.filter(s=>!process.env.SITE_TEST_COUNTIES||process.env.SITE_TEST_COUNTIES.split(',').includes(s.code));
    for (const width of [375, 1280]) for (const sample of selected) {
      const context = await browser.newContext({ viewport: { width, height: 812 } });
      const page = await context.newPage(), errors = [], requests = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('request', r => requests.push({ url: r.url(), method: r.method() }));
      page.setDefaultTimeout(30000);
      try {
        await page.goto(base);
        await page.locator('#home-query').fill(sample.address);
        await page.locator('#home-search button').click();
        await page.waitForURL('**/#r-' + sample.f + '-' + sample.id);
        await page.locator('[data-t=list]').click();
        await page.locator('.transaction-table [data-case-toggle]').first().click();
        assert.equal(await page.locator('.transaction-table [data-case-toggle]').first().getAttribute('aria-pressed'), 'true');
        await page.locator('[data-report-entry]').click();
        await page.waitForFunction(() => !!window.ReportFlow);
        await page.locator('[name=address]').fill(sample.address);
        await page.locator('#flow-next').click();
        await page.locator('[data-layer="0"] .lookup-card').first().waitFor();
        assert.match(await page.locator('#flow-selected').innerText(), /已選 1 筆/);
        await page.locator('#flow-next').click();
        assert.equal(await page.locator('[name=confirm]').isChecked(), false);
        await page.locator('#flow-next').click();
        const source = await page.locator('#deck .page').allTextContents();
        assert(source.some(t => t.includes(sample.address)), 'report address');
        const snapshot = await page.evaluate(() => Object.values(JSON.parse(localStorage.ps_case_notes_v1))[0].snapshot);
        assert.equal(snapshot.query.districtCode, sample.f);
        await page.screenshot({ path: path.join(out, sample.code + '-' + width + '.png'), fullPage: true });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const download = page.waitForEvent('download');
        await page.locator('#pptx').click();
        const file = await download;
        assert.equal(await file.failure(), null);
        const pptx = path.join(out, sample.code + '-' + width + '.pptx');
        await file.saveAs(pptx);
        const zip = await JSZip.loadAsync(fs.readFileSync(pptx));
        const slides = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n));
        assert.equal(slides.length, source.length);
        slides.sort((a,b)=>Number(a.match(/slide(\d+)/)[1])-Number(b.match(/slide(\d+)/)[1]));
        const decode=s=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'");
        for(let i=0;i<slides.length;i++){
          const xml=await zip.file(slides[i]).async('string');
          const text=Array.from(xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g),m=>decode(m[1])).join('').replace(/\s/g,'');
          assert.equal(text,source[i].replace(/\s/g,''),'browser/PPTX text and number parity slide '+(i+1));
        }
        if(engine==='chromium')await page.pdf({ path: path.join(out, sample.code + '-' + width + '.pdf'), printBackground: true, preferCSSPageSize: true });
        else {await page.evaluate(()=>{window.__printCalls=0;window.print=()=>window.__printCalls++;});await page.locator('#print').click();await page.waitForFunction(()=>window.__printCalls===1);}
        await page.reload();
        await page.waitForFunction(() => !!window.ReportFlow);
        assert.equal(await page.locator('[name=address]').inputValue(), sample.address);
        assert.equal(await page.locator('[name=confirm]').isChecked(), false);
        assert.equal(await page.locator('body').getAttribute('data-report-step'), '4');
        await page.goBack();
        await page.locator('#rcmpthis').waitFor();
        await page.goForward();
        await page.waitForFunction(() => !!window.ReportFlow);
        assert.equal(await page.locator('[name=address]').inputValue(), sample.address);
        assert.deepEqual(errors, []);
        assert(requests.every(r => r.method === 'GET'), 'read-only network');
        results.push({ ...sample, width, engine, result: 'PASS', pages: source.length, requests: requests.length, pdf:engine==='chromium'?'PASS':'print callback only; native PDF NOT VERIFIED' });
        console.log('PASS ' + sample.county + ' ' + width + ': home query, select, report, '+(engine==='chromium'?'PDF/PPTX':'print callback/PPTX')+', refresh, back/forward');
      } catch (e) {
        results.push({ ...sample, width, result: 'FAIL', error: e.stack });
        await page.screenshot({ path: path.join(out, sample.code + '-' + width + '-failure.png') }).catch(() => {});
        console.log('FAIL ' + sample.county + ' ' + width + ': ' + e.message.split('\n')[0]);
      } finally {
        fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
        await context.close();
      }
    }
  } finally { await browser.close(); }
  assert.equal(results.filter(r => r.result === 'FAIL').length, 0, 'See private results.json');
})().catch(e => { console.error(e); process.exitCode = 1; });
