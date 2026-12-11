/* Runs in an opaque-origin iframe with no network or storage access. */
'use strict';
const svgNS = 'http://www.w3.org/2000/svg';
const svgTags = new Set('svg g defs marker path polygon polyline rect circle ellipse line text tspan textpath title desc style clippath mask pattern lineargradient radialgradient stop use symbol'.split(' '));
function safeDiagram(raw) {
  const doc = new DOMParser().parseFromString(raw, 'image/svg+xml'), root = doc.documentElement;
  if (root.namespaceURI !== svgNS || root.localName !== 'svg') throw Error('Invalid SVG');
  function cssSafe(v) {
    // CSS escapes, comments and at-rules could disguise external URLs.
    return !/[\\@]/.test(v.replace(/@(?:media|keyframes)\b/g, '')) && !/\/\*/.test(v) && !/url\s*\(/i.test(v.replace(/url\(\s*['"]?#[\w:.-]+['"]?\s*\)/gi, ''));
  }
  for (const child of [...root.querySelectorAll('*')]) {
    if (child.namespaceURI !== svgNS || !svgTags.has(child.localName.toLowerCase())) child.remove();
    else if (child.localName === 'style' && !cssSafe(child.textContent)) child.remove();
  }
  for (const node of [root, ...root.querySelectorAll('*')]) for (const a of [...node.attributes]) {
    const n = a.localName.toLowerCase();
    if (n.startsWith('on') || n === 'base' || n === 'src' || (n === 'href' && !/^#[\w:.-]+$/.test(a.value)) ||
        ((/url\s*\(/i.test(a.value) || n === 'style' || /^(fill|stroke|filter|cursor|mask|clip-path|marker(?:-.*)?)$/.test(n)) && !cssSafe(a.value))) node.removeAttributeNode(a);
  }
  return new XMLSerializer().serializeToString(root);
}
window.addEventListener('message', async (e) => {
  if (e.source !== parent || !e.data || e.data.action !== 'devtools-render') return;
  const { id, src } = e.data;
  try {
    if (typeof src !== 'string' || src.length > 32000 || !src.trim()) throw Error('Enter a diagram of up to 32,000 characters.');
    if (/^\s*---\s*$|%%\s*\{/m.test(src)) throw Error('Diagram config/front matter is not supported in this preview.');
    window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false, flowchart: { htmlLabels: false }, theme: 'default', maxTextSize: 32000, maxEdges: 300 });
    const stage = document.getElementById('diagram-root');
    stage.replaceChildren();
    const r = await window.mermaid.render('diagram-local', src, stage);
    parent.postMessage({ id, svg: safeDiagram(r.svg) }, e.origin);
  } catch (err) { parent.postMessage({ id, error: String(err.message || err).slice(0, 450) }, e.origin); }
});
