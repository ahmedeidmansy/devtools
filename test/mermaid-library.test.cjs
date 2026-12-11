const a=require('node:assert/strict'), {chromium}=require('playwright-core'), {createServer}=require('node:http'), fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const server=createServer((req,res)=>{const u=new URL(req.url,'http://test'),f=path.resolve(root,u.pathname.slice(1)||'index.html');if(!f.startsWith(root+path.sep))return res.writeHead(404).end();const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'};fs.readFile(f,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(b));});
(async()=>{let browser;try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=process.env.DEVTOOLS_URL||`http://127.0.0.1:${server.address().port}/`;
  browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:390,height:844},locale:'ar-EG'}), q=await browser.newPage();
  const outside=[], payloads=[];let watch=false;
  p.on('request',r=>{const to=new URL(r.url()); if(watch&&/^https?:$/.test(to.protocol)&&to.origin!==new URL(url).origin)outside.push(to.origin);if(watch&&r.postData())payloads.push(r.method());});
  p.on('dialog',d=>d.accept());
  const src='flowchart LR\n A[Synthetic input] --> B[Local workspace]';
  await p.goto(url+'#mermaid');await p.locator('#lp-mer-name').waitFor();watch=true;
  await p.locator('#lp-mer-name').fill('تجربة محلية');await p.locator('#lp-mer-input').fill(src);await p.locator('#lp-mer-lib-new').click();
  await p.waitForFunction(()=>document.querySelector('#lp-mer-preview img')?.naturalWidth>0,null,{timeout:16000});
  await p.locator('#lp-mer-lib-new').click();a.match(await p.locator('#lp-mer-library-status').textContent(),/بالفعل/);
  await p.reload();await p.locator('#lp-mer-library').selectOption({label:'تجربة محلية'});await p.locator('#lp-mer-lib-open').click();a.equal(await p.locator('#lp-mer-input').inputValue(),src);
  await p.waitForFunction(()=>document.querySelector('#lp-mer-preview img')?.naturalWidth>0,null,{timeout:16000});
  a.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
  await q.goto(url+'#mermaid');await q.locator('#lp-mer-library').waitFor();a.equal(await q.locator('#lp-mer-library option').count(),1);
  const n=src.replace('Local workspace','Saved update');await p.locator('#lp-mer-input').fill(n);await p.locator('#lp-mer-lib-update').click();
  const saved=p.waitForEvent('download');await p.locator('#lp-mer-source').click();a.equal(fs.readFileSync(await (await saved).path(),'utf8'),n);
  await p.waitForFunction(()=>document.querySelector('#lp-mer-preview img')?.naturalWidth>0,null,{timeout:16000});
  if(process.env.SHOT){await p.locator('#lp-mer-name').scrollIntoViewIfNeeded();await p.screenshot({path:process.env.SHOT});}
  await p.locator('#lp-mer-lib-delete').click();a.equal(await p.locator('#lp-mer-library option').count(),1);
  a.deepEqual(outside,[]);a.deepEqual(payloads,[]);
  console.log('Private per-browser Mermaid library: Arabic mobile preview, named save, duplicate guard, reopen after reload, separate browser context isolated, update, exact Mermaid export, delete, no off-site requests or network writes.');
}finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
