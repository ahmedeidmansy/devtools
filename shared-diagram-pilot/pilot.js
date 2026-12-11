'use strict';
(() => {
  const $ = id => document.getElementById(id);
  // Publishable browser key only. Every read/update needs the authenticated owner in Postgres.
  const sessionKey = 'devtools-pilot-session-v1';
  const api = supabase.createClient('https://hvtavexqkikgtfdpoksp.supabase.co', 'sb_publishable_zkqrfjCisLtXgtDJRVEuKg_EmxJLNFM', {
    auth: { flowType: 'pkce', storage: sessionStorage, storageKey: sessionKey, autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
  });
  let signingOut = false, owner = null, shared = null, base = null, dirty = false, working = false, connected = false, channel, inFlight, renderId = 0, timer;
  function stateLabel(s) { $('connection').textContent = s; $('connection').dataset.online = String(s === 'Connected'); }
  function renderControls() {
    $('revision').textContent = base == null ? '' : 'Draft based on revision ' + base;
    $('source').disabled = base == null;
    $('save').disabled = !owner || !connected || !dirty || working || !$('source').value.trim() || !$('conflict').hidden;
  }
  function localKey() { return 'devtools-pilot-draft-v1:' + owner; }
  function persist() { if(owner && base != null) sessionStorage.setItem(localKey(), JSON.stringify({base,dirty,source:$('source').value})); }
  function show(state) { shared = state; base = state.version; $('source').value = state.source; dirty = false; $('conflict').hidden = true; persist(); renderControls(); queuePreview(); }
  function conflict(state) { shared = state; $('remote').value = state.source; $('conflict').hidden = false; persist(); renderControls(); }
  function accept(state) {
    if (!state || (shared && state.version < shared.version)) return;
    if (base == null || !dirty) show(state);
    else if (state.version > base) conflict(state);
    else shared = state;
  }
  function wipe() {
    if(channel) { void api.removeChannel(channel); channel = null; }
    owner = null; shared = null; base = null; dirty = false; connected = false;
    $('source').value = ''; $('remote').value = ''; $('preview').replaceChildren(); ++renderId;
    $('pilot').hidden = true; $('conflict').hidden = true; $('login').hidden = false; renderControls();
  }
  async function reread() {
    if (!owner || inFlight) return inFlight;
    const user = owner;
    inFlight = (async () => {
      const {data,error} = await api.rpc('dp_read');
      if(owner !== user) return;
      if(error){
        connected = false;
        if(error.code === '42501' || error.code === 'PGRST301') { wipe(); stateLabel('Access denied'); $('result').textContent='This account cannot open the private room.'; await api.auth.signOut({scope:'local'}); return; }
        stateLabel('Disconnected'); $('result').textContent='Could not reach shared storage. Local draft is unchanged.'; renderControls(); return;
      }
      connected = true; stateLabel('Connected'); $('login').hidden = true; $('pilot').hidden = false; accept(data); renderControls();
    })();
    try {await inFlight;} finally {inFlight = null;}
  }
  async function signedIn(session) {
    if (signingOut) return;
    if (!session?.user?.id) { wipe(); stateLabel('Signed out'); return; }
    if (session.user.id === owner) return;
    wipe(); owner = session.user.id;
    try { const saved = JSON.parse(sessionStorage.getItem(localKey())); if(saved?.dirty && saved.base > 0 && typeof saved.source==='string') { dirty=true; base=saved.base;$('source').value=saved.source;queuePreview(); } } catch (_) {}
    await reread(); if(!owner || base == null) return;
    channel = api.channel('private-pilot-revision');
    channel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'dp_pilot_notice',filter:'id=eq.1'}, () => void reread());
    channel.subscribe(status => { if(status === 'SUBSCRIBED') void reread(); else if(status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') $('result').textContent='Live updates are delayed. Use Check for updates to refresh.'; });
  }
  function localRender(src) {
    return new Promise((resolve,reject)=>{
      const frame=document.createElement('iframe'), id=crypto.randomUUID();
      frame.setAttribute('sandbox','allow-scripts');frame.className='lp-engine';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;frame.title='Local diagram renderer';frame.src='renderer.html';
      const expiry=setTimeout(()=>finish(null),10000);
      function finish(svg){clearTimeout(expiry);window.removeEventListener('message',receive);frame.remove();if(typeof svg==='string')resolve(svg);else reject(Error('Preview failed'));}
      function receive(e){if(e.origin==='null'&&e.source===frame.contentWindow&&e.data?.id===id)finish(e.data.svg);}
      frame.onload=()=>frame.contentWindow.postMessage({action:'devtools-render',id,src},'*');
      window.addEventListener('message',receive);document.body.append(frame);
    });
  }
  function queuePreview() {
    const id=++renderId; clearTimeout(timer);
    timer=setTimeout(async()=>{
      if(!$('source').value.trim()){ $('preview').replaceChildren(); return; }
      try {const svg=await localRender($('source').value); if(id!==renderId)return;
        const img=new Image();img.alt='Mermaid draft preview';const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;$('preview').replaceChildren(img);
      }catch(_){if(id===renderId)$('preview').textContent='Preview unavailable for this draft.';}
    },220);
  }
  $('sign-in').onclick=async()=>{
    $('sign-in').disabled=true;
    const {error}=await api.auth.signInWithOAuth({provider:'github',options:{redirectTo:location.origin+location.pathname}});
    if(error){$('result').textContent='GitHub sign-in could not start. Try again.';$('sign-in').disabled=false;}
  };
  $('sign-out').onclick=async()=>{
    signingOut=true;
    if(owner)sessionStorage.removeItem(localKey());
    wipe(); stateLabel('Signing out'); $('sign-in').disabled=true; $('result').textContent='';
    let revoked=false, expiry;
    try {
      revoked=await Promise.race([api.auth.signOut({scope:'local'}).then(({error})=>!error),new Promise(resolve=>{expiry=setTimeout(()=>resolve(false),3000);})]);
    } catch (_) {} finally {
      clearTimeout(expiry);
      sessionStorage.removeItem(sessionKey);
      sessionStorage.removeItem(sessionKey+'-code-verifier');
      if (!revoked) sessionStorage.setItem(sessionKey+'-logout-warning','1');
      location.replace(location.origin+location.pathname);
    }
  };
  if (sessionStorage.getItem(sessionKey+'-logout-warning')) {
    sessionStorage.removeItem(sessionKey+'-logout-warning');
    $('result').textContent='Signed out of this tab. Server session revocation could not be confirmed.';
  };

  $('source').addEventListener('input',()=>{dirty=true; $('result').textContent='Unsaved draft in this tab.';persist();renderControls();queuePreview();});
  $('sync').onclick=()=>void reread();
  const refetchIfIdle=()=>{ if(owner && !document.hidden) void reread(); };
  window.addEventListener('online',refetchIfIdle);document.addEventListener('visibilitychange',refetchIfIdle);
  window.addEventListener('offline',()=>{connected=false;stateLabel('Disconnected');renderControls();});
  $('review').onclick=()=>{ if(!shared)return;base=shared.version;dirty=true;$('conflict').hidden=true;persist();renderControls();$('result').textContent='Compare both sources and review before saving.'; };
  $('take').onclick=()=>{if(shared)show(shared);};
  $('download').onclick=()=>{const url=URL.createObjectURL(new Blob([$('source').value],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='diagram-pilot.mmd';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);};
  $('save').onclick=async()=>{
    if($('save').disabled)return;
    const who=owner, draft=$('source').value, start=base;working=true;renderControls();
    try {
      const {data,error} = await api.rpc('dp_save',{draft,base:start});
      if(owner!==who)return;
      if(error){$('result').textContent='Not saved. Your local draft is intact.';if(error.code==='42501')void reread();return;}
      if(!data.saved){conflict(data.current);$('result').textContent='Not saved: a newer revision is available.';return;}
      if($('source').value===draft)show(data.current);else{base=data.current.version;shared=data.current;persist();}
      $('result').textContent='Saved revision '+data.current.version+'.';
    } catch(_) { $('result').textContent='Save could not be confirmed. Your draft is intact; check for updates.'; }
    finally {working=false;renderControls();}
  };
  api.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||event==='INITIAL_SESSION'||event==='SIGNED_IN')setTimeout(()=>void signedIn(session),0);});
  if(new URLSearchParams(location.search).has('error')||new URLSearchParams(location.hash.slice(1)).has('error'))$('result').textContent='Sign-in could not be completed. Only the approved owner can open this pilot.';
})();
