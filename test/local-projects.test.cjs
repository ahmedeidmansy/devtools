const assert=require('node:assert/strict'), {chromium}=require('playwright-core'), {createServer}=require('node:http'), path=require('node:path'), fs=require('node:fs');
const zip=require('../vendor/fflate/fflate.js');
const repo=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'};
(async()=>{
const server=createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(!pathname.startsWith('/devtools/'))return res.writeHead(404).end();
  const file=path.resolve(repo,pathname.slice(10)||'index.html');
  if(!file.startsWith(repo+path.sep))return res.writeHead(404).end();
  fs.readFile(file,(err,bytes)=>err?res.writeHead(404).end():res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes));
});
let browser;
try {
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const base=process.env.DEVTOOLS_TEST_URL || origin+'/devtools/';
browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:1200,height:900},timezoneId:'Europe/London',locale:'en-GB'}), p=await ctx.newPage(), errors=[],outbound=[];
ctx.on('request',r=>{if(/^https?:/.test(r.url()) && !r.url().startsWith(new URL(base).origin+'/'))outbound.push(r.url());});
p.on('pageerror',e=>errors.push(e.message)); p.on('dialog',d=>d.accept());
const open=hash=>p.goto(base+hash), click=s=>p.locator(s).click(), fill=(s,v)=>p.locator(s).fill(v), text=s=>p.locator(s).textContent();
async function dl(s,name){const [download]=await Promise.all([p.waitForEvent('download'),click(s)]);assert.equal(download.suggestedFilename(),name);return fs.readFileSync(await download.path());}
const unf=b=>Object.fromEntries(Object.entries(zip.unzipSync(b)).map(([k,v])=>[k,zip.strFromU8(v)]));
const shot=async(sel,name)=>{if(process.env.DEVTOOLS_SHOTS)await p.locator(sel).screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,name+'.png')});};
await open('#readme');await p.locator('#lp-md-input').waitFor();assert.equal(await p.locator('.dtsec:visible').count(),1);
await click('summary:text-is("README starter")');await fill('#lp-md-title','Example project');await click('#lp-md-starter');assert.equal(await text('#lp-md-preview h1'),'Example project');assert.equal(await p.locator('#lp-md-preview h2').count(),7);
assert.match((await dl('#lp-md-save','README.md')).toString(),/^# Example project\n\n## About/);
await fill('#lp-md-input','# Example project\n\nA sample tool.\n\n## Installation\n\n```js\nconst count = 3;\nconsole.log(count);\n```\n\n| Option | Default |\n| --- | --- |\n| Count | 3 |\n\n<img src="https://example.invalid/raw">\n\n![label](https://example.invalid/image.png)\n\n[unsafe](javascript:alert%281%29)');
await p.locator('#lp-md-preview .hljs-keyword').waitFor();assert.equal(await p.locator('#lp-md-preview img').count(),0);assert.equal(await p.locator('#lp-md-preview a').count(),0);assert.equal(await p.locator('#lp-md-preview table td').count(),2);await shot('#lp-md-preview','devtools-readme-preview');
await p.locator('#lp-md-file').setInputFiles({name:'README.md',mimeType:'text/markdown',buffer:Buffer.from('# Imported')});await p.getByRole('heading',{name:'Imported'}).waitFor();
await open('#mermaid');await click('#lp-mer-run');await p.waitForFunction(()=>document.querySelector('#lp-mer-preview img')?.naturalWidth>10,null,{timeout:20000});
const svg=(await dl('#lp-mer-single-save','diagram.svg')).toString();assert.match(svg,/Valid\?/);assert.doesNotMatch(svg,/<foreignObject|<script|<image/);await shot('#lp-mer-preview','devtools-mermaid-preview');
await click('summary:text-is("Batch export")');let file=(name,data)=>({name,mimeType:'text/plain',buffer:Buffer.from(data)});
await p.locator('#lp-mer-batch').setInputFiles([file('first.mmd','flowchart TD\n A[One] --> B[Two]'),file('sequence.mermaid','sequenceDiagram\n A->>B: Hello'),file('bad.mmd','not a diagram')]);
await p.waitForFunction(()=>!document.querySelector('#lp-mer-save').disabled,null,{timeout:40000});
assert.match(await text('#lp-mer-status'),/^2 \/ 3/);const imgs=unf(await dl('#lp-mer-save','mermaid-diagrams.zip'));assert.deepEqual(Object.keys(imgs).sort(),['first-1.svg','sequence-2.svg']);assert.match(imgs['sequence-2.svg'],/Hello/);await shot('#lp-mer-batch >> xpath=../..','devtools-diagram-batch');
await open('#cron');await p.getByRole('textbox',{name:/Cron expression helper/}).fill('*/15 * * * *');const cal=(await dl('#lp-cron-export','cron-runs.ics')).toString();assert.equal(cal.match(/BEGIN:VEVENT/g).length,20);assert.match(cal,/DTSTART:\d{8}T\d{2}(?:00|15|30|45)00Z\r\n/);assert.doesNotMatch(cal,/VALARM|RRULE/);
await open('#static-studio');await click('#lp-studio-run');const view=p.frameLocator('#lp-studio-preview');await view.getByRole('heading',{name:'Hello, browser.'}).waitFor();
await fill('#lp-studio-html','<h2>Local layout</h2><img src="https://example.invalid/test"><iframe src="https://example.invalid/iframe"></iframe><script>parent.alert(1)</script><a href="https://example.invalid">go</a>');
await fill('#lp-studio-css','@import url(https://example.invalid/import.css); h2 { color: #285580; } p { background-image: url(https://example.invalid/file); }');await click('#lp-studio-run');await view.getByRole('heading',{name:'Local layout'}).waitFor();assert.equal(await view.locator('a,img,iframe,script').count(),0);assert.equal(await view.locator('h2').evaluate(el=>getComputedStyle(el).color),'rgb(40, 85, 128)');
const archive=unf(await dl('#lp-studio-save','static-page.zip'));assert.deepEqual(Object.keys(archive).sort(),['index.html','style.css']);assert.doesNotMatch(archive['index.html'],/example.invalid|<script/);assert.match(archive['index.html'],/href="style.css"/);
await open('#static-studio');await p.reload();await click('#lp-studio-run');await view.getByRole('heading',{name:'Hello, browser.'}).waitFor();await shot('.dtsec:visible','devtools-static-studio');
await open('#git-review');await fill('#lp-git-log','a123456\tAda\tFix docs\nb123456\tLin\tImprove layout');await p.locator('#lp-git-rows li').nth(1).waitFor();await fill('#lp-git-find','Ada');await p.waitForFunction(()=>document.querySelectorAll('#lp-git-rows li').length===1);assert.match(await text('#lp-git-rows'),/Fix docs/);
await click('summary:text-is("Merge text")');await fill('#lp-git-base','a\nb\nc\n');await fill('#lp-git-left','A\nb\nc\n');await fill('#lp-git-right','a\nb\nC\n');await click('#lp-git-run');assert.equal(await p.inputValue('#lp-git-merged'),'A\nb\nC\n');await fill('#lp-git-right','X\nb\nc\n');await click('#lp-git-run');assert.match(await p.inputValue('#lp-git-merged'),/<<<<<<< LEFT\nA\n\|{7} BASE\na\n=======\nX\n>>>>>>> RIGHT/);await shot('.dtsec:visible','devtools-git-review');
await p.locator('.langsel').selectOption('ar');await p.waitForFunction(()=>document.documentElement.dir==='rtl');await p.setViewportSize({width:390,height:844});await open('#readme');await click('summary:text-is("قالب README")');await fill('#lp-md-title','مشروع تجريبي');await click('#lp-md-starter');assert.equal(await text('#lp-md-preview h1'),'مشروع تجريبي');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);await shot('.dtsec:visible','devtools-readme-ar-mobile');
for (const lang of ['fr','de','zh','hi','ko']) {
  await p.locator('.langsel').selectOption(lang); await p.waitForFunction(l=>document.documentElement.lang.startsWith(l),lang);
  assert.notEqual(await text('#lp-md-save'),'Save README.md');
}
await p.locator('.langsel').selectOption('ar'); await p.waitForFunction(()=>document.documentElement.dir==='rtl');
const fallBack = await p.evaluate(()=>OrthoDev.cronNext('30 1 * * *',new Date('2026-10-25T00:00:00Z'),2).runs.map(d=>d.toISOString()));
assert.deepEqual(fallBack,['2026-10-25T00:30:00.000Z','2026-10-25T01:30:00.000Z']);
if(!process.env.DEVTOOLS_TEST_URL){
  await p.evaluate(()=>navigator.serviceWorker.ready);await ctx.setOffline(true);await p.reload();await p.locator('#lp-md-input').waitFor();await fill('#lp-md-input','# Offline');await p.getByRole('heading',{name:'Offline'}).waitFor();await open('#mermaid');await click('#lp-mer-run');await p.waitForFunction(()=>document.querySelector('#lp-mer-preview img')?.naturalWidth>10);
}
assert.deepEqual(errors,[]);assert.deepEqual(outbound,[]);
console.log('README, Mermaid batch and sanitized SVG, local calendar export, scriptless studio, Git log and merge, Arabic mobile, no outbound input, and local warmed offline verified.');
} finally {await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
