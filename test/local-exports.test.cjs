const a=require('node:assert/strict'), {chromium}=require('playwright-core'), jsQR=require('jsqr'), {PNG}=require('pngjs'), zip=require('../vendor/fflate/fflate.js'), path=require('node:path'), fs=require('node:fs'), {createServer}=require('node:http');
const repo=path.resolve(__dirname,'..'), mimes={'.html':'text/html','.css':'text/css','.js':'text/javascript'};
const {resolve}=require('../go/route.js');
a.equal(resolve('?id=sample',{sample:'readme'}),'../#readme');a.equal(resolve('?id=sample',{sample:'sqlite'}),'../#sqlite');
for(const [q,x] of [['?id=sample&to=https://example.invalid',{sample:'readme'}],['?id=sample&id=sample',{sample:'readme'}],['?id=sample',{sample:'https://example.invalid'}],['?id=sample',{sample:'../'}],['?id=sample',Object.create({sample:'readme'})],['?id=__proto__',{}],['?id=Sample',{Sample:'readme'}]])a.equal(resolve(q,x),null);
(async()=>{
let fixtures=null;
const srv=createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');let rel=url.pathname.slice('/devtools/'.length);
  if(!url.pathname.startsWith('/devtools/'))return res.writeHead(404).end();
  if(!rel||rel.endsWith('/'))rel+='index.html';const f=path.resolve(repo,rel);
  if(!f.startsWith(repo+path.sep))return res.writeHead(404).end();
  if(rel==='go/targets.js'&&fixtures)return res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'}).end('window.DevToolsLinks='+JSON.stringify(fixtures)+';');
  fs.readFile(f,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'content-type':mimes[path.extname(f)]||'application/octet-stream','cache-control':'no-store'}).end(b));
});
let b;
try{
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=process.env.DEVTOOLS_TEST_URL||`http://127.0.0.1:${srv.address().port}/devtools/`;
b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const ctx=await b.newContext({locale:'en-GB',viewport:{width:1100,height:900}}),p=await ctx.newPage(), outbound=[],errors=[];
ctx.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)outbound.push(r.url());});p.on('pageerror',e=>errors.push(e.message));
const dl=async(sel,name)=>{const [f]=await Promise.all([p.waitForEvent('download'),p.locator(sel).click()]);a.equal(f.suggestedFilename(),name);return fs.readFileSync(await f.path());};
function qr(buf){const png=PNG.sync.read(Buffer.from(buf));return jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data;}
const shots=process.env.DEVTOOLS_SHOTS;
await p.goto(base+'#qr');await p.locator('#lp-qr-input').fill('devtools test 123');await p.getByRole('button',{name:'Make QR code',exact:true}).click();let single=await dl('#lp-qr-png','qr.png');a.equal(qr(single),'devtools test 123');
await p.locator('#lp-qr-input').fill('changed');a.equal(await p.locator('#lp-qr-png').isVisible(),false);
await p.getByText('Batch QR export',{exact:true}).click();await p.locator('#lp-qr-batch').fill('https://example.invalid/demo\n\nhello من ديف تولز\n'+'b'.repeat(513));const pack=zip.unzipSync(await dl('#lp-qr-batch-download','qr-codes.zip'));a.deepEqual(Object.keys(pack).sort(),['qr-01.png','qr-01.svg','qr-03.png','qr-03.svg']);a.equal(qr(pack['qr-01.png']),'https://example.invalid/demo');a.equal(qr(pack['qr-03.png']),'hello من ديف تولز');a.match(zip.strFromU8(pack['qr-03.svg']),/^<svg/);await p.waitForFunction(()=>document.getElementById('lp-qr-status').textContent.startsWith('2 / 3'));a.match(await p.locator('#lp-qr-errors').textContent(),/#4/);
if(shots){await p.locator('#lp-qr-batch').evaluate(x=>x.scrollTop=0);await p.locator('#lp-qr-batch >> xpath=../..').screenshot({path:path.join(shots,'devtools-qr-batch-v41.png')});}
await p.goto(base+'#static-studio');await p.locator('#lp-studio-run').click();await p.frameLocator('#lp-studio-preview').locator('h1').waitFor();const studio=await dl('#lp-studio-png','static-preview.png');
const img=PNG.sync.read(studio);a.equal(img.width,680);a.equal(img.height,400);a.deepEqual([...img.data.subarray(0,4)],[232,246,247,255]);a.ok(img.data.some((v,i)=>i%4===0&&v===20));if(shots)fs.writeFileSync(path.join(shots,'devtools-local-screenshot-v41.png'),studio);
await p.locator('#lp-studio-html').fill('<h2 style="color:red">Fixture</h2><img src="https://example.invalid/no.png"><script>throw new Error("Should not run")</script>');await p.locator('#lp-studio-css').fill('@import url(https://example.invalid/no.css); body {background: #e8f6f7} h2 { background-image: url(https://example.invalid/no.jpg) }');await dl('#lp-studio-png','static-preview.png');
const stable=base+'go/?id=chosen';await p.goto(stable);await p.getByText('No destination is set for this link.',{exact:false}).waitFor();a.equal(p.url(),stable);
if(!process.env.DEVTOOLS_TEST_URL){
  await p.goto(base);await p.evaluate(()=>navigator.serviceWorker.ready);
  fixtures={chosen:'readme'};await p.goto(stable);await p.waitForURL(base+'#readme');await p.locator('#lp-md-input').waitFor();
  fixtures={chosen:'sqlite'};await p.goto(stable);await p.waitForURL(base+'#sqlite');await p.locator('#wb-sql-input').waitFor();
  fixtures={chosen:'https://example.invalid'};await p.goto(stable);a.equal(p.url(),stable);
  fixtures={chosen:'readme'};await p.goto(stable+'&url=https://example.invalid');a.equal(p.url(),stable+'&url=https://example.invalid');
}
a.deepEqual(errors,[]);a.deepEqual(outbound,[]);console.log('Decoded the single and batch PNGs, checked SVG list, measured studio PNG pixels, verified empty real config and local editable-route redeploy, and observed no off-origin requests.');
}finally{await b?.close();await new Promise(r=>srv.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
