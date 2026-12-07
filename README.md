# Dev Tools

Free client-side developer utilities. No install, no sign-up, works offline after the first load. Everything runs on your device; nothing is sent anywhere.

Live: https://ahmedeidmansy.github.io/devtools/

Live search at the top filters the tools as you type, in English or Arabic.

## Tools
- JSON formatter, minifier and validator
- Base64 encode/decode (UTF-8 safe, strict)
- URL encode/decode
- UUID v4 generator
- Unix timestamp converter (seconds and milliseconds, both directions)
- Regex tester (JavaScript syntax, match positions and groups)
- Colour converter (hex / RGB / HSL)
- Line diff (LCS-based, max 500 lines per side)
- JWT decoder (header/payload, time claims as dates; signature not verified)
- Hash generator (SHA-1/256/384/512 via browser crypto)
- Number base converter (dec/hex/bin/oct, BigInt precision)
- Case converter (camel/Pascal/snake/kebab/UPPER_SNAKE/Title/lower)

## Development
Pure functions live in `devtools.js` and are covered by unit tests:

    node test/devtools.test.js

Author: @ahmedeidmansy. MIT licence.
