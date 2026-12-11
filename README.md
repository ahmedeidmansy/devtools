# Dev Tools

Free client-side developer utilities. No install, no sign-up, works offline after the first load. Everything runs on your device; nothing is sent anywhere.

Live: https://ahmedeidmansy.github.io/devtools/

Live search at the top filters the tools as you type, in any of the seven languages.

## Languages
English, Arabic (RTL), French, German, Chinese (Simplified), Hindi and Korean. Pick one in the header; the choice is saved on your device and defaults to your browser language. Every screen is in one language only. English and Arabic are built into `devtools.js`; the others load on demand from `lang/<code>.js`. Text uses system fonts, no webfonts. The translations were written without native-speaker review, so corrections are welcome. The experimental AI regex explainer answers in English or Arabic only.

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
- JWT decoder (header/payload, time claims as dates; signature not verified)
- Hash generator (SHA-1/256/384/512 via browser crypto)
- Number base converter (dec/hex/bin/oct, BigInt precision)
- Case converter (camel/Pascal/snake/kebab/UPPER_SNAKE/Title/lower)
- Cron expression helper: parse 5-field cron, next run times, per-field explanation
- CSV ↔ JSON: RFC 4180 quoting, delimiter auto-detect (comma / semicolon / tab)
- HTML entity encoder / decoder: named, decimal and hex
- Password generator: crypto-random, 1-128 chars, per-class toggles, ambiguity-free option
- Lorem ipsum generator: words / sentences / paragraphs
- Text statistics: characters, words, lines, sentences, Arabic text support
- JSON escape / unescape: ready-to-paste string literals
- Slug generator: Latin diacritics stripped, Arabic letters preserved
- AI regex explainer (experimental): a small open model (Llama 3.2 1B via WebLLM/WebGPU) runs entirely in the browser, downloads once (~880 MB) and is cached; needs a WebGPU browser, degrades to a clear notice otherwise
- Markdown preview: safe subset, raw HTML always escaped, unsafe link schemes dropped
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
- Chain: link 44 steps (encode/decode, JSON/YAML/CSV, hash, JWT, text, numbers) so each output feeds the next; shareable by URL (`#chain=...`, deflate + base64url, input only if you tick the box) or a saved file; runs fully in the browser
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

## Development
Pure functions live in `devtools.js` and are covered by unit tests:

    node test/devtools.test.js

Optional workbench browser test (Node 22.13+, installed Chrome or Chromium): `npm install --no-save --package-lock=false playwright-core`; then `CHROMIUM_PATH=/path/to/chrome node test/browser-workbench.test.cjs`.

Author: @ahmedeidmansy. MIT licence.

## Third-party code

- sql.js 1.17.0 (MIT), in `vendor/sqljs/`, used by the SQLite workbench. Licence file included. It bundles SQLite, which is public domain.
- Mermaid 12.4.1 (MIT), in `vendor/mermaid/`, used by the Mermaid editor. Licence and its third-party notices are included. Copyright Knut Sveidqvist and contributors.
- Capstone 5.0.5 (BSD-3-Clause, Copyright (c) 2013, COSEINC; parts LLVM/NCSA), compiled to WebAssembly from the official source, in `vendor/capstone/`, used by the disassembler. Licences, notices and the wrapper source are included.

- QuickJS via quickjs-emscripten 0.32.0 (MIT) in `vendor/quickjs/`, used by the JavaScript scratchpad. The pinned bundle build steps and both licences are included.
