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
    await ctx.addInitScript(() => {
      window.auditStorageWrites = [];
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        window.auditStorageWrites.push([key, value]);
        return put.call(this, key, value);
      };
    });
    const page = await ctx.newPage(), errors = [], foreign = [], pasteTraffic = [];
    let auditInputActive = false;
    ctx.on('request', r => {
      if (!/^https?:/.test(r.url())) return;
      if (new URL(r.url()).origin !== new URL(base).origin) foreign.push(r.url());
      if (auditInputActive) pasteTraffic.push(r.url());
    });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '#handoff-audit');
    await page.locator('#handoff-original').waitFor();
    assert.equal(await page.locator('.dtsec:visible').count(), 1);
    await page.getByRole('button', {name:'Load example'}).click();
    assert.deepEqual(await page.locator('#handoff-results strong').allTextContents(), ['Mentioned inline: review','Not found: review','Whole line found']);
    const dl = page.waitForEvent('download');
    await page.locator('#handoff-export').click();
    const file = await (await dl).path(), json = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(json, /Node|pnpm|public API/);
    assert.deepEqual(JSON.parse(json).pins[0].handoff.inlineLines, [2]);
    if (process.env.DEVTOOLS_SHOTS) await page.locator('.dtsec:visible').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'handoff-desktop.png')});
    await page.evaluate(() => navigator.serviceWorker.ready);
    const markup = '<img src="https://example.invalid/HANDOFF_PRIVATE_PROBE">';
    auditInputActive = true;
    for (const id of ['original','summary','pins']) await page.locator('#handoff-' + id).fill(markup);
    assert.ok(await page.locator('#handoff-export').isDisabled());
    await page.locator('#handoff-run').click();
    assert.equal(await page.locator('#handoff-results img').count(), 0);
    assert.equal(await page.locator('#handoff-results blockquote').textContent(), markup);
    const metadata = await page.evaluate(async () => ({
      storageWrites: window.auditStorageWrites,
      storage: [Object.entries(localStorage), Object.entries(sessionStorage)],
      dbs: await indexedDB.databases(),
      cacheKeys: await Promise.all(await caches.keys().then(keys => keys.map(async k => (await (await caches.open(k)).keys()).map(r => r.url))))
    }));
    assert.doesNotMatch(JSON.stringify(metadata), /HANDOFF_PRIVATE_PROBE/);
    assert.deepEqual(metadata.dbs, []);
    assert.equal(await page.locator('#handoff-results a, #handoff-results iframe, #handoff-results img').count(), 0);
    assert.deepEqual(pasteTraffic, []);
    assert.equal(new URL(page.url()).hash, '#handoff-audit');
    auditInputActive = false;
    await page.reload();
    assert.equal(await page.locator('#handoff-original').inputValue(), '');
    assert.equal(await page.locator('#handoff-summary').inputValue(), '');
    assert.equal(await page.locator('#handoff-pins').inputValue(), '');
    for (const lang of ['fr','de','zh','hi','ko','ar']) {
      await page.locator('.langsel').selectOption(lang);
      await page.waitForFunction(c => document.documentElement.lang.startsWith(c), lang);
      assert.notEqual(await page.locator('.dtsec:visible h2').textContent(), 'Context handoff audit');
    }
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('button', {name:'حمّل مثالًا'}).click();
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    if (process.env.DEVTOOLS_SHOTS) {
      await page.locator('.dtsec:visible').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'handoff-ar-phone.png')});
      await page.locator('#handoff-results').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'handoff-ar-evidence.png')});
    }
    if (!process.env.DEVTOOLS_TEST_URL) {
      await page.evaluate(() => navigator.serviceWorker.ready);
      await ctx.setOffline(true);
      await page.reload();
      await page.getByRole('button', {name:'حمّل مثالًا'}).click();
      assert.equal(await page.locator('#handoff-results li').count(), 3);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(foreign, []);
    console.log('Deep link, seven languages, RTL mobile, metadata export, inert pasted HTML and no third-party traffic verified' + (!process.env.DEVTOOLS_TEST_URL ? ', including warmed offline reload.' : '.'));
  } finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(err => { console.error(err); process.exitCode = 1; });
