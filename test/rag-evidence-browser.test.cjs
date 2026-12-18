const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { createServer } = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..'), mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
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
    const page = await ctx.newPage(), errors = [], outbound = [], workflowTraffic = [];
    let trackWorkflow = false;
    ctx.on('request', r => {
      if (!/^https?:/.test(r.url())) return;
      if (trackWorkflow) workflowTraffic.push({ url: r.url(), method: r.method(), data: r.postData() });
      if (new URL(r.url()).origin !== new URL(base).origin) outbound.push(r.url());
    });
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
    // Only the local patched site has this workflow. Baseline live checks still cover the original tool.
    if (!process.env.DEVTOOLS_TEST_URL) {
      const context = 'Return within 14 days.\nReceipt required.\nWarranty\nvoid.\nRAG_TRANSFER_PRIVATE_PROBE';
      const roundTrip = (dialogAction) => async dialog => {
        assert.equal(dialog.type(), 'confirm');
        assert.match(dialog.message(), /Replace the current handoff draft/);
        await dialog[dialogAction]();
      };
      const setRag = async (finalContext) => {
        await page.locator('#rag-evidence-source').fill('Return within 14 days. Receipt required. Warranty void. Gift cards are excluded.');
        await page.locator('#rag-evidence-chunks').fill(JSON.stringify(['Return within 14 days. Receipt required. Warranty void.']));
        await page.locator('#rag-evidence-context').fill(finalContext);
        await page.locator('#rag-evidence-pins').fill('Return within 14 days.\nReceipt required.\nWarranty void.\nGift cards are excluded.');
      };
      const next = page.locator('#rag-handoff-continue');
      const sourceField = page.locator('#handoff-original'), summaryField = page.locator('#handoff-summary'), pinsField = page.locator('#handoff-pins');
      await page.evaluate(() => navigator.serviceWorker.ready);
      trackWorkflow = true;
      await setRag(context);
      assert.ok(await next.isHidden());
      await page.locator('#rag-evidence-run').click();
      assert.match(await page.locator('#rag-handoff-explanation').textContent(), /Phrases to carry: 2. Skipped: 2./);
      if (process.env.DEVTOOLS_SHOTS) await page.locator('#rag-handoff-workflow').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'rag-handoff-desktop.png')});
      await next.click();
      await page.waitForURL('**/#handoff-audit');
      assert.equal(await sourceField.inputValue(), context);
      assert.equal(await summaryField.inputValue(), '');
      assert.equal(await pinsField.inputValue(), 'Return within 14 days.\nReceipt required.');
      assert.match(await page.locator('.dtsec:visible [role=status]').textContent(), /Paste your next summary/);
      await summaryField.fill('Return within 14 days.');
      await page.locator('#handoff-run').click();
      assert.deepEqual(await page.locator('#handoff-results strong').allTextContents(), ['Whole line found','Not found: review']);
      // Returning to the same run preserves the draft and does not require confirmation.
      await page.evaluate(() => { location.hash = '#rag-evidence'; });
      await next.click();
      await summaryField.waitFor();
      assert.equal(await summaryField.inputValue(), 'Return within 14 days.');
      await page.evaluate(() => { location.hash = '#rag-evidence'; });
      // Any edit invalidates the previous transfer. No exact line matches means no handoff button action.
      await setRag('Warranty\nvoid.');
      assert.ok(await next.isHidden());
      await page.locator('#rag-evidence-run').click();
      assert.ok(await next.isDisabled());
      assert.match(await page.locator('#rag-handoff-explanation').textContent(), /Phrases to carry: 0. Skipped: 4./);
      await setRag('Receipt required.');
      await page.locator('#rag-evidence-run').click();
      page.once('dialog', roundTrip('dismiss'));
      await next.click();
      assert.equal(new URL(page.url()).hash, '#rag-evidence');
      assert.equal(await summaryField.inputValue(), 'Return within 14 days.');
      page.once('dialog', roundTrip('accept'));
      await next.click();
      await summaryField.waitFor();
      assert.equal(await sourceField.inputValue(), 'Receipt required.');
      assert.equal(await summaryField.inputValue(), '');
      assert.equal(await pinsField.inputValue(), 'Receipt required.');
      assert.equal(await page.locator('#handoff-results li').count(), 0);
      // Chrome may re-request the static favicon when a hash route updates the title.
      assert.deepEqual(workflowTraffic.filter(r => r.url !== base + 'brand.svg' || r.method !== 'GET' || r.data !== null), []);
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage),location.href])), /RAG_TRANSFER_PRIVATE_PROBE/);
      trackWorkflow = false;
      await page.evaluate(() => { location.hash = '#rag-evidence'; });
    }
    for (const lang of ['fr','de','zh','hi','ko','ar']) {
      await page.locator('.langsel').selectOption(lang);
      await page.waitForFunction(c => document.documentElement.lang.startsWith(c), lang);
      await page.locator('#rag-evidence-demo').click();
      assert.equal(await page.locator('#rag-evidence-results li').count(), 3);
      assert.notEqual(await page.locator('.dtsec:visible h2').textContent(), 'RAG evidence trail');
      if (!process.env.DEVTOOLS_TEST_URL) assert.notEqual(await page.locator('#rag-handoff-continue').textContent(), 'Continue to handoff audit');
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
      if (process.env.DEVTOOLS_SHOTS) await page.locator('#rag-handoff-workflow').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'rag-handoff-ar-action.png')});
      await page.locator('#rag-handoff-continue').click();
      await page.locator('#handoff-summary').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.equal(await page.locator('.brandmark').evaluate(img => img.complete && img.naturalWidth > 0), true);
      assert.equal(await page.locator('#handoff-original').inputValue(), 'يمكن الإرجاع خلال ١٤ يومًا.');
      assert.equal(await page.locator('#handoff-pins').inputValue(), 'يمكن الإرجاع خلال ١٤ يومًا.');
      await page.locator('#handoff-summary').fill('يمكن الإرجاع خلال ١٤ يومًا.');
      await page.locator('#handoff-run').click();
      assert.deepEqual(await page.locator('#handoff-results strong').allTextContents(), ['السطر موجود بالكامل']);
      if (process.env.DEVTOOLS_SHOTS) await page.locator('#handoff-results').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'rag-handoff-ar-result.png')});
    }
    if (!process.env.DEVTOOLS_TEST_URL) console.log('RAG → handoff: correct context and phrases, no data requests, stale input protection, draft guard, and Arabic mobile end-to-end offline.');
    assert.deepEqual(errors, []);
    assert.deepEqual(outbound, []);
    console.log('RAG evidence trail: staged paths, translations, RTL, inert input, warmed offline and no outbound traffic verified.');
  } finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(err => { console.error(err); process.exitCode = 1; });
