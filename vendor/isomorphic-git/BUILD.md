# Rebuild the local read-only Git bundle

From a separate npm workspace, install `isomorphic-git@1.45.7`, `buffer@6.0.3` and `esbuild@0.28.1`. Copy `entry.mjs` into that workspace and run:

    npx esbuild entry.mjs --bundle --format=iife --platform=browser --minify --legal-comments=linked --outfile=git-read.min.js

Copy the bundle and its legal notices back here. The entry exposes only three read methods; the site worker has no Git transport and accepts only user-selected local files.
