/* A Pages redirect resolves only exact owner-configured slugs to fixed DevTools anchors. */
(function(root){
  'use strict';
  const anchors=Object.freeze({homepage:'',readme:'#readme',mermaid:'#mermaid',cron:'#cron',qr:'#qr',javascript:'#javascript',sqlite:'#sqlite',studio:'#static-studio','git-review':'#git-review',chain:'#chain'});
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function resolve(search,entries){
    const pairs=[...new URLSearchParams(search)];
    if(pairs.length!==1||pairs[0][0]!=='id')return null;
    const id=pairs[0][1];
    if(!/^[a-z0-9][a-z0-9-]{1,47}$/.test(id)||!entries||!own(entries,id))return null;
    const target=entries[id];
    if(typeof target!=='string'||!own(anchors,target))return null;
    return '../'+anchors[target];
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={resolve};
  if(!root.document)return;
  const path=resolve(root.location.search,root.DevToolsLinks);
  if(!path)return;
  const link=root.document.getElementById('fallback');link.href=path;link.textContent='Open DevTools destination';
  root.document.getElementById('status').textContent='Taking you to the DevTools destination…';
  root.location.replace(link.href);
})(typeof window==='undefined'?globalThis:window);
