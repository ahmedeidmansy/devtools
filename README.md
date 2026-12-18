# Dev Tools

Free developer utilities that process inputs locally in the browser. No install or sign-up for the main catalog. The core site works offline after caching; tools that need a download may need a connection on first use. The optional AI regex explainer downloads its library and model files from external providers, then runs inference in the browser. The separate shared-diagram pilot uses GitHub sign-in and Supabase storage.

Live: https://ahmedeidmansy.github.io/devtools/

Live search at the top filters the tools as you type, in any of the seven languages.

## Languages
English, Arabic (RTL), French, German, Chinese (Simplified), Hindi and Korean. Pick one in the header; the choice is saved on your device and defaults to your browser language. The README starter generates English Markdown by default, or Arabic when Arabic is selected. English and Arabic are built into `devtools.js`; the others load on demand from `lang/<code>.js`. The Arabic interface uses the locally bundled IBM Plex Sans Arabic (SIL Open Font License 1.1, bundled in `vendor/ibm-plex-sans-arabic/`). Other languages use the existing system font stacks. The translations were written without native-speaker review, so corrections are welcome. The experimental AI regex explainer answers in English or Arabic only.

## Site features
- Copy button on every output, pin your favourite tools to the top (saved on your device), bilingual live search, works offline

## Tools
- JSON formatter, minifier and validator
- Base64 encode/decode (UTF-8 safe, strict)
- URL encode/decode
- UUID v4 generator
- Unix timestamp converter (seconds and milliseconds, both directions)
- Regex tester (JavaScript syntax, match positions and groups)
- Colour converter (hex / RGB / HSL)
- Text diff: Myers algorithm, side by side or unified, changed words highlighted, ignore whitespace or case, load files, up to 50000 lines per side (4000 edits)
- JWT decoder (header/payload, time claims as dates) with optional HS256 signature verification against a pasted secret
- Hash generator (SHA-1/256/384/512 via browser crypto)
- Number base converter (dec/hex/bin/oct, BigInt precision)
- Case converter (camel/Pascal/snake/kebab/UPPER_SNAKE/Title/lower)
- Cron expression helper: parse 5-field cron, see the next run times, and export up to 20 dates to a calendar file
- CSV ↔ JSON: RFC 4180 quoting, delimiter auto-detect (comma / semicolon / tab)
- HTML entity encoder / decoder: named, decimal and hex
- Password generator: crypto-random, 1-128 chars, per-class toggles, ambiguity-free option
- Lorem ipsum generator: words / sentences / paragraphs
- Text statistics: characters, words, lines, sentences, Arabic text support
- JSON escape / unescape: ready-to-paste string literals
- Slug generator: Latin diacritics stripped, Arabic letters preserved
- AI regex explainer (experimental): a small open model (Llama 3.2 1B via WebLLM/WebGPU) runs entirely in the browser, downloads once (~880 MB) and is cached; needs a WebGPU browser, degrades to a clear notice otherwise
- Markdown preview and editable README starter: GitHub-inspired tables and highlighted code, no raw HTML or external images in preview
- YAML <-> JSON: YAML subset (indentation maps/lists, scalars, quotes, comments, single-line flow [..] and {..}, block scalars | and >); no anchors
- HMAC generator: SHA-256/384/512 via browser crypto
- ULID and nanoid generator: time-sortable ULID, URL-safe nanoid
- CIDR / IPv4 subnet calculator: network, mask, wildcard, broadcast, host range, counts (/31 and /32 handled)
- JSONPath tester: subset with . [] [n] [-n] [*] .. and slices; no filters or scripts
- Disassembler and ELF/PE header viewer: Capstone (x86-16/32/64, ARM, Thumb, ARM64, MIPS, RISC-V), Intel or AT&T syntax, entry point and executable sections of ELF and PE files; runs offline
- Vector search benchmark: flat scan vs a small HNSW in a Web Worker (pure JS), latency, computed memory, crossover point and a flat vs sqlite-vec / pgvector / ANN recommendation; results describe the browser and device, not a server
- Safe-to-paste redactor: regex plus entropy detection of API keys, tokens, JWTs, private keys, URL passwords, emails, IPs and internal hostnames; stable placeholders ([KEY_1], [HOST_2]) and restore of the AI reply; fully offline, heuristic (can miss things)
- Agent cost simulator (math only): growing context, cache modes (short and long TTL), cache breaks, idle gaps and huge tool outputs, with the turns where one event doubles the bill; dated, editable price table copied from the vendor pricing pages
- Routing savings calculator: cheap model for easy requests, strong model for hard ones, escalation rate and break-even; arithmetic only, no proxy
- MCP tool lockfile: paste a tools/list, canonicalise and SHA-256 each tool (name, description, input schema), export a sorted lockfile, diff a later paste against it as a pull-request-ready report, and flag hidden Unicode, instruction-like phrasing and URLs (heuristic, cannot reach stdio servers)
- Calculators menu: every tool where you enter numbers (timestamp, colour, base, CIDR, date difference, chmod, vector benchmark, agent cost, routing savings) is also reachable from a Calculators menu, with a calculators-only page (#calculators) and a page per calculator (#calculators/N); all stay in the main list
- Menus: "All tools" drops down a list of every tool and jumps to the chosen one on the main page (highlighted briefly), next to the Calculators menu
- Cost per accepted change: drop Claude Code JSONL session logs (community-observed format, deduplicated per API call) and git log output; prices each call from logged tokens with a dated editable price table and assigns it to the next commit (estimate, not a bill; Codex logs not supported)
- Chain: link 62 steps (encode/decode, JSON/YAML/CSV, hash, JWT, text, numbers) so each output feeds the next; shareable by URL (`#chain=...`, deflate + base64url, input only if you tick the box) or a saved file; runs fully in the browser
- Coding session redactor: open or paste a UTF-8 JSONL session (up to 2 MB), review proposed redactions, preview the result and download the reviewed JSONL. Runs locally, no mapping or upload. Detection can miss sensitive data: always review the entire export.
- Deepened: memory table by vector format (computed), all-models cost comparison and CSV for the agent simulator, median/p90/by-model and CSV for cost per change, parameter-level schema changes and description growth in the MCP lock diff
- Architecture graph: drop a code folder or zip, regex-parse imports (JS/TS, Python, Go, Rust, Java/Kotlin, C/C++, Ruby, PHP; C# imports only), draw an interactive folder or file dependency graph, find cycles, and copy a fixed-size architecture summary for AI coding tools (not a full code-intelligence server, which needs a long-running process)
- Date difference: calendar-aware years/months/days, total days, weeks, weekdays
- chmod calculator: octal <-> symbolic, setuid/setgid/sticky
- ASCII table: 0-127 with filter
- SQL formatter: keyword case, clause breaks, subquery indent; strings and comments untouched
- Time zone compare: Intl-based, DST-aware, flags times that do not exist
- JSON to TypeScript: interfaces from a sample, merged arrays, optional keys
- QR code generator: own encoder (byte mode, versions 1-40, levels L/M/Q/H), SVG download; checked against an independent decoder for every version and level
- Mock data generator: seeded, schema lines to JSON, CSV or SQL INSERTs, up to 100000 rows
- JavaScript scratchpad: run synchronous JavaScript in a fresh QuickJS WebAssembly worker. See console output and the last value. No browser, filesystem, shell, network, Node.js, or npm APIs. Snippets are limited to 32,768 characters; memory, output and run time are capped.
- SQLite workbench: open a standalone SQLite snapshot (up to 32 MiB), start from an empty or sample database, inspect schema and the first SELECT/WITH query plan, and run multi-statement SQL with bounded previews. SQLite runs in a worker on an in-memory copy, with exact 64-bit integers in results. Download preview CSV (formula-like text is prefixed with an apostrophe) or export a database copy; the original is unchanged. Cancel, timeout, changing language or reloading can discard unsaved changes. For databases in WAL mode, export a standalone backup first. No live database connections. Both engines work offline after loading once online and being cached.
- DBML to ER diagram: own parser (Table, Ref, Enum, settings, aliases, schemas), SVG download, PostgreSQL CREATE export; also imports SQL DDL (CREATE TABLE, ALTER TABLE ... FOREIGN KEY, CREATE TYPE ... ENUM) and converts it to DBML
- JSON graph viewer: linked boxes per object/array, fold and unfold, search highlight, click a row for its path, SVG download; handles thousands of nodes
- Mermaid editor: flowchart, sequence, ER, Gantt, state and class diagrams, live preview, SVG download; engine loads on first use, then works offline
- OpenAPI validator: Swagger 2.0 and OpenAPI 3.0/3.1 (JSON or YAML); checks structure, path parameters, responses, duplicate operationIds, $ref links and cycles, security names; endpoint list grouped by tag
- Connection string parser/builder: MySQL, MariaDB and PostgreSQL; reads URL, JDBC, libpq keywords and ADO.NET style; builds URL, JDBC, libpq, ADO.NET, CLI and .env forms; optional password masking
- Folder compare: pick two folders, see different / only-in-A / only-in-B / identical files, text diff or first differing bytes (hex); File System Access picker in Chromium browsers, folder-upload fallback elsewhere; nothing leaves the device
- Structured JSON diff: field-by-field added/removed/changed/retyped, missing vs now-empty, RFC 6902 JSON Patch export; arrays by index
- JSON Schema validator: types, required, ranges, patterns, sizes, enum/const, allOf/anyOf/oneOf/not, local $ref; unsupported keywords are listed, not trusted
- .env template comparison: missing/extra/empty/duplicate keys and secret-looking keys still holding the template value; values are never shown, only key names and line numbers
- cURL to code: parses a curl command locally (never executes) into JavaScript fetch, Python requests or raw HTTP
- HAR analyzer: per-request timing, status errors, redirects, slow responses, likely CORS problems; reviewable redaction of sensitive headers, cookies, URL parameters and bodies before export
- TOML ↔ JSON converter (sections, dotted keys, arrays, inline tables; dates stay strings, null is skipped)
- XML ↔ JSON converter (attributes as @name, text as #text, CDATA and entity handling)
- Base32 (RFC 4648) and Base58 (Bitcoin alphabet) encode/decode, UTF-8 safe
- URL parser: scheme, host, port, path, query parameters and fragment, live
- Backslash escape / unescape for code string literals
- TOTP / HOTP codes from a Base32 secret (RFC 4226/6238, SHA-1, local)
- Password strength estimator: pool entropy with repeat/sequence/common-word penalties and crack-time scenarios
- Bcrypt hash and verify (bcryptjs 2.4.3, checked against the OpenBSD test vectors)
- RSA-OAEP key pair generator with PEM export (2048/4096 bit, WebCrypto)
- HTTP status codes reference with live filter
- Colour contrast checker (WCAG 2.1 AA/AAA, normal and large text)
- UUID v7 generator; UUID and ULID inspector (version, variant, embedded time)
- JSON to code models: TypeScript, Go structs, Python dataclasses, Pydantic, Zod, C# (from a JSON sample)
- AES-256-GCM text encrypt/decrypt with a password (PBKDF2 250k rounds, random salt and IV, single-line payload)
- Unicode inspector: codepoints, UTF-8/UTF-16 bytes, block, names for common characters, invisible-character detection
- Markdown to HTML (same safe subset as the preview; raw HTML escaped)
- HTTP headers and MIME types references with live filter
- Semver compare (full semver.org 2.0.0 precedence incl. prerelease)
- docker run to docker-compose converter (unknown flags kept as comments, never dropped)
- CSS formatter and minifier (strings, url() and comments preserved)
- Image tools: canvas resize/convert (PNG, JPEG, WebP) and Base64 data URL both ways
- HTML formatter and minifier (void-element aware; pre/script/style content untouched)
- JSON ↔ PHP array converter
- CSS gradient and box-shadow generators with live preview
- Emoji picker: ~1000 common emoji with name search and click-to-copy
- Git, Docker, Linux and kubectl command cheatsheets with live filter
- CODE128 barcode generator (code set B, standard checksum, patterns verified against the published table)
- X.509 certificate inspector (PEM parse on-device: subject, issuer, validity, key, SANs, SHA-256 fingerprint; display only, no verification)
- SVG to JSX component converter (attribute mapping, style objects, scripts refused)
- DNS record types reference (static content, no lookups)
- JavaScript formatter (Prettier 3.4.2, MIT, vendored and lazy-loaded; offline use after first load depends on the browser's service worker cache)
- OpenPGP encrypt: encrypt a message to a recipient's public key (OpenPGP.js 6.3.3, LGPL-3.0, vendored with license text and source in vendor/openpgp/; public keys only, no private keys requested or stored)
- OpenPGP detached signature verify: check a detached signature against the exact data and the signer's public key; reports validity and key ID, not identity or trust
- Whitespace and line endings: inspect LF/CRLF/CR, tabs and trailing spaces, show visible marks, convert endings
- Regex find and replace: JavaScript replacement semantics with $1 groups, $& and $$
- Lines to comma-separated and back: quoting options and SQL IN wrapping; quoted commas handled per RFC 4180
- Prefix, suffix and number lines
- Word frequency counter (Unicode-aware, top 200)
- Remove diacritics (accented Latin to plain; non-Latin scripts untouched)
- Smart quotes and dashes: typographic <-> straight ASCII
- Invisible character finder: zero-width, joiners, bidi controls and BOM scan and strip (Trojan Source check)
- Full-width / half-width converter (CJK forms and ideographic space)
- Digit system converter: Western, Arabic-Indic and Persian digits anywhere in text
- Text to hex and back (UTF-8)
- Text to binary and back (UTF-8)
- ROT13 / Caesar cipher
- Quoted-printable encode / decode (RFC email encoding, 76-column soft breaks)
- Unit converter: data (SI/binary), length, mass, temperature, speed, angle, time
- File transfer time calculator (size and line speed, MB or MiB)
- Percentage calculator (X% of Y, X as % of Y, change from X to Y)
- Number theory: primality, prime factorisation (to 2^53), BigInt GCD / LCM
- Roman numerals (1-3999, strict validation)
- Number to English words (to trillions)
- ISO-8601 duration parser (P1Y2M3DT4H5M6S and friends)
- Week number and day of year (ISO week, quarter, leap year)
- Date format translator (strftime-style tokens)
- Ascii85 / Z85 encode and decode
- CRC-32 / Adler-32 checksums
- MD5 hash (legacy checksums only, labelled broken)
- SHA-3 / Keccak hash (SHA3-256/512 and Keccak-256)
- xxHash32 / xxHash64 (fast non-cryptographic hashes)
- JWT HS256 sign and verify (shared secret, local testing)
- PKCE generator (RFC 7636 verifier + S256 challenge)
- Webhook signature checker (GitHub sha256=/sha1=, Stripe t=,v1=, bare hex; local validation only)
- Subresource Integrity (SRI) hash generator
- .htpasswd generator (bcrypt, vendored bcryptjs)
- PEM and DER converter (unwrap label + hex, wrap to 64-column PEM)
- Security headers checker (CSP, HSTS, nosniff, framing, referrer, permissions-policy, server leaks)
- Content-Security-Policy builder
- User-agent parser (browser, version, OS, device, engine; heuristic)
- Well-known port numbers reference (filterable)
- SPF record builder and checker (lookup budget, deprecated ptr, all policy)
- DMARC record builder
- CORS headers builder (warns on credentials + wildcard origin)
- Cache-Control builder and parser (flags contradictions)
- HTTP auth header builder (Basic and Bearer)
- Set-Cookie parser and builder (Secure, HttpOnly, SameSite)
- Sitemap.xml builder and validator
- MongoDB ObjectId analyzer (creation timestamp, random part, counter)
- Snowflake ID decoder (Discord and Twitter/X epochs)
- Access log analyzer (Apache/nginx common/combined: top IPs, paths, statuses, methods)
- JSONL / NDJSON workbench (validate with line positions, pretty-print)
- Glob pattern tester (gitignore semantics: *, **, ?, classes, /, !negation)
- TODO / FIXME extractor
- Code line counter (code/comments/blank per language)
- Changelog generator from conventional-commit git logs
- Conventional commit builder and linter
- HTML to JSX converter
- Unified diff apply (patch(1)-style context matching)
- Three-way text merge (vendored diff3, MIT)
- JSON to SQL CREATE TABLE (type inference, NOT NULL from full coverage)
- JSON to SQL INSERT statements (string escaping, NULL, booleans)
- JSON flatten / unflatten (dot paths, array indices)
- JSON deep merge (recursive; arrays replace or concatenate)
- JSON paths lister (every path with type and preview, up to 500)
- JSON Schema generator from a sample document (draft 2020-12)
- JSONC / JSON5 to strict JSON (comments, single quotes, unquoted keys, trailing commas)
- Glassmorphism generator (backdrop blur, live preview)
- Neumorphism generator (paired soft shadows)
- CSS grid generator (columns, rows, gap, live preview)
- Flexbox generator (direction, justify, align, wrap, gap, live preview)
- CSS transform generator (translate, rotate, skew, scale)
- Keyframe animation generator (fade, slide, spin, pulse, bounce presets)
- CSS filter generator (blur, brightness, contrast, grayscale, hue, saturate, sepia)
- Loading spinner generator (pure CSS: ring, dots, dashed)
- Button generator (hover and active states)
- Scrollbar styling generator (::-webkit-scrollbar)
- clamp() fluid size calculator
- Font stack builder (curated cross-platform stacks, preview incl. Arabic)
- CSS specificity calculator
- Colour harmonies (complementary / analogous / triadic / split)
- Colour-blindness simulator (protanopia, deuteranopia, tritanopia approximations)
- CSS named colours reference: all 148 with swatches and filter
- Colour spaces: CMYK / HSV / HWB alongside hex, RGB, HSL
- Create ZIP archives and browse or download individual ZIP entries locally.
- Merge PDFs in a chosen order or extract selected pages with vendored pdf-lib 1.17.1 (MIT). Page copying does not preserve all document-level features.
- Base64 file converter and 32-byte file header/metadata inspector.
- Handoffs: inspect a newly created ZIP or select pages from a newly merged PDF without downloading and re-uploading the intermediate file.
- Local prompt template preview and conversion of simple chat message arrays to JSONL or text. No model call.
- Markdown outline and optional approximate anchor links; Git remote address parser; responsive srcset builder.
- Local ICS event files (UTC or all-day), vCard contact files, and UTM URL builder. Nothing is sent, imported, or visited.
- ISBN-10/13 checksum checker and great-circle distance calculator.
- Delimited data profiling, CSV pivot by column, and separator conversion with quoted fields preserved. Inspect unfamiliar data before opening exports in spreadsheet software.
- Descriptive statistics with interpolated quartiles and separate population and sample standard deviation.
- Decimal/DMS coordinates, GeoJSON structure checks, expression truth tables, and local XML formatter (DTD/entity declarations excluded).
- Send delimiter converter results directly to the data profiler or pivot table; the destination receives the new separator and data.
- Gitignore and strict TypeScript starters, names-only environment variable reference, and JSON locale key diff.
- Separate integer and ISO calendar date sequence generators.
- JSON Pointer resolution, path-to-directory-tree generation, Unicode segmentation, and an OpenAPI JSON-to-Markdown operation outline.
- JSON Schema to approximate TypeScript types (supported subset), local JSON Patch preview (add/remove/replace/test), and locale-aware number formatting.
- Send the generated OpenAPI Markdown outline straight to the Markdown table of contents tool.
- Quadratic roots, matrix transpose/determinant, exact combinations/permutations, and linear interpolation or extrapolation.
- Local hreflang tag builder, image-alt presence report, EAN-13 checksum, and QR image reader (jsQR 1.4.0, Apache-2.0). Decoded QR text is displayed without opening it.
- Local stack frame parser, CSS custom property reference audit, log level counts, and JSON record comparison by stable ID.
- Check the same PNG produced by the QR generator in the local QR reader without downloading and re-uploading.
- Java properties and JSON string-map conversion, singular gettext PO translation coverage, inclusive weekday counting, and Latin-1-to-UTF-8 mis-decoding repair.
- Plain-text SRT/WebVTT conversion, fixed-width tables from delimited text, and simple Markdown footnote checks.
- POSIX relative paths, local HTML fragment audit, package.json script inventory, locale plural categories, and Markdown heading tags.
- Least-squares linear fit, numeric histogram bins, Markdown link inventory, and CSS media-range query generation.
- CSV left lookup join, HTML heading structure report, SVG sparklines, localized relative-time phrases, and raw PCM audio size.
- Shift SRT cue timing, calculate object-fit geometry, turn indented outlines into HTML lists, convert canonical HTTP dates, and test CSS support conditions in the current browser.
- CSV header schema preflight, duplicate JSON key report, chapter timestamp conversion, duplicate file grouping by SHA-256, and a local viewport and preference readout.
- Favicon pack generator: centred square crop to 16/32/48/180/192/512 PNGs plus link tags, as a zip (uses the already-vendored fflate)
- Passphrase generator: random words from a built-in 1087-word list with the entropy shown
- Cron expression in words: plain-language reading of a 5-field schedule
- JSON ↔ INI / .env converter (sections, flat key=value, arrays as comma lists)
- robots.txt tester: path check per user-agent with the deciding rule line
- Social card meta tags builder (Open Graph + Twitter card)
- SVG optimizer: comments, XML decl, DOCTYPE, editor metadata and whitespace (conservative, not SVGO)
- IPv6 address tools: expand, compress, full form, IPv4-mapped conversion
- IDN / punycode converter (RFC 3492, checked against the RFC vectors; makes homograph domains visible)
- Markdown table ↔ JSON / CSV converter
- File hash and checksum verify (SHA-1/256/384/512, expected-hash comparison)
- Email header analyzer: Received hops with delays, SPF/DKIM/DMARC results
- Morse code translator (ITU letters, digits, punctuation)
- Keyboard event inspector (key, code, keyCode, modifiers, codepoint)
- Local raster image tools: crop by pixel coordinates, rotate/flip, apply filters, redact with opaque boxes, add a text watermark, or export ASCII art. Image exports are PNG stills; check redacted exports before sharing. Cropped images can go directly to redaction without a download/re-upload.
- Colour palette from an image (dominant colours with shares, on-device canvas)
- Colour shade scale generator (one colour to an 11-stop 50-950 scale; CSS variables or Tailwind snippet)
- Cubic-bezier easing editor with presets and live preview
- IEEE-754 float explorer (32/64-bit: sign, exponent, mantissa, hex, stored value)
- Bitwise calculator (AND/OR/XOR/NOT/shifts/rotates at 8/16/32/64-bit width)
- Hash identifier (guesses the algorithm from length, alphabet and prefix)
- SSH key fingerprint (OpenSSH public key type, bits, comment, SHA-256 fingerprint)
- Gzip text compressor (text to gzip base64 and back, browser compression engine)
- SVG placeholder image generator (size, colours, label; SVG markup and data URL)
- PWA manifest builder (manifest.json + link tag, icons, display mode)
- security.txt generator (RFC 9116: contact, expiry, policy, languages)
- Line sorter and list compare (natural sort, dedupe, shuffle, only-A/only-B/both)
- Text shadow generator with live preview
- Clip-path generator (shape presets or custom polygon/circle/ellipse/inset)
- HTML table from CSV or JSON (escaped cells, optional class)
- SAML response decoder (base64, plain or deflated, to pretty XML with issuer and validity)
- Aspect ratio calculator (simplified ratio, CSS aspect-ratio, padding-top trick)
- License text generator (MIT, ISC, BSD 2-Clause, Unlicense with holder and year)
- px / rem converter at any root font size
- Border-radius blob generator (8-value syntax, live preview)
- Email address syntax validator with the exact failure reason
- HTML to Markdown converter (headings, links, lists, code, quotes)
- JSON to query string and back (flat objects, arrays as repeated keys)
- EXIF metadata viewer for local JPEGs (camera, exposure, GPS; read-only, no upload)
- Code to image: snippet to PNG with window frame, theme and syntax colouring, canvas-rendered locally

- Context handoff audit: compare exact phrases from original text with any AI summary or handoff. Distinguishes full-line hits, inline mentions, missing phrases and pins with no source evidence. Includes line references and optional JSON metadata export without the text. Browser-only; cannot judge paraphrases, negation, or intent.

- RAG evidence trail: paste the source, ranked retrieval chunks (JSON array of strings) and final context from one run. Locate exact phrases at each stage, ignoring spacing differences. Designed to distinguish retrieval misses from evidence absent after context assembly. Does not run retrieval or generation, verify paraphrases or infer causes.

After checking a RAG run, **Continue to handoff audit** carries the final model context and phrases that occur literally on one of its lines. The RAG check can also match across whitespace differences; these matches are skipped if they do not also occur literally on a single line. Paste the next summary to check what survived after the RAG stage. No text goes into the URL, storage, or a request.

The catalog has 300 indexed tools. The context handoff and RAG evidence sections sit outside that count, as do workflow shortcuts and chain presets.

## Development
Handoff checks: `node test/handoff-audit.test.cjs` and (with Chrome and `playwright-core`) `node test/handoff-browser.test.cjs`.

Pure functions live in `devtools.js` and are covered by unit tests:

    node test/devtools.test.js

Optional workbench browser test (Node 22.13+, installed Chrome or Chromium): `npm install --no-save --package-lock=false playwright-core`; then `CHROMIUM_PATH=/path/to/chrome node test/browser-workbench.test.cjs`.

Author: @ahmedeidmansy. MIT licence.

## Third-party code

- sql.js 1.17.0 (MIT), in `vendor/sqljs/`, used by the SQLite workbench. Licence file included. It bundles SQLite, which is public domain.
- Mermaid 12.4.1 (MIT), in `vendor/mermaid/`, used by the Mermaid editor. Licence and its third-party notices are included. Copyright Knut Sveidqvist and contributors.
- Capstone 5.0.5 (BSD-3-Clause, Copyright (c) 2013, COSEINC; parts LLVM/NCSA), compiled to WebAssembly from the official source, in `vendor/capstone/`, used by the disassembler. Licences, notices and the wrapper source are included.

- QuickJS via quickjs-emscripten 0.32.0 (MIT) in `vendor/quickjs/`, used by the JavaScript scratchpad. The pinned bundle build steps and both licences are included.
- bcryptjs 2.4.3 (Apache-2.0; Blowfish portions BSD-3-Clause, see the file header) in `vendor/bcryptjs/`, used by the bcrypt tool. The licence headers are included in the vendored file.

## Local project workflows and hosted limits

- [README starter](https://ahmedeidmansy.github.io/devtools/#readme): pick sections, edit or open a Markdown file, preview tables and language-tagged code, then copy Markdown or save `README.md`. Raw HTML is shown as text; images show alt text without contacting their URLs. It is a GitHub-inspired preview, not exact GitHub rendering.
- [Mermaid](https://ahmedeidmansy.github.io/devtools/#mermaid): no sign-in required. Save and reopen up to 30 named diagrams in this browser (no cloud sync); open or download an `.mmd` source for backup, or render up to 12 sources and save successful SVGs in one ZIP. SVG exports exclude external images, HTML labels, scripts and links; sources containing diagram configuration are rejected. Share files for handoff, not shared editing or live embeds.
- [Cron](https://ahmedeidmansy.github.io/devtools/#cron): export up to 20 calculated dates to a calendar file. These are fixed timestamps from the browser's time zone, not a schedule runner, heartbeat monitor, or alerting system. Check the deployment time zone before importing. The local run-log checker compares pasted outcomes against a past UTC schedule, reports failed runs and expected runs with no log entry, and exports a CSV. Missing entries may mean an incomplete log. It does not monitor or alert.
- [Local Git review](https://ahmedeidmansy.github.io/devtools/#git-review): open a standalone checkout’s `.git` folder to view up to 40 commits per local branch, filter an exported log by hash, author or subject, or merge three versions of a text file. Resolve conflict markers before saving to your project. No repository operations, Git account access or commits.
- [Static page studio](https://ahmedeidmansy.github.io/devtools/#static-studio): edit HTML and CSS, refresh the local preview and export the same safe page as `index.html` and `style.css`. Preview/export is deliberately limited to text and layout. No JavaScript, remote assets, dependencies, host, or deploy. For a JS snippet use the separate isolated scratchpad.
- QR codes are static. To keep an already printed code useful when content changes, encode a stable URL you already own and update its content there. Dev Tools does not host redirects and does not track scans.
- For live traffic on a project you're authorized to inspect, use your browser's Network panel. For Chrome, [export a sanitized HAR](https://developer.chrome.com/docs/devtools/network/reference/#save-as-har) if you want to read it in the local analyzer. Even sanitized exports can contain sensitive data; review before sharing. The cURL converter emits text and never sends a request.

### What would need a different service

| Gap | Requirements outside this static site |
| --- | --- |
| Collaborative editing and shared/live diagram links | Authenticated project storage, view/edit permissions and revocation, synchronization and version history. |
| Dynamic QR editing and scan metrics | An owner-operated stable redirect URL and authenticated destination management. Tracking is a separate privacy choice, not required to edit the destination. |
| Cron monitoring or scheduled automation | An always-on worker or approved monitor, checks for missed runs, an approved notification route, and limits and retry rules. The static page and browser timers cannot guarantee this. |
| Hosted integrations or a team database | An approved service with per-project access, secret storage, scoped connector accounts and audit records. A private live SQL database needs an owner-approved local client or an authenticated HTTPS API with scoped read-only access. |
| Hosted IDE and deploys | Isolated per-project compute, storage and build jobs with quotas, plus an approved deployment account. The local static studio prepares files, it does not deploy them. |
| Website screenshot API and live network recording | Not provided by this site. Use your own browser to capture screenshots and traffic you're authorized to inspect. |
| Docsify, Node environment loading and Jest utilities | The Project setup recipes produce starter snippets. Run them in your own Docsify, Node or test runtime; this site does not install or run them. |

Tests: `node test/devtools.test.js` and (with `playwright-core` and Chrome/Chromium installed) `node test/local-projects.test.cjs`.

Prettier 3.4.2 (MIT) is vendored in `vendor/prettier/` for the JavaScript formatter. The local workflows use markdown-it 15.0.3 (MIT) and Highlight.js 11.12.0 (BSD-3-Clause) in `vendor/readme/`, fflate 0.8.4 (MIT) in `vendor/fflate/`, and node-diff3 4.0.0 (MIT) in `vendor/diff3/`. Licences are included. All are served locally.

### Owner-editable QR destinations on this site

QR codes can use a stable DevTools link without new hosting, analytics, or a domain purchase. The reusable landing page is installed but **no alias is active by default**. Once you decide what to point to, a repository maintainer adds the chosen slug and an approved destination name in `go/targets.js` and lets GitHub Pages redeploy. Destination names are restricted to DevTools itself; see `go/route.js` for the list. The printed QR always contains the same `/devtools/go/?id=your-slug` URL. After redeploy, change only the mapped destination, not the slug, to redirect existing printed copies. The browser landing page is not a server-side HTTP 302; it does not count scans, and it does not accept a destination supplied in a URL. There is no signup or separate cost for this route on the existing public Pages site. Allow time for deployment and test the printed code after every change.

The QR tool also exports individual PNGs and batches of up to 24 local text payloads as a PNG/SVG ZIP. Static Page Studio can export its own 680 × 400 scriptless local layout as a PNG on browsers that support canvas export; long content is clipped. It cannot take a screenshot of a website.

To test the local exports with an independent QR decoder, install the optional test packages (`npm install --no-save --package-lock=false playwright-core pngjs jsqr`) and run `node test/local-exports.test.cjs`. The test also checks both owner-route destinations using local fixtures; it does not enable any production alias.

### Project-native tools

- [Project setup recipes](https://ahmedeidmansy.github.io/devtools/#project-setup): copy or download a starter for Docsify + Mermaid, Node.js environment files, or a Jest mock clock. The examples run only in the user's own project, not in DevTools. The Docsify sample references pinned CDN dependencies when the downloaded file is run separately.
- For [local Git review](https://ahmedeidmansy.github.io/devtools/#git-review), choose only the `.git` folder of a standalone SHA-1 checkout. The worker reads HEAD, local refs and Git objects; it ignores hooks, remotes and configuration and never changes the selected files. Linked worktrees, shared object stores, SHA-256 and reftable repositories are not supported. Some file pickers hide dot folders; use the exported log option when a picker cannot pick `.git`. A snapshot is limited to 96 MiB of selected metadata and 40,000 selected files.
- The optional `test/project-integrations.test.cjs` suite requires Node.js 22+, Git, Chrome, `playwright-core`, `docsify@4.13.1`, `mermaid@10.9.8`, and `jest@30.5.2`. The read-only Git bundle uses isomorphic-git 1.45.7 (MIT) plus the listed third-party components; notices and reproducible build instructions are in `vendor/isomorphic-git/`.
