/* Read-only local Git history. No HTTP adapter or Git writes are used. */
'use strict';
importScripts('vendor/isomorphic-git/git-read.min.js');
const ROOT='/snapshot';
let dirs, files;
const keep = name => /^(?:HEAD|packed-refs|shallow|refs\/heads\/[A-Za-z0-9_./@+-]+|objects\/(?:[a-f0-9]{2}\/[a-f0-9]{38}|pack\/pack-[a-f0-9]{40}\.(?:idx|pack)))$/.test(name) && !name.split('/').some(p=>p==='.'||p==='..'||p==='');
function open(picked){
  files=new Map();dirs=new Map([[ROOT,new Set()]]);let bytes=0, scanned=0, skipped=0;
  if(!Array.isArray(picked)||!picked.length||picked.length>40000)throw Error('Select a .git folder with up to 40,000 files.');
  for(const {file,path} of picked){
    const parts=path.split('/');
    if(parts[0]!=='.git'||parts.length<2)continue;
    scanned++;
    const n=parts.slice(1).join('/');
    if(!keep(n)){skipped++;continue;}
    bytes+=file.size;if(bytes>96*1024*1024||file.size>48*1024*1024)throw Error('Git metadata exceeds 96 MiB total or 48 MiB for one file.');
    const key=ROOT+'/'+n;files.set(key,file);
    let d=ROOT;const seg=n.split('/');for(let i=0;i<seg.length;i++){dirs.get(d).add(seg[i]); if(i+1===seg.length)break;d+='/'+seg[i];if(!dirs.has(d))dirs.set(d,new Set());}
  }
  if(!scanned||!files.has(ROOT+'/HEAD'))throw Error('Open the actual .git directory of a standalone Git checkout, not the working tree.');
  return {mapped:files.size,skipped};
}
function noent(p){return Object.assign(Error('Not in the selected snapshot: '+p),{code:'ENOENT'});}
const fs={promises:{
  async readFile(p,opts){const f=files.get(p);if(!f)throw noent(p);const enc=typeof opts==='string'?opts:opts?.encoding;return enc?f.text():new Uint8Array(await f.arrayBuffer());},
  async readdir(p){if(!dirs.has(p))throw noent(p);return [...dirs.get(p)];},
  async stat(p){const f=files.get(p), d=dirs.has(p);if(!f&&!d)throw noent(p);return {type:d?'dir':'file',size:f?.size||0,mtimeMs:f?.lastModified||0,isSymbolicLink:()=>false,isFile:()=>!d,isDirectory:()=>d};},
  async lstat(p){return this.stat(p);},
  async readlink(p){throw noent(p);},
  async writeFile(){throw Error('Read-only snapshot');},async mkdir(){throw Error('Read-only snapshot');},
  async unlink(){throw Error('Read-only snapshot');},async symlink(){throw Error('Read-only snapshot');},async chmod(){throw Error('Read-only snapshot');},async rmdir(){throw Error('Read-only snapshot');}
}};
const opts=()=>({fs,gitdir:ROOT,dir:'/nonexistent'});
const safeStr=(value,limit=500)=>String(value||'').replace(/[\r\n\t]+/g,' ').slice(0,limit);
let branches=[];
self.onmessage=async({data})=>{
  const {job, action}=data;
  try {
    if(action==='open'){
      const counts=open(data.files);branches=(await git.listBranches(opts())).filter(n=>typeof n==='string').slice(0,500);
      const active=await git.currentBranch(opts())||'';postMessage({job,branches,active,...counts});return;
    }
    if(action==='read'&&files){
      const ref=data.ref==='HEAD'?'HEAD':branches.includes(data.ref)?'refs/heads/'+data.ref:null;
      if(!ref)throw Error('Choose a listed branch.');
      const records=await git.log({...opts(),ref,depth:40});
      postMessage({job,ref,rows:records.map(x=>({oid:x.oid,short:x.oid.slice(0,10),subject:safeStr(x.commit.message.split('\n')[0]),author:safeStr(x.commit.author.name,150),stamp:x.commit.author.timestamp,parents:x.commit.parent.map(p=>p.slice(0,10))}))});return;
    }
    throw Error('Open a Git snapshot first.');
  }catch(e){postMessage({job,error:String(e.message||e).slice(0,320)});}
};
