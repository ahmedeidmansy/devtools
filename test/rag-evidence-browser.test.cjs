const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { createServer } = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..'), mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css' };
const server = createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (!pathname.startsWith('/devtools/')) return res.writeHead(404).end();
  const file = path.resolve(root, pathname.slice(10) || 'index.html');
  if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
  fs.readFile(file, (err, bytes) => err ? res.writeHead(404).end() : res.writeHead(200, {'content-type': mime[path.extname(file)] || 'application/octet-stream'}).end(bytes));
});
(async () => {
  let browser;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = process.env.DEVTOOLS_TEST_URL || `http://127.0.0.1:${server.address().port}/devtools/`;
  try {
    browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome', args:['--no-sandbox']});
    const ctx = await browser.newContext({locale:'en-GB', viewport:{width:1100,height:1000}});
    const page = await ctx.newPage(), errors = [], outbound = [];
    ctx.on('request', r => { if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(base).origin) outbound.push(r.url()); });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '#rag-evidence');
    await page.locator('#rag-evidence-source').waitFor();
    assert.equal(await page.locator('.dtsec:visible').count(), 1);
    await page.locator('#rag-evidence-demo').click();
    assert.deepEqual(await page.locator('#rag-evidence-results strong').allTextContents(), ['Found in retrieval and final context','Found in retrieval, missing from final context','Not found in any chunk or final context']);
    await page.locator('#rag-evidence-chunks').fill('{"not":"an array"}');
    await page.locator('#rag-evidence-run').click();
    assert.match(await page.locator('.dtsec:visible [role=status]').textContent(), /JSON array/);
    await page.locator('#rag-evidence-demo').click();
    const bounds = await page.evaluate(() => {
      const ui = document.querySelector('#rag-evidence-run');
      const cards = ['source','chunks','context','pins'].map(id => document.querySelector('#rag-evidence-' + id));
      const errors = [];
      const scenarios = [
        [0, 'x'.repeat(250001)], [1, JSON.stringify(Array(201).fill('x'))], [3, 'x'.repeat(301)],
        [3, Array.from({length:41}, (_, i) => 'pin ' + i).join('\n')]
      ];
      for (const [index, text] of scenarios) {
        const previous = cards[index].value;
        cards[index].value = text;
        ui.click();
        errors.push(ui.closest('.dtsec').querySelector('[role=status]').textContent);
        if (document.querySelector('#rag-evidence-results').children.length) throw new Error('Stale results');
        cards[index].value = previous;
      }
      const pins = Array.from({length:40}, (_, i) => 'not present ' + i);
      const before = performance.now();
      const max = DevRagEvidence.audit('x'.repeat(250000), JSON.stringify(Array(200).fill('x'.repeat(1200))), 'y'.repeat(250000), pins.join('\n'));
      return {errors, rows: max.rows.length, elapsed: performance.now() - before};
    });
    assert.match(bounds.errors[0], /250,000/);
    assert.match(bounds.errors[1], /200 strings/);
    assert.match(bounds.errors[2], /300 characters/);
    assert.match(bounds.errors[3], /40 phrases/);
    assert.equal(bounds.rows, 40);
    assert.ok(bounds.elapsed < 1000, `Maximum supported input took ${bounds.elapsed} ms`);
    console.log(`Max-sized case completed in ${bounds.elapsed.toFixed(1)} ms; oversized cases cleared stale results.`);
    const probe = '<img src="https://example.invalid/RAG_PRIVATE_PROBE">';
    for (const id of ['source','context','pins']) await page.locator('#rag-evidence-' + id).fill(probe);
    await page.locator('#rag-evidence-chunks').fill(JSON.stringify([probe]));
    await page.locator('#rag-evidence-run').click();
    assert.equal(await page.locator('#rag-evidence-results img, #rag-evidence-results a').count(), 0);
    assert.equal(await page.locator('#rag-evidence-results blockquote').textContent(), probe);
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage),location.href])), /RAG_PRIVATE_PROBE/);
    for (const lang of ['fr','de','zh','hi','ko','ar']) {
      await page.locator('.langsel').selectOption(lang);
      await page.waitForFunction(c => document.documentElement.lang.startsWith(c), lang);
      await page.locator('#rag-evidence-demo').click();
      assert.equal(await page.locator('#rag-evidence-results li').count(), 3);
      assert.notEqual(await page.locator('.dtsec:visible h2').textContent(), 'RAG evidence trail');
    }
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    if (process.env.DEVTOOLS_SHOTS) {
      await page.locator('.dtsec:visible').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'rag-evidence-ar-phone.png')});
      await page.locator('#rag-evidence-results').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'rag-evidence-ar-results.png')});
    }
    if (!process.env.DEVTOOLS_TEST_URL) {
      await page.evaluate(() => navigator.serviceWorker.ready);
      await ctx.setOffline(true);
      await page.reload();
      await page.locator('#rag-evidence-demo').click();
      assert.equal(await page.locator('#rag-evidence-results li').count(), 3);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(outbound, []);
    console.log('RAG evidence trail: staged paths, translations, RTL, inert input, warmed offline and no outbound traffic verified.');
  } finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(err => { console.error(err); process.exitCode = 1; });
