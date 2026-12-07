# Dev Tools

Free client-side developer utilities. No install, no sign-up, works offline after the first load. Everything runs on your device; nothing is sent anywhere.

Live: https://ahmedeidmansy.github.io/devtools/

## Tools
- JSON formatter, minifier and validator
- Base64 encode/decode (UTF-8 safe, strict)
- URL encode/decode
- UUID v4 generator
- Unix timestamp converter (seconds and milliseconds, both directions)
- Regex tester (JavaScript syntax, match positions and groups)
- Colour converter (hex / RGB / HSL)
- Line diff (LCS-based, max 500 lines per side)

## Development
Pure functions live in `devtools.js` and are covered by unit tests:

    node test/devtools.test.js

Author: @ahmedeidmansy. MIT licence.
