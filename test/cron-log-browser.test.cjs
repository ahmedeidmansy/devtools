const a=require('node:assert/strict'),{chromium}=require('playwright-core'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});try{
  const page=await browser.newPage({viewport:{width:390,height:844},locale:'ar-EG',timezoneId:'America/Los_Angeles'});
  const url=process.env.DEVTOOLS_URL||'http://127.0.0.1:8177/';let posted=false;page.on('request',r=>{if(r.postData())posted=true;});
  await page.goto(url+'#cron');await page.locator('#lp-cron-log summary').click();
  await page.locator('#lp-cron-expression').fill('*/15 9 * * *');await page.locator('#lp-cron-log-start').fill('2026-01-01T09:00Z');await page.locator('#lp-cron-log-end').fill('2026-01-01T10:00Z');
  await page.locator('#lp-cron-log-input').fill('2026-01-01T09:00Z ok\n2026-01-01T09:15Z failed');await page.locator('#lp-cron-log-check').click();
  a.equal(await page.locator('#lp-cron-log-results li').count(),4);a.match(await page.locator('#lp-cron-log-status').textContent(),/ناجح: 1 · فشل: 1 · مفيش سجل: 2/);
  const d=page.waitForEvent('download');await page.locator('#lp-cron-log-save').click();a.equal(fs.readFileSync(await (await d).path(),'utf8'),'scheduled_utc,status\r\n2026-01-01T09:00Z,ok\r\n2026-01-01T09:15Z,failed\r\n2026-01-01T09:30Z,missing\r\n2026-01-01T09:45Z,missing\r\n');
  a.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);a.equal(posted,false);
  if(process.env.SHOT){await page.locator('#lp-cron-log summary').evaluate(e=>e.scrollIntoView());await page.screenshot({path:process.env.SHOT});}
  await page.locator('#lp-cron-log-input').fill('invalid line');a.equal(await page.locator('#lp-cron-log-save').isDisabled(),true);await page.locator('#lp-cron-log-check').click();a.match(await page.locator('#lp-cron-log-status').textContent(),/السطر رقم 1/);
  console.log('Cron review Arabic mobile: expected statuses, UTC independent of browser timezone, accurate CSV, stale output cleared, malformed input flagged, no network writes.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
