# QuickJS browser bundle

`quickjs.mjs` is a self-contained ES module with the release synchronous QuickJS WebAssembly engine. The WASM bytes are embedded, so this runtime does not need to fetch another file or contact a third-party host at run time. The source packages are from https://github.com/justjake/quickjs-emscripten (MIT; see LICENSE).

Rebuild in a temporary directory with Node/npm:

```sh
npm install --save-exact @jitl/quickjs-singlefile-browser-release-sync@0.32.0 quickjs-emscripten-core@0.32.0 esbuild@0.28.2
cat > vendor-entry.mjs <<'BUILD'
export { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
export { default as variant } from '@jitl/quickjs-singlefile-browser-release-sync';
BUILD
./node_modules/.bin/esbuild vendor-entry.mjs --bundle --platform=browser --target=es2020 --format=esm --minify --outfile=quickjs.mjs
```

This exports only the engine factory and the pinned browser variant. `js-sandbox-worker.mjs` sets the limits and supplies guest-side console formatting without making native host functions available to snippets.
