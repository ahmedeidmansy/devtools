/* Deterministic, copyable setup recipes. No dynamic code execution on this site. */
(function(root){
  'use strict';
  const sources={
    docsify:{file:'index.html',url:'https://codewithhugo.com/docsify-mermaid-10/',text:`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Project documentation</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/docsify@4.13.1/lib/themes/vue.css">
</head>
<body>
  <div id="app">Loading documentation…</div>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.8/dist/mermaid.min.js"><\/script>
  <script>
    // Use this example only for documentation from contributors you trust.
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
    window.$docsify = {
      plugins: [function mermaidPlugin(hook) {
        let generation = 0;
        hook.doneEach(async function () {
          const run = ++generation;
          const nodes = Array.from(document.querySelectorAll('.markdown-section pre code.lang-mermaid'));
          for (const [index, code] of nodes.entries()) {
            if (run !== generation || !code.isConnected) return;
            const source = code.textContent;
            if (source.length > 32000 || /^\\s*---\\s*$|%%\\s*\\{/m.test(source)) continue;
            try {
              const { svg } = await mermaid.render('doc-diagram-' + run + '-' + index, source);
              if (run !== generation || !code.isConnected) return;
              // Render as an SVG image, not active markup in the documentation DOM.
              const image = document.createElement('img');
              image.alt = 'Mermaid diagram';
              image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
              code.closest('pre').replaceWith(image);
            } catch (error) {
              // Keep the diagram source available if rendering fails.
              console.warn('Could not render Mermaid diagram', error.message);
            }
          }
        });
      }]
    };
  <\/script>
  <script src="https://cdn.jsdelivr.net/npm/docsify@4.13.1/lib/docsify.min.js"><\/script>
</body>
</html>
`},
    env:{file:'node-env.sh',url:'https://nodejs.org/learn/command-line/how-to-read-environment-variables-from-nodejs',text:`# Node.js 22 or newer. Run one of these in your own project directory.
# Keep .env out of Git. Store only example, non-secret values in .env.example.

# Require .env. Variables already set in your shell take precedence.
node --env-file=.env app.js

# Alternatively, continue when .env is missing.
# --env-file-if-exists is available from Node.js 22.9.
# node --env-file-if-exists=.env app.js

# To load from JavaScript in Node.js 22+, use:
# import { loadEnvFile } from 'node:process';
# loadEnvFile('.env');
`},
    jest:{file:'clock.test.cjs',url:'https://jestjs.io/docs/jest-object#fake-timers',text:`// Run inside a project that already has modern Jest installed.
const { afterEach, expect, jest: fakeClock, test } = require('@jest/globals');

afterEach(() => fakeClock.useRealTimers());

test('uses a fixed date and advances a scheduled callback', () => {
  const start = new Date('2025-01-01T12:00:00.000Z');
  fakeClock.useFakeTimers({ now: start });
  expect(Date.now()).toBe(start.getTime());

  const onTick = fakeClock.fn();
  setTimeout(onTick, 250);
  fakeClock.advanceTimersByTime(250);
  expect(onTick).toHaveBeenCalledTimes(1);
  expect(Date.now()).toBe(start.getTime() + 250);
});
`}
  };
  if(typeof module!=='undefined' && module.exports)module.exports=sources;
  root.DevProjectRecipes=sources;
})(typeof window==='undefined'?globalThis:window);
