const assert=require('node:assert/strict'), {chromium}=require('playwright-core'), fs=require('node:fs'), os=require('node:os'), path=require('node:path'), {createServer}=require('node:http'), {execFileSync}=require('node:child_process');
const recipes=require('../project-recipes.js'), root=path.resolve(__dirname,'..'), files={'.html':'text/html','.js':'text/javascript','.css':'text/css','.md':'text/plain'};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'devtools-project-test-'));
const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();
const tree=path.join(dir,'.git');
const cdnAssets={
  'https://cdn.jsdelivr.net/npm/docsify@4.13.1/lib/themes/vue.css':require.resolve('docsify/lib/themes/vue.css'),
  'https://cdn.jsdelivr.net/npm/docsify@4.13.1/lib/docsify.min.js':require.resolve('docsify/lib/docsify.min.js'),
  'https://cdn.jsdelivr.net/npm/mermaid@10.9.8/dist/mermaid.min.js':require.resolve('mermaid/dist/mermaid.min.js')
};
(async()=>{
const server=createServer((q,r)=>{
  const u=new URL(q.url,'http://localhost');
  if(u.pathname==='/recipe/')return r.writeHead(200,{'content-type':'text/html'}).end(recipes.docsify.text);
  if(u.pathname==='/recipe/README.md')return r.writeHead(200,{'content-type':'text/plain'}).end('# Fixture docs\n\n```mermaid\nflowchart LR\n A[Visible] --> B[Diagram]\n```\n\n```js\nconst example = true;\n```\n');
  if(!u.pathname.startsWith('/devtools/'))return r.writeHead(404).end();
  const f=path.resolve(root,u.pathname.slice('/devtools/'.length)||'index.html');if(!f.startsWith(root+path.sep))return r.writeHead(404).end();
  fs.readFile(f,(e,b)=>e?r.writeHead(404).end():r.writeHead(200,{'content-type':files[path.extname(f)]||'application/octet-stream'}).end(b));
});
let browser;
try {
  git('init','-b','main');git('config','user.name','Test Repo');git('config','user.email','local@example.invalid');
  function commit(name,content){fs.writeFileSync(path.join(dir,'demo.txt'),content);git('add','demo.txt');git('commit','-m',name);return git('rev-parse','HEAD');}
  const first=commit('Create project','start\n');git('checkout','-b','feature/demo');const second=commit('Add local feature','start\nfeature\n');git('checkout','main');const third=commit('Main line docs','start\nmain\n');
  const baseCount=git('rev-list','--count','HEAD');
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const local='http://127.0.0.1:'+server.address().port;const base=process.env.DEVTOOLS_TEST_URL||local+'/devtools/';
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
  const ctx=await browser.newContext({viewport:{width:1120,height:920},locale:'en-GB'}), p=await ctx.newPage(), errs=[], requests=[];
  ctx.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)requests.push(r.url());});p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'#git-review');await p.getByText('Open local Git repository',{exact:true}).click();
  const set=()=>p.locator('#lp-git-snapshot').setInputFiles(tree);
  await set();await p.getByText('Main line docs',{exact:true}).waitFor({timeout:6500}).catch(async e=>{console.log(await p.locator('#lp-git-snapshot-status').textContent(),errs);throw e;});
  assert.equal(await p.locator('#lp-git-commits li').count(),2);assert.match(await p.locator('#lp-git-commits').textContent(),new RegExp(third.slice(0,10)));assert.match(await p.locator('#lp-git-commits').textContent(),new RegExp(first.slice(0,10)));
  await p.locator('#lp-git-branches').selectOption('feature/demo');await p.locator('#lp-git-read').click();await p.getByText('Add local feature',{exact:true}).waitFor();assert.match(await p.locator('#lp-git-commits').textContent(),new RegExp(second.slice(0,10)));
  if(process.env.DEVTOOLS_SHOTS)await p.locator('#lp-git-snapshot-pane').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'devtools-local-git-v42.png')});
  await p.locator('#lp-git-close').click();assert.equal(await p.locator('#lp-git-commits li').count(),0);
  git('gc','--prune=now');await set();await p.getByText('Main line docs',{exact:true}).waitFor({timeout:6500}).catch(async e=>{console.log(await p.locator('#lp-git-snapshot-status').textContent(),errs);throw e;});await p.locator('#lp-git-branches').selectOption('feature/demo');await p.locator('#lp-git-read').click();await p.getByText('Add local feature',{exact:true}).waitFor();assert.equal(git('rev-list','--count','HEAD'),baseCount);
  await p.goto(base+'#project-setup');await p.locator('#lp-recipe').waitFor();
  for(const k of ['docsify','env','jest']){
    await p.locator('#lp-recipe').selectOption(k);const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#lp-recipe-save').click()]);
    assert.equal(d.suggestedFilename(),recipes[k].file);assert.equal(fs.readFileSync(await d.path(),'utf8'),recipes[k].text);
    if(k==='jest'&&process.env.DEVTOOLS_SHOTS)await p.locator('.dtsec:visible').screenshot({path:path.join(process.env.DEVTOOLS_SHOTS,'devtools-project-recipes-v42.png')});
  }
  assert.deepEqual(errs,[]);assert.deepEqual(requests,[]);
  const docs=await browser.newPage();await docs.route(/^https:\/\/cdn\.jsdelivr\.net\//,r=>r.fulfill({path:cdnAssets[r.request().url()]}));await docs.goto(local+'/recipe/');await docs.waitForFunction(()=>document.querySelector('.markdown-section img')?.naturalWidth>50);assert.equal(await docs.locator('.markdown-section pre code.lang-js').count(),1);assert.match(decodeURIComponent(await docs.locator('.markdown-section img').getAttribute('src')),/Visible/);
  fs.writeFileSync(path.join(dir,'app.js'),"console.log(process.env.DEVTOOLS_TEST_PORT)");fs.writeFileSync(path.join(dir,'.env'),'DEVTOOLS_TEST_PORT=7442\n');assert.equal(execFileSync(process.execPath,['--env-file=.env','app.js'],{cwd:dir,encoding:'utf8'}).trim(),'7442');
  fs.writeFileSync(path.join(dir,'clock.test.cjs'),recipes.jest.text);fs.writeFileSync(path.join(dir,'jest.config.cjs'),`module.exports={moduleDirectories:[${JSON.stringify(path.dirname(path.dirname(require.resolve('jest/package.json'))))},'node_modules']}`);
  execFileSync(process.execPath,[require.resolve('jest/bin/jest'),'--runInBand','clock.test.cjs'],{cwd:dir});
  console.log('Loose and packed Git snapshots, branches, commit IDs and labels, no outside requests or writes, exact snippet downloads, real Docsify rendering, Node .env loading and Jest fake clock passed.');
} finally{await browser?.close();await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
