const a=require('node:assert/strict'),{chromium}=require('playwright-core'),{createServer}=require('node:http'), path=require('node:path'), fs=require('node:fs'),{DatabaseSync}=require('node:sqlite');
// Optional integrations test: Node 22.13+ with playwright-core and an installed Chromium.
const repo = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm' };
(async () => {
const server = createServer((req, res) => {
  const request = new URL(req.url, 'http://localhost');
  if (!request.pathname.startsWith('/devtools/')) return res.writeHead(404).end();
  const rel = request.pathname.slice('/devtools/'.length) || 'index.html';
  const file = path.resolve(repo, rel);
  if (!file.startsWith(repo + path.sep)) return res.writeHead(404).end();
  fs.readFile(file, (err, bytes) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' }).end(bytes));
});
let b;
try {
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const root = 'http://127.0.0.1:' + server.address().port + '/devtools/';
b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx=await b.newContext({viewport:{width:1120,height:900}});const p=await ctx.newPage();const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));ctx.on('request',r=>requests.push(r.url()));p.on('dialog',d=>d.accept());
const js='#wb-js-', sql='#wb-sql-', text=sel=>p.locator(sel).textContent(), click=sel=>p.locator(sel).click();
async function wait(sel){await p.waitForFunction(sel=>!document.querySelector(sel).disabled,sel,{timeout:8000});}
async function runJS(code){if(code!==null)await p.fill(js+'input',code);await click(js+'run');await wait(js+'run');return text(js+'result');}
async function runSQL(code,btn='run'){if(code!==null)await p.fill(sql+'input',code);await click(sql+btn);await p.waitForFunction(()=>document.querySelector('#wb-sql-status').textContent!=='Running…',null,{timeout:8000});return text(sql+'results');}
async function openSample(){await click(sql+'sample');await wait(sql+'run');}
async function download(sel){const [f]=await Promise.all([p.waitForEvent('download'),click(sel)]);return f;}
await p.goto(root+'#javascript');await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();
a.match(await runJS(null),/Items: 3[\s\S]*"total": 25/);
a.match(await runJS('JSON.stringify([typeof fetch, typeof XMLHttpRequest, typeof WebSocket, typeof postMessage, typeof document, typeof indexedDB, typeof navigator, typeof caches, typeof process, typeof require, typeof localStorage])'),/^(Result\n)(?:.*undefined){11}/);
a.match(await runJS("console.log('<b>plain text</b>'); 9223372036854775807n"),/<b>plain text<\/b>[\s\S]*9223372036854775807n/);a.equal(await p.locator(js+'result b').count(),0);
a.match(await runJS('const test = 1; globalThis.local = 10; (()=>test+local)();'),/11/);a.match(await runJS('typeof local'),/undefined/);
a.match(await runJS('const )'),/Error/);a.match(await runJS("console.log('before'); throw new Error('test-error')"),/before[\s\S]*test-error/);a.match(await runJS('while(true) {}'),/timed out/);a.match(await runJS('2+2'),/4/);a.match(await runJS("''"),/""/);a.match(await runJS('Array(3).fill(1,1,2)'),/\[Empty\], 1, \[Empty\]/);a.match(await runJS('console.log("a".repeat(5e5));'),/…/);a.equal((await text(js+'result')).length<4000,true);
await p.goto(root+'#sqlite');await openSample();a.match(await runSQL(null),/Website21Docs11/);
a.match(await runSQL('SELECT p.name FROM projects p WHERE id=1; DROP TABLE projects;','plan'),/SEARCH/);a.match(await runSQL('SELECT COUNT(*) AS n FROM projects;'),/n2/);
a.match(await runSQL("CREATE TABLE sample_check(i, v); INSERT INTO sample_check VALUES(9223372036854775807, '=1+1'),(-9223372036854775808, 'hello'); SELECT i,v FROM sample_check; SELECT x'00ff' AS blob, NULL AS n;"),/9223372036854775807=1\+1-9223372036854775808hello[\s\S]*X'00ff'NULL/);
const csv=await download(sql+'csv-3');const csvText=fs.readFileSync(await csv.path(),'utf8');a.match(csvText,/"9223372036854775807","'=1\+1"/);a.match(csvText,/"-9223372036854775808","hello"/);
const db=await download(sql+'download');const dbPath=await db.path();const check=new DatabaseSync(dbPath,{readOnly:true});const st=check.prepare('SELECT i, v FROM sample_check ORDER BY i');st.setReadBigInts(true);a.deepEqual(st.all().map(r=>[r.i,r.v]),[[-9223372036854775808n,'hello'],[9223372036854775807n,'=1+1']]);check.close();const source=fs.readFileSync(dbPath);await p.setInputFiles(sql+'file',{name:'snapshot.sqlite',mimeType:'application/vnd.sqlite3',buffer:source});await p.waitForFunction(()=>document.querySelector('#wb-sql-info').textContent.includes('sample_check'));a.match(await runSQL('SELECT COUNT(*) AS n FROM sample_check;'),/n2/);
await p.setInputFiles(sql+'file',{name:'bad.sqlite',mimeType:'application/octet-stream',buffer:Buffer.alloc(300)});await p.waitForFunction(()=>document.querySelector('#wb-sql-status').textContent.includes('not a standard'));
const wal=Buffer.from(source);wal[18]=2;wal[19]=2;await p.setInputFiles(sql+'file',{name:'wal.sqlite',mimeType:'application/octet-stream',buffer:wal});await p.waitForFunction(()=>document.querySelector('#wb-sql-status').textContent.includes('WAL-mode'));
a.match(await runSQL('SELECT * FROM table_that_does_not_exist;'),/^$/);a.match(await text(sql+'status'),/no such table/);a.match(await runSQL('SELECT 1 AS next;'),/next1/);
a.match(await runSQL('WITH RECURSIVE c(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM c WHERE n<250) SELECT n FROM c;'),/Showing 200 of 250 rows/);
await p.fill(sql+'input','WITH RECURSIVE c(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM c) SELECT max(n) FROM c;');await click(sql+'run');await click(sql+'stop');a.match(await text(sql+'status'),/copy was discarded/);a.equal(await p.locator(sql+'run').isDisabled(),true);await openSample();a.match(await runSQL(null),/Website21Docs11/);
await p.locator('.langsel').selectOption('ar');await p.waitForFunction(()=>document.documentElement.dir==='rtl');await p.setViewportSize({width:390,height:844});await click(sql+'sample');await p.waitForFunction(()=>!document.querySelector('#wb-sql-run').disabled);await click(sql+'run');await p.waitForFunction(()=>!!document.querySelector('#wb-sql-results table'));a.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
await p.evaluate(()=>location.hash='#javascript');await p.locator(js+'run').waitFor();await click(js+'run');await wait(js+'run');a.match(await text(js+'result'),/النتيجة/);
for(const lang of ['de','fr','zh','hi','ko']){await p.locator('.langsel').selectOption(lang);await p.waitForFunction(lang=>document.documentElement.lang.toLowerCase().startsWith(lang),lang);a.doesNotMatch(await p.locator(js+'run').textContent(),/Run JavaScript/);}
await p.locator('.langsel').selectOption('en');await p.waitForFunction(()=>document.documentElement.lang==='en');
await ctx.setOffline(true);await p.reload();a.match(await runJS('21*2'),/42/);await p.evaluate(()=>location.hash='#sqlite');await openSample();a.match(await runSQL(null),/Website21Docs11/);a.deepEqual(errors,[]);a.deepEqual([...new Set(requests.filter(u=>new URL(u).origin!==new URL(root).origin))],[]);
console.log('Browser workbench: isolation probes, no outbound traffic, JS result/errors/timeouts, SQLite joins/plan/read-write and limits, safe CSV, exported bytes verified by native SQLite, import/recovery, seven languages, mobile width and warmed offline flows passed.');
}finally{await b?.close();await new Promise(resolve => server.close(resolve));}})().catch(e=>{console.error(e);process.exitCode=1;});
