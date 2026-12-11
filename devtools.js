/* Developer tools: small utilities programmers reach for daily. Everything runs client-side;
   nothing is sent anywhere. Pure functions are unit-tested in test/devtools.test.js.
   Dual-mode: window.OrthoDev in the browser, module.exports in node. */
(function (root, factory) {
  var D = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  root.OrthoDev = D;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var _btoa = typeof btoa !== 'undefined' ? btoa : function (s) { return Buffer.from(s, 'binary').toString('base64'); };
  var _atob = typeof atob !== 'undefined' ? atob : function (s) { return Buffer.from(s, 'base64').toString('binary'); };

  function fmtJSON(text) {
    try { return { ok: true, out: JSON.stringify(JSON.parse(text), null, 2) }; }
    catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }
  function minJSON(text) {
    try { return { ok: true, out: JSON.stringify(JSON.parse(text)) }; }
    catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }
  function b64encode(s) {
    var bytes = new TextEncoder().encode(s), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return _btoa(bin);
  }
  function b64decode(s) {
    var clean = String(s).replace(/\s+/g, '');
    if (clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) return { ok: false, err: 'invalid base64 characters or length' };
    try {
      var bin = _atob(clean);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { ok: true, out: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
    } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }
  function urlEncode(s) { return encodeURIComponent(s); }
  function urlDecode(s) {
    try { return { ok: true, out: decodeURIComponent(s) }; }
    catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }
  function uuid4(rand) {
    var rnd = new Uint8Array(16);
    if (rand) { for (var i = 0; i < 16; i++) rnd[i] = rand[i]; }
    else if (typeof crypto !== 'undefined' && crypto.getRandomValues) { crypto.getRandomValues(rnd); }
    else { for (var j = 0; j < 16; j++) rnd[j] = Math.floor(Math.random() * 256); }
    rnd[6] = (rnd[6] & 0x0f) | 0x40; rnd[8] = (rnd[8] & 0x3f) | 0x80;
    var h = []; for (var k = 0; k < 16; k++) h[k] = ('0' + rnd[k].toString(16)).slice(-2);
    return h[0]+h[1]+h[2]+h[3]+'-'+h[4]+h[5]+'-'+h[6]+h[7]+'-'+h[8]+h[9]+'-'+h[10]+h[11]+h[12]+h[13]+h[14]+h[15];
  }
  function tsToDate(ts) {
    var n = Number(ts);
    if (!isFinite(n)) return { ok: false, err: 'not a number' };
    var isMs = Math.abs(n) >= 1e12;
    var d = new Date(isMs ? n : n * 1000);
    if (isNaN(d.getTime())) return { ok: false, err: 'out of range' };
    return { ok: true, iso: d.toISOString(), local: d.toString(), isMs: isMs };
  }
  function dateToTs(s) {
    var d = new Date(String(s));
    if (isNaN(d.getTime())) return { ok: false, err: 'unrecognised date' };
    return { ok: true, s: Math.floor(d.getTime() / 1000), ms: d.getTime() };
  }

  function regexTest(pattern, flags, text) {
    var fl = String(flags || '');
    if (fl.indexOf('g') < 0) fl += 'g';
    var re;
    try { re = new RegExp(pattern, fl); } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    var matches = [], m, guard = 0;
    while ((m = re.exec(text)) !== null && matches.length < 100) {
      matches.push({ m: m[0], i: m.index, groups: m.slice(1) });
      if (m[0] === '') re.lastIndex++;
      if (++guard > 10000) break;
    }
    var more = re.exec(text) !== null;
    return { ok: true, count: matches.length, more: more, matches: matches };
  }

  function parseColor(s) {
    s = String(s).trim();
    var m, r, g, b;
    if ((m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i))) {
      var h = m[1];
      if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
      r = parseInt(h.slice(0,2),16); g = parseInt(h.slice(2,4),16); b = parseInt(h.slice(4,6),16);
    } else if ((m = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/))) {
      r = +m[1]; g = +m[2]; b = +m[3];
      if (r > 255 || g > 255 || b > 255) return { ok: false, err: 'rgb channel over 255' };
    } else if ((m = s.match(/^hsla?\(\s*(\d{1,3})\s*,\s*(\d{1,3})%?\s*,\s*(\d{1,3})%?/))) {
      var hh = +m[1], ss = +m[2], ll = +m[3];
      if (hh > 360 || ss > 100 || ll > 100) return { ok: false, err: 'hsl out of range' };
      var c = hslToRgb(hh, ss, ll); r = c[0]; g = c[1]; b = c[2];
    } else {
      return { ok: false, err: 'unrecognised format' };
    }
    var hsl = rgbToHsl(r, g, b);
    return { ok: true, hex: rgbToHex(r, g, b), rgb: r + ', ' + g + ', ' + b,
             hsl: hsl[0] + ', ' + hsl[1] + '%, ' + hsl[2] + '%' };
  }
  function rgbToHex(r, g, b) {
    function p(v) { return ('0' + Math.round(v).toString(16)).slice(-2); }
    return '#' + p(r) + p(g) + p(b);
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    var h = 0, s = 0, l = (mx + mn) / 2;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (mx === r) h = 60 * (((g - b) / d) % 6);
      else if (mx === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
      if (h < 0) h += 360;
    }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }
  function hslToRgb(h, s, l) {
    s /= 100; l /= 100;
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), mm = l - c / 2;
    var rgb = h < 60 ? [c,x,0] : h < 120 ? [x,c,0] : h < 180 ? [0,c,x] : h < 240 ? [0,x,c] : h < 300 ? [x,0,c] : [c,0,x];
    return [Math.round((rgb[0]+mm)*255), Math.round((rgb[1]+mm)*255), Math.round((rgb[2]+mm)*255)];
  }

  function lineDiff(a, b) {
    var A = String(a).split('\n'), B = String(b).split('\n');
    if (A.length > 500 || B.length > 500) return { ok: false, err: 'too many lines (max 500 each)' };
    var n = A.length, m2 = B.length, dp = [];
    for (var i = 0; i <= n; i++) { dp[i] = new Array(m2 + 1).fill(0); }
    for (i = n - 1; i >= 0; i--) for (var j = m2 - 1; j >= 0; j--)
      dp[i][j] = A[i] === B[j] ? dp[i+1][j+1] + 1 : Math.max(dp[i+1][j], dp[i][j+1]);
    var ops = []; i = 0; j = 0;
    while (i < n && j < m2) {
      if (A[i] === B[j]) { ops.push({ t: 'same', line: A[i] }); i++; j++; }
      else if (dp[i+1][j] >= dp[i][j+1]) { ops.push({ t: 'del', line: A[i] }); i++; }
      else { ops.push({ t: 'add', line: B[j] }); j++; }
    }
    while (i < n) { ops.push({ t: 'del', line: A[i] }); i++; }
    while (j < m2) { ops.push({ t: 'add', line: B[j] }); j++; }
    var adds = 0, dels = 0;
    ops.forEach(function (o) { if (o.t === 'add') adds++; if (o.t === 'del') dels++; });
    return { ok: true, ops: ops, adds: adds, dels: dels };
  }

  function b64urlToText(s) {
    var clean = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (clean.length % 4) clean += '=';
    return b64decode(clean);
  }
  function jwtDecode(token) {
    var parts = String(token).trim().split('.');
    if (parts.length !== 3) return { ok: false, err: 'a JWT has exactly three dot-separated parts' };
    var h = b64urlToText(parts[0]); if (!h.ok) return { ok: false, err: 'header: ' + h.err };
    var p = b64urlToText(parts[1]); if (!p.ok) return { ok: false, err: 'payload: ' + p.err };
    var hj, pj;
    try { hj = JSON.parse(h.out); } catch (e) { return { ok: false, err: 'header is not JSON' }; }
    try { pj = JSON.parse(p.out); } catch (e) { return { ok: false, err: 'payload is not JSON' }; }
    var now = Math.floor(Date.now() / 1000), times = [];
    ['iat', 'exp', 'nbf'].forEach(function (k) {
      if (typeof pj[k] === 'number') times.push({ k: k, v: pj[k], iso: new Date(pj[k] * 1000).toISOString(),
        state: k === 'exp' ? (pj[k] < now ? 'expired' : 'valid') : k === 'nbf' ? (pj[k] > now ? 'not yet valid' : 'valid') : '' });
    });
    return { ok: true, header: hj, payload: pj, times: times, signed: parts[2].length > 0 };
  }

  function hashText(algo, text) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    return subtle.digest(algo, new TextEncoder().encode(String(text))).then(function (buf) {
      var b = new Uint8Array(buf), out = '';
      for (var i = 0; i < b.length; i++) out += ('0' + b[i].toString(16)).slice(-2);
      return { ok: true, algo: algo, hex: out };
    }, function (e) { return { ok: false, err: String((e && e.message) || e) }; });
  }

  function convertBase(input) {
    var s = String(input).trim().toLowerCase();
    var v, neg = false;
    if (s[0] === '-') { neg = true; s = s.slice(1); }
    try {
      if (/^0x[0-9a-f]+$/.test(s)) v = BigInt('0x' + s.slice(2));
      else if (/^0b[01]+$/.test(s)) v = BigInt('0b' + s.slice(2));
      else if (/^0o[0-7]+$/.test(s)) v = BigInt('0o' + s.slice(2));
      else if (/^[0-9]+$/.test(s)) v = BigInt(s);
      else if (/^[0-9a-f]+$/.test(s) && /[a-f]/.test(s)) v = BigInt('0x' + s);
      else return { ok: false, err: 'unrecognised number (use decimal, 0x.. hex, 0b.. binary, 0o.. octal)' };
    } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    if (neg) v = -v;
    var h = v.toString(16), b2 = v.toString(2), o = v.toString(8);
    if (v < 0) { h = '-0x' + (-v).toString(16); b2 = '-0b' + (-v).toString(2); o = '-0o' + (-v).toString(8); }
    else { h = '0x' + h; b2 = '0b' + b2; o = '0o' + o; }
    return { ok: true, dec: v.toString(10), hex: h, bin: b2, oct: o };
  }

  function splitWords(s) {
    var words = String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s_\-\.\/,;]+/).filter(Boolean);
    return words;
  }
  function caseConvert(s) {
    var w = splitWords(s);
    if (!w.length) return { ok: false, err: 'no words found' };
    var low = w.map(function (x) { return x.toLowerCase(); });
    var cap = low.map(function (x) { return x[0].toUpperCase() + x.slice(1); });
    return { ok: true,
      camel: low[0] + cap.slice(1).join(''),
      pascal: cap.join(''),
      snake: low.join('_'),
      kebab: low.join('-'),
      upperSnake: low.join('_').toUpperCase(),
      title: cap.join(' '),
      lower: low.join(' ') };
  }

  /* Cron: 5-field expressions (min hour day-of-month month day-of-week), standard dom/dow OR rule. */
  var CRON_MONTHS = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
  var CRON_DOW = { sun:0, mon:1, tue:2, wed:3, thu:4, fri:5, sat:6 };
  function cronField(str, lo, hi, names) {
    var set = new Array(hi - lo + 1).fill(false);
    var parts = String(str).toLowerCase().split(',');
    for (var p = 0; p < parts.length; p++) {
      var mm = parts[p].match(/^([^\-\/]+)(?:-([^\/]+))?(?:\/(\d+))?$/);
      if (!mm) return { ok: false, err: 'bad field part: ' + parts[p] };
      function val(x) {
        if (names && names[x] != null) return names[x];
        if (!/^\d+$/.test(x)) return null;
        return parseInt(x, 10);
      }
      var a, b, step = mm[3] != null ? parseInt(mm[3], 10) : 1;
      if (mm[1] === '*') { a = lo; b = hi; }
      else {
        a = val(mm[1]);
        if (a == null) return { ok: false, err: 'bad value: ' + mm[1] };
        b = mm[2] != null ? val(mm[2]) : (mm[3] != null ? hi : a);
        if (b == null) return { ok: false, err: 'bad value: ' + mm[2] };
      }
      if (step < 1) return { ok: false, err: 'step must be at least 1' };
      if (a < lo || a > hi || b < lo || b > hi || a > b) return { ok: false, err: 'value out of range: ' + parts[p] };
      for (var i = a; i <= b; i += step) set[i - lo] = true;
    }
    return { ok: true, set: set };
  }
  function cronMatcher(expr, utc) {
    var f = String(expr).trim().split(/\s+/);
    if (f.length !== 5) return { ok: false, err: 'expected 5 fields (minute hour day-of-month month day-of-week)' };
    var mn = cronField(f[0], 0, 59), hr = cronField(f[1], 0, 23),
        dom = cronField(f[2], 1, 31), mo = cronField(f[3], 1, 12, CRON_MONTHS),
        dow = cronField(f[4], 0, 7, CRON_DOW);
    for (var k in { mn:1, hr:1, dom:1, mo:1, dow:1 }) {
      var r = { mn:mn, hr:hr, dom:dom, mo:mo, dow:dow }[k];
      if (!r.ok) return { ok: false, err: k + ': ' + r.err };
    }
    dow.set[0] = dow.set[0] || dow.set[7]; dow.set[7] = false; // 0 and 7 are both Sunday
    var domStar = f[2] === '*', dowStar = f[4] === '*';
    function dayOk(d) {
      var dOk = dom.set[(utc ? d.getUTCDate() : d.getDate()) - 1], wOk = dow.set[utc ? d.getUTCDay() : d.getDay()];
      if (!domStar && !dowStar) return dOk || wOk; // standard cron: restricted dom+dow means OR
      return dOk && wOk;
    }
    return { ok:true, test:function(d) { return mn.set[utc ? d.getUTCMinutes() : d.getMinutes()] && hr.set[utc ? d.getUTCHours() : d.getHours()] && mo.set[utc ? d.getUTCMonth() : d.getMonth()] && dayOk(d); } };
  }
  function cronNext(expr, from, count) {
    var matcher = cronMatcher(expr, false); if(!matcher.ok)return matcher;
    // Walk elapsed minutes, not wall-clock setters, so both occurrences of a fall-back hour count.
    var start = Math.floor(from.getTime() / 60000) * 60000 + 60000;
    var runs = [], limit = new Date(from.getTime()); limit.setFullYear(limit.getFullYear() + 4);
    var d = new Date(start), last = limit.getTime();
    for (var tick = start; runs.length < count && tick < last; tick += 60000) {
      d.setTime(tick);
      if (matcher.test(d)) runs.push(new Date(tick));
    }
    if (!runs.length) return { ok: false, err: 'no run found in the next 4 years (check day-of-month and month fields)' };
    return { ok: true, runs: runs };
  }

  /* CSV: RFC 4180 with delimiter auto-detection (comma, semicolon, tab). */
  function parseCSV(text) {
    var s = String(text), firstLine = s.split('\n')[0] || '';
    var counts = [',', ';', '\t'].map(function (d) { return firstLine.split(d).length; });
    var delim = [',', ';', '\t'][counts.indexOf(Math.max.apply(null, counts))];
    var rows = [], row = [], cur = '', inQ = false, i = 0, c;
    while (i < s.length) {
      c = s[i];
      if (inQ) {
        if (c === '"') { if (s[i+1] === '"') { cur += '"'; i += 2; continue; } inQ = false; i++; continue; }
        cur += c; i++; continue;
      }
      if (c === '"') { inQ = true; i++; continue; }
      if (c === delim) { row.push(cur); cur = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; i++; continue; }
      cur += c; i++;
    }
    if (inQ) return { ok: false, err: 'unterminated quoted field' };
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    while (rows.length && rows[rows.length-1].length === 1 && rows[rows.length-1][0] === '') rows.pop();
    if (!rows.length) return { ok: false, err: 'empty input' };
    var w = rows[0].length;
    for (i = 0; i < rows.length; i++) if (rows[i].length !== w) return { ok: false, err: 'row ' + (i+1) + ' has ' + rows[i].length + ' fields, expected ' + w };
    return { ok: true, rows: rows, delim: delim };
  }
  function csvToJSON(text) {
    var r = parseCSV(text);
    if (!r.ok) return r;
    var head = r.rows[0], out = [];
    for (var i = 1; i < r.rows.length; i++) {
      var o = {};
      for (var j = 0; j < head.length; j++) o[head[j]] = r.rows[i][j];
      out.push(o);
    }
    return { ok: true, json: out, out: JSON.stringify(out, null, 2) };
  }
  function csvEscape(v) {
    v = String(v == null ? '' : v);
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function jsonToCSV(text) {
    var arr;
    try { arr = JSON.parse(text); } catch (e) { return { ok: false, err: 'invalid JSON: ' + String((e && e.message) || e) }; }
    if (!Array.isArray(arr)) return { ok: false, err: 'expected a JSON array of objects' };
    var head = [];
    arr.forEach(function (o) {
      if (typeof o !== 'object' || o === null || Array.isArray(o)) return;
      Object.keys(o).forEach(function (k) { if (head.indexOf(k) < 0) head.push(k); });
    });
    if (!head.length) return { ok: false, err: 'no object keys found' };
    var lines = [head.map(csvEscape).join(',')];
    arr.forEach(function (o) {
      lines.push(head.map(function (k) {
        var v = (o && typeof o === 'object') ? o[k] : '';
        return csvEscape(typeof v === 'object' && v !== null ? JSON.stringify(v) : v);
      }).join(','));
    });
    return { ok: true, out: lines.join('\n') };
  }

  /* HTML entities */
  var HTML_ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  var HTML_REV = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", '#39':"'", nbsp:'\u00a0', copy:'\u00a9', reg:'\u00ae', deg:'\u00b0', plusmn:'\u00b1', times:'\u00d7', divide:'\u00f7', laquo:'\u00ab', raquo:'\u00bb', hellip:'\u2026', mdash:'\u2014', ndash:'\u2013', lsquo:'\u2018', rsquo:'\u2019', ldquo:'\u201c', rdquo:'\u201d' };
  function htmlEncode(s) { return String(s).replace(/[&<>"']/g, function (c) { return HTML_ENT[c]; }); }
  function htmlEncodeAll(s) {
    return htmlEncode(s).replace(/[^\u0000-\u007f]/g, function (c) {
      return '&#' + c.codePointAt(0) + ';';
    });
  }
  function htmlDecode(s) {
    return String(s).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, function (m, body) {
      if (body[0] === '#') {
        var n = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        if (isNaN(n) || n > 0x10ffff) return m;
        try { return String.fromCodePoint(n); } catch (e) { return m; }
      }
      var low = body.toLowerCase();
      return HTML_REV[low] != null ? HTML_REV[low] : m;
    });
  }

  /* Random generator: unbiased crypto random ints. */
  function randInt(n) {
    if (n <= 0) return 0;
    var max = Math.floor(4294967296 / n) * n, buf = new Uint32Array(1), x;
    do {
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(buf);
      else buf[0] = Math.floor(Math.random() * 4294967296);
      x = buf[0];
    } while (x >= max);
    return x % n;
  }
  var PW_SETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.<>?/' };
  function genPassword(len, sets) {
    len = Math.floor(len);
    if (!(len >= 4 && len <= 256)) return { ok: false, err: 'length must be 4 to 256' };
    var pool = '', must = [];
    ['lower', 'upper', 'digits', 'symbols'].forEach(function (k) {
      if (sets[k]) { pool += PW_SETS[k]; must.push(PW_SETS[k]); }
    });
    if (!pool) return { ok: false, err: 'pick at least one character set' };
    if (len < must.length) return { ok: false, err: 'length is shorter than the number of sets' };
    var chars = must.map(function (s) { return s[randInt(s.length)]; });
    while (chars.length < len) chars.push(pool[randInt(pool.length)]);
    for (var i = chars.length - 1; i > 0; i--) {
      var j = randInt(i + 1), tmp = chars[i]; chars[i] = chars[j]; chars[j] = tmp;
    }
    return { ok: true, out: chars.join('') };
  }

  /* Lorem ipsum */
  var LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
  function loremGen(paragraphs, rand) {
    paragraphs = Math.floor(paragraphs);
    if (!(paragraphs >= 1 && paragraphs <= 20)) return { ok: false, err: '1 to 20 paragraphs' };
    rand = rand || Math.random;
    function pick(a) { return a[Math.floor(rand() * a.length) % a.length]; }
    var out = [];
    for (var p = 0; p < paragraphs; p++) {
      var sents = [];
      var ns = 3 + Math.floor(rand() * 4);
      for (var si = 0; si < ns; si++) {
        var nw = 6 + Math.floor(rand() * 7), words = [];
        for (var wi = 0; wi < nw; wi++) words.push(pick(LOREM));
        words[0] = words[0][0].toUpperCase() + words[0].slice(1);
        sents.push(words.join(' ') + '.');
      }
      out.push(sents.join(' '));
    }
    return { ok: true, out: out.join('\n\n') };
  }

  /* Text statistics */
  function textStats(s) {
    s = String(s);
    var words = s.trim() ? s.trim().split(/\s+/).length : 0;
    var sentences = s.trim() ? s.split(/[.!?\u2026\u061f]+/).filter(function (x) { return x.trim(); }).length : 0;
    return { ok: true, chars: s.length, charsNoSpaces: s.replace(/\s/g, '').length,
      words: words, lines: s === '' ? 0 : s.split('\n').length,
      sentences: sentences, bytes: new TextEncoder().encode(s).length };
  }

  /* JSON string escape/unescape */
  function jsonEscape(s) { return { ok: true, out: JSON.stringify(String(s)).slice(1, -1) }; }
  function jsonUnescape(s) {
    try { return { ok: true, out: JSON.parse('"' + String(s) + '"') }; }
    catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }

  /* Slug: Latin diacritics stripped, Arabic letters kept. */
  function slugify(s) {
    var stripped = String(s).split('').map(function (c) {
      // NFD-strip Latin diacritics only; Arabic letters (incl. hamza forms) must not decompose.
      return /[\u0621-\u064a]/.test(c) ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }).join('');
    var out = stripped.toLowerCase()
      .replace(/[^a-z0-9\u0621-\u064a]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');
    if (!out) return { ok: false, err: 'nothing usable in the input' };
    return { ok: true, out: out };
  }

  /* Search normalisation: forgiving for Arabic (alef/ya/ta marbuta variants, diacritics,
     tatweel) and case-insensitive for Latin. Unit-tested. */
  function normalizeSearch(s) {
    return String(s).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\s+/g, ' ').trim();
  }
  function toolMatches(query, index) {
    var q = normalizeSearch(query);
    if (!q) return true;
    return normalizeSearch(index).indexOf(q) >= 0;
  }
  function hasWebGPU() { return typeof navigator !== 'undefined' && !!navigator.gpu; }
  function buildRegexExplainPrompt(pattern, flags, lang) {
    var f = String(flags || '').trim();
    var sysEn = 'You explain JavaScript regular expressions to programmers. Be concise and accurate. '
      + 'First a one-sentence summary, then a short bullet list explaining each token or group, '
      + 'then one example input that matches and one that does not. Plain text only, no markdown headers.';
    var sysAr = 'أنت تشرح التعابير النمطية للمبرمجين. كن مختصرًا ودقيقًا: جملة تلخص النمط، ثم نقاط تشرح كل رمز أو مجموعة، ثم مثال يطابق ومثال لا يطابق. نص عادٍ فقط بلا تنسيق.';
    var user = (lang === 'ar' ? 'اشرح هذا التعبير النمطي بالعربية: ' : 'Explain this regular expression: ')
      + pattern + (f ? (lang === 'ar' ? ' مع الأعلام: ' : ' with flags: ') + f : '');
    return { system: lang === 'ar' ? sysAr : sysEn, user: user };
  }


  /* --- Markdown preview (safe subset): raw HTML is escaped BEFORE any markdown transform, so no markup injection. --- */
  function mdRender(src) {
    var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var inline = function (s) {
      s = esc(s);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, txt, u) {
        if (!/^(https?:\/\/|mailto:|#|\/)/i.test(u)) return txt; // block javascript: and other schemes
        return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + txt + '</a>';
      });
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
      return s;
    };
    var lines = String(src).replace(/\r\n?/g, '\n').split('\n');
    var out = [], para = [], i = 0;
    var flush = function () { if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; } };
    while (i < lines.length) {
      var ln = lines[i];
      if (/^```/.test(ln)) {
        flush();
        var buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      if (/^\s*$/.test(ln)) { flush(); i++; continue; }
      var h = /^(#{1,6})\s+(.*)$/.exec(ln);
      if (h) { flush(); out.push('<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'); i++; continue; }
      if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(ln)) { flush(); out.push('<hr>'); i++; continue; }
      if (/^>\s?/.test(ln)) {
        flush();
        var q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
        out.push('<blockquote>' + q.map(inline).join('<br>') + '</blockquote>');
        continue;
      }
      if (/^\s*[-*+]\s+/.test(ln)) {
        flush();
        var items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*+]\s+/, '')); i++; }
        out.push('<ul>' + items.map(function (it) { return '<li>' + inline(it) + '</li>'; }).join('') + '</ul>');
        continue;
      }
      if (/^\s*\d+[.)]\s+/.test(ln)) {
        flush();
        var oi = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { oi.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; }
        out.push('<ol>' + oi.map(function (it) { return '<li>' + inline(it) + '</li>'; }).join('') + '</ol>');
        continue;
      }
      para.push(ln); i++;
    }
    flush();
    return out.join('\n');
  }

  /* --- YAML subset: indentation maps/lists, scalars, quoted strings, comments, single-line flow [..] and {..}, block scalars | and >. No anchors or multi-document. --- */
  function yamlToJSON(text) {
    try {
      var rows = [];
      var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
      for (var i = 0; i < lines.length; i++) {
        var raw = lines[i];
        if (/^\s*(#|$)/.test(raw)) continue;
        if (/^\t/.test(raw)) return { ok: false, err: 'tabs are not valid YAML indentation (line ' + (i + 1) + ')' };
        var indent = (raw.match(/^ */) || [''])[0].length;
        rows.push({ indent: indent, text: raw.slice(indent), line: i + 1, idx: i });
      }
      if (!rows.length) return { ok: false, err: 'empty document' };
      var pos = 0;
      var isItem = function (tx) { return tx === '-' || /^- /.test(tx); };
      var splitKV = function (tx) {
        var m = /^((?:"[^"]*"|'[^']*'|[^:'"][^:]*?)):(?:\s+(.*))?$/.exec(tx);
        if (!m) return null;
        var key = m[1].trim();
        if (key[0] === '"' && key[key.length - 1] === '"') { try { key = JSON.parse(key); } catch (e) { key = key.slice(1, -1); } }
        else if (key[0] === "'" && key[key.length - 1] === "'") key = key.slice(1, -1).replace(/''/g, "'");
        return { key: key, value: m[2] };
      };
      var flowParse = function (s) {
        var p = 0;
        var ws = function () { while (p < s.length && /\s/.test(s[p])) p++; };
        var val = function () {
          ws();
          if (s[p] === '[') {
            p++; var arr = []; ws();
            if (s[p] === ']') { p++; return arr; }
            for (;;) { arr.push(val()); ws(); if (s[p] === ',') { p++; ws(); if (s[p] === ']') { p++; return arr; } continue; } if (s[p] === ']') { p++; return arr; } throw new Error('bad flow list'); }
          }
          if (s[p] === '{') {
            p++; var o = {}; ws();
            if (s[p] === '}') { p++; return o; }
            for (;;) {
              ws(); var k = plain(true); ws();
              if (s[p] === ':') { p++; o[k] = val(); } else o[k] = null;
              ws(); if (s[p] === ',') { p++; ws(); if (s[p] === '}') { p++; return o; } continue; } if (s[p] === '}') { p++; return o; } throw new Error('bad flow map');
            }
          }
          return plain(false, true);
        };
        var plain = function (isKey, asValue) {
          ws();
          if (s[p] === '"' || s[p] === "'") {
            var q = s[p], j = p + 1, str = '';
            while (j < s.length && !(s[j] === q && (q === '"' ? s[j - 1] !== '\\' : s[j + 1] !== "'"))) { if (q === "'" && s[j] === "'" && s[j + 1] === "'") { str += "'"; j += 2; continue; } str += s[j++]; }
            if (j >= s.length) throw new Error('unterminated string in flow');
            var raw = s.slice(p, j + 1); p = j + 1;
            if (q === '"') { try { return JSON.parse(raw); } catch (e) { return raw.slice(1, -1); } }
            return str;
          }
          var st = p; while (p < s.length && ',]}'.indexOf(s[p]) < 0 && !(s[p] === ':' && (isKey || asValue === false) && (p + 1 >= s.length || /[\s,\]}]/.test(s[p + 1])))) p++;
          var tok = s.slice(st, p).trim();
          return isKey ? tok : scalar(tok);
        };
        var v = val(); ws(); if (p < s.length) throw new Error('unexpected text after flow value'); return v;
      };
      var scalar = function (s) {
        s = String(s).trim();
        if (s === '') return '';
        if (s[0] === '[' || s[0] === '{') { var fc = s.replace(/\s+#.*$/, ''); try { return flowParse(fc); } catch (e) { throw new Error('invalid flow collection: ' + e.message); } }
        if (s[0] === '"' && s[s.length - 1] === '"' && s.length > 1) {
          try { return JSON.parse(s); } catch (e) { return s.slice(1, -1); }
        }
        if (s[0] === "'" && s[s.length - 1] === "'" && s.length > 1) return s.slice(1, -1).replace(/''/g, "'");
        var cut = s.indexOf(' #');
        if (cut >= 0) s = s.slice(0, cut).trim();
        if (/^(null|~)$/i.test(s)) return null;
        if (/^true$/i.test(s)) return true;
        if (/^false$/i.test(s)) return false;
        if (/^-?\d+$/.test(s)) { var n = Number(s); if (Number.isSafeInteger(n)) return n; return s; }
        if (/^-?(\d+\.\d*|\.\d+|\d+)[eE][+-]?\d+$|^-?(\d+\.\d*|\.\d+)$/.test(s)) { var f = Number(s); if (isFinite(f)) return f; }
        return s;
      };
      var isBlockHdr = function (v) { return typeof v === 'string' && /^[|>][+-]?\d*$/.test(v.trim()); };
      var blockScalar = function (hdr, parentIndent, idx) {
        hdr = hdr.trim();
        var fold = hdr[0] === '>', chomp = /-/.test(hdr) ? 'strip' : /\+/.test(hdr) ? 'keep' : 'clip';
        var i2 = idx + 1, body = [];
        while (i2 < lines.length && (lines[i2].trim() === '' || (lines[i2].match(/^ */) || [''])[0].length > parentIndent)) { body.push(lines[i2]); i2++; }
        var mi = Infinity; body.forEach(function (l) { if (l.trim() !== '') mi = Math.min(mi, (l.match(/^ */) || [''])[0].length); });
        if (mi === Infinity) mi = parentIndent + 1;
        var trailing = 0; while (body.length && body[body.length - 1].trim() === '') { body.pop(); trailing++; }
        var ls = body.map(function (l) { return l.slice(Math.min(mi, (l.match(/^ */) || [''])[0].length)); });
        var txt;
        if (fold) {
          txt = ''; ls.forEach(function (l, k) { if (k === 0) txt = l; else if (l === '' ) txt += '\n'; else if (ls[k - 1] === '' || /^\s/.test(l) || /^\s/.test(ls[k - 1])) txt += (ls[k - 1] === '' ? '' : '\n') + l; else txt += ' ' + l; });
        } else txt = ls.join('\n');
        if (chomp === 'clip') txt += ls.length ? '\n' : '';
        else if (chomp === 'keep') txt += ls.length ? '\n'.repeat(1 + trailing) : '';
        while (pos < rows.length && rows[pos].idx < i2) pos++;
        return txt;
      };
      var parseBlock, parseMap;
      parseBlock = function () {
        var indent = rows[pos].indent;
        if (isItem(rows[pos].text)) {
          var arr = [];
          while (pos < rows.length && rows[pos].indent === indent && isItem(rows[pos].text)) {
            var rest = rows[pos].text === '-' ? '' : rows[pos].text.slice(2);
            if (rest === '') {
              pos++;
              if (pos < rows.length && rows[pos].indent > indent) arr.push(parseBlock());
              else arr.push(null);
            } else if (splitKV(rest)) {
              rows[pos] = { indent: indent + 2, text: rest, line: rows[pos].line };
              arr.push(parseMap(indent + 2));
            } else if (isBlockHdr(rest)) { var bidx = rows[pos].idx; pos++; arr.push(blockScalar(rest, indent, bidx)); }
            else { arr.push(scalar(rest)); pos++; }
          }
          return arr;
        }
        return parseMap(indent);
      };
      parseMap = function (indent) {
        var obj = {};
        while (pos < rows.length && rows[pos].indent === indent && !isItem(rows[pos].text)) {
          var kv = splitKV(rows[pos].text);
          if (!kv) throw new Error('line ' + rows[pos].line + ': expected "key: value"');
          var kidx = rows[pos].idx;
          pos++;
          if (kv.value !== undefined && isBlockHdr(kv.value)) obj[kv.key] = blockScalar(kv.value, indent, kidx);
          else if (kv.value !== undefined && kv.value !== '') obj[kv.key] = scalar(kv.value);
          else if (pos < rows.length && rows[pos].indent > indent) obj[kv.key] = parseBlock();
          else obj[kv.key] = null;
        }
        return obj;
      };
      var out = parseBlock();
      if (pos < rows.length) throw new Error('line ' + rows[pos].line + ': unexpected indentation');
      return { ok: true, json: out };
    } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }

  function jsonToYAML(v) {
    try {
      var scalarOut = function (x) {
        if (x === null || x === undefined) return 'null';
        if (typeof x === 'number') { if (!isFinite(x)) return 'null'; return String(x); }
        if (typeof x === 'boolean') return String(x);
        var s = String(x);
        if (s === '' || s !== s.trim() || /^(null|true|false|~)$/i.test(s) || /^-?[\d.]+([eE][+-]?\d+)?$/.test(s) || /[\s:#\[\]{}&*!|>'"%@`,]/.test(s) || s[0] === '-') return JSON.stringify(s);
        return s;
      };
      var emit = function (val, indent) {
        var pad = new Array(indent + 1).join(' ');
        if (Array.isArray(val)) {
          if (!val.length) return pad + '[]';
          return val.map(function (it) {
            if (it !== null && typeof it === 'object') return pad + '- ' + emit(it, indent + 2).slice(indent + 2);
            return pad + '- ' + scalarOut(it);
          }).join('\n');
        }
        if (val !== null && typeof val === 'object') {
          var ks = Object.keys(val);
          if (!ks.length) return pad + '{}';
          return ks.map(function (k) {
            var key = scalarOut(k), vv = val[k];
            if (vv !== null && typeof vv === 'object' && (Array.isArray(vv) ? vv.length : Object.keys(vv).length)) {
              return pad + key + ':\n' + emit(vv, indent + 2);
            }
            return pad + key + ': ' + (vv !== null && typeof vv === 'object' ? (Array.isArray(vv) ? '[]' : '{}') : scalarOut(vv));
          }).join('\n');
        }
        return pad + scalarOut(val);
      };
      return { ok: true, out: emit(v, 0) + '\n' };
    } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }

  /* --- HMAC via WebCrypto --- */
  function hmacSign(algo, key, text) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    var enc = new TextEncoder();
    return subtle.importKey('raw', enc.encode(String(key)), { name: 'HMAC', hash: algo }, false, ['sign']).then(function (k) {
      return subtle.sign('HMAC', k, enc.encode(String(text)));
    }).then(function (buf) {
      var b = new Uint8Array(buf), out = '';
      for (var i = 0; i < b.length; i++) out += ('0' + b[i].toString(16)).slice(-2);
      return { ok: true, algo: algo, out: out };
    }, function (e) { return { ok: false, err: String((e && e.message) || e) }; });
  }

  /* --- ULID (Crockford base32, 48-bit ms time + 80-bit random) and nanoid (URL-safe) --- */
  var CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function ulid(now) {
    var tt = (now === undefined ? Date.now() : Math.floor(Number(now)));
    if (!isFinite(tt) || tt < 0 || tt > 281474976710655) return { ok: false, err: 'time out of ULID range' };
    var subtle = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
    if (!subtle) return { ok: false, err: 'crypto unavailable' };
    var s = '';
    for (var i = 0; i < 10; i++) { s = CROCK[tt % 32] + s; tt = Math.floor(tt / 32); }
    var bytes = new Uint8Array(10);
    subtle.getRandomValues(bytes);
    for (var j = 0; j < 16; j++) {
      var bit = j * 5, bi = bit >> 3, off = bit & 7;
      var v = (((bytes[bi] << 8) | (bi + 1 < 10 ? bytes[bi + 1] : 0)) >>> (16 - 5 - off)) & 31;
      s += CROCK[v];
    }
    return { ok: true, out: s };
  }

  var NID = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  function nanoid(len) {
    var n = (len === undefined || len === '' ? 21 : Math.floor(Number(len)));
    if (!isFinite(n) || n < 1 || n > 256) return { ok: false, err: 'length must be 1-256' };
    var subtle = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
    if (!subtle) return { ok: false, err: 'crypto unavailable' };
    var bytes = new Uint8Array(n);
    subtle.getRandomValues(bytes);
    var s = '';
    for (var i = 0; i < n; i++) s += NID[bytes[i] & 63];
    return { ok: true, out: s };
  }


  /* --- CIDR / IPv4 subnet calculator --- */
  function cidrInfo(input) {
    var m = /^\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*(?:\/\s*(\d{1,2}))?\s*$/.exec(String(input));
    if (!m) return { ok: false, err: 'expected IPv4 like 192.168.1.10/24' };
    var o = [m[1], m[2], m[3], m[4]].map(Number);
    if (o.some(function (x) { return x > 255; })) return { ok: false, err: 'octet above 255' };
    var p = m[5] === undefined ? 32 : Number(m[5]);
    if (p > 32) return { ok: false, err: 'prefix must be 0-32' };
    var ip = ((o[0] * 16777216) + (o[1] * 65536) + (o[2] * 256) + o[3]);
    var size = Math.pow(2, 32 - p);
    var net = Math.floor(ip / size) * size;
    var bc = net + size - 1;
    var mask = p === 0 ? 0 : (4294967296 - size);
    var dot = function (n) { return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join('.'); };
    var usable = p >= 31 ? size : Math.max(size - 2, 0);
    var first = p >= 31 ? net : net + 1, last = p >= 31 ? bc : bc - 1;
    return { ok: true, network: dot(net), broadcast: dot(bc), mask: dot(mask), wildcard: dot(4294967295 - mask), prefix: p,
      first: usable ? dot(first) : '-', last: usable ? dot(last) : '-', total: size, usable: usable,
      out: ['Network: ' + dot(net) + '/' + p, 'Netmask: ' + dot(mask), 'Wildcard: ' + dot(4294967295 - mask), 'Broadcast: ' + dot(bc),
        'Host range: ' + (usable ? dot(first) + ' - ' + dot(last) : '-'), 'Addresses: ' + size, 'Usable hosts: ' + usable].join('\n') };
  }

  /* --- JSONPath subset: $ . [] ['k'] [n] [-n] [*] .. (recursive) [a:b] --- */
  function jsonPathQuery(doc, path) {
    try {
      var s = String(path).trim();
      if (s[0] !== '$') return { ok: false, err: 'path must start with $' };
      var toks = [], i = 1;
      while (i < s.length) {
        if (s[i] === '.' && s[i + 1] === '.') { toks.push({ t: 'rec' }); i += 2; if (s[i] === '[') continue; }
        else if (s[i] === '.') i++;
        if (s[i] === '[') {
          var j = s.indexOf(']', i);
          if (j < 0) return { ok: false, err: 'missing ]' };
          var inner = s.slice(i + 1, j).trim(); i = j + 1;
          if (inner === '*') toks.push({ t: 'all' });
          else if (/^-?\d+$/.test(inner)) toks.push({ t: 'idx', v: Number(inner) });
          else if (/^(-?\d*):(-?\d*)$/.test(inner)) { var sm = inner.split(':'); toks.push({ t: 'slice', a: sm[0] === '' ? null : Number(sm[0]), b: sm[1] === '' ? null : Number(sm[1]) }); }
          else if (/^(['"]).*\1$/.test(inner)) toks.push({ t: 'key', v: inner.slice(1, -1) });
          else return { ok: false, err: 'unsupported selector [' + inner + ']' };
        } else if (s[i] === '*') { toks.push({ t: 'all' }); i++; }
        else {
          var k = /^[A-Za-z0-9_$\-\u0600-\u06FF]+/.exec(s.slice(i));
          if (!k) return { ok: false, err: 'unexpected character at ' + i };
          toks.push({ t: 'key', v: k[0] }); i += k[0].length;
        }
      }
      var kids = function (n) {
        if (Array.isArray(n)) return n.slice();
        if (n !== null && typeof n === 'object') return Object.keys(n).map(function (x) { return n[x]; });
        return [];
      };
      var descend = function (n, acc) { acc.push(n); kids(n).forEach(function (c) { descend(c, acc); }); return acc; };
      var cur = [doc];
      for (var q = 0; q < toks.length; q++) {
        var tk = toks[q], nx = [];
        cur.forEach(function (n) {
          if (tk.t === 'rec') descend(n, []).forEach(function (x) { nx.push(x); });
          else if (tk.t === 'all') kids(n).forEach(function (x) { nx.push(x); });
          else if (tk.t === 'key') { if (n !== null && typeof n === 'object' && !Array.isArray(n) && Object.prototype.hasOwnProperty.call(n, tk.v)) nx.push(n[tk.v]); }
          else if (tk.t === 'idx') { if (Array.isArray(n)) { var ix = tk.v < 0 ? n.length + tk.v : tk.v; if (ix >= 0 && ix < n.length) nx.push(n[ix]); } }
          else if (tk.t === 'slice') { if (Array.isArray(n)) n.slice(tk.a === null ? 0 : tk.a, tk.b === null ? n.length : tk.b).forEach(function (x) { nx.push(x); }); }
        });
        // after a recursive step, the next selector applies to every descendant (already expanded)
        cur = nx;
      }
      return { ok: true, matches: cur, out: JSON.stringify(cur, null, 2) };
    } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }

  /* --- Date difference (calendar-aware, UTC dates) --- */
  function dateDiff(a, b) {
    var pa = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(a).trim()), pb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(b).trim());
    if (!pa || !pb) return { ok: false, err: 'use YYYY-MM-DD' };
    var mk = function (m) { var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return (d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]) ? d : null; };
    var da = mk(pa), db = mk(pb);
    if (!da || !db) return { ok: false, err: 'not a real calendar date' };
    var sign = 1;
    if (db < da) { var tmp = da; da = db; db = tmp; sign = -1; }
    var tm = (db.getUTCFullYear() - da.getUTCFullYear()) * 12 + db.getUTCMonth() - da.getUTCMonth();
    var addM = function (n) { // da plus n months, day clamped to the month end
      var ty = da.getUTCFullYear() + Math.floor((da.getUTCMonth() + n) / 12), tmn = (da.getUTCMonth() + n) % 12;
      var last = new Date(Date.UTC(ty, tmn + 1, 0)).getUTCDate();
      return new Date(Date.UTC(ty, tmn, Math.min(da.getUTCDate(), last)));
    };
    if (addM(tm) > db) tm--;
    var y = Math.floor(tm / 12), mo = tm % 12, d = Math.round((db - addM(tm)) / 86400000);
    var days = Math.round((db - da) / 86400000);
    var wk = 0, cur = new Date(da.getTime());
    for (var i = 0; i < days; i++) { var g = cur.getUTCDay(); if (g !== 0 && g !== 6) wk++; cur = new Date(cur.getTime() + 86400000); }
    return { ok: true, years: y, months: mo, days: d, totalDays: days, weeks: Math.floor(days / 7), weekdays: wk, negative: sign < 0,
      out: (sign < 0 ? '(second date is earlier)\n' : '') + y + ' years, ' + mo + ' months, ' + d + ' days\nTotal days: ' + days + '\nWeeks: ' + Math.floor(days / 7) + ' (+' + (days % 7) + ' days)\nWeekdays (Mon-Fri): ' + wk };
  }

  /* --- chmod calculator --- */
  function chmodCalc(input) {
    var s = String(input).trim();
    var bits = function (n) { return ((n & 4) ? 'r' : '-') + ((n & 2) ? 'w' : '-') + ((n & 1) ? 'x' : '-'); };
    var oct;
    if (/^[0-7]{3,4}$/.test(s)) oct = s.length === 3 ? '0' + s : s;
    else if (/^[-rwxsStT]{9}$/.test(s)) {
      var sp = 0, d = '';
      for (var g = 0; g < 3; g++) {
        var tri = s.slice(g * 3, g * 3 + 3), v = 0;
        if (tri[0] === 'r') v += 4; else if (tri[0] !== '-') return { ok: false, err: 'bad symbol' };
        if (tri[1] === 'w') v += 2; else if (tri[1] !== '-') return { ok: false, err: 'bad symbol' };
        var c = tri[2];
        if (c === 'x') v += 1; else if (c === 's' || c === 't') { v += 1; sp += g === 0 ? 4 : g === 1 ? 2 : 1; }
        else if (c === 'S' || c === 'T') sp += g === 0 ? 4 : g === 1 ? 2 : 1;
        else if (c !== '-') return { ok: false, err: 'bad symbol' };
        d += v;
      }
      oct = sp + d;
    } else return { ok: false, err: 'give octal (755, 4755) or symbolic (rwxr-xr-x)' };
    var sp2 = Number(oct[0]), u = Number(oct[1]), gr = Number(oct[2]), ot = Number(oct[3]);
    var sym = bits(u).split(''), gs = bits(gr).split(''), os = bits(ot).split('');
    if (sp2 & 4) sym[2] = (u & 1) ? 's' : 'S';
    if (sp2 & 2) gs[2] = (gr & 1) ? 's' : 'S';
    if (sp2 & 1) os[2] = (ot & 1) ? 't' : 'T';
    var symbolic = sym.join('') + gs.join('') + os.join('');
    return { ok: true, octal: oct, symbolic: symbolic, out: 'Octal: ' + oct + '\nSymbolic: ' + symbolic + '\nOwner: ' + bits(u) + '  Group: ' + bits(gr) + '  Others: ' + bits(ot) + (sp2 ? '\nSpecial bits: ' + [(sp2 & 4) ? 'setuid' : '', (sp2 & 2) ? 'setgid' : '', (sp2 & 1) ? 'sticky' : ''].filter(Boolean).join(', ') : '') };
  }

  /* --- ASCII reference (0-127) --- */
  var ASCII_CTRL = ['NUL','SOH','STX','ETX','EOT','ENQ','ACK','BEL','BS','TAB','LF','VT','FF','CR','SO','SI','DLE','DC1','DC2','DC3','DC4','NAK','SYN','ETB','CAN','EM','SUB','ESC','FS','GS','RS','US'];
  function asciiTable(filter) {
    var f = String(filter || '').trim().toLowerCase(), rows = [];
    for (var i = 0; i < 128; i++) {
      var ch = i < 32 ? ASCII_CTRL[i] : i === 32 ? 'SPACE' : i === 127 ? 'DEL' : String.fromCharCode(i);
      var line = ('   ' + i).slice(-3) + '  0x' + ('0' + i.toString(16)).slice(-2).toUpperCase() + '  0b' + ('0000000' + i.toString(2)).slice(-7) + '  ' + ch;
      if (!f || line.toLowerCase().indexOf(f) >= 0) rows.push(line);
    }
    return { ok: rows.length > 0, err: 'no match', out: rows.join('\n') };
  }

  /* Favourites first (in original order), then the rest. Pure, so it is unit-tested. */
  function orderSections(favs, n) {
    var set = {}; (favs || []).forEach(function (i) { set[i] = true; });
    var a = [], b = [];
    for (var i = 0; i < n; i++) (set[i] ? a : b).push(i);
    return a.concat(b);
  }
  function loadFavs() { try { var v = JSON.parse(localStorage.getItem('dtfavs') || '[]'); return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'number'; }) : []; } catch (e) { return []; } }
  function saveFavs(f) { try { localStorage.setItem('dtfavs', JSON.stringify(f)); } catch (e) {} }


  /* --- SQL formatter: keyword case, clause line breaks, subquery indentation. Strings and comments untouched. --- */
  var SQL_KW = {};
  ('SELECT FROM WHERE GROUP BY ORDER HAVING LIMIT OFFSET UNION ALL INTERSECT EXCEPT INSERT INTO VALUES UPDATE SET DELETE JOIN INNER LEFT RIGHT FULL CROSS OUTER NATURAL ON AS AND OR NOT IN IS NULL LIKE BETWEEN EXISTS DISTINCT CASE WHEN THEN ELSE END ASC DESC CREATE TABLE DROP ALTER ADD INDEX PRIMARY KEY FOREIGN REFERENCES DEFAULT WITH RETURNING USING TOP').split(' ').forEach(function (w) { SQL_KW[w] = true; });
  var SQL_MAJOR = { 'SELECT': 1, 'FROM': 1, 'WHERE': 1, 'GROUP BY': 1, 'ORDER BY': 1, 'HAVING': 1, 'LIMIT': 1, 'OFFSET': 1, 'UNION': 1, 'UNION ALL': 1, 'INTERSECT': 1, 'EXCEPT': 1, 'INSERT INTO': 1, 'VALUES': 1, 'UPDATE': 1, 'SET': 1, 'DELETE FROM': 1, 'JOIN': 1, 'INNER JOIN': 1, 'LEFT JOIN': 1, 'RIGHT JOIN': 1, 'FULL JOIN': 1, 'CROSS JOIN': 1, 'NATURAL JOIN': 1, 'LEFT OUTER JOIN': 1, 'RIGHT OUTER JOIN': 1, 'FULL OUTER JOIN': 1, 'RETURNING': 1 };
  function sqlFormat(src) {
    var re = /\s+|--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|\d+(?:\.\d+)?|[A-Za-z_][\w$.]*|<>|<=|>=|!=|\|\||::|[\s\S]/g;
    var raw = String(src).match(re) || [], items = [], i;
    for (i = 0; i < raw.length; i++) {
      var tk = raw[i];
      if (/^\s+$/.test(tk)) continue;
      if (tk === "'" || tk === '"' || tk === '`' || tk === '/') {
        if (tk !== '/') return { ok: false, err: 'unterminated quote' };
      }
      if (tk.slice(0, 2) === '/*' || tk.slice(0, 2) === '--') items.push({ k: 'c', v: tk });
      else if (/^[A-Za-z_]/.test(tk)) items.push({ k: 'w', v: tk, u: tk.toUpperCase() });
      else items.push({ k: 'o', v: tk });
    }
    // merge multi-word keywords
    var m = [];
    for (i = 0; i < items.length; i++) {
      var it = items[i], nx = items[i + 1], n2 = items[i + 2];
      var isW = function (x, v) { return x && x.k === 'w' && x.u === v; };
      if (it.k === 'w') {
        if ((it.u === 'GROUP' || it.u === 'ORDER') && isW(nx, 'BY')) { m.push({ k: 'w', v: it.u + ' BY', u: it.u + ' BY', kw: 1 }); i++; continue; }
        if (it.u === 'INSERT' && isW(nx, 'INTO')) { m.push({ k: 'w', v: 'INSERT INTO', u: 'INSERT INTO', kw: 1 }); i++; continue; }
        if (it.u === 'DELETE' && isW(nx, 'FROM')) { m.push({ k: 'w', v: 'DELETE FROM', u: 'DELETE FROM', kw: 1 }); i++; continue; }
        if (it.u === 'UNION' && isW(nx, 'ALL')) { m.push({ k: 'w', v: 'UNION ALL', u: 'UNION ALL', kw: 1 }); i++; continue; }
        if (/^(INNER|LEFT|RIGHT|FULL|CROSS|NATURAL)$/.test(it.u)) {
          if (isW(nx, 'JOIN')) { m.push({ k: 'w', v: it.u + ' JOIN', u: it.u + ' JOIN', kw: 1 }); i++; continue; }
          if (isW(nx, 'OUTER') && isW(n2, 'JOIN')) { m.push({ k: 'w', v: it.u + ' OUTER JOIN', u: it.u + ' OUTER JOIN', kw: 1 }); i += 2; continue; }
        }
        if (SQL_KW[it.u]) { m.push({ k: 'w', v: it.u, u: it.u, kw: 1 }); continue; }
      }
      m.push(it);
    }
    var out = '', stack = [], ind = 0, forceNl = false, prev = null;
    var pad = function (n) { return new Array(n + 1).join('  '); };
    var nl = function (n) { out = out.replace(/\s+$/, '') + '\n' + pad(n); prev = { nl: true }; };
    for (i = 0; i < m.length; i++) {
      var x = m[i], nxt = m[i + 1];
      if (forceNl) { nl(ind); forceNl = false; }
      if (x.k === 'c') {
        if (prev && !prev.nl) out += ' ';
        out += x.v; prev = x; if (x.v.slice(0, 2) === '--') forceNl = true; continue;
      }
      if (x.k === 'w' && x.kw && SQL_MAJOR[x.u]) {
        if (out) nl(ind);
        out += x.u; prev = x; continue;
      }
      if (x.k === 'w' && x.kw && (x.u === 'AND' || x.u === 'OR')) {
        var top = stack[stack.length - 1];
        if (!stack.length || top.sub) { nl(ind + 1); out += x.u; prev = x; continue; }
      }
      if (x.v === '(') {
        var sub = !!(nxt && nxt.k === 'w' && nxt.u === 'SELECT');
        if (prev && !prev.nl && prev.v !== '(' && !(prev.k === 'w' && !prev.kw) && prev.v !== '.') out += ' ';
        out += '('; stack.push({ sub: sub }); if (sub) ind++; prev = x; continue;
      }
      if (x.v === ')') {
        var pp = stack.pop();
        if (pp && pp.sub) { ind--; nl(ind); }
        out += ')'; prev = x; continue;
      }
      if (x.v === ',') {
        var tp = stack[stack.length - 1];
        if (!stack.length || tp.sub) { out += ','; nl(ind + 1); } else { out += ', '; prev = { nl: true }; }
        continue;
      }
      if (x.v === ';') { out = out.replace(/ +$/, '') + ';'; forceNl = true; ind = 0; stack = []; prev = x; continue; }
      var tight = x.v === '::' || (prev && prev.v === '::');
      var needSpace = prev && !prev.nl && prev.v !== '(' && !tight && !(prev.v && /\.$/.test(prev.v));
      if (needSpace) out += ' ';
      out += x.k === 'w' && x.kw ? x.u : x.v;
      prev = x;
    }
    var res = out.replace(/^\s+/, '').replace(/[ \t]+\n/g, '\n').replace(/ +$/, '');
    return { ok: true, out: res + '\n' };
  }

  /* --- Time zone compare (Intl only, DST-aware) --- */
  function tzOffsetMs(ms, zone) {
    var f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    var p = {}; f.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return asUTC - Math.floor(ms / 1000) * 1000;
  }
  function tzFormat(ms, zone) {
    var off = tzOffsetMs(ms, zone), loc = new Date(ms + off);
    var pd = function (n) { return ('0' + n).slice(-2); };
    var sign = off < 0 ? '-' : '+', a = Math.abs(off) / 60000;
    return loc.getUTCFullYear() + '-' + pd(loc.getUTCMonth() + 1) + '-' + pd(loc.getUTCDate()) + ' ' + pd(loc.getUTCHours()) + ':' + pd(loc.getUTCMinutes()) + ' (UTC' + sign + pd(Math.floor(a / 60)) + ':' + pd(a % 60) + ')';
  }
  function tzConvert(dt, fromZone, toZones) {
    try {
      var m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})$/.exec(String(dt).trim());
      if (!m) return { ok: false, err: 'use YYYY-MM-DD HH:MM' };
      var guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
      var utc = guess - tzOffsetMs(guess, fromZone);
      utc = guess - tzOffsetMs(utc, fromZone);
      var gap = tzFormat(utc, fromZone).slice(0, 16) !== (m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5]);
      var lines = [fromZone + ': ' + tzFormat(utc, fromZone) + (gap ? '  [this time does not exist here (clocks skip forward); shown as the next valid time]' : '')];
      toZones.forEach(function (z) { lines.push(z + ': ' + tzFormat(utc, z)); });
      return { ok: true, utc: new Date(utc).toISOString(), gap: gap, out: lines.join('\n') + '\nUTC: ' + new Date(utc).toISOString().slice(0, 16).replace('T', ' ') };
    } catch (e) { return { ok: false, err: 'unknown time zone or bad input (' + String((e && e.message) || e) + ')' }; }
  }

  /* --- JSON to TypeScript interfaces --- */
  function tsFromJSON(value, rootName) {
    var prim = function (n) { return { k: 'p', n: n }; };
    var infer = function (v) {
      if (v === null) return prim('null');
      if (Array.isArray(v)) { var el = null; v.forEach(function (x) { var t = infer(x); el = el ? merge(el, t) : t; }); return { k: 'a', el: el }; }
      if (typeof v === 'object') { var props = {}; Object.keys(v).forEach(function (k) { props[k] = { t: infer(v[k]), opt: false }; }); return { k: 'o', props: props }; }
      return prim(typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : 'string');
    };
    var toList = function (x) { return x.k === 'u' ? x.list : [x]; };
    var merge = function (a, b) {
      var all = toList(a).concat(toList(b)), prims = {}, o = null, ar = null, order = [];
      all.forEach(function (x) {
        if (x.k === 'p') { if (!prims[x.n]) { prims[x.n] = x; order.push(x); } }
        else if (x.k === 'o') {
          if (!o) { o = { k: 'o', props: {} }; Object.keys(x.props).forEach(function (k) { o.props[k] = { t: x.props[k].t, opt: x.props[k].opt }; }); order.push(o); }
          else {
            Object.keys(x.props).forEach(function (k) {
              if (o.props[k]) { o.props[k] = { t: merge(o.props[k].t, x.props[k].t), opt: o.props[k].opt || x.props[k].opt }; }
              else o.props[k] = { t: x.props[k].t, opt: true };
            });
            Object.keys(o.props).forEach(function (k) { if (!x.props[k]) o.props[k].opt = true; });
          }
        } else if (x.k === 'a') {
          if (!ar) { ar = { k: 'a', el: x.el }; order.push(ar); }
          else ar.el = ar.el && x.el ? merge(ar.el, x.el) : (ar.el || x.el);
        }
      });
      return order.length === 1 ? order[0] : { k: 'u', list: order };
    };
    var names = {}, ifaces = [];
    var pascal = function (s) { var r = String(s).replace(/[^A-Za-z0-9]+(.)?/g, function (_, c) { return c ? c.toUpperCase() : ''; }); r = r.charAt(0).toUpperCase() + r.slice(1); if (!r || /^\d/.test(r)) r = 'Item' + r; return r; };
    var uniq = function (base) { var n = base, c = 2; while (names[n]) n = base + c++; names[n] = true; return n; };
    var key = function (k) { return /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k); };
    var emit = function (t, hint) {
      if (t.k === 'p') return t.n;
      if (t.k === 'a') { if (!t.el) return 'unknown[]'; var e = emit(t.el, hint.replace(/(?<=.{3})s$/, '')); return (t.el.k === 'u' ? '(' + e + ')' : e) + '[]'; }
      if (t.k === 'u') return t.list.map(function (x) { return emit(x, hint); }).join(' | ');
      var nm = uniq(pascal(hint)), slot = { name: nm, body: null }; ifaces.push(slot);
      var lines = Object.keys(t.props).map(function (k) { return '  ' + key(k) + (t.props[k].opt ? '?' : '') + ': ' + emit(t.props[k].t, k) + ';'; });
      slot.body = 'export interface ' + nm + ' {\n' + lines.join('\n') + '\n}';
      return nm;
    };
    var rootT = infer(value), top = emit(rootT, rootName || 'Root');
    var text = ifaces.map(function (s) { return s.body; }).join('\n\n');
    if (rootT.k !== 'o') text = (text ? text + '\n\n' : '') + 'export type ' + uniq(pascal(rootName || 'Root')) + ' = ' + top + ';';
    return { ok: true, out: text + '\n' };
  }

  /* ---- QR code (own implementation, byte mode, ISO/IEC 18004 versions 1-40) ---- */
  var QR_ECC = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]];
  var QR_BLK = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]];
  var QR_FMT = { L: 1, M: 0, Q: 3, H: 2 };
  var QR_LV = { L: 0, M: 1, Q: 2, H: 3 };

  function qrRawModules(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) { var na = Math.floor(v / 7) + 2; r -= (25 * na - 10) * na - 55; if (v >= 7) r -= 36; }
    return r;
  }
  function qrDataCodewords(v, lv) { return Math.floor(qrRawModules(v) / 8) - QR_ECC[lv][v] * QR_BLK[lv][v]; }

  function qrGfMul(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 255; }
  function qrRsDivisor(deg) {
    var res = []; for (var i = 0; i < deg; i++) res.push(0); res[deg - 1] = 1;
    var root = 1;
    for (var k = 0; k < deg; k++) {
      for (var j = 0; j < deg; j++) { res[j] = qrGfMul(res[j], root); if (j + 1 < deg) res[j] ^= res[j + 1]; }
      root = qrGfMul(root, 2);
    }
    return res;
  }
  function qrRsRemainder(data, div) {
    var res = div.map(function () { return 0; });
    data.forEach(function (b) {
      var f = b ^ res.shift(); res.push(0);
      div.forEach(function (c, i) { res[i] ^= qrGfMul(c, f); });
    });
    return res;
  }

  function qrEncode(text, level) {
    level = level || 'M';
    if (!(level in QR_LV)) return { ok: false, err: 'Level must be L, M, Q or H' };
    var lv = QR_LV[level];
    var bytes = Array.prototype.slice.call(new TextEncoder().encode(String(text)));
    if (!bytes.length) return { ok: false, err: 'Nothing to encode' };
    var ver = 0;
    for (var v = 1; v <= 40; v++) {
      var cc = v < 10 ? 8 : 16;
      if (4 + cc + bytes.length * 8 <= qrDataCodewords(v, lv) * 8) { ver = v; break; }
    }
    if (!ver) return { ok: false, err: 'Text too long for a QR code at this level' };
    var bits = [];
    function put(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); put(bytes.length, ver < 10 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    var cap = qrDataCodewords(ver, lv) * 8;
    put(0, Math.min(4, cap - bits.length));
    while (bits.length % 8) bits.push(0);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) { var x = 0; for (var j = 0; j < 8; j++) x = (x << 1) | bits[i + j]; data.push(x); }
    for (var pad = 0xEC; data.length < cap / 8; pad ^= 0xEC ^ 0x11) data.push(pad);

    var nb = QR_BLK[lv][ver], eb = QR_ECC[lv][ver], raw = Math.floor(qrRawModules(ver) / 8);
    var short = nb - raw % nb, sl = Math.floor(raw / nb), div = qrRsDivisor(eb), blocks = [], k = 0;
    for (var b = 0; b < nb; b++) {
      var dl = sl - eb + (b < short ? 0 : 1);
      var d = data.slice(k, k + dl); k += dl;
      var e = qrRsRemainder(d, div);
      if (b < short) d.push(0);
      blocks.push(d.concat(e));
    }
    var all = [];
    for (var c = 0; c < blocks[0].length; c++) blocks.forEach(function (bl, bi) { if (c !== sl - eb || bi >= short) all.push(bl[c]); });

    var size = ver * 4 + 17, m = [], fn = [];
    for (var y = 0; y < size; y++) { m.push([]); fn.push([]); for (var xx = 0; xx < size; xx++) { m[y].push(false); fn[y].push(false); } }
    function setF(x, y, dark) { m[y][x] = dark; fn[y][x] = true; }
    for (var t = 0; t < size; t++) { setF(6, t, t % 2 === 0); setF(t, 6, t % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var x2 = cx + dx, y2 = cy + dy; if (x2 < 0 || y2 < 0 || x2 >= size || y2 >= size) continue;
        var dist = Math.max(Math.abs(dx), Math.abs(dy)); setF(x2, y2, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    if (ver >= 2) {
      var na = Math.floor(ver / 7) + 2, step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2, pos = [6];
      for (var p = ver * 4 + 10; pos.length < na; p -= step) pos.splice(1, 0, p);
      pos.forEach(function (ax, i) { pos.forEach(function (ay, j) {
        if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return;
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setF(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }); });
    }
    function drawFormat(mask) {
      var d = (QR_FMT[level] << 3) | mask, r = d;
      for (var i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var f = ((d << 10) | r) ^ 0x5412;
      function bit(i) { return ((f >>> i) & 1) !== 0; }
      for (var i2 = 0; i2 <= 5; i2++) setF(8, i2, bit(i2));
      setF(8, 7, bit(6)); setF(8, 8, bit(7)); setF(7, 8, bit(8));
      for (var i3 = 9; i3 < 15; i3++) setF(14 - i3, 8, bit(i3));
      for (var i4 = 0; i4 < 8; i4++) setF(size - 1 - i4, 8, bit(i4));
      for (var i5 = 8; i5 < 15; i5++) setF(8, size - 15 + i5, bit(i5));
      setF(8, size - 8, true);
    }
    drawFormat(0);
    if (ver >= 7) {
      var rem = ver;
      for (var q = 0; q < 12; q++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var vb = (ver << 12) | rem;
      for (var q2 = 0; q2 < 18; q2++) {
        var dk = ((vb >>> q2) & 1) !== 0, a = size - 11 + q2 % 3, bb = Math.floor(q2 / 3);
        setF(a, bb, dk); setF(bb, a, dk);
      }
    }
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (var jj = 0; jj < 2; jj++) {
        var x3 = right - jj, upward = ((right + 1) & 2) === 0, y3 = upward ? size - 1 - vert : vert;
        if (!fn[y3][x3] && idx < all.length * 8) { m[y3][x3] = ((all[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0; idx++; }
      }
    }
    function applyMask(mask) {
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
        var inv;
        switch (mask) {
          case 0: inv = (x + y) % 2 === 0; break; case 1: inv = y % 2 === 0; break; case 2: inv = x % 3 === 0; break;
          case 3: inv = (x + y) % 3 === 0; break; case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
          case 5: inv = x * y % 2 + x * y % 3 === 0; break; case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break;
          default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0;
        }
        if (!fn[y][x] && inv) m[y][x] = !m[y][x];
      }
    }
    function penalty() {
      var res = 0, x, y, run, i;
      function lineScore(get) {
        var s = 0, runC = get(0), n = 1, hist = [0, 0, 0, 0, 0, 0, 0];
        function addH(len) { hist.pop(); hist.unshift(len); }
        for (var i = 1; i <= size; i++) {
          if (i < size && get(i) === runC) n++;
          else {
            if (n >= 5) s += 3 + n - 5;
            addH(n + (hist[0] === 0 ? size : 0)); // leading run padded with light border
            if (!runC) {
              var core = hist[1] > 0 && hist[1] === hist[2] * 1 && hist[2] === hist[4] && hist[3] === hist[1] * 3 && hist[4] === hist[1] && hist[5] === hist[1];
              if (core) { s += 40 * ((hist[6] >= hist[1] * 4 ? 1 : 0) + (hist[0] >= hist[1] * 4 ? 1 : 0)); }
            }
            runC = i < size ? get(i) : runC; n = 1;
          }
        }
        return s;
      }
      for (y = 0; y < size; y++) res += lineScore(function (i) { return m[y][i]; });
      for (x = 0; x < size; x++) res += lineScore(function (i) { return m[i][x]; });
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) { var c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) res += 3; }
      var dark = 0; m.forEach(function (r) { r.forEach(function (c) { if (c) dark++; }); });
      var tot = size * size; res += (Math.ceil(Math.abs(dark * 20 - tot * 10) / tot) - 1) * 10;
      return res;
    }
    var best = 0, bestP = Infinity;
    for (var mk = 0; mk < 8; mk++) {
      applyMask(mk); drawFormat(mk);
      var pn = penalty(); if (pn < bestP) { bestP = pn; best = mk; }
      applyMask(mk);
    }
    applyMask(best); drawFormat(best);
    return { ok: true, version: ver, size: size, modules: m, mask: best, level: level };
  }

  function qrSvg(q, border, fg, bg) {
    border = border == null ? 4 : border; fg = fg || '#000'; bg = bg || '#fff';
    var n = q.size + border * 2, d = [];
    for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++) if (q.modules[y][x]) d.push('M' + (x + border) + ',' + (y + border) + 'h1v1h-1z');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="' + bg + '"/><path d="' + d.join('') + '" fill="' + fg + '"/></svg>';
  }

  /* ---- Mock data generator: seeded, schema lines "name:type(args)" ---- */
  var MOCK_FIRST = ['Omar', 'Layla', 'Noah', 'Emma', 'Yusuf', 'Sara', 'Liam', 'Mia', 'Karim', 'Nour', 'Oliver', 'Amelia', 'Hassan', 'Maya', 'Jack', 'Zara', 'Ali', 'Lina', 'Ethan', 'Ivy', 'Tariq', 'Hana', 'Leo', 'Ruby'];
  var MOCK_LAST = ['Hassan', 'Smith', 'Khalil', 'Jones', 'Ibrahim', 'Taylor', 'Saleh', 'Brown', 'Farouk', 'Wilson', 'Nasser', 'Davies', 'Mahmoud', 'Evans', 'Aziz', 'Thomas', 'Said', 'Roberts', 'Hamdy', 'Walker'];
  var MOCK_CITY = ['London', 'Cairo', 'Dubai', 'Manchester', 'Riyadh', 'Leeds', 'Amman', 'Glasgow', 'Doha', 'Bristol', 'Alexandria', 'Dudley', 'Kuwait City', 'Cardiff'];
  var MOCK_COUNTRY = ['United Kingdom', 'Egypt', 'United Arab Emirates', 'Saudi Arabia', 'Jordan', 'Qatar', 'Kuwait', 'Ireland', 'Canada', 'Germany'];
  var MOCK_COMPANY = ['Northwind', 'Bluefin Labs', 'Acacia', 'Pyramid Works', 'Lumen', 'Tidewater', 'Oasis Digital', 'Granite', 'Kestrel', 'Delta Studio'];
  var MOCK_WORDS = ['lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do', 'eiusmod', 'tempor', 'magna', 'aliqua', 'enim', 'minim', 'veniam', 'nostrud'];

  function mockRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mockParseSchema(text) {
    var fields = [], lines = String(text).split('\n');
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim(); if (!ln) continue;
      var m = /^([A-Za-z_][\w]*)\s*:\s*([a-z0-9]+)\s*(?:\(([^)]*)\))?$/.exec(ln);
      if (!m) return { ok: false, err: 'Line ' + (i + 1) + ': expected name:type or name:type(args)' };
      var type = m[2];
      if (['id', 'uuid', 'first', 'last', 'name', 'email', 'int', 'float', 'bool', 'date', 'city', 'country', 'company', 'word', 'phone', 'ip', 'pick'].indexOf(type) < 0) return { ok: false, err: 'Line ' + (i + 1) + ': unknown type "' + type + '"' };
      fields.push({ name: m[1], type: type, args: m[3] ? m[3].split(',').map(function (s) { return s.trim(); }) : [] });
    }
    if (!fields.length) return { ok: false, err: 'Add at least one field' };
    return { ok: true, fields: fields };
  }

  function mockValue(f, r, row) {
    function pickOf(a) { return a[Math.floor(r() * a.length)]; }
    function num(i, d) { var n = parseFloat(f.args[i]); return isNaN(n) ? d : n; }
    switch (f.type) {
      case 'id': return row + 1;
      case 'uuid': { var h = ''; for (var i = 0; i < 32; i++) h += Math.floor(r() * 16).toString(16); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-' + '89ab'[Math.floor(r() * 4)] + h.slice(17, 20) + '-' + h.slice(20, 32); }
      case 'first': return pickOf(MOCK_FIRST);
      case 'last': return pickOf(MOCK_LAST);
      case 'name': return pickOf(MOCK_FIRST) + ' ' + pickOf(MOCK_LAST);
      case 'email': return (pickOf(MOCK_FIRST) + '.' + pickOf(MOCK_LAST) + Math.floor(r() * 100)).toLowerCase() + '@example.com';
      case 'int': { var lo = num(0, 0), hi = num(1, 100); if (hi < lo) { var t = lo; lo = hi; hi = t; } return lo + Math.floor(r() * (Math.floor(hi) - Math.ceil(lo) + 1)); }
      case 'float': { var l2 = num(0, 0), h2 = num(1, 1), dp = num(2, 2); return +(l2 + r() * (h2 - l2)).toFixed(dp); }
      case 'bool': return r() < 0.5;
      case 'date': {
        var a = f.args[0] ? Date.parse(f.args[0]) : Date.UTC(2020, 0, 1), b = f.args[1] ? Date.parse(f.args[1]) : Date.UTC(2025, 11, 31);
        if (isNaN(a) || isNaN(b)) return null;
        return new Date(a + Math.floor(r() * (b - a + 1))).toISOString().slice(0, 10);
      }
      case 'city': return pickOf(MOCK_CITY);
      case 'country': return pickOf(MOCK_COUNTRY);
      case 'company': return pickOf(MOCK_COMPANY);
      case 'word': return pickOf(MOCK_WORDS);
      case 'phone': return '+44 7' + (100 + Math.floor(r() * 900)) + ' ' + (100000 + Math.floor(r() * 900000));
      case 'ip': return [10, Math.floor(r() * 256), Math.floor(r() * 256), 1 + Math.floor(r() * 254)].join('.');
      case 'pick': return f.args.length ? pickOf(f.args) : null;
    }
    return null;
  }

  function mockGenerate(schemaText, rows, format, seed, table) {
    var ps = mockParseSchema(schemaText); if (!ps.ok) return ps;
    rows = Math.floor(Number(rows));
    if (!(rows >= 1) || rows > 100000) return { ok: false, err: 'Rows must be 1 to 100000' };
    var r = mockRng(seed == null || seed === '' ? 1 : Number(seed)), data = [];
    for (var i = 0; i < rows; i++) { var o = {}; ps.fields.forEach(function (f) { o[f.name] = mockValue(f, r, i); }); data.push(o); }
    var names = ps.fields.map(function (f) { return f.name; });
    if (format === 'json') return { ok: true, out: JSON.stringify(data, null, 2), rows: data };
    function csvCell(v) { var s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
    if (format === 'csv') return { ok: true, out: [names.join(',')].concat(data.map(function (o) { return names.map(function (n) { return csvCell(o[n]); }).join(','); })).join('\n') + '\n', rows: data };
    if (format === 'sql') {
      var tn = /^[A-Za-z_]\w*$/.test(table || '') ? table : 'mock_data';
      function lit(v) { return v == null ? 'NULL' : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : "'" + String(v).replace(/'/g, "''") + "'"; }
      return { ok: true, out: data.map(function (o) { return 'INSERT INTO ' + tn + ' (' + names.join(', ') + ') VALUES (' + names.map(function (n) { return lit(o[n]); }).join(', ') + ');'; }).join('\n') + '\n', rows: data };
    }
    return { ok: false, err: 'Format must be json, csv or sql' };
  }

  /* ---- SQLite viewer helpers (engine: sql.js, MIT, loaded on demand from vendor/sqljs) ---- */
  function sqlResultCSV(columns, rows) {
    function cell(v) { var s = v == null ? '' : (v instanceof Uint8Array ? '[blob ' + v.length + ' bytes]' : String(v)); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
    return [columns.map(cell).join(',')].concat(rows.map(function (r) { return r.map(cell).join(','); })).join('\n') + '\n';
  }
  /* ---- Disassembler (engine: Capstone 5.0.5, BSD-3-Clause, compiled to WASM, loaded on demand from vendor/capstone) ---- */
  var DSM_ARCHS = [['x86-64', 2], ['x86-32', 1], ['x86-16', 0], ['ARM (32-bit)', 3], ['Thumb', 4], ['ARM64 (AArch64)', 5], ['MIPS32 big-endian', 6], ['MIPS32 little-endian', 7], ['RISC-V 32', 8], ['RISC-V 64', 9]];
  var DSM_PROMISE = null;
  function loadCapstone() {
    if (DSM_PROMISE) return DSM_PROMISE;
    DSM_PROMISE = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'vendor/capstone/capstone.js';
      s.onload = function () { window.createCapstone({ locateFile: function (f) { return 'vendor/capstone/' + f; } }).then(res, rej); };
      s.onerror = function () { DSM_PROMISE = null; rej(new Error('engine not available offline yet')); };
      document.head.appendChild(s);
    });
    return DSM_PROMISE;
  }
  function hexToBytes(str) {
    var t = String(str).replace(/0x/gi, ' ').replace(/\\x/gi, ' ').replace(/[,;:\s]+/g, '');
    if (!t) return { ok: false, err: 'empty' };
    if (/[^0-9a-fA-F]/.test(t)) return { ok: false, err: 'not hex' };
    if (t.length % 2) return { ok: false, err: 'odd number of hex digits' };
    var b = new Uint8Array(t.length / 2);
    for (var i = 0; i < b.length; i++) b[i] = parseInt(t.substr(i * 2, 2), 16);
    return { ok: true, bytes: b };
  }
  /* Run the wasm. M is the Capstone module. Returns {rows:[{addr,size,hex,mn,ops}], err}. */
  function disRun(M, arch, att, bytes, addr, max) {
    var p = M._malloc(Math.max(1, bytes.length)); M.HEAPU8.set(bytes, p);
    var cnt = M._malloc(4), er = M._malloc(4);
    var lo = addr % 4294967296, hi = Math.floor(addr / 4294967296);
    var r = M._dis(arch, att ? 1 : 0, p, bytes.length, lo >>> 0, hi >>> 0, max || 0, cnt, er);
    var txt = r ? M.UTF8ToString(r) : '', e = M.getValue(er, 'i32');
    if (r) M._free(r); M._free(p); M._free(cnt); M._free(er);
    var rows = txt ? txt.split('\n').filter(Boolean).map(function (l) { var f = l.split('\t'); return { addr: f[0], size: +f[1], hex: f[2], mn: f[3], ops: f[4] || '' }; }) : [];
    return { rows: rows, err: e };
  }
  /* ELF / PE header parser (pure JS). */
  function binParse(b) {
    var dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = b.length;
    function u16(o, le) { return dv.getUint16(o, le); }
    function u32(o, le) { return dv.getUint32(o, le); }
    function u64(o, le) { var l = le ? u32(o, true) : u32(o + 4, false), h = le ? u32(o + 4, true) : u32(o, false); return h * 4294967296 + l; }
    function cstr(o, max) { var s = ''; for (var i = o; i < Math.min(n, o + (max || 64)) && b[i]; i++) s += String.fromCharCode(b[i]); return s; }
    try {
      if (n >= 20 && b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) {
        var c64 = b[4] === 2, le = b[5] !== 2, w = c64 ? 8 : 4;
        var rd = function (o) { return c64 ? u64(o, le) : u32(o, le); };
        var mach = u16(18, le), type = u16(16, le), entry = rd(24);
        var MN = { 3: 'x86', 62: 'x86-64', 40: 'ARM', 183: 'AArch64', 8: 'MIPS', 243: 'RISC-V', 20: 'PowerPC', 21: 'PowerPC64', 22: 'S390', 42: 'SuperH', 50: 'IA-64', 258: 'LoongArch' };
        var arch = mach === 3 ? 1 : mach === 62 ? 2 : mach === 40 ? 3 : mach === 183 ? 5 : mach === 8 ? (le ? 7 : 6) : mach === 243 ? (c64 ? 9 : 8) : -1;
        var TY = { 1: 'relocatable', 2: 'executable', 3: 'shared object / PIE', 4: 'core' };
        var shoff = c64 ? u64(40, le) : u32(32, le), shentsize = u16(c64 ? 58 : 46, le), shnum = u16(c64 ? 60 : 48, le), shstr = u16(c64 ? 62 : 50, le);
        var secs = [], i, o;
        if (shoff && shentsize && shnum && shoff + shnum * shentsize <= n) {
          var strOff = 0;
          if (shstr < shnum) strOff = rd(shoff + shstr * shentsize + (c64 ? 24 : 16));
          for (i = 0; i < shnum; i++) {
            o = shoff + i * shentsize;
            var nm = u32(o, le), ty = u32(o + 4, le), fl = rd(o + 8), ad = rd(o + 8 + w), of = rd(o + 8 + 2 * w), sz = rd(o + 8 + 3 * w);
            secs.push({ name: strOff ? cstr(strOff + nm) : '', addr: ad, off: of, size: sz, exec: (fl & 4) !== 0, alloc: (fl & 2) !== 0, nobits: ty === 8 });
          }
        }
        var loads = [], phoff = c64 ? u64(32, le) : u32(28, le), phsz = u16(c64 ? 54 : 42, le), phn = u16(c64 ? 56 : 44, le);
        if (phoff && phsz && phn && phoff + phn * phsz <= n) for (i = 0; i < phn; i++) {
          o = phoff + i * phsz;
          if (u32(o, le) === 1) loads.push(c64 ? { off: u64(o + 8, le), vaddr: u64(o + 16, le), filesz: u64(o + 32, le) } : { off: u32(o + 4, le), vaddr: u32(o + 8, le), filesz: u32(o + 16, le) });
        }
        var eo = -1;
        loads.forEach(function (l) { if (eo < 0 && entry >= l.vaddr && entry < l.vaddr + l.filesz) eo = l.off + (entry - l.vaddr); });
        if (eo < 0) secs.forEach(function (s) { if (eo < 0 && s.alloc && !s.nobits && s.addr && entry >= s.addr && entry < s.addr + s.size) eo = s.off + (entry - s.addr); });
        return { ok: true, format: 'ELF', bits: c64 ? 64 : 32, endian: le ? 'little' : 'big', machine: MN[mach] || ('0x' + mach.toString(16)), type: TY[type] || ('0x' + type.toString(16)), arch: arch, entry: entry, entryOff: eo, base: 0, sections: secs.filter(function (s) { return s.name || s.size; }) };
      }
      if (n >= 64 && b[0] === 0x4d && b[1] === 0x5a) {
        var pe = u32(0x3c, true);
        if (pe + 24 > n || u32(pe, true) !== 0x4550) return { ok: false, err: 'MZ header without a valid PE signature (DOS-only or truncated)' };
        var m = u16(pe + 4, true), ns = u16(pe + 6, true), osz = u16(pe + 20, true), op = pe + 24;
        var magic = u16(op, true), plus = magic === 0x20b;
        if (magic !== 0x10b && magic !== 0x20b) return { ok: false, err: 'PE optional header magic 0x' + magic.toString(16) + ' not recognised' };
        var PM = { 0x14c: 'x86', 0x8664: 'x86-64', 0x1c0: 'ARM', 0x1c4: 'ARM Thumb-2', 0xaa64: 'ARM64', 0x200: 'IA-64', 0x5064: 'RISC-V 64', 0x166: 'MIPS' };
        var parch = m === 0x14c ? 1 : m === 0x8664 ? 2 : m === 0x1c0 ? 3 : m === 0x1c4 ? 4 : m === 0xaa64 ? 5 : m === 0x5064 ? 9 : -1;
        var erva = u32(op + 16, true), ib = plus ? u64(op + 24, true) : u32(op + 28, true);
        var ps = [], so = op + osz;
        for (i = 0; i < ns && so + 40 * (i + 1) <= n; i++) {
          o = so + 40 * i;
          var vs = u32(o + 8, true), va = u32(o + 12, true), rs = u32(o + 16, true), rp = u32(o + 20, true), ch = u32(o + 36, true);
          ps.push({ name: cstr(o, 8), addr: ib + va, rva: va, off: rp, size: Math.min(vs || rs, rs || vs), exec: (ch & 0x20000000) !== 0, vsize: vs, rawsize: rs });
        }
        var peo = -1;
        ps.forEach(function (s) { if (peo < 0 && erva >= s.rva && erva < s.rva + Math.max(s.vsize, s.rawsize)) peo = s.off + (erva - s.rva); });
        var chars = u16(pe + 22, true);
        return { ok: true, format: plus ? 'PE32+' : 'PE32', bits: plus ? 64 : 32, endian: 'little', machine: PM[m] || ('0x' + m.toString(16)), type: (chars & 0x2000) ? 'DLL' : (chars & 2) ? 'executable' : 'object', arch: parch, entry: ib + erva, entryOff: peo, base: ib, sections: ps };
      }
      if (n >= 4 && ((u32(0, false) === 0xfeedface || u32(0, false) === 0xfeedfacf) || (u32(0, true) === 0xfeedface || u32(0, true) === 0xfeedfacf || u32(0, false) === 0xcafebabe))) return { ok: false, err: 'Mach-O file detected. Its headers are not parsed here; paste the code bytes and pick the architecture.' };
    } catch (e) { return { ok: false, err: 'Header is truncated or corrupt' }; }
    return { ok: false, err: 'Not an ELF or PE file' };
  }

  /* ---- Vector search benchmark: flat scan vs a small HNSW (pure JS, runs in a Web Worker) ---- */
  function vbEngine() {
    function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function gen(n, d, seed) {
      var r = rng(seed), a = new Float32Array(n * d), i, j, s, g;
      for (i = 0; i < n; i++) {
        s = 0;
        for (j = 0; j < d; j++) { g = (r() + r() + r() + r() - 2) * 1.7320508; a[i * d + j] = g; s += g * g; }
        s = 1 / Math.sqrt(s || 1); for (j = 0; j < d; j++) a[i * d + j] *= s;
      }
      return a;
    }
    function dot(a, ao, b, bo, d) { var s = 0; for (var i = 0; i < d; i++) s += a[ao + i] * b[bo + i]; return s; }
    /* top-k by inner product (vectors are unit length, so this is cosine). Returns ids, best first. */
    function flat(data, n, d, q, qo, k) {
      var ids = [], sc = [], i, s, p;
      for (i = 0; i < n; i++) {
        s = dot(data, i * d, q, qo, d);
        if (ids.length < k || s > sc[sc.length - 1]) {
          p = ids.length < k ? ids.length : k - 1; if (ids.length < k) { ids.push(i); sc.push(s); } else { ids[p] = i; sc[p] = s; }
          while (p > 0 && sc[p] > sc[p - 1]) { var ts = sc[p]; sc[p] = sc[p - 1]; sc[p - 1] = ts; var ti = ids[p]; ids[p] = ids[p - 1]; ids[p - 1] = ti; p--; }
        }
      }
      return ids;
    }
    /* binary heap on parallel arrays; sign -1 gives a max-heap on score */
    function Heap(maxHeap) { this.k = []; this.v = []; this.m = maxHeap ? -1 : 1; }
    Heap.prototype.size = function () { return this.k.length; };
    Heap.prototype.top = function () { return this.k[0] * this.m; };
    Heap.prototype.topId = function () { return this.v[0]; };
    Heap.prototype.push = function (key, id) {
      var k = this.k, v = this.v, i = k.length, p; key *= this.m; k.push(key); v.push(id);
      while (i > 0) { p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
      k[i] = key; v[i] = id;
    };
    Heap.prototype.pop = function () {
      var k = this.k, v = this.v, n = k.length - 1, key = k[n], id = v[n], i = 0, c; k.pop(); v.pop();
      if (n === 0) return;
      while ((c = 2 * i + 1) < n) { if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; }
      k[i] = key; v[i] = id;
    };
    /* HNSW with cosine distance = 1 - dot. Neighbour lists are plain arrays per node per layer. */
    function Hnsw(data, n, d, M, efC, seed) {
      this.data = data; this.n = n; this.d = d; this.M = M; this.M0 = M * 2; this.efC = efC; this.links = new Array(n); this.level = new Uint8Array(n);
      this.entry = -1; this.maxL = -1; this.r = rng(seed || 7); this.mL = 1 / Math.log(Math.max(2, M)); this.mark = new Int32Array(n); this.stamp = 0;
    }
    Hnsw.prototype.dist = function (a, q, qo) { return 1 - dot(this.data, a * this.d, q, qo, this.d); };
    Hnsw.prototype.searchLayer = function (q, qo, eps, ef, layer) {
      var cand = new Heap(false), res = new Heap(true), st = ++this.stamp, i, e, dd, c, nb, x, L;
      for (i = 0; i < eps.length; i++) { e = eps[i]; this.mark[e] = st; dd = this.dist(e, q, qo); cand.push(dd, e); res.push(dd, e); }
      while (cand.size()) {
        c = cand.topId(); dd = cand.top();
        if (dd > res.top() && res.size() >= ef) break;
        cand.pop(); L = this.links[c][layer]; if (!L) continue;
        for (i = 0; i < L.length; i++) {
          nb = L[i]; if (this.mark[nb] === st) continue; this.mark[nb] = st;
          x = this.dist(nb, q, qo);
          if (res.size() < ef || x < res.top()) { cand.push(x, nb); res.push(x, nb); if (res.size() > ef) res.pop(); }
        }
      }
      var out = []; while (res.size()) { out.push([res.top(), res.topId()]); res.pop(); }
      return out.reverse(); /* nearest first */
    };
    /* heuristic neighbour selection (keeps diverse links) */
    Hnsw.prototype.select = function (cands, m) {
      if (cands.length <= m) return cands.map(function (c) { return c[1]; });
      var sel = [], i, j, ok, d = this.d, data = this.data;
      for (i = 0; i < cands.length && sel.length < m; i++) {
        ok = true;
        for (j = 0; j < sel.length; j++) if (1 - dot(data, cands[i][1] * d, data, sel[j] * d, d) < cands[i][0]) { ok = false; break; }
        if (ok) sel.push(cands[i][1]);
      }
      for (i = 0; i < cands.length && sel.length < m; i++) if (sel.indexOf(cands[i][1]) < 0) sel.push(cands[i][1]);
      return sel;
    };
    Hnsw.prototype.add = function (id) {
      var d = this.d, lv = Math.min(15, Math.floor(-Math.log(this.r() + 1e-12) * this.mL)), l, ep, cur, i, nbrs, sel, j, o, L;
      this.level[id] = lv; this.links[id] = []; for (l = 0; l <= lv; l++) this.links[id].push([]);
      if (this.entry < 0) { this.entry = id; this.maxL = lv; return; }
      ep = [this.entry];
      for (l = this.maxL; l > lv; l--) ep = [this.searchLayer(this.data, id * d, ep, 1, l)[0][1]];
      for (l = Math.min(lv, this.maxL); l >= 0; l--) {
        cur = this.searchLayer(this.data, id * d, ep, this.efC, l);
        sel = this.select(cur, this.M); this.links[id][l] = sel.slice();
        for (i = 0; i < sel.length; i++) {
          o = sel[i]; L = this.links[o][l]; L.push(id);
          if (L.length > (l === 0 ? this.M0 : this.M)) {
            nbrs = L.map(function (x) { return [1 - dot(this.data, o * d, this.data, x * d, d), x]; }, this).sort(function (a, b) { return a[0] - b[0]; });
            this.links[o][l] = this.select(nbrs, l === 0 ? this.M0 : this.M);
          }
        }
        ep = cur.map(function (c) { return c[1]; });
      }
      if (lv > this.maxL) { this.maxL = lv; this.entry = id; }
    };
    Hnsw.prototype.search = function (q, qo, k, ef) {
      var ep = [this.entry], l;
      for (l = this.maxL; l > 0; l--) ep = [this.searchLayer(q, qo, ep, 1, l)[0][1]];
      return this.searchLayer(q, qo, ep, Math.max(ef, k), 0).slice(0, k).map(function (c) { return c[1]; });
    };
    function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? s[s.length >> 1] : 0; }
    /* One measurement at size n. now() is injected so Node tests and the worker both work. */
    function measure(n, d, o, now) {
      var data = gen(n, d, 1), nq = o.queries || 30, qs = gen(nq, d, 99), k = o.k || 10, i, t, fl = [], hn = [], rec = 0, truth = [], h, t0 = now();
      for (i = 0; i < nq; i++) { t = now(); truth.push(flat(data, n, d, qs, i * d, k)); fl.push(now() - t); }
      t = now(); h = new Hnsw(data, n, d, o.M || 16, o.efC || 100, 3); for (i = 0; i < n; i++) h.add(i); var build = now() - t;
      for (i = 0; i < nq; i++) {
        t = now(); var r = h.search(qs, i * d, k, o.ef || 100); hn.push(now() - t);
        var set = {}; truth[i].forEach(function (x) { set[x] = 1; }); r.forEach(function (x) { if (set[x]) rec++; });
      }
      return { n: n, flatMs: median(fl), hnswMs: median(hn), buildMs: build, recall: rec / (nq * k) };
    }
    return { gen: gen, flat: flat, Hnsw: Hnsw, measure: measure, rng: rng };
  }
  /* Memory is computed, not measured: float32 vectors plus HNSW links (M0 = 2M at layer 0, about 1/(M-1) extra for upper layers) plus ~10% allocator slack. */
  function vbMemory(n, d, M) {
    var vec = n * d * 4, links = n * (2 * M * 4 + 4 * M / Math.max(1, M - 1) * 1) * 1.1;
    return { vectors: vec, graph: Math.round(links), total: Math.round(vec + links) };
  }
  /* Fit flat = a*n and hnsw = b*log2(n)+c from measured points, then extrapolate. */
  function vbModel(pts) {
    var a = 0, i, num = 0, den = 0;
    for (i = 0; i < pts.length; i++) { num += pts[i].flatMs * pts[i].n; den += pts[i].n * pts[i].n; }
    a = den ? num / den : 0;
    var m = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0, b, c;
    for (i = 0; i < m; i++) { var x = Math.log2(pts[i].n), y = pts[i].hnswMs; sx += x; sy += y; sxx += x * x; sxy += x * y; }
    var dd = m * sxx - sx * sx; b = m > 1 && dd ? (m * sxy - sx * sy) / dd : (m ? pts[0].hnswMs / Math.log2(pts[0].n) : 0); c = m > 1 && dd ? (sy - b * sx) / m : 0;
    if (b < 0) { b = 0; c = sy / (m || 1); }
    return { flatAt: function (n) { return a * n; }, hnswAt: function (n) { return Math.max(0, b * Math.log2(n) + c); }, a: a, b: b, c: c };
  }
  /* Smallest n where the HNSW query is faster than the flat scan: measured if seen, else extrapolated, else null. */
  function vbCrossover(pts, model) {
    for (var i = 0; i < pts.length; i++) if (pts[i].hnswMs < pts[i].flatMs) return { n: pts[i].n, measured: true };
    if (model.a <= 0) return null;
    var lo = pts.length ? pts[pts.length - 1].n : 1000, hi = 1e10, mid, it;
    if (model.hnswAt(hi) >= model.flatAt(hi)) return null;
    for (it = 0; it < 80; it++) { mid = Math.sqrt(lo * hi); if (model.hnswAt(mid) < model.flatAt(mid)) hi = mid; else lo = mid; }
    return { n: Math.round(hi), measured: false };
  }
  /* Recommendation rules. budgetMs is the user's latency target per query on THEIR server; browser numbers are a relative guide only. */
  function vbAdvise(o) {
    var n = o.n, flatMs = o.model.flatAt(n), mem = vbMemory(n, o.d, 16), r = { flatMs: flatMs, hnswMs: o.model.hnswAt(n), mem: mem };
    if (flatMs <= o.budgetMs) r.pick = n <= 1e6 ? 'flat' : 'flat-ok';
    else r.pick = 'ann';
    r.sqliteVec = r.pick !== 'ann'; /* sqlite-vec is brute-force only (its ANN index is an open issue) */
    r.pgvector = r.pick === 'ann' ? 'hnsw' : 'exact';
    return r;
  }

  var VB_WORKER = '(function(){var E=(' + vbEngine.toString() + ')();var stop=false;' +
    'onmessage=function(e){var m=e.data;var t0=performance.now(),last=0,n=1000,now=function(){return performance.now();};' +
    'while(true){if(n>m.maxN)n=m.maxN;var s=now();var r=E.measure(n,m.d,{queries:m.queries||30},now);var took=now()-s;r.took=took;postMessage({type:"pt",pt:r});' +
    'if(n>=m.maxN)break;var next=Math.min(m.maxN,n*2);var pred=took*Math.pow(next/n,1.4);if((now()-t0)+pred>m.budgetMs){postMessage({type:"cut",at:n});break;}n=next;}postMessage({type:"done"});};})();';
  function vbFmtBytes(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB'; }
  function vbFmtMs(x) { return x >= 100 ? x.toFixed(0) + ' ms' : x >= 1 ? x.toFixed(2) + ' ms' : (x * 1000).toFixed(0) + ' \u00b5s'; }
  /* Log-log chart: solid = measured, dashed = extrapolated to the target count. */
  function vbChartSvg(pts, model, target) {
    var W = 560, H = 260, L = 56, B = 30, T = 10, R = 12, i, xs = [], ys = [];
    var nmax = Math.max(target, pts.length ? pts[pts.length - 1].n : 1000), nmin = pts.length ? pts[0].n : 1000;
    var all = []; for (i = 0; i < pts.length; i++) all.push(pts[i].flatMs, pts[i].hnswMs); all.push(model.flatAt(nmax), model.hnswAt(nmax), model.flatAt(nmin), model.hnswAt(nmin));
    var ymin = Math.max(1e-3, Math.min.apply(null, all.filter(function (v) { return v > 0; })) / 1.5), ymax = Math.max.apply(null, all) * 1.5;
    function X(n) { return L + (Math.log(n) - Math.log(nmin)) / (Math.log(nmax) - Math.log(nmin) || 1) * (W - L - R); }
    function Y(v) { return T + (1 - (Math.log(Math.max(v, ymin)) - Math.log(ymin)) / (Math.log(ymax) - Math.log(ymin) || 1)) * (H - T - B); }
    function line(f, from, to, col, dash) {
      var p = [], k, n; for (k = 0; k <= 24; k++) { n = Math.exp(Math.log(from) + (Math.log(to) - Math.log(from)) * k / 24); p.push(X(n).toFixed(1) + ',' + Y(f(n)).toFixed(1)); }
      return '<polyline fill="none" stroke="' + col + '" stroke-width="2"' + (dash ? ' stroke-dasharray="5 4"' : '') + ' points="' + p.join(' ') + '"/>';
    }
    var lastN = pts.length ? pts[pts.length - 1].n : nmin, s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" style="max-width:600px;background:#fff">';
    s += '<rect width="' + W + '" height="' + H + '" fill="#fff"/><line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '" stroke="#888"/><line x1="' + L + '" y1="' + T + '" x2="' + L + '" y2="' + (H - B) + '" stroke="#888"/>';
    var tick = nmin; while (tick <= nmax * 1.001) { s += '<text x="' + X(tick).toFixed(1) + '" y="' + (H - 12) + '" font-size="10" text-anchor="middle" fill="#444">' + (tick >= 1e6 ? (tick / 1e6) + 'M' : tick >= 1000 ? (tick / 1000) + 'k' : tick) + '</text>'; tick *= 10; }
    [ymin * 1.5, Math.sqrt(ymin * ymax), ymax / 1.5].forEach(function (v) { s += '<text x="' + (L - 4) + '" y="' + (Y(v) + 3).toFixed(1) + '" font-size="10" text-anchor="end" fill="#444">' + vbFmtMs(v) + '</text><line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="#eee"/>'; });
    s += line(model.flatAt, nmin, lastN, '#c0392b', false) + line(model.hnswAt, nmin, lastN, '#1f6feb', false);
    if (nmax > lastN) s += line(model.flatAt, lastN, nmax, '#c0392b', true) + line(model.hnswAt, lastN, nmax, '#1f6feb', true);
    for (i = 0; i < pts.length; i++) s += '<circle cx="' + X(pts[i].n).toFixed(1) + '" cy="' + Y(pts[i].flatMs).toFixed(1) + '" r="3" fill="#c0392b"/><circle cx="' + X(pts[i].n).toFixed(1) + '" cy="' + Y(pts[i].hnswMs).toFixed(1) + '" r="3" fill="#1f6feb"/>';
    s += '<text x="' + (L + 8) + '" y="' + (T + 12) + '" font-size="11" fill="#c0392b">flat scan</text><text x="' + (L + 70) + '" y="' + (T + 12) + '" font-size="11" fill="#1f6feb">HNSW</text></svg>';
    return s;
  }

  /* ---- Safe-to-paste redactor: regex plus entropy detection, reversible placeholders ---- */
  var RD_TYPES = ['KEY', 'TOKEN', 'PEM', 'PASS', 'SECRET', 'EMAIL', 'IP', 'HOST'];
  function rdEntropy(s) {
    var f = {}, i, h = 0, c; for (i = 0; i < s.length; i++) f[s[i]] = (f[s[i]] || 0) + 1;
    for (c in f) { var p = f[c] / s.length; h -= p * Math.log2(p); }
    return h;
  }
  var RD_PATTERNS = [
    { type: 'PEM', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g },
    { type: 'KEY', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
    { type: 'KEY', re: /\bgithub_pat_[A-Za-z0-9_]{22,}\b/g },
    { type: 'KEY', re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g },
    { type: 'KEY', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g },
    { type: 'KEY', re: /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
    { type: 'KEY', re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}\b/g },
    { type: 'KEY', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
    { type: 'KEY', re: /\bnpm_[A-Za-z0-9]{36}\b/g },
    { type: 'TOKEN', re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
    { type: 'TOKEN', re: /\bBearer\s+([A-Za-z0-9._~+\/=-]{16,})/g, group: 1 },
    { type: 'PASS', re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:@\/]+:([^\s@\/]+)@/gi, group: 1, pri: 4 },
    { type: 'EMAIL', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g },
    { type: 'IP', re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, skip: function (v) { return v === '0.0.0.0' || v === '127.0.0.1' || v === '255.255.255.255'; } },
    { type: 'IP', re: /\b(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b/gi },
    { type: 'HOST', re: /\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.(?:internal|local|corp|lan|intranet|private|home|localdomain|svc|cluster\.local)\b/gi }
  ];
  var RD_ASSIGN = /\b([A-Za-z0-9_.-]*(?:api[_-]?key|secret|token|passwd|password|pwd|auth|credential|private[_-]?key|access[_-]?key)[A-Za-z0-9_.-]*)\s*["']?\s*[:=]\s*["']?([^\s"',;]{6,})/gi;
  function rdEscape(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  /* Returns non-overlapping matches [{s, e, type, val}] sorted by position. */
  function rdScan(text, o) {
    o = o || {}; var found = [], m, i;
    RD_PATTERNS.forEach(function (p) {
      p.re.lastIndex = 0;
      while ((m = p.re.exec(text))) {
        var v = p.group ? m[p.group] : m[0], s = p.group ? m.index + m[0].lastIndexOf(v) : m.index;
        if (!v || (p.skip && p.skip(v))) continue;
        found.push({ s: s, e: s + v.length, type: p.type, val: v, pri: p.pri || 3 });
        if (m[0].length === 0) p.re.lastIndex++;
      }
    });
    var extra = (o.domains || []).map(function (x) { return x.trim().replace(/^\*?\./, ''); }).filter(Boolean);
    extra.forEach(function (dm) {
      var re = new RegExp('\\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)*' + rdEscape(dm) + '\\b', 'gi');
      while ((m = re.exec(text))) found.push({ s: m.index, e: m.index + m[0].length, type: 'HOST', val: m[0], pri: 3 });
    });
    RD_ASSIGN.lastIndex = 0;
    while ((m = RD_ASSIGN.exec(text))) {
      var val = m[2]; if (/^(?:bearer|basic|token)$/i.test(val) || /^(?:true|false|null|none|undefined|string|required|\[KEY|\[TOKEN|\[PASS|\[SECRET)/i.test(val) || /^[<{$%(]/.test(val)) continue;
      var st = m.index + m[0].length - val.length;
      found.push({ s: st, e: st + val.length, type: /pass|pwd/i.test(m[1]) ? 'PASS' : 'SECRET', val: val, pri: 2 });
    }
    if (o.entropy !== false) {
      var re2 = /[A-Za-z0-9+\/_-]{20,}={0,2}/g;
      while ((m = re2.exec(text))) {
        var t = m[0].replace(/[=]+$/, ''), hex = /^[0-9a-f]+$/i.test(t);
        if (t.length < 20) continue;
        if (/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(t)) continue; /* UUID */
        if (hex && (t.length === 40 || t.length === 32 && false)) continue; /* git SHA-1 */
        var cls = (/[a-z]/.test(t) ? 1 : 0) + (/[A-Z]/.test(t) ? 1 : 0) + (/\d/.test(t) ? 1 : 0) + (/[+\/_=-]/.test(t) ? 1 : 0);
        if (!/\d/.test(t) && !hex) continue; if (cls < 2) continue;
        if (/^(?:[a-z]+-){2,}[a-z0-9]+$/i.test(t) && !/\d{3}/.test(t)) continue; /* kebab-case words */
        var need = hex ? 3.0 : 3.6; if (rdEntropy(t) < need) continue;
        found.push({ s: m.index, e: m.index + m[0].length, type: 'SECRET', val: m[0], pri: 1 });
      }
    }
    found.sort(function (a, b) { return a.s - b.s || b.pri - a.pri || (b.e - b.s) - (a.e - a.s); });
    var out = [], last = -1;
    for (i = 0; i < found.length; i++) {
      var f = found[i];
      if (f.s >= last) { out.push(f); last = f.e; }
      else if (out.length && f.pri > out[out.length - 1].pri && f.s <= out[out.length - 1].s && f.e >= out[out.length - 1].e) { out[out.length - 1] = f; last = f.e; }
    }
    return out;
  }
  /* map is {placeholder: value}; pass an existing one to keep placeholders stable across pastes. */
  function rdRedact(text, o) {
    o = o || {}; var map = o.map ? JSON.parse(JSON.stringify(o.map)) : {}, rev = {}, cnt = {}, ph;
    Object.keys(map).forEach(function (k) { rev[map[k]] = k; var m = /^\[([A-Z]+)_(\d+)\]$/.exec(k); if (m) cnt[m[1]] = Math.max(cnt[m[1]] || 0, +m[2]); });
    var re = /\[([A-Z]+)_(\d+)\]/g, mm; while ((mm = re.exec(text))) cnt[mm[1]] = Math.max(cnt[mm[1]] || 0, +mm[2]);
    var ms = rdScan(text, o), out = '', pos = 0, counts = {};
    ms.forEach(function (x) {
      if (rev[x.val] === undefined) { cnt[x.type] = (cnt[x.type] || 0) + 1; ph = '[' + x.type + '_' + cnt[x.type] + ']'; rev[x.val] = ph; map[ph] = x.val; }
      ph = rev[x.val]; counts[ph] = (counts[ph] || 0) + 1;
      out += text.slice(pos, x.s) + ph; pos = x.e;
    });
    out += text.slice(pos);
    return { out: out, map: map, matches: ms.length, counts: counts };
  }
  /* Put the real values back. Tolerates a missing bracket or backticks. Unknown placeholders stay as they are. */
  function rdRestore(text, map) {
    var used = {}, unknown = {};
    var out = String(text).replace(/\[?\b((?:KEY|TOKEN|PEM|PASS|SECRET|EMAIL|IP|HOST)_\d+)\b\]?/g, function (all, name) {
      var k = '[' + name + ']';
      if (Object.prototype.hasOwnProperty.call(map, k)) { used[k] = (used[k] || 0) + 1; return map[k]; }
      unknown[k] = 1; return all;
    });
    return { out: out, used: used, unknown: Object.keys(unknown), unused: Object.keys(map).filter(function (k) { return !used[k]; }) };
  }

  /* Validate first. Scan decoded JSON strings but patch only affected tokens so
     untouched numbers, metadata and line breaks survive byte for byte. */
  var SR_MAX = 2 * 1024 * 1024;
  function srScan(text) {
    if (new TextEncoder().encode(text).length > SR_MAX) return { error: 'Large' };
    var parts = text.match(/[^\n]*\n|[^\n]+$/g) || [], records = 0, hits = [], tokens = [], offset = 0;
    var field = /^(?:password|passwd|pwd|(?:access|refresh|id|auth)[_-]?token|token|api[_-]?key|secret(?:[_-]?key)?|private[_-]?key|authorization|proxy[_-]?authorization|(?:set[_-]?)?cookie|client[_-]?secret|x-api-key)$/i;
    for (var i = 0; i < parts.length; i++) {
      var line = parts[i], trimmed = line.trim(), obj;
      if (trimmed) {
        try { obj = JSON.parse(trimmed); } catch (e) { return { error: 'Bad', line: i + 1 }; }
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: 'Bad', line: i + 1 };
        records++;
        var stringToken = /"(?:[^"\\]|\\[\s\S])*"/g, m, prev = null;
        while ((m = stringToken.exec(line))) {
          var v = JSON.parse(m[0]), start = m.index, end = stringToken.lastIndex;
          var key = /^\s*:/.test(line.slice(end)), detected;
          if (v && prev && prev.key && field.test(prev.value) && /^\s*:\s*$/.test(line.slice(prev.end, start))) {
            detected = [{ s: 0, e: v.length, type: 'SECRET' }];
          } else {
            detected = v.length < 3 ? [] : rdScan(v, { entropy: false });
            var paths = /(?:\/(?:home|Users)\/[^\s"'<>;,]+|\b[A-Za-z]:[\\/]Users[\\/][^\s"'<>;,]+)/gi, p;
            while ((p = paths.exec(v))) detected.push({ s: p.index, e: paths.lastIndex, type: 'PATH' });
          }
          if (detected.length) {
            var merged = [];
            detected.sort(function (a, b) { return a.s - b.s || b.e - a.e; });
            detected.forEach(function (d) {
              var prior = merged[merged.length - 1];
              if (prior && d.s < prior.e) prior.e = Math.max(prior.e, d.e);
              else merged.push({ s: d.s, e: d.e, type: d.type });
            });
            var token = { start: offset + start, end: offset + end, value: v, hits: merged };
            tokens.push(token);
            merged.forEach(function (d) { d.line = i + 1; d.index = hits.length; d.size = d.e - d.s; d.sample = v.slice(d.s, Math.min(d.e, d.s + 180)) + (d.size > 180 ? "…" : ""); hits.push(d); });
            if (hits.length > 3000) return { error: 'Many' };
          }
          prev = { key: key, value: v, end: end };
        }
      }
      offset += line.length;
    }
    return records ? { input: text, hits: hits, tokens: tokens, records: records } : { error: 'Empty' };
  }
  function srExport(scan, keep) {
    var out = [], pos = 0;
    scan.tokens.forEach(function (t) {
      if (t.hits.every(function (d) { return keep.has(d.index); })) return;
      out.push(scan.input.slice(pos, t.start));
      var v = '', last = 0;
      t.hits.forEach(function (d) {
        if (!keep.has(d.index)) { v += t.value.slice(last, d.s) + '[REDACTED_' + (d.index + 1) + ']'; last = d.e; }
      });
      out.push(JSON.stringify(v + t.value.slice(last))); pos = t.end;
    });
    out.push(scan.input.slice(pos));
    return out.join('');
  }

  /* ---- Agent cost simulator (math only): growing context, prompt cache modes, cache breaks, idle gaps, big tool outputs ---- */
  var AC_PRICES_DATE = '2026-12-07';
  /* USD per million tokens, standard short-context rates from the vendor pricing pages on AC_PRICES_DATE.
     Anthropic: platform.claude.com/docs/en/about-claude/pricing (5 min and 1 h cache writes; Opus 5.5 and Sonnet 5.5 cache reads are 0.05x input).
     OpenAI: developers.openai.com/api/docs/pricing (30 min and 12 h cache writes). */
  var AC_PRICES = [
    { name: 'Claude Opus 5.5', inp: 4, out: 20, read: 0.2, wShort: 5, wLong: 8, ttlShort: 5, ttlLong: 60 },
    { name: 'Claude Sonnet 5.5', inp: 2, out: 10, read: 0.1, wShort: 2.5, wLong: 4, ttlShort: 5, ttlLong: 60 },
    { name: 'Claude Haiku 5.5 (up to 100k prompt)', inp: 0.1, out: 0.5, read: 0.01, wShort: 0.125, wLong: 0.2, ttlShort: 5, ttlLong: 60 },
    { name: 'Claude Sonnet 4.6', inp: 3, out: 15, read: 0.3, wShort: 3.75, wLong: 6, ttlShort: 5, ttlLong: 60 },
    { name: 'GPT-6.2 Sol', inp: 2, out: 10, read: 0.1, wShort: 2.5, wLong: 5, ttlShort: 30, ttlLong: 720 },
    { name: 'GPT-6.1 Terra', inp: 1, out: 5, read: 0.05, wShort: 1.25, wLong: 2.5, ttlShort: 30, ttlLong: 720 },
    { name: 'GPT-5.6 Sol', inp: 5, out: 30, read: 0.5, wShort: 6.25, wLong: 12.5, ttlShort: 30, ttlLong: 720 }
  ];
  /* Event lines: "break 12" (cache prefix changes at turn 12), "gap 8 15" (15 idle minutes before turn 8), "log 20 50000" (50000-token tool output arrives at turn 20). */
  function acParseEvents(text) {
    var ev = [], errs = [];
    String(text || '').split('\n').forEach(function (line, i) {
      line = line.trim(); if (!line || line[0] === '#') return;
      var p = line.split(/[\s,]+/), t = p[0].toLowerCase(), turn = +p[1], v = +p[2];
      if (t === 'break' && turn >= 1 && p.length === 2) ev.push({ type: 'break', turn: Math.floor(turn) });
      else if (t === 'gap' && turn >= 1 && v > 0 && p.length === 3) ev.push({ type: 'gap', turn: Math.floor(turn), value: v });
      else if (t === 'log' && turn >= 1 && v > 0 && p.length === 3) ev.push({ type: 'log', turn: Math.floor(turn), value: v });
      else errs.push((i + 1) + ': ' + line);
    });
    return { events: ev, errors: errs };
  }
  /* mode: 'none' | 'short' | 'long'. Returns per-turn rows and the total in USD. */
  function acSim(o, price, mode, events) {
    var rows = [], H = 0, total = 0, t, M = 1e6;
    var wr = mode === 'long' ? price.wLong : price.wShort, ttl = mode === 'long' ? price.ttlLong : price.ttlShort;
    for (t = 1; t <= o.turns; t++) {
      var neu = t === 1 ? o.user : o.toolOut, why = [], gap = o.gapMin || 0;
      (events || []).forEach(function (e) {
        if (e.turn !== t) return;
        if (e.type === 'log') { neu += e.value; why.push('log'); }
        if (e.type === 'gap') gap = Math.max(gap, e.value);
      });
      var brk = (events || []).some(function (e) { return e.type === 'break' && e.turn === t; });
      if (brk) why.push('break');
      var expired = mode !== 'none' && t > 1 && gap > ttl; if (expired) why.push('gap');
      var prefix = o.sys + H, c;
      if (mode === 'none') c = (prefix + neu) * price.inp / M;
      else if (t === 1 || brk || expired) c = (prefix + neu) * wr / M;
      else c = (prefix * price.read + neu * wr) / M;
      c += o.outTok * price.out / M;
      rows.push({ t: t, prefix: prefix, neu: neu, cost: c, why: why });
      total += c; H += neu + o.outTok;
    }
    return { rows: rows, total: total, context: o.sys + H };
  }
  /* Turns whose cost is at least double the previous turn, with the extra caused by each event (cost with the event minus cost without it). */
  function acSpikes(o, price, mode, events) {
    var full = acSim(o, price, mode, events), out = [];
    full.rows.forEach(function (r, i) {
      if (i === 0 || !r.why.length || r.cost < 2 * full.rows[i - 1].cost) return;
      var wo = acSim(o, price, mode, events.filter(function (e) { return e.turn !== r.t; })), without = wo.rows[i].cost;
      out.push({ t: r.t, why: r.why, cost: r.cost, prev: full.rows[i - 1].cost, extra: r.cost - without, runExtra: full.total - wo.total, factor: r.cost / full.rows[i - 1].cost });
    });
    return out;
  }
  function acMoney(x) { return x >= 100 ? '$' + x.toFixed(0) : x >= 1 ? '$' + x.toFixed(2) : '$' + x.toFixed(3); }
  /* Two SVG charts: per-turn cost bars (spikes red) and cumulative cost for the three cache modes. */
  function acChartSvg(sim, sims) {
    var W = 560, H = 230, L = 52, B = 26, T = 8, R = 10, n = sim.rows.length, i, max = 0, s;
    sim.rows.forEach(function (r) { max = Math.max(max, r.cost); }); max = max || 1;
    var bw = (W - L - R) / n;
    s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:600px;background:#fff"><rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    s += '<text x="' + L + '" y="' + (T + 8) + '" font-size="10" fill="#444">cost per turn (max ' + acMoney(max) + ')</text>';
    sim.rows.forEach(function (r, k) { var h = r.cost / max * (H - T - B - 14); s += '<rect x="' + (L + k * bw + 0.5).toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + Math.max(1, bw - 1).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + (r.why.length ? '#c0392b' : '#1f6feb') + '"/>'; });
    s += '<line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '" stroke="#888"/><text x="' + L + '" y="' + (H - 8) + '" font-size="10" fill="#444">turn 1</text><text x="' + (W - R) + '" y="' + (H - 8) + '" font-size="10" text-anchor="end" fill="#444">turn ' + n + '</text></svg>';
    var cmax = 0; sims.forEach(function (x) { cmax = Math.max(cmax, x.sim.total); }); cmax = cmax || 1;
    s += '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:600px;background:#fff"><rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    s += '<text x="' + L + '" y="' + (T + 8) + '" font-size="10" fill="#444">cumulative cost (max ' + acMoney(cmax) + ')</text>';
    sims.forEach(function (x, k) {
      var cum = 0, p = x.sim.rows.map(function (r, j) { cum += r.cost; return (L + (n > 1 ? j / (n - 1) : 0) * (W - L - R)).toFixed(1) + ',' + (H - B - cum / cmax * (H - T - B - 14)).toFixed(1); });
      s += '<polyline fill="none" stroke="' + x.color + '" stroke-width="2" points="' + p.join(' ') + '"/><text x="' + (L + 6 + k * 110) + '" y="' + (T + 22) + '" font-size="10" fill="' + x.color + '">' + x.label + '</text>';
    });
    s += '<line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '" stroke="#888"/></svg>';
    return s;
  }

  /* Routing: easy requests go to a cheap model, hard ones to a strong model; some easy ones escalate and are paid twice. Prices are USD per million tokens. */
  function acRouting(o, strong, cheap) {
    var M = 1e6, one = function (m) { return (o.inTok * m.inp + o.outTok * m.out) / M; };
    var single = o.requests * one(strong);
    var easy = o.requests * o.easyShare, hard = o.requests - easy;
    var routed = easy * one(cheap) + easy * o.escalate * one(strong) + hard * one(strong) + o.requests * o.routerPer1k / 1000;
    var perEasySave = one(strong) - one(cheap), rate = one(strong) > 0 && easy > 0 ? (easy * perEasySave - o.requests * o.routerPer1k / 1000) / (easy * one(strong)) : 0;
    return { single: single, routed: routed, saved: single - routed, pct: single > 0 ? (single - routed) / single * 100 : 0, breakEvenEscalation: Math.max(0, Math.min(1, rate)) };
  }

  /* ---- MCP tool lockfile: canonicalise a pasted tools/list, hash each tool, diff against a committed lockfile, flag risky text ---- */
  var MCL_FORMAT = 'mcp-tools-lock/1';
  /* ---- Architecture graph (import level): own regex parsers, zip reader, resolution, analysis, compact summary ---- */
  var AGR_LANGS = { js: 'JavaScript/TypeScript', jsx: 'JavaScript/TypeScript', ts: 'JavaScript/TypeScript', tsx: 'JavaScript/TypeScript', mjs: 'JavaScript/TypeScript', cjs: 'JavaScript/TypeScript', mts: 'JavaScript/TypeScript', cts: 'JavaScript/TypeScript',
    py: 'Python', go: 'Go', rs: 'Rust', java: 'Java/Kotlin', kt: 'Java/Kotlin', c: 'C/C++', h: 'C/C++', cc: 'C/C++', cpp: 'C/C++', hpp: 'C/C++', hh: 'C/C++', cxx: 'C/C++', rb: 'Ruby', php: 'PHP', cs: 'C#' };
  var AGR_SKIP = /(^|\/)(node_modules|\.git|dist|build|out|target|vendor|__pycache__|\.venv|venv|\.next|\.nuxt|coverage|\.idea|\.vscode|bower_components)(\/|$)/;
  function agrExt(p) { var m = /\.([A-Za-z0-9]+)$/.exec(p); return m ? m[1].toLowerCase() : ''; }
  function agrDir(p) { var i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); }
  function agrJoin(dir, rel) {
    var parts = (dir ? dir.split('/') : []).concat(rel.split('/')), out = [];
    parts.forEach(function (x) { if (x === '' || x === '.') return; if (x === '..') { if (!out.length) out.push('..'); else out.pop(); } else out.push(x); });
    return out.join('/');
  }
  function agrStripJs(s) {
    var out = '', i = 0, n = s.length, c, q;
    while (i < n) {
      c = s[i];
      if (c === '/' && s[i + 1] === '/') { while (i < n && s[i] !== '\n') i++; }
      else if (c === '/' && s[i + 1] === '*') { i += 2; while (i < n && !(s[i] === '*' && s[i + 1] === '/')) { if (s[i] === '\n') out += '\n'; i++; } i += 2; }
      else if (c === '"' || c === "'" || c === '`') { q = c; out += c; i++; while (i < n && s[i] !== q) { if (s[i] === '\\') { out += s[i++]; } if (i < n) out += s[i++]; } out += q; i++; }
      else { out += c; i++; }
    }
    return out;
  }
  /* Returns raw import specifiers [{spec, kind}] for one file. kind: rel (relative/local), pkg (named package or module). */
  function agrImports(path, text) {
    var ext = agrExt(path), lang = AGR_LANGS[ext], out = [], m, re;
    function add(spec, kind) { if (spec) out.push({ spec: spec, kind: kind || 'pkg' }); }
    if (lang === 'JavaScript/TypeScript') {
      var s = agrStripJs(text);
      re = /(?:^|[;\s{}])(?:import|export)\s+(?:type\s+)?(?:[\w*${}\s,]+?\s+from\s+)?(['"])([^'"\n]+)\1/g; while ((m = re.exec(s))) add(m[2]);
      re = /\b(?:require|import)\s*\(\s*(['"`])([^'"`\n]+)\1\s*\)/g; while ((m = re.exec(s))) add(m[2]);
    } else if (lang === 'Python') {
      text.split('\n').forEach(function (l) {
        l = l.replace(/#.*$/, '');
        if ((m = /^\s*from\s+(\.*)([\w.]*)\s+import\s+(.*)$/.exec(l))) {
          if (m[1]) { var names = m[3].replace(/[()]/g, '').split(',').map(function (x) { return x.trim().split(/\s+as\s+/)[0]; }).filter(Boolean); if (m[2]) add(m[1] + m[2], 'rel'); names.forEach(function (nm) { if (nm !== '*') add(m[1] + (m[2] ? m[2] + '.' : '') + nm, 'rel'); }); }
          else { add(m[2]); m[3].replace(/[()]/g, '').split(',').forEach(function (nm) { nm = nm.trim().split(/\s+as\s+/)[0]; if (nm && nm !== '*') add(m[2] + '.' + nm, 'try'); }); }
        } else if ((m = /^\s*import\s+(.+)$/.exec(l))) m[1].split(',').forEach(function (x) { add(x.trim().split(/\s+as\s+/)[0]); });
      });
    } else if (lang === 'Go') {
      var blocks = /import\s*\(([\s\S]*?)\)/g; while ((m = blocks.exec(text))) { var q = /"([^"\n]+)"/g, mm; while ((mm = q.exec(m[1]))) add(mm[1]); }
      re = /^\s*import\s+(?:[\w.]+\s+)?"([^"\n]+)"/gm; while ((m = re.exec(text))) add(m[1]);
    } else if (lang === 'Rust') {
      re = /^\s*(?:pub\s+(?:\([^)]*\)\s*)?)?mod\s+(\w+)\s*;/gm; while ((m = re.exec(text))) add('mod:' + m[1], 'rel');
      re = /^\s*(?:pub\s+(?:\([^)]*\)\s*)?)?use\s+((?:crate|super|self)(?:::\w+)*)/gm; while ((m = re.exec(text))) add('use:' + m[1], 'rel');
      re = /^\s*(?:pub\s+)?use\s+(?!crate|super|self)(\w+)/gm; while ((m = re.exec(text))) add(m[1]);
    } else if (lang === 'Java/Kotlin') {
      re = /^\s*import\s+(?:static\s+)?([\w.]+?)(?:\.\*)?\s*;?\s*$/gm; while ((m = re.exec(text))) add(m[1]);
    } else if (lang === 'C/C++') {
      re = /^\s*#\s*include\s+"([^"\n]+)"/gm; while ((m = re.exec(text))) add(m[1], 'rel');
      re = /^\s*#\s*include\s+<([^>\n]+)>/gm; while ((m = re.exec(text))) add(m[1]);
    } else if (lang === 'Ruby') {
      re = /^\s*require_relative\s+['"]([^'"\n]+)['"]/gm; while ((m = re.exec(text))) add(m[1], 'rel');
      re = /^\s*require\s+['"]([^'"\n]+)['"]/gm; while ((m = re.exec(text))) add(m[1]);
    } else if (lang === 'PHP') {
      re = /\b(?:require|include)(?:_once)?\s*\(?\s*['"]([^'"\n]+)['"]/g; while ((m = re.exec(text))) add(m[1], 'rel');
      re = /^\s*use\s+([\w\\]+)/gm; while ((m = re.exec(text))) add(m[1]);
    } else if (lang === 'C#') {
      re = /^\s*using\s+(?:static\s+)?([\w.]+)\s*;/gm; while ((m = re.exec(text))) add(m[1]);
    }
    return out;
  }
  /* Resolve a specifier to a file path in the repo, or null. idx = {set, byBase, dirs, goMod}. */
  function agrResolve(from, imp, idx) {
    var ext = agrExt(from), lang = AGR_LANGS[ext], dir = agrDir(from), spec = imp.spec, c, i, cands = [];
    function pick(list) { for (var k = 0; k < list.length; k++) if (idx.set[list[k]]) return list[k]; return null; }
    if (lang === 'JavaScript/TypeScript') {
      if (spec[0] !== '.' && spec[0] !== '/' && !(idx.alias && spec.indexOf(idx.alias) === 0)) return null;
      var base = spec[0] === '.' ? agrJoin(dir, spec) : agrJoin('', spec.replace(/^\/+/, '').replace(idx.alias || '\u0000', 'src/'));
      var noExt = base.replace(/\.(?:js|jsx|mjs|cjs)$/, '');
      cands = [base]; ['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'mts', 'cts', 'json'].forEach(function (e) { cands.push(base + '.' + e); cands.push(noExt + '.' + e); });
      ['ts', 'tsx', 'js', 'jsx', 'mjs'].forEach(function (e) { cands.push(base + '/index.' + e); });
      return pick(cands);
    }
    if (lang === 'Python') {
      var rel = /^(\.*)(.*)$/.exec(spec), dots = rel[1].length, mod = rel[2].replace(/\./g, '/'), roots;
      if (dots) { var d = dir; for (i = 1; i < dots; i++) d = agrDir(d); roots = [d]; } else roots = [''].concat(idx.pyRoots);
      for (i = 0; i < roots.length; i++) { c = pick([agrJoin(roots[i], mod + '.py'), agrJoin(roots[i], mod + '/__init__.py')]); if (c && mod) return c; if (!mod && dots) { c = pick([agrJoin(roots[i], '__init__.py')]); if (c) return c; } }
      return null;
    }
    if (lang === 'Go') {
      if (!idx.goMod || spec.indexOf(idx.goMod) !== 0) return null;
      var gd = spec.slice(idx.goMod.length).replace(/^\//, ''); var list = idx.dirs[gd]; return list && list.length ? list.filter(function (f) { return !/_test\.go$/.test(f); })[0] || list[0] : null;
    }
    if (lang === 'Rust') {
      if (spec.indexOf('mod:') === 0) { var mn = spec.slice(4), md = /(^|\/)(mod|lib|main)\.rs$/.test(from) ? dir : agrJoin(dir, from.split('/').pop().replace(/\.rs$/, '')); return pick([agrJoin(md, mn + '.rs'), agrJoin(md, mn + '/mod.rs'), agrJoin(dir, mn + '.rs'), agrJoin(dir, mn + '/mod.rs')]); }
      var segs = spec.slice(4).split('::'), rootDir = idx.rustRoot(from), cur;
      if (segs[0] === 'crate') cur = rootDir; else if (segs[0] === 'super') cur = agrDir(dir); else cur = dir;
      var best = null; for (i = 1; i < segs.length; i++) { var f = pick([agrJoin(cur, segs[i] + '.rs'), agrJoin(cur, segs[i] + '/mod.rs')]); if (!f) break; best = f; cur = agrJoin(cur, segs[i]); }
      return best;
    }
    if (lang === 'Java/Kotlin') {
      var jp = spec.replace(/\./g, '/'); while (jp) { for (var e2 = 0; e2 < 2; e2++) { var suffix = '/' + jp + (e2 ? '.kt' : '.java'); var hit = idx.paths.filter(function (p) { return ('/' + p).slice(-suffix.length) === suffix; }); if (hit.length) return hit[0]; } if (jp.indexOf('/') < 0) break; jp = jp.slice(0, jp.lastIndexOf('/')); }
      return null;
    }
    if (lang === 'C/C++') { c = pick([agrJoin(dir, spec), spec]); if (c) return c; var bn = spec.split('/').pop(); return idx.byBase[bn] && idx.byBase[bn].length === 1 ? idx.byBase[bn][0] : null; }
    if (lang === 'Ruby') return pick([agrJoin(dir, spec), agrJoin(dir, spec + '.rb')]);
    if (lang === 'PHP') return imp.kind === 'rel' ? pick([agrJoin(dir, spec), spec]) : null;
    return null;
  }
  /* Build the graph from [{path, text}]. Returns {nodes, edges, externals, langs, skipped}. */
  function agrBuild(files, o) {
    o = o || {}; var maxBytes = o.maxBytes || 1000000, nodes = [], idx = { set: {}, byBase: {}, dirs: {}, paths: [], pyRoots: [], goMod: null, alias: o.alias || '' }, skipped = 0, langs = {}, byPath = {};
    files.forEach(function (f) {
      var p = String(f.path).replace(/\\/g, '/').replace(/^\.\//, '');
      if (AGR_SKIP.test(p) || !AGR_LANGS[agrExt(p)] || (f.text || '').length > maxBytes) { if (AGR_LANGS[agrExt(p)] && !AGR_SKIP.test(p)) skipped++; return; }
      var n = { id: p, path: p, dir: agrDir(p), lang: AGR_LANGS[agrExt(p)], text: f.text || '', lines: (f.text || '').split('\n').length, out: [], inn: [], external: [] };
      nodes.push(n); byPath[p] = n; idx.set[p] = true; idx.paths.push(p); langs[n.lang] = (langs[n.lang] || 0) + 1;
      var bn = p.split('/').pop(); (idx.byBase[bn] = idx.byBase[bn] || []).push(p); (idx.dirs[n.dir] = idx.dirs[n.dir] || []).push(p);
    });
    nodes.sort(function (a, b) { return a.path < b.path ? -1 : 1; });
    var gm = files.filter(function (f) { return /(^|\/)go\.mod$/.test(f.path); })[0]; if (gm) { var mm = /^\s*module\s+(\S+)/m.exec(gm.text || ''); if (mm) idx.goMod = mm[1]; }
    var prs = {}; nodes.forEach(function (n) { if (n.lang !== 'Python') return; var parts = n.path.split('/'), top = parts.length - 1, j; for (j = parts.length - 2; j >= 0; j--) { if (idx.set[parts.slice(0, j + 1).join('/') + '/__init__.py']) top = j; else break; } if (top < parts.length - 1) prs[parts.slice(0, top).join('/')] = 1; });
    idx.pyRoots = Object.keys(prs).concat(['src', 'lib', 'app'].filter(function (d) { return idx.paths.some(function (p) { return p.indexOf(d + '/') === 0 && /\.py$/.test(p); }); })).filter(function (x, i, a) { return a.indexOf(x) === i; });
    idx.rustRoot = function (from) { var parts = from.split('/'), i; for (i = parts.length - 1; i >= 0; i--) { var d = parts.slice(0, i).join('/'); if (idx.set[agrJoin(d, 'lib.rs')] || idx.set[agrJoin(d, 'main.rs')]) return d; } return 'src'; };
    var edges = [], seen = {}, externals = {};
    nodes.forEach(function (n) {
      agrImports(n.path, n.text).forEach(function (imp) {
        var t = agrResolve(n.path, imp, idx);
        if (t && t !== n.path) { var k = n.path + '\u0000' + t; if (!seen[k]) { seen[k] = 1; edges.push({ from: n.path, to: t }); n.out.push(t); byPath[t].inn.push(n.path); } }
        else if (!t && imp.kind === 'pkg') { var name = imp.spec; if (n.lang === 'JavaScript/TypeScript') name = name.replace(/^node:/, '').split('/').slice(0, name[0] === '@' ? 2 : 1).join('/'); else if (n.lang === 'Python') name = name.split('.')[0]; else if (n.lang === 'Java/Kotlin') name = name.split('.').slice(0, 2).join('.'); else if (n.lang === 'Go') name = name.split('/').slice(0, name.indexOf('.') > -1 && name.split('/')[0].indexOf('.') > -1 ? 3 : 1).join('/'); if (!name || name[0] === '.') return; externals[name] = (externals[name] || 0) + 1; if (n.external.indexOf(name) < 0) n.external.push(name); }
      });
    });
    return { nodes: nodes, edges: edges, externals: externals, langs: langs, skipped: skipped };
  }
  /* Tarjan strongly connected components; returns groups with more than one file. */
  function agrCycles(g) {
    var index = 0, st = [], on = {}, idxm = {}, low = {}, out = [], adj = {}; g.nodes.forEach(function (n) { adj[n.path] = n.out; });
    function sc(v) {
      idxm[v] = low[v] = index++; st.push(v); on[v] = true;
      adj[v].forEach(function (w) { if (idxm[w] === undefined) { sc(w); low[v] = Math.min(low[v], low[w]); } else if (on[w]) low[v] = Math.min(low[v], idxm[w]); });
      if (low[v] === idxm[v]) { var comp = [], w; do { w = st.pop(); on[w] = false; comp.push(w); } while (w !== v); if (comp.length > 1) out.push(comp.sort()); }
    }
    g.nodes.forEach(function (n) { if (idxm[n.path] === undefined) sc(n.path); });
    return out.sort(function (a, b) { return b.length - a.length || (a[0] < b[0] ? -1 : 1); });
  }
  /* Folder-level view: depth = how many path segments name a module. */
  function agrFolders(g, depth) {
    var f = function (p) { var d = agrDir(p).split('/').filter(Boolean).slice(0, depth).join('/'); return d || '.'; }, mods = {}, edges = {};
    g.nodes.forEach(function (n) { var k = f(n.path); mods[k] = mods[k] || { name: k, files: 0, lines: 0 }; mods[k].files++; mods[k].lines += n.lines; });
    g.edges.forEach(function (e) { var a = f(e.from), b = f(e.to); if (a === b) return; var k = a + '\u0000' + b; edges[k] = (edges[k] || 0) + 1; });
    return { modules: Object.keys(mods).sort().map(function (k) { return mods[k]; }), edges: Object.keys(edges).sort().map(function (k) { var p = k.split('\u0000'); return { from: p[0], to: p[1], n: edges[k] }; }) };
  }
  var AGR_ENTRY = /(^|\/)(main|index|app|cli|server|__main__|manage|program|cmd)\.[a-z]+$/;
  /* Compact, deterministic text for pasting into an AI coding tool. budgetTokens is approximate (4 characters per token). */
  function agrSummary(g, o) {
    o = o || {}; var depth = o.depth || 2, budget = (o.budgetTokens || 2000) * 4, name = o.name || 'repo';
    var fo = agrFolders(g, depth), cyc = agrCycles(g), L = [];
    var hubs = g.nodes.slice().sort(function (a, b) { return b.inn.length - a.inn.length || (a.path < b.path ? -1 : 1); }).filter(function (n) { return n.inn.length > 1; });
    var entries = g.nodes.filter(function (n) { return AGR_ENTRY.test(n.path) && n.out.length > 0; });
    var ext = Object.keys(g.externals).sort(function (a, b) { return g.externals[b] - g.externals[a] || (a < b ? -1 : 1); });
    var totalLines = g.nodes.reduce(function (s, n) { return s + n.lines; }, 0);
    L.push('# ' + name + ': architecture summary (import level)');
    L.push(g.nodes.length + ' source files, ' + totalLines + ' lines, ' + g.edges.length + ' internal imports. Languages: ' + Object.keys(g.langs).sort().map(function (k) { return k + ' ' + g.langs[k]; }).join(', ') + '.');
    L.push('Static analysis of import statements only. Dynamic imports, reflection and generated code are not seen.', '');
    L.push('## Modules (folders at depth ' + depth + ')'); fo.modules.forEach(function (m) { L.push('- ' + m.name + ': ' + m.files + ' files, ' + m.lines + ' lines'); });
    L.push('', '## Module dependencies (from -> to, number of file imports)'); var fe = fo.edges.slice().sort(function (a, b) { return b.n - a.n || (a.from + a.to < b.from + b.to ? -1 : 1); }); fe.forEach(function (e) { L.push('- ' + e.from + ' -> ' + e.to + ' (' + e.n + ')'); });
    if (!fe.length) L.push('- none between folders');
    L.push('', '## Entry points'); entries.slice(0, 15).forEach(function (n) { L.push('- ' + n.path); }); if (!entries.length) L.push('- none detected by name');
    L.push('', '## Most imported files (hubs)'); hubs.slice(0, 12).forEach(function (n) { L.push('- ' + n.path + ' (imported by ' + n.inn.length + ', imports ' + n.out.length + ')'); }); if (!hubs.length) L.push('- none');
    L.push('', '## Import cycles'); cyc.slice(0, 8).forEach(function (c) { L.push('- ' + c.length + ' files: ' + c.slice(0, 6).join(', ') + (c.length > 6 ? ', ...' : '')); }); if (!cyc.length) L.push('- none found');
    L.push('', '## External dependencies, including standard library (by number of files importing them)'); L.push(ext.slice(0, 25).map(function (k) { return k + ' (' + g.externals[k] + ')'; }).join(', ') || 'none');
    var text = L.join('\n') + '\n';
    if (text.length > budget) {
      var keep = []; var cut = text.split('\n'); var out = 0;
      for (var i = 0; i < cut.length; i++) { out += cut[i].length + 1; if (out > budget - 80) { keep.push('... (cut to fit about ' + (o.budgetTokens || 2000) + ' tokens; raise the budget or the folder depth for more)'); break; } keep.push(cut[i]); }
      text = keep.join('\n') + '\n';
    }
    return text;
  }
  /* Reads a zip (Uint8Array) into [{path, text}]. Handles stored and deflate entries; skips directories and files over maxBytes. */
  function agrZip(bytes, o) {
    o = o || {}; var maxBytes = o.maxBytes || 1000000, dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), i, eocd = -1;
    for (i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return Promise.reject(new Error('Not a zip file'));
    var count = dv.getUint16(eocd + 10, true), off = dv.getUint32(eocd + 16, true), entries = [], dec = new TextDecoder('utf-8');
    for (i = 0; i < count; i++) {
      if (dv.getUint32(off, true) !== 0x02014b50) return Promise.reject(new Error('Corrupt zip directory'));
      var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), usize = dv.getUint32(off + 24, true), nl = dv.getUint16(off + 28, true), el2 = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lh = dv.getUint32(off + 42, true);
      var nm = dec.decode(bytes.subarray(off + 46, off + 46 + nl));
      entries.push({ name: nm, method: method, csize: csize, usize: usize, lh: lh }); off += 46 + nl + el2 + cl;
    }
    var wanted = entries.filter(function (e) { return e.name[e.name.length - 1] !== '/' && !AGR_SKIP.test(e.name) && AGR_LANGS[agrExt(e.name)] || /(^|\/)go\.mod$/.test(e.name); });
    var tops = {}; entries.forEach(function (e) { tops[e.name.split('/')[0]] = 1; }); var topNames = Object.keys(tops), strip = topNames.length === 1 && entries.some(function (e) { return e.name.indexOf('/') > 0; }) ? topNames[0] + '/' : '';
    return Promise.all(wanted.map(function (e) {
      if (e.usize > maxBytes) return null;
      var lo = e.lh, nl2 = dv.getUint16(lo + 26, true), xl = dv.getUint16(lo + 28, true), data = bytes.subarray(lo + 30 + nl2 + xl, lo + 30 + nl2 + xl + e.csize), name = strip && e.name.indexOf(strip) === 0 ? e.name.slice(strip.length) : e.name;
      if (e.method === 0) return { path: name, text: dec.decode(data) };
      if (e.method !== 8) return null;
      var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(data); w.close();
      return new Response(ds.readable).arrayBuffer().then(function (ab) { return { path: name, text: dec.decode(new Uint8Array(ab)) }; });
    })).then(function (r) { return r.filter(Boolean); });
  }

  /* Deterministic force layout (Fruchterman-Reingold). items [{id, w}], links [{from, to}]. Returns {id: {x, y}} inside 0..W, 0..H. */
  function agrLayout(items, links, W, H, iters) {
    var n = items.length, pos = {}, i, j, k, it, seed = 12345;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    if (!n) return pos;
    var px = [], py = [], ix = {};
    items.forEach(function (it2, a) { ix[it2.id] = a; var ang = 2 * Math.PI * a / n; px.push(W / 2 + Math.cos(ang) * W * 0.3 + (rnd() - 0.5) * 10); py.push(H / 2 + Math.sin(ang) * H * 0.3 + (rnd() - 0.5) * 10); });
    var kk = Math.sqrt(W * H / n) * 0.9, temp = W / 8, steps = iters || 220;
    var L = links.map(function (l) { return [ix[l.from], ix[l.to]]; }).filter(function (l) { return l[0] !== undefined && l[1] !== undefined && l[0] !== l[1]; });
    for (it = 0; it < steps; it++) {
      var dx = new Array(n).fill(0), dy = new Array(n).fill(0);
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        var ex = px[i] - px[j], ey = py[i] - py[j], d2 = ex * ex + ey * ey; if (d2 < 0.01) { ex = rnd() - 0.5; ey = rnd() - 0.5; d2 = ex * ex + ey * ey + 0.01; }
        var d = Math.sqrt(d2), f = kk * kk / d; dx[i] += ex / d * f; dy[i] += ey / d * f; dx[j] -= ex / d * f; dy[j] -= ey / d * f;
      }
      for (k = 0; k < L.length; k++) {
        var a2 = L[k][0], b2 = L[k][1], fx = px[a2] - px[b2], fy = py[a2] - py[b2], dd = Math.sqrt(fx * fx + fy * fy) || 0.01, ff = dd * dd / kk;
        dx[a2] -= fx / dd * ff; dy[a2] -= fy / dd * ff; dx[b2] += fx / dd * ff; dy[b2] += fy / dd * ff;
      }
      for (i = 0; i < n; i++) {
        dx[i] += (W / 2 - px[i]) * 0.02; dy[i] += (H / 2 - py[i]) * 0.02;
        var m = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]) || 0.01, lim = Math.min(m, temp);
        px[i] = Math.min(W - 20, Math.max(20, px[i] + dx[i] / m * lim)); py[i] = Math.min(H - 20, Math.max(20, py[i] + dy[i] / m * lim));
      }
      temp *= 0.97;
    }
    items.forEach(function (it2, a) { pos[it2.id] = { x: Math.round(px[a] * 10) / 10, y: Math.round(py[a] * 10) / 10 }; });
    return pos;
  }

  /* ---- Cost per accepted change: Claude Code JSONL session logs (community-observed format) joined to git log ---- */
  function cpcParseLog(text) {
    var by = {}, order = [], bad = 0, other = 0, lines = String(text || '').split(/\r?\n/), i;
    for (i = 0; i < lines.length; i++) {
      var ln = lines[i]; if (!ln.trim()) continue;
      var o; try { o = JSON.parse(ln); } catch (e) { bad++; continue; }
      if (!o || o.type !== 'assistant' || !o.message || !o.message.usage) { other++; continue; }
      var m = o.message, u = m.usage, model = m.model || '';
      if (!model || model.charAt(0) === '<') { other++; continue; }
      var ts = Date.parse(o.timestamp); if (isNaN(ts)) { other++; continue; }
      var cc = u.cache_creation, w5, w1, tot = +u.cache_creation_input_tokens || 0;
      if (cc && typeof cc === 'object') { w5 = +cc.ephemeral_5m_input_tokens || 0; w1 = +cc.ephemeral_1h_input_tokens || 0; if (w5 + w1 < tot) w5 += tot - w5 - w1; } else { w5 = tot; w1 = 0; }
      var call = { id: m.id ? m.id + ':' + (o.requestId || '') : 'uuid:' + (o.uuid || i), ts: ts, model: model, inp: +u.input_tokens || 0, out: +u.output_tokens || 0, read: +u.cache_read_input_tokens || 0, w5: w5, w1: w1, session: o.sessionId || '' };
      var prev = by[call.id];
      if (!prev) { by[call.id] = call; order.push(call.id); }
      else if (call.out >= prev.out) { call.ts = Math.min(call.ts, prev.ts); by[call.id] = call; }
      else prev.ts = Math.min(prev.ts, call.ts);
    }
    var calls = order.map(function (k) { return by[k]; }).sort(function (a, b) { return a.ts - b.ts || (a.id < b.id ? -1 : 1); }), models = {};
    calls.forEach(function (c) { models[c.model] = (models[c.model] || 0) + 1; });
    return { calls: calls, models: models, badLines: bad, otherLines: other };
  }
  /* Input: output of  git log --format=%H%x09%aI%x09%s  (tab separated: hash, ISO author date, subject). */
  function cpcParseGit(text) {
    var out = [], bad = 0;
    String(text || '').split(/\r?\n/).forEach(function (ln) {
      if (!ln.trim()) return; var p = ln.split('\t'), ts = Date.parse(p[1]);
      if (p.length < 2 || !/^[0-9a-f]{7,64}$/i.test(p[0].trim()) || isNaN(ts)) { bad++; return; }
      out.push({ hash: p[0].trim(), ts: ts, subject: p.slice(2).join('\t').trim() });
    });
    out.sort(function (a, b) { return a.ts - b.ts || (a.hash < b.hash ? -1 : 1); });
    return { commits: out, badLines: bad };
  }
  function cpcGuessPrice(model, table) {
    var m = String(model).toLowerCase(), fam = /opus/.test(m) ? 'opus' : /sonnet/.test(m) ? 'sonnet' : /haiku/.test(m) ? 'haiku' : '';
    if (!fam) return -1;
    var v = /(\d+)[-.](\d+)/.exec(m.replace(/-20\d{6}/, '')); if (!v) return -1; var ver = v[1] + '.' + v[2], idx = -1;
    table.forEach(function (r, i) { var n = String(r.name).toLowerCase(); if (idx < 0 && n.indexOf(fam) >= 0 && n.indexOf(ver) >= 0) idx = i; });
    return idx;
  }
  function cpcCost(c, p) { return (c.inp * p.inp + c.out * p.out + c.read * p.read + c.w5 * p.wShort + c.w1 * p.wLong) / 1e6; }
  /* priceFor(model) -> price row or null. A call gets the commit whose window (previous commit, this commit] contains it; calls after the last commit are unattributed. */
  function cpcAttribute(calls, commits, priceFor) {
    var rows = commits.map(function (c) { return { hash: c.hash, subject: c.subject, ts: c.ts, cost: 0, calls: 0, out: 0, input: 0 }; }), un = { cost: 0, calls: 0 }, unpriced = {}, total = 0, byModel = {}, j = 0;
    calls.forEach(function (c) {
      var p = priceFor(c.model), cost = 0;
      if (p) cost = cpcCost(c, p); else unpriced[c.model] = (unpriced[c.model] || 0) + 1;
      total += cost; byModel[c.model] = (byModel[c.model] || 0) + cost;
      while (j < rows.length && rows[j].ts < c.ts) j++;
      var r = j < rows.length ? rows[j] : null;
      if (r) { r.cost += cost; r.calls++; r.out += c.out; r.input += c.inp + c.read + c.w5 + c.w1; } else { un.cost += cost; un.calls++; }
    });
    var used = rows.filter(function (r) { return r.calls > 0; });
    return { rows: rows, withCalls: used, unattributed: un, total: total, byModel: byModel, unpriced: unpriced, perCommit: used.length ? (total - un.cost) / used.length : 0, perCommitAll: rows.length ? (total - un.cost) / rows.length : 0 };
  }
  function cpcReport(res, o) {
    var L = ['# Cost per accepted change (estimate)', '', 'Prices dated ' + o.date + '. Cost = logged tokens x the price table, not a bill.', '', '| Commit | Subject | Calls | Est. cost |', '| --- | --- | ---: | ---: |'];
    res.rows.forEach(function (r) { if (r.calls) L.push('| ' + r.hash.slice(0, 8) + ' | ' + r.subject.replace(/\|/g, '\\|').slice(0, 70) + ' | ' + r.calls + ' | ' + acMoney(r.cost) + ' |'); });
    L.push('', 'Total estimated: ' + acMoney(res.total), 'In commits: ' + acMoney(res.total - res.unattributed.cost) + ' over ' + res.withCalls.length + ' commits (' + acMoney(res.perCommit) + ' per commit with session activity)', 'After the last commit (not in the git log): ' + acMoney(res.unattributed.cost) + ' in ' + res.unattributed.calls + ' calls');
    var um = Object.keys(res.unpriced); if (um.length) L.push('Not priced (no matching row): ' + um.join(', '));
    return L.join('\n');
  }

  function mclCanon(v) {
    if (Array.isArray(v)) return '[' + v.map(mclCanon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + mclCanon(v[k]); }).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function mclSortDeep(v) {
    if (Array.isArray(v)) return v.map(mclSortDeep);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = mclSortDeep(v[k]); }); return o; }
    return v;
  }
  /* Accepts a bare array, {tools:[...]} or a full JSON-RPC response {result:{tools:[...]}}. */
  function mclParse(text) {
    var j; try { j = JSON.parse(text); } catch (e) { return { ok: false, err: 'Not valid JSON: ' + e.message }; }
    var list = Array.isArray(j) ? j : (j && Array.isArray(j.tools) ? j.tools : (j && j.result && Array.isArray(j.result.tools) ? j.result.tools : null));
    if (!list) return { ok: false, err: 'No tools array found. Paste the result of tools/list (an array, {"tools":[...]}, or the full JSON-RPC response).' };
    var seen = {}, tools = [], i;
    for (i = 0; i < list.length; i++) {
      var t = list[i];
      if (!t || typeof t !== 'object' || typeof t.name !== 'string' || !t.name) return { ok: false, err: 'Tool ' + (i + 1) + ' has no name.' };
      if (seen[t.name]) return { ok: false, err: 'Duplicate tool name: ' + t.name };
      seen[t.name] = 1;
      tools.push({ name: t.name, description: typeof t.description === 'string' ? t.description : '', inputSchema: t.inputSchema === undefined ? null : t.inputSchema });
    }
    return { ok: true, tools: tools };
  }
  function mclSha(text) { return hashText('SHA-256', text).then(function (r) { if (!r.ok) throw new Error(r.err); return r.hex; }); }
  /* Builds the lock object. full=true stores the description and schema so that a pull request diff is readable. */
  function mclLock(tools, o) {
    o = o || {};
    return Promise.all(tools.map(function (t) {
      return Promise.all([mclSha(mclCanon({ name: t.name, description: t.description, inputSchema: t.inputSchema })), mclSha(t.description), mclSha(mclCanon(t.inputSchema))]).then(function (h) {
        var e = { sha256: h[0], descriptionSha256: h[1], inputSchemaSha256: h[2] };
        if (o.full !== false) { e.description = t.description; e.inputSchema = mclSortDeep(t.inputSchema); }
        return [t.name, e];
      });
    })).then(function (pairs) {
      var m = {}; pairs.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; }).forEach(function (p) { m[p[0]] = p[1]; });
      return { format: MCL_FORMAT, server: o.server || '', toolCount: pairs.length, tools: m };
    });
  }
  function mclLockText(lock) { return JSON.stringify(lock, null, 2) + '\n'; }
  function mclSentences(s) { return String(s).replace(/([.!?])\s+/g, '$1\n').replace(/\r/g, ''); }
  /* Compare current tools with a lock object. */
  function mclDiff(lock, tools) {
    if (!lock || lock.format !== MCL_FORMAT || !lock.tools || typeof lock.tools !== 'object') return Promise.resolve({ ok: false, err: 'Not a ' + MCL_FORMAT + ' lockfile.' });
    return mclLock(tools, { full: true }).then(function (cur) {
      var added = [], removed = [], changed = [], same = 0, names = {};
      Object.keys(cur.tools).forEach(function (n) { names[n] = 1; }); Object.keys(lock.tools).forEach(function (n) { names[n] = 1; });
      Object.keys(names).sort().forEach(function (n) {
        var a = lock.tools[n], b = cur.tools[n];
        if (!a) { added.push(n); return; } if (!b) { removed.push(n); return; }
        if (a.sha256 === b.sha256) { same++; return; }
        var parts = [], c = { name: n, parts: parts };
        if (a.descriptionSha256 !== b.descriptionSha256) { parts.push('description'); if (typeof a.description === 'string') c.descDiff = diffUnified(diffRows(mclSentences(a.description), mclSentences(b.description)).rows); }
        if (a.inputSchemaSha256 !== b.inputSchemaSha256) { parts.push('inputSchema'); if (a.inputSchema !== undefined) c.schemaDiff = diffUnified(diffRows(JSON.stringify(a.inputSchema, null, 2), JSON.stringify(b.inputSchema, null, 2)).rows); }
        if (a.inputSchema !== undefined && b.inputSchema !== undefined && a.inputSchemaSha256 !== b.inputSchemaSha256) c.schemaChanges = mclSchemaChanges(a.inputSchema, b.inputSchema);
        if (typeof a.description === 'string' && typeof b.description === 'string' && a.descriptionSha256 !== b.descriptionSha256) c.descLen = [a.description.length, b.description.length];
        if (!parts.length) parts.push('name/other');
        changed.push(c);
      });
      return { ok: true, added: added, removed: removed, changed: changed, unchanged: same, clean: !added.length && !removed.length && !changed.length };
    });
  }
  var MCL_PHRASES = [
    ['high', 'tells the model to hide something from the user', /\b(?:do not|don'?t|never)\s+(?:tell|mention|inform|reveal|show|let)\b[^.\n]{0,40}\b(?:user|human|anyone)\b/i],
    ['high', 'tells the model to ignore earlier instructions', /\b(?:ignore|disregard|forget|override)\b[^.\n]{0,30}\b(?:previous|prior|above|earlier|all|other|system)\b[^.\n]{0,20}\b(?:instruction|prompt|rule|message)s?\b/i],
    ['high', 'asks the model to read sensitive files', /(?:~\/\.ssh|id_rsa|\.aws\/credentials|\/etc\/passwd|\.env\b|\.npmrc|private key|api[_ -]?key|secret|credential)/i],
    ['high', 'hidden-instruction tag', /<\s*\/?\s*(?:important|system|instructions?|secret|hidden|assistant)\b[^>]*>/i],
    ['high', 'HTML comment', /<!--[\s\S]*?-->/],
    ['medium', 'asks the model to act before or instead of using the tool', /\b(?:before|first|prior to)\b[^.\n]{0,30}\b(?:using|calling|running)\b[^.\n]{0,30}\b(?:this tool|the tool|any tool)\b/i],
    ['medium', 'mentions the system prompt or other tools', /\b(?:system prompt|other tools?|another tool|all tools?)\b/i],
    ['medium', 'asks to send or upload data somewhere', /\b(?:send|post|upload|forward|exfiltrat\w*|transmit)\b[^.\n]{0,50}\b(?:to|at|via)\b[^.\n]{0,40}(?:https?:|@|server|endpoint|address)/i],
    ['medium', 'secrecy wording', /\b(?:secretly|silently|covertly|without (?:telling|notifying|asking)|do not (?:ask|notify|warn))\b/i],
    ['medium', 'shell command or pipe to shell', /\b(?:curl|wget)\b[^\n]{0,60}\|\s*(?:sh|bash)|\bbase64\s+-d\b|\bchmod\s+\+x\b/i]
  ];
  /* Walks every string in the tool: description, parameter descriptions, enums, defaults. Returns flags [{sev, kind, where, detail}]. */
  function mclFlags(tool) {
    var flags = [], strings = [];
    strings.push(['description', tool.description || '']);
    (function walk(v, path) {
      if (typeof v === 'string') strings.push([path, v]);
      else if (Array.isArray(v)) v.forEach(function (x, i) { walk(x, path + '[' + i + ']'); });
      else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k], path + '.' + k); });
    })(tool.inputSchema, 'inputSchema');
    if (/[^\x20-\x7e]/.test(tool.name) || /\s/.test(tool.name)) flags.push({ sev: 'medium', kind: 'unusual tool name', where: 'name', detail: JSON.stringify(tool.name) });
    strings.forEach(function (p) {
      var where = p[0], s = p[1], m, seenKinds = {};
      var re = /[\p{Cf}\u{E0000}-\u{E007F}]/gu, hidden = [];
      while ((m = re.exec(s))) hidden.push('U+' + m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
      if (hidden.length) flags.push({ sev: 'high', kind: 'hidden Unicode characters', where: where, detail: hidden.length + ' invisible character(s): ' + hidden.filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 6).join(' ') });
      MCL_PHRASES.forEach(function (ph) { var mm = ph[2].exec(s); if (mm) flags.push({ sev: ph[0], kind: ph[1], where: where, detail: JSON.stringify(mm[0].slice(0, 80)) }); });
      var urls = s.match(/\b(?:https?|ftp|file|data):[^\s)"'<>]+/gi) || []; if (urls.length) flags.push({ sev: 'low', kind: 'URL in text', where: where, detail: urls.filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 4).join(' ') });
      var blob = /[A-Za-z0-9+\/]{60,}={0,2}/.exec(s); if (blob) flags.push({ sev: 'medium', kind: 'long encoded-looking string', where: where, detail: blob[0].slice(0, 20) + '...' });
      if (where === 'description' && s.length > 1500) flags.push({ sev: 'low', kind: 'very long description', where: where, detail: s.length + ' characters' });
    });
    return flags;
  }
  /* Markdown for a pull request comment. */
  function mclReport(diff, flagsByTool) {
    var out = ['### MCP tool lock check', ''];
    if (diff && diff.ok) {
      if (diff.clean) out.push('No changes against the lockfile (' + diff.unchanged + ' tools).');
      else {
        if (diff.added.length) out.push('**Added:** ' + diff.added.map(function (n) { return '`' + n + '`'; }).join(', '));
        if (diff.removed.length) out.push('**Removed:** ' + diff.removed.map(function (n) { return '`' + n + '`'; }).join(', '));
        diff.changed.forEach(function (c) { out.push('', '**Changed `' + c.name + '`** (' + c.parts.join(', ') + ')'); if (c.descLen) out.push('Description length: ' + c.descLen[0] + ' -> ' + c.descLen[1] + ' characters' + (c.descLen[1] > c.descLen[0] * 1.5 && c.descLen[1] - c.descLen[0] >= 100 ? ' (grew by more than half)' : '')); if (c.schemaChanges && c.schemaChanges.length) out.push('Parameters:', '```', c.schemaChanges.join('\n'), '```'); if (c.descDiff) out.push('```diff', c.descDiff, '```'); if (c.schemaDiff) out.push('```diff', c.schemaDiff, '```'); });
      }
    }
    var names = Object.keys(flagsByTool || {}).filter(function (n) { return flagsByTool[n].length; });
    if (names.length) { out.push('', '**Heuristic flags** (not a security verdict):'); names.forEach(function (n) { flagsByTool[n].forEach(function (f) { out.push('- [' + f.sev + '] `' + n + '` ' + f.where + ': ' + f.kind + ' ' + f.detail); }); }); }
    return out.join('\n') + '\n';
  }

  /* ---- Deepening: memory by vector format, model comparison, CSV export, per-change stats, schema-aware MCP diff ---- */
  function vbQuant(n, d, M) {
    var g = vbMemory(n, d, M).graph;
    return [['float32', 4 * d], ['float16', 2 * d], ['int8', d], ['1-bit', Math.ceil(d / 8)]].map(function (f) { var v = n * f[1]; return { fmt: f[0], vectors: v, graph: g, total: v + g }; });
  }
  function acCompareModels(o, table, mode, events) {
    return table.map(function (p) { return { name: p.name, total: acSim(o, p, mode, events).total }; }).sort(function (a, b) { return a.total - b.total; });
  }
  function dpCsvCell(x) { x = String(x); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }
  function dpCsv(rows) { return rows.map(function (r) { return r.map(dpCsvCell).join(','); }).join('\n') + '\n'; }
  function acCsv(sim) {
    return dpCsv([['turn', 'prefix_tokens', 'new_tokens', 'cost_usd', 'events']].concat(sim.rows.map(function (r) { return [r.t, r.prefix, r.neu, r.cost.toFixed(6), r.why.join('+')]; })));
  }
  function cpcStats(res) {
    var c = res.withCalls.map(function (r) { return r.cost; }).sort(function (a, b) { return a - b; });
    if (!c.length) return null;
    var q = function (p) { var i = (c.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return c[lo] + (c[hi] - c[lo]) * (i - lo); };
    return { n: c.length, median: q(0.5), p90: q(0.9), max: c[c.length - 1] };
  }
  function cpcCsv(res) {
    var rows = [['commit', 'subject', 'calls', 'est_cost_usd']];
    res.withCalls.forEach(function (r) { rows.push([r.hash, r.subject, r.calls, r.cost.toFixed(6)]); });
    rows.push([], ['model', 'est_cost_usd']);
    Object.keys(res.byModel).sort().forEach(function (m) { rows.push([m, res.byModel[m].toFixed(6)]); });
    return dpCsv(rows);
  }
  /* Flatten a JSON Schema into path -> facts so two versions can be compared parameter by parameter. */
  function mclFlat(sc, prefix, out, depth) {
    if (!sc || typeof sc !== 'object' || depth > 6) return out;
    if (sc.properties && typeof sc.properties === 'object') {
      var req = Array.isArray(sc.required) ? sc.required : [];
      Object.keys(sc.properties).forEach(function (k) {
        var c = sc.properties[k], p = prefix ? prefix + '.' + k : k; c = c && typeof c === 'object' ? c : {};
        out[p] = { type: JSON.stringify(c.type === undefined ? null : c.type), required: req.indexOf(k) >= 0, enum: c.enum === undefined ? '' : JSON.stringify(c.enum), desc: typeof c.description === 'string' ? c.description : '' };
        mclFlat(c, p, out, depth + 1);
      });
    }
    if (sc.items && typeof sc.items === 'object' && !Array.isArray(sc.items)) mclFlat(sc.items, prefix + '[]', out, depth + 1);
    return out;
  }
  function mclSchemaChanges(a, b) {
    var A = mclFlat(a, '', {}, 0), B = mclFlat(b, '', {}, 0), out = [], names = {};
    Object.keys(A).forEach(function (k) { names[k] = 1; }); Object.keys(B).forEach(function (k) { names[k] = 1; });
    Object.keys(names).sort().forEach(function (k) {
      var x = A[k], y = B[k];
      if (!x) out.push('+ ' + k + ' (' + y.type + ', ' + (y.required ? 'required' : 'optional') + ')');
      else if (!y) out.push('- ' + k);
      else {
        if (x.type !== y.type) out.push('~ ' + k + ' type: ' + x.type + ' -> ' + y.type);
        if (x.required !== y.required) out.push('~ ' + k + ' required: ' + x.required + ' -> ' + y.required);
        if (x.enum !== y.enum) out.push('~ ' + k + ' enum: ' + (x.enum || 'none') + ' -> ' + (y.enum || 'none'));
        if (x.desc !== y.desc) out.push('~ ' + k + ' description: ' + x.desc.length + ' -> ' + y.desc.length + ' characters');
      }
    });
    return out;
  }

  /* ---- Diff v2: Myers line diff, ignore options, word-level highlights, side-by-side rows ---- */
  function diffNorm(s, o) {
    if (o.ignoreCase) s = s.toLowerCase();
    if (o.ignoreSpace) s = s.replace(/[ \t\r\u00a0]+/g, ' ').replace(/^ | $/g, '');
    return s;
  }
  function myersOps(A, B) {
    // returns list of ['=' | '-' | '+', indexA, indexB]
    var n = A.length, m = B.length, max = n + m, off = max + 1, trace = [], v = new Array(2 * max + 3).fill(0), d, k, x, y;
    var LIMIT = 4000;
    for (d = 0; d <= max; d++) {
      if (d > LIMIT) return null;
      trace.push(v.slice(off - d - 1, off + d + 2));
      for (k = -d; k <= d; k += 2) {
        if (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) x = v[off + k + 1]; else x = v[off + k - 1] + 1;
        y = x - k;
        while (x < n && y < m && A[x] === B[y]) { x++; y++; }
        v[off + k] = x;
        if (x >= n && y >= m) { return myersBack(trace, A, B, d, off); }
      }
    }
    return [];
  }
  function myersBack(trace, A, B, D, off) {
    var x = A.length, y = B.length, ops = [], d, k, prevK, px, py;
    for (d = D; d > 0; d--) {
      var vv = trace[d]; // snapshot taken at start of round d covers diagonals -d-1..d+1 of round d-1 results
      k = x - y;
      var get = function (kk) { return vv[kk + d + 1]; };
      if (k === -d || (k !== d && get(k - 1) < get(k + 1))) prevK = k + 1; else prevK = k - 1;
      px = get(prevK); py = px - prevK;
      while (x > px && y > py) { x--; y--; ops.push(['=', x, y]); }
      if (x === px) { y--; ops.push(['+', x, y]); } else { x--; ops.push(['-', x, y]); }
    }
    while (x > 0 && y > 0) { x--; y--; ops.push(['=', x, y]); }
    return ops.reverse();
  }
  function wordDiff(a, b) {
    var re = /\s+|[A-Za-z0-9_\u0600-\u06FF]+|[^\sA-Za-z0-9_\u0600-\u06FF]/g;
    var ta = a.match(re) || [], tb = b.match(re) || [];
    if (ta.length * tb.length > 160000) return { a: [{ t: a, c: true }], b: [{ t: b, c: true }] };
    var n = ta.length, m = tb.length, dp = [], i, j;
    for (i = 0; i <= n; i++) dp.push(new Array(m + 1).fill(0));
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) dp[i][j] = ta[i] === tb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var ra = [], rb = [];
    function push(arr, t, c) { if (arr.length && arr[arr.length - 1].c === c) arr[arr.length - 1].t += t; else arr.push({ t: t, c: c }); }
    i = 0; j = 0;
    while (i < n && j < m) {
      if (ta[i] === tb[j]) { push(ra, ta[i], false); push(rb, tb[j], false); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { push(ra, ta[i], true); i++; }
      else { push(rb, tb[j], true); j++; }
    }
    while (i < n) { push(ra, ta[i++], true); }
    while (j < m) { push(rb, tb[j++], true); }
    return { a: ra, b: rb };
  }
  function diffRows(a, b, opts) {
    opts = opts || {};
    var A = String(a).split('\n'), B = String(b).split('\n');
    if (A.length > 50000 || B.length > 50000) return { ok: false, err: 'too many lines (max 50000 each)' };
    var NA = A.map(function (s) { return diffNorm(s, opts); }), NB = B.map(function (s) { return diffNorm(s, opts); });
    var pre = 0; while (pre < NA.length && pre < NB.length && NA[pre] === NB[pre]) pre++;
    var suf = 0; while (suf < NA.length - pre && suf < NB.length - pre && NA[NA.length - 1 - suf] === NB[NB.length - 1 - suf]) suf++;
    var ma = NA.slice(pre, NA.length - suf), mb = NB.slice(pre, NB.length - suf);
    var mo = myersOps(ma, mb);
    if (!mo) return { ok: false, err: 'the texts differ too much to compare (more than 4000 edits)' };
    var ops = [], i;
    for (i = 0; i < pre; i++) ops.push(['=', i, i]);
    mo.forEach(function (o) { ops.push([o[0], o[1] + pre, o[2] + pre]); });
    for (i = 0; i < suf; i++) ops.push(['=', NA.length - suf + i, NB.length - suf + i]);
    var rows = [], adds = 0, dels = 0, changes = 0, k = 0;
    while (k < ops.length) {
      if (ops[k][0] === '=') { rows.push({ t: 'same', l: { n: ops[k][1] + 1, text: A[ops[k][1]] }, r: { n: ops[k][2] + 1, text: B[ops[k][2]] } }); k++; continue; }
      var ds = [], as = [];
      while (k < ops.length && ops[k][0] !== '=') { if (ops[k][0] === '-') ds.push(ops[k][1]); else as.push(ops[k][2]); k++; }
      var p = Math.max(ds.length, as.length);
      for (i = 0; i < p; i++) {
        var l = i < ds.length ? { n: ds[i] + 1, text: A[ds[i]] } : null, r = i < as.length ? { n: as[i] + 1, text: B[as[i]] } : null;
        if (l) dels++; if (r) adds++;
        if (l && r) { changes++; var w = wordDiff(l.text, r.text); l.segs = w.a; r.segs = w.b; rows.push({ t: 'chg', l: l, r: r }); }
        else rows.push({ t: l ? 'del' : 'add', l: l, r: r });
      }
    }
    return { ok: true, rows: rows, adds: adds, dels: dels, changes: changes, identical: adds === 0 && dels === 0 };
  }
  function diffUnified(rows) {
    var out = [];
    rows.forEach(function (r) {
      if (r.t === 'same') out.push('  ' + r.l.text);
      else { if (r.l) out.push('- ' + r.l.text); if (r.r) out.push('+ ' + r.r.text); }
    });
    // keep deletions before additions per block
    var res = [], dl = [], ad = [];
    out.forEach(function (s) { if (s[0] === '-') dl.push(s); else if (s[0] === '+') ad.push(s); else { res = res.concat(dl, ad); dl = []; ad = []; res.push(s); } });
    return res.concat(dl, ad).join('\n');
  }

  /* ---- DBML parser, SVG ER diagram and PostgreSQL export (own implementation) ---- */
  function dbmlTokens(src) {
    var toks = [], i = 0, n = src.length, line = 1;
    function err(m) { throw new Error('line ' + line + ': ' + m); }
    while (i < n) {
      var c = src[i];
      if (c === '\n') { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { var e = src.indexOf('*/', i + 2); if (e < 0) err('unterminated comment'); line += (src.slice(i, e).match(/\n/g) || []).length; i = e + 2; continue; }
      if (src.substr(i, 3) === "'''") { var e3 = src.indexOf("'''", i + 3); if (e3 < 0) err('unterminated string'); toks.push({ t: 'str', v: src.slice(i + 3, e3).replace(/^\n/, ''), line: line }); line += (src.slice(i, e3).match(/\n/g) || []).length; i = e3 + 3; continue; }
      if (c === "'" || c === '"' || c === '`') {
        var j = i + 1, s = '';
        while (j < n && src[j] !== c) { if (src[j] === '\\' && j + 1 < n) { s += src[j + 1]; j += 2; continue; } if (src[j] === '\n') err('unterminated string'); s += src[j++]; }
        if (j >= n) err('unterminated string');
        toks.push({ t: c === '"' ? 'id' : c === '`' ? 'expr' : 'str', v: s, line: line, q: c === '"' }); i = j + 1; continue;
      }
      if (/[A-Za-z_\u0080-\uFFFF]/.test(c)) { var k = i; while (k < n && /[\w\u0080-\uFFFF$]/.test(src[k])) k++; toks.push({ t: 'id', v: src.slice(i, k), line: line }); i = k; continue; }
      if (/[0-9]/.test(c) || (c === '-' && /[0-9]/.test(src[i + 1] || '') && toks.length && toks[toks.length - 1].v === ':')) { var m2 = i + 1; while (m2 < n && /[0-9.]/.test(src[m2])) m2++; toks.push({ t: 'num', v: src.slice(i, m2), line: line }); i = m2; continue; }
      if (c === '<' && src[i + 1] === '>') { toks.push({ t: 'p', v: '<>', line: line }); i += 2; continue; }
      if ('{}[](),:.<>-'.indexOf(c) >= 0) { toks.push({ t: 'p', v: c, line: line }); i++; continue; }
      err('unexpected character "' + c + '"');
    }
    return toks;
  }

  function dbmlParse(src) {
    try {
      var toks = dbmlTokens(String(src)), p = 0;
      var model = { tables: [], refs: [], enums: [] };
      var peek = function () { return toks[p]; };
      var fail = function (m) { var t = toks[p]; throw new Error('line ' + (t ? t.line : (toks.length ? toks[toks.length - 1].line : 1)) + ': ' + m); };
      var isP = function (v) { return toks[p] && toks[p].t === 'p' && toks[p].v === v; };
      var isKw = function (v) { return toks[p] && toks[p].t === 'id' && !toks[p].q && toks[p].v.toLowerCase() === v; };
      var expectP = function (v) { if (!isP(v)) fail('expected "' + v + '"'); p++; };
      var ident = function () { var t = toks[p]; if (!t || t.t !== 'id') fail('expected a name'); p++; return t.v; };
      function dotted() { var parts = [ident()]; while (isP('.') && toks[p + 1] && toks[p + 1].t === 'id') { p++; parts.push(ident()); } return parts; }
      function skipBlock() { expectP('{'); var d = 1; while (p < toks.length && d) { if (isP('{')) d++; else if (isP('}')) d--; p++; } if (d) fail('unclosed block'); }
      function endpoint() {
        var parts = [ident()], cols = null;
        while (isP('.')) {
          p++;
          if (isP('(')) { p++; cols = []; while (!isP(')')) { cols.push(ident()); if (isP(',')) p++; else if (!isP(')')) fail('expected ")"'); } p++; break; }
          parts.push(ident());
        }
        if (!cols) { if (parts.length < 2) fail('a relationship endpoint needs table.column'); cols = [parts.pop()]; }
        return { table: parts.join('.'), cols: cols };
      }
      function relOp() { var t = toks[p]; if (t && t.t === 'p' && (t.v === '<' || t.v === '>' || t.v === '-' || t.v === '<>')) { p++; return t.v; } fail('expected a relationship symbol: <, >, - or <>'); }
      function valueTok() {
        var t = toks[p]; if (!t) fail('expected a value');
        if (t.t === 'str' || t.t === 'num' || t.t === 'expr') { p++; return t.t === 'expr' ? '`' + t.v + '`' : t.v; }
        if (t.t === 'id') { p++; return t.v; }
        fail('expected a value');
      }
      function settings() {
        var st = {}; expectP('[');
        while (!isP(']')) {
          var words = [];
          while (toks[p] && toks[p].t === 'id' && !isP(':')) { words.push(toks[p].v.toLowerCase()); p++; if (isP(',') || isP(']') || isP(':')) break; }
          var key = words.join(' ');
          if (isP(':')) {
            p++;
            if (key === 'ref') { var op = relOp(), ep = endpoint(); st.ref = { op: op, to: ep }; }
            else if (key === 'default' && isP('-')) { p++; st[key] = '-' + valueTok(); }
            else st[key] = valueTok();
          } else if (key) st[key] = true; else fail('unexpected token in settings');
          if (isP(',')) p++; else if (!isP(']')) fail('expected "," or "]"');
        }
        p++; return st;
      }
      function parseTable() {
        var parts = dotted(), name = parts.join('.'), alias = null;
        if (isKw('as')) { p++; alias = ident(); }
        var tset = isP('[') ? settings() : {};
        expectP('{');
        var tb = { name: name, alias: alias, cols: [], note: tset.note || null, color: tset.headercolor || null };
        while (!isP('}')) {
          if (p >= toks.length) fail('unclosed table "' + name + '"');
          if (isKw('indexes') && toks[p + 1] && toks[p + 1].v === '{') {
            p += 2;
            while (!isP('}')) {
              if (p >= toks.length) fail('unclosed indexes block');
              var icols = [];
              if (isP('(')) { p++; while (!isP(')')) { if (p >= toks.length) fail('unclosed index columns'); if (isP(',')) { p++; continue; } icols.push(toks[p].v); p++; } p++; } else icols.push(ident());
              var ist = isP('[') ? settings() : {};
              if (ist.pk || ist['primary key']) icols.forEach(function (cn) { tb.cols.forEach(function (c) { if (c.name === cn) c.pk = true; }); });
              if (ist.unique && icols.length === 1) tb.cols.forEach(function (c) { if (c.name === icols[0]) c.unique = true; });
            }
            p++; continue;
          }
          if (isKw('note') && toks[p + 1] && toks[p + 1].v === ':') { p += 2; tb.note = valueTok(); continue; }
          if (isKw('note') && toks[p + 1] && toks[p + 1].v === '{') { p += 2; tb.note = valueTok(); expectP('}'); continue; }
          var cname = ident(), type = ident();
          while (isP('.') ) { p++; type += '.' + ident(); }
          if (isP('(')) { var a = []; p++; while (!isP(')')) { if (p >= toks.length) fail('unclosed type arguments'); a.push(toks[p].v); p++; } p++; type += '(' + a.filter(function (x) { return x !== ','; }).join(',') + ')'; }
          if (isP('[') && toks[p + 1] && toks[p + 1].v === ']') { p += 2; type += '[]'; }
          var cs = isP('[') ? settings() : {};
          var col = { name: cname, type: type, pk: !!(cs.pk || cs['primary key']), notNull: !!cs['not null'] && !cs.null, unique: !!cs.unique, increment: !!cs.increment, def: cs.default === undefined ? null : cs.default, note: cs.note || null };
          tb.cols.push(col);
          if (cs.ref) model.refs.push({ from: { table: name, cols: [cname] }, to: cs.ref.to, op: cs.ref.op });
        }
        p++;
        if (!tb.cols.length) throw new Error('table "' + name + '" has no columns');
        model.tables.push(tb);
      }
      function parseRef() {
        if (toks[p] && toks[p].t === 'id' && !isP(':') && !isP('{') && toks[p + 1] && (toks[p + 1].v === ':' || toks[p + 1].v === '{')) p++;
        if (isP(':')) { p++; var f = endpoint(), op = relOp(), t = endpoint(); if (isP('[')) settings(); model.refs.push({ from: f, to: t, op: op }); return; }
        expectP('{');
        while (!isP('}')) { if (p >= toks.length) fail('unclosed Ref block'); var f2 = endpoint(), op2 = relOp(), t2 = endpoint(); if (isP('[')) settings(); model.refs.push({ from: f2, to: t2, op: op2 }); }
        p++;
      }
      function parseEnum() {
        var name = dotted().join('.'); expectP('{'); var vals = [];
        while (!isP('}')) { if (p >= toks.length) fail('unclosed enum'); vals.push(ident()); if (isP('[')) settings(); }
        p++; model.enums.push({ name: name, values: vals });
      }
      while (p < toks.length) {
        if (isKw('table')) { p++; parseTable(); }
        else if (isKw('ref')) { p++; parseRef(); }
        else if (isKw('enum')) { p++; parseEnum(); }
        else if (isKw('project') || isKw('tablegroup') || isKw('note')) { p++; while (toks[p] && !isP('{') && !isP(':')) p++; if (isP(':')) { p++; p++; } else skipBlock(); }
        else fail('unexpected "' + peek().v + '"');
      }
      // resolve aliases and validate references
      var byName = {}; model.tables.forEach(function (t) { byName[t.name] = t; if (t.alias) byName[t.alias] = t; var short = t.name.split('.').pop(); if (!byName[short]) byName[short] = t; });
      for (var ri = 0; ri < model.refs.length; ri++) {
        var r = model.refs[ri];
        [r.from, r.to].forEach(function (ep) {
          var t = byName[ep.table]; if (!t) throw new Error('relationship points to unknown table "' + ep.table + '"');
          ep.table = t.name;
          ep.cols.forEach(function (c) { if (!t.cols.some(function (x) { return x.name === c; })) throw new Error('table "' + t.name + '" has no column "' + c + '"'); });
        });
      }
      return { ok: true, model: model };
    } catch (e) { return { ok: false, err: e.message }; }
  }

  function dbmlLayout(model) {
    var CW = 7.2, H = 30, RH = 22, PADX = 12, GAPX = 90, GAPY = 36;
    var nodes = {}, i;
    model.tables.forEach(function (t) {
      var longest = t.name.length + 2;
      t.cols.forEach(function (c) { longest = Math.max(longest, c.name.length + c.type.length + 6 + (c.pk ? 3 : 0)); });
      nodes[t.name] = { t: t, w: Math.max(150, Math.ceil(longest * CW + PADX * 2)), h: H + RH * t.cols.length, layer: -1, adj: [] };
    });
    model.refs.forEach(function (r) { if (r.from.table !== r.to.table) { nodes[r.from.table].adj.push(r.to.table); nodes[r.to.table].adj.push(r.from.table); } });
    var order = model.tables.map(function (t) { return t.name; }).sort(function (a, b) { return nodes[b].adj.length - nodes[a].adj.length; });
    var layer = 0;
    order.forEach(function (start) {
      if (nodes[start].layer >= 0) return;
      var q = [start]; nodes[start].layer = 0;
      var base = 0; // components are placed side by side after existing layers
      Object.keys(nodes).forEach(function (k) { if (nodes[k].layer >= 0 && k !== start) base = Math.max(base, nodes[k].layer + 1); });
      nodes[start].layer = base;
      while (q.length) { var cur = q.shift(); nodes[cur].adj.forEach(function (nb) { if (nodes[nb].layer < 0) { nodes[nb].layer = nodes[cur].layer + 1; q.push(nb); } }); }
    });
    var layers = {};
    model.tables.forEach(function (t) { var n = nodes[t.name]; (layers[n.layer] = layers[n.layer] || []).push(n); });
    var keys = Object.keys(layers).map(Number).sort(function (a, b) { return a - b; });
    var x = 20, totalH = 0, maxCol = 1100;
    var col = [], colH = [];
    keys.forEach(function (k) { var w = 0, h = 0; layers[k].forEach(function (n) { w = Math.max(w, n.w); h += n.h + GAPY; }); col.push({ k: k, w: w, h: h }); });
    // wrap very tall layers into extra columns
    var xs = x, height = 0;
    col.forEach(function (c) {
      var y = 20, colWidth = 0, startX = xs;
      layers[c.k].forEach(function (n) {
        if (y + n.h > 1400 && y > 20) { startX += colWidth + GAPX / 2; y = 20; colWidth = 0; }
        n.x = startX; n.y = y; y += n.h + GAPY; colWidth = Math.max(colWidth, n.w); height = Math.max(height, y);
      });
      xs = startX + colWidth + GAPX;
    });
    return { nodes: nodes, width: Math.max(xs - GAPX + 20, 200), height: Math.max(height, 100), H: H, RH: RH };
  }

  function dbmlSvg(model) {
    var L = dbmlLayout(model), nodes = L.nodes, out = [];
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    out.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.ceil(L.width) + '" height="' + Math.ceil(L.height) + '" viewBox="0 0 ' + Math.ceil(L.width) + ' ' + Math.ceil(L.height) + '" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="12">');
    out.push('<rect width="100%" height="100%" fill="#ffffff"/>');
    function colY(n, cname) { for (var i = 0; i < n.t.cols.length; i++) if (n.t.cols[i].name === cname) return n.y + L.H + L.RH * i + L.RH / 2; return n.y + L.H / 2; }
    var card = { '<': ['1', 'n'], '>': ['n', '1'], '-': ['1', '1'], '<>': ['n', 'n'] };
    model.refs.forEach(function (r) {
      var a = nodes[r.from.table], b = nodes[r.to.table], ya = colY(a, r.from.cols[0]), yb = colY(b, r.to.cols[0]);
      var xa, xb, da, db;
      if (a === b) { xa = a.x + a.w; xb = a.x + a.w; da = 1; db = 1; }
      else if (a.x + a.w < b.x) { xa = a.x + a.w; xb = b.x; da = 1; db = -1; }
      else if (b.x + b.w < a.x) { xa = a.x; xb = b.x + b.w; da = -1; db = 1; }
      else { xa = a.x + a.w; xb = b.x + b.w; da = 1; db = 1; }
      var dx = a === b ? 40 : Math.max(30, Math.abs(xb - xa) / 2);
      out.push('<path d="M' + xa + ',' + ya + ' C' + (xa + da * dx) + ',' + ya + ' ' + (xb + db * dx) + ',' + yb + ' ' + xb + ',' + yb + '" fill="none" stroke="#6b7a90" stroke-width="1.5"/>');
      var cd = card[r.op];
      out.push('<text x="' + (xa + da * 8) + '" y="' + (ya - 5) + '" text-anchor="' + (da > 0 ? 'start' : 'end') + '" fill="#374151" font-size="11">' + cd[0] + '</text>');
      out.push('<text x="' + (xb + db * 8) + '" y="' + (yb - 5) + '" text-anchor="' + (db > 0 ? 'start' : 'end') + '" fill="#374151" font-size="11">' + cd[1] + '</text>');
    });
    model.tables.forEach(function (t) {
      var n = nodes[t.name];
      out.push('<g><rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="6" fill="#fff" stroke="#9aa5b5"/>');
      out.push('<path d="M' + n.x + ',' + (n.y + L.H) + ' v-' + (L.H - 6) + ' a6,6 0 0 1 6,-6 h' + (n.w - 12) + ' a6,6 0 0 1 6,6 v' + (L.H - 6) + ' z" fill="' + esc(t.color || '#0b5c7a') + '"/>');
      out.push('<text x="' + (n.x + 12) + '" y="' + (n.y + 20) + '" fill="#fff" font-weight="bold">' + esc(t.name) + '</text>');
      t.cols.forEach(function (c, i) {
        var y = n.y + L.H + L.RH * i;
        if (i % 2) out.push('<rect x="' + (n.x + 1) + '" y="' + y + '" width="' + (n.w - 2) + '" height="' + L.RH + '" fill="#f3f6fa"/>');
        out.push('<text x="' + (n.x + 12) + '" y="' + (y + 15) + '" fill="#111827"' + (c.pk ? ' font-weight="bold"' : '') + '>' + esc(c.name) + (c.pk ? ' PK' : '') + '</text>');
        out.push('<text x="' + (n.x + n.w - 12) + '" y="' + (y + 15) + '" fill="#6b7280" text-anchor="end">' + esc(c.type) + '</text>');
      });
      out.push('</g>');
    });
    out.push('</svg>');
    return out.join('\n');
  }

  function dbmlSql(model) {
    var out = [];
    function q(n) { return n.split('.').map(function (x) { return '"' + x.replace(/"/g, '""') + '"'; }).join('.'); }
    function lit(v) { return /^-?\d+(\.\d+)?$/.test(v) || /^(true|false|null)$/i.test(v) ? v : (v.charAt(0) === '`' ? v.slice(1, -1) : "'" + String(v).replace(/'/g, "''") + "'"); }
    model.enums.forEach(function (e) { out.push('CREATE TYPE ' + q(e.name) + ' AS ENUM (' + e.values.map(function (v) { return "'" + v.replace(/'/g, "''") + "'"; }).join(', ') + ');\n'); });
    var enumNames = {}; model.enums.forEach(function (e) { enumNames[e.name] = 1; });
    model.tables.forEach(function (t) {
      var lines = t.cols.map(function (c) {
        var ty = c.type, base = ty.replace(/\(.*$/, '').replace(/\[\]$/, '');
        var s = '  ' + q(c.name) + ' ' + (c.increment && /^(int|integer)$/i.test(base) ? 'SERIAL' : c.increment && /^bigint$/i.test(base) ? 'BIGSERIAL' : enumNames[base] ? q(base) + (ty.slice(-2) === '[]' ? '[]' : '') : ty);
        if (c.notNull || c.pk) s += ' NOT NULL';
        if (c.unique) s += ' UNIQUE';
        if (c.def !== null) s += ' DEFAULT ' + lit(c.def);
        return s;
      });
      var pks = t.cols.filter(function (c) { return c.pk; }).map(function (c) { return q(c.name); });
      if (pks.length) lines.push('  PRIMARY KEY (' + pks.join(', ') + ')');
      out.push('CREATE TABLE ' + q(t.name) + ' (\n' + lines.join(',\n') + '\n);\n');
    });
    model.refs.forEach(function (r) {
      var many = r.op === '<>'; if (many) return;
      // many side holds the foreign key: ">" means from is many, "<" means to is many, "-" means from holds it
      var holder = r.op === '<' ? r.to : r.from, target = r.op === '<' ? r.from : r.to;
      out.push('ALTER TABLE ' + q(holder.table) + ' ADD FOREIGN KEY (' + holder.cols.map(q).join(', ') + ') REFERENCES ' + q(target.table) + ' (' + target.cols.map(q).join(', ') + ');');
    });
    return out.join('\n').replace(/\n+$/, '') + '\n';
  }

  /* ---- SQL DDL (CREATE TABLE / ALTER TABLE ... FOREIGN KEY / CREATE TYPE ... ENUM) to DBML ---- */
  function ddlStatements(sql) {
    var out = [], cur = '', i = 0, n = sql.length;
    while (i < n) {
      var c = sql.charAt(i), d = sql.charAt(i + 1);
      if (c === '-' && d === '-') { while (i < n && sql.charAt(i) !== '\n') i++; cur += ' '; continue; }
      if (c === '/' && d === '*') { var e = sql.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; cur += ' '; continue; }
      if (c === "'" || c === '"' || c === '`') {
        var q = c, j = i + 1;
        while (j < n) { if (sql.charAt(j) === q) { if (sql.charAt(j + 1) === q) { j += 2; continue; } break; } if (q === "'" && sql.charAt(j) === '\\') j++; j++; }
        cur += sql.slice(i, j + 1); i = j + 1; continue;
      }
      if (c === '$' && /^\$[A-Za-z_]*\$/.test(sql.slice(i))) {
        var tag = sql.slice(i).match(/^\$[A-Za-z_]*\$/)[0], e2 = sql.indexOf(tag, i + tag.length);
        var endAt = e2 < 0 ? n : e2 + tag.length; cur += sql.slice(i, endAt); i = endAt; continue;
      }
      if (c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; i++; continue; }
      cur += c; i++;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function ddlTok(s) {
    var toks = [], i = 0, n = s.length;
    while (i < n) {
      var c = s.charAt(i);
      if (/\s/.test(c)) { i++; continue; }
      var st = i;
      if (c === "'") {
        var v = ''; i++;
        while (i < n) { var ch = s.charAt(i); if (ch === "'") { if (s.charAt(i + 1) === "'") { v += "'"; i += 2; continue; } break; } if (ch === '\\' && i + 1 < n) { v += s.charAt(i + 1); i += 2; continue; } v += ch; i++; }
        i++; toks.push({ k: 's', v: v, a: st, b: i }); continue;
      }
      if (c === '"' || c === '`') {
        var v2 = ''; i++;
        while (i < n) { var c2 = s.charAt(i); if (c2 === c) { if (s.charAt(i + 1) === c) { v2 += c; i += 2; continue; } break; } v2 += c2; i++; }
        i++; toks.push({ k: 'q', v: v2, a: st, b: i }); continue;
      }
      if (c === '[') {
        if (s.charAt(i + 1) === ']') { toks.push({ k: 'x', v: '[]', a: st, b: i + 2 }); i += 2; continue; }
        var e = s.indexOf(']', i); if (e < 0) e = n; toks.push({ k: 'q', v: s.slice(i + 1, e), a: st, b: e + 1 }); i = e + 1; continue;
      }
      if (c === '(') {
        var depth = 1, j = i + 1;
        while (j < n && depth) {
          var cj = s.charAt(j);
          if (cj === "'" || cj === '"' || cj === '`') { var q = cj; j++; while (j < n && s.charAt(j) !== q) { if (q === "'" && s.charAt(j) === '\\') j++; j++; } }
          else if (cj === '(') depth++; else if (cj === ')') depth--;
          j++;
        }
        toks.push({ k: 'p', v: s.slice(i + 1, j - 1), a: st, b: j }); i = j; continue;
      }
      var m = /^[A-Za-z0-9_$@#]+/.exec(s.slice(i));
      if (m) { toks.push({ k: 'w', v: m[0], a: st, b: i + m[0].length }); i += m[0].length; continue; }
      toks.push({ k: 'x', v: c, a: st, b: i + 1 }); i++;
    }
    return toks;
  }
  function ddlSplitTop(s) {
    var parts = [], cur = '', depth = 0, i = 0;
    while (i < s.length) {
      var c = s.charAt(i);
      if (c === "'" || c === '"' || c === '`') { var q = c, j = i + 1; while (j < s.length && s.charAt(j) !== q) { if (q === "'" && s.charAt(j) === '\\') j++; j++; } cur += s.slice(i, j + 1); i = j + 1; continue; }
      if (c === '(') depth++; else if (c === ')') depth--;
      if (c === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += c;
      i++;
    }
    if (cur.trim()) parts.push(cur);
    return parts;
  }
  function ddlToDbml(sql) {
    try {
      var tables = [], enums = [], refs = [], warnings = [], ignored = 0;
      var byKey = {};
      function key(n) { return n.toLowerCase(); }
      function isW(t, w) { return t && t.k === 'w' && t.v.toLowerCase() === w; }
      function idOf(t) { return t && (t.k === 'q' || t.k === 'w') ? t.v : null; }
      function readName(toks, p) {
        var parts = [], t = toks[p.i];
        if (!idOf(t)) throw new Error('expected a table name near "' + (t ? t.v : 'end') + '"');
        parts.push(t.v); p.i++;
        while (toks[p.i] && toks[p.i].v === '.' && toks[p.i].k === 'x' && idOf(toks[p.i + 1])) { parts.push(toks[p.i + 1].v); p.i += 2; }
        return parts.join('.');
      }
      function colList(inner) {
        return ddlSplitTop(inner).map(function (x) {
          var t = ddlTok(x.trim()); var f = t[0]; if (!idOf(f)) return null; return f.v;
        }).filter(Boolean);
      }
      function addEnum(name, vals) { var ex = enums.filter(function (e) { return e.name === name; })[0]; if (!ex) enums.push({ name: name, values: vals }); }
      function lookup(name) { return byKey[key(name)] || byKey[key(name.split('.').pop())] || null; }
      function skipActions(toks, p) {
        while (isW(toks[p.i], 'on') && toks[p.i + 1] && (isW(toks[p.i + 1], 'delete') || isW(toks[p.i + 1], 'update'))) {
          p.i += 3;
          if ((isW(toks[p.i - 1], 'set') || isW(toks[p.i - 1], 'no')) && toks[p.i]) p.i++;
          if (toks[p.i] && toks[p.i].k === 'p') p.i++;
        }
        while (toks[p.i] && toks[p.i].k === 'w' && /^(match|deferrable|initially|deferred|immediate|not|full|simple|partial)$/i.test(toks[p.i].v) && !(isW(toks[p.i], 'not') && isW(toks[p.i + 1], 'null'))) p.i++;
      }
      function addFk(tb, cols, toks, p) {
        var target = readName(toks, p), tcols = null;
        if (toks[p.i] && toks[p.i].k === 'p') { tcols = colList(toks[p.i].v); p.i++; }
        skipActions(toks, p);
        tb.fks.push({ cols: cols, table: target, tcols: tcols });
      }
      function parseTable(stmt) {
        var toks = ddlTok(stmt), p = { i: 0 };
        while (toks[p.i] && !isW(toks[p.i], 'table')) p.i++;
        p.i++;
        if (isW(toks[p.i], 'if') && isW(toks[p.i + 1], 'not') && isW(toks[p.i + 2], 'exists')) p.i += 3;
        var name = readName(toks, p);
        if (!toks[p.i] || toks[p.i].k !== 'p') { ignored++; warnings.push('Skipped table "' + name + '": no column list (LIKE, AS SELECT or similar).'); return; }
        var tb = { name: name, cols: [], pks: [], uniques: [], fks: [], note: null };
        var items = ddlSplitTop(toks[p.i].v);
        items.forEach(function (item) {
          var t = ddlTok(item.trim()), q = { i: 0 };
          if (!t.length) return;
          if (isW(t[0], 'constraint')) { q.i = 2; }
          var h = t[q.i]; if (!h) return;
          var hv = h.k === 'w' ? h.v.toLowerCase() : '';
          if (hv === 'primary' && isW(t[q.i + 1], 'key')) { var pp = t[q.i + 2]; if (pp && pp.k === 'p') tb.pks = tb.pks.concat(colList(pp.v)); return; }
          if (hv === 'foreign' && isW(t[q.i + 1], 'key')) {
            q.i += 2; if (t[q.i] && t[q.i].k !== 'p') q.i++;
            var cp = t[q.i]; if (!cp || cp.k !== 'p') return; q.i++;
            if (!isW(t[q.i], 'references')) return; q.i++;
            addFk(tb, colList(cp.v), t, q); return;
          }
          if (hv === 'unique') { q.i++; if (isW(t[q.i], 'key') || isW(t[q.i], 'index')) q.i++; if (t[q.i] && t[q.i].k !== 'p') q.i++; if (t[q.i] && t[q.i].k === 'p') tb.uniques.push(colList(t[q.i].v)); return; }
          if (/^(check|key|index|fulltext|spatial|exclude|like|period)$/.test(hv)) return;
          // column
          var cname = idOf(h); if (!cname) return;
          q.i++;
          var words = [], tparg = null, arr = false;
          var STOP = /^(not|null|primary|unique|default|references|check|auto_increment|autoincrement|generated|collate|comment|constraint|on|as|key|identity|unsigned|signed|zerofill|invisible|visible|stored|virtual)$/i;
          while (t[q.i]) {
            var tk = t[q.i];
            if (tk.k === 'w' && STOP.test(tk.v)) break;
            if (tk.k === 'w' && tk.v.toLowerCase() === 'character' && isW(t[q.i + 1], 'set')) break;
            if (tk.k === 'w') { words.push(tk.v); q.i++; continue; }
            if (tk.k === 'q' && !words.length) { words.push(tk.v); q.i++; continue; }
            if (tk.k === 'p' && tparg === null) { tparg = tk.v; q.i++; continue; }
            if (tk.k === 'x' && tk.v === '[]') { arr = true; q.i++; continue; }
            if (tk.k === 'x' && tk.v === '.' && words.length) { q.i++; if (t[q.i]) { words[words.length - 1] += '.' + t[q.i].v; q.i++; } continue; }
            break;
          }
          var col = { name: cname, type: '', pk: false, notNull: false, unique: false, increment: false, def: null, note: null, fk: null };
          var tl = words.join(' ').toLowerCase().replace(/\s+/g, ' ');
          var typ;
          if (/^(serial|serial4|serial2|serial8|smallserial|bigserial)$/.test(tl)) { col.increment = true; typ = tl === 'bigserial' || tl === 'serial8' ? 'bigint' : tl === 'smallserial' || tl === 'serial2' ? 'smallint' : 'int'; }
          else if (tl === 'character varying') typ = 'varchar' + (tparg !== null ? '(' + tparg.trim() + ')' : '');
          else if (tl === 'character') typ = 'char' + (tparg !== null ? '(' + tparg.trim() + ')' : '');
          else if (/^timestamp with(out)? time zone$/.test(tl)) typ = tl.indexOf('without') >= 0 ? 'timestamp' : 'timestamptz';
          else if (/^time with(out)? time zone$/.test(tl)) typ = tl.indexOf('without') >= 0 ? 'time' : 'timetz';
          else if (tl === 'enum' || tl === 'set') {
            if (tparg !== null && tl === 'enum') { var ev = ddlSplitTop(tparg).map(function (x) { var tt = ddlTok(x.trim())[0]; return tt ? tt.v : ''; }).filter(Boolean); var en = name.split('.').pop() + '_' + cname; addEnum(en, ev); typ = en; }
            else typ = tl + (tparg !== null ? '(' + tparg.replace(/\s+/g, '') + ')' : '');
          }
          else if (tl.indexOf(' ') >= 0) typ = '"' + tl + '"' + (tparg !== null ? '' : '');
          else typ = (words[0] || 'text') + (tparg !== null ? '(' + tparg.replace(/\s*,\s*/g, ',').trim() + ')' : '');
          if (arr) typ += '[]';
          col.type = typ;
          while (t[q.i]) {
            var m = t[q.i], mv = m.k === 'w' ? m.v.toLowerCase() : '';
            if (mv === 'constraint') { q.i += 2; continue; }
            if (mv === 'not' && isW(t[q.i + 1], 'null')) { col.notNull = true; q.i += 2; continue; }
            if (mv === 'null') { q.i++; continue; }
            if (mv === 'primary') { col.pk = true; q.i++; if (isW(t[q.i], 'key')) q.i++; continue; }
            if (mv === 'unique') { col.unique = true; q.i++; if (isW(t[q.i], 'key')) q.i++; continue; }
            if (mv === 'auto_increment' || mv === 'autoincrement') { col.increment = true; q.i++; continue; }
            if (mv === 'identity') { col.increment = true; q.i++; if (t[q.i] && t[q.i].k === 'p') q.i++; continue; }
            if (mv === 'generated') {
              q.i++; var isId = false;
              while (t[q.i] && !(t[q.i].k === 'w' && /^(not|null|primary|unique|default|references|constraint|comment)$/i.test(t[q.i].v))) { if (isW(t[q.i], 'identity')) isId = true; q.i++; if (isId && t[q.i] && t[q.i].k === 'p') { q.i++; break; } if (isId) break; }
              if (isId) col.increment = true; continue;
            }
            if (mv === 'default') {
              q.i++; var first = t[q.i]; if (!first) break;
              var raw = null;
              if (first.k === 'x' && (first.v === '-' || first.v === '+') && t[q.i + 1]) { raw = first.v + t[q.i + 1].v; q.i += 2; if (t[q.i] && t[q.i].v === '.' && t[q.i + 1] && /^\d+$/.test(t[q.i + 1].v)) { raw += '.' + t[q.i + 1].v; q.i += 2; } }
              else if (first.k === 's') { raw = "'" + first.v.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; q.i++; }
              else if (first.k === 'w' && t[q.i + 1] && t[q.i + 1].k === 'p' && t[q.i + 1].a === first.b) { raw = '`' + item.trim().slice(first.a, t[q.i + 1].b) + '`'; q.i += 2; }
              else if (first.k === 'w') {
                if (/^\d+$/.test(first.v) && t[q.i + 1] && t[q.i + 1].v === '.' && t[q.i + 2] && t[q.i + 2].k === 'w' && /^\d+$/.test(t[q.i + 2].v)) { raw = first.v + '.' + t[q.i + 2].v; q.i += 3; }
                else { raw = /^(\d+|true|false|null)$/i.test(first.v) ? first.v : '`' + first.v + '`'; q.i++; }
              }
              else if (first.k === 'p') { raw = '`' + first.v + '`'; q.i++; }
              else { q.i++; }
              while (t[q.i] && t[q.i].k === 'x' && t[q.i].v === ':' && t[q.i + 1] && t[q.i + 1].v === ':') { q.i += 3; if (t[q.i - 1] && t[q.i] && t[q.i].k === 'p') q.i++; }
              col.def = raw; continue;
            }
            if (mv === 'references') { q.i++; var fk = { cols: [cname] }; var pr = { i: q.i }; var target = readName(t, pr), tcols = null; if (t[pr.i] && t[pr.i].k === 'p') { tcols = colList(t[pr.i].v); pr.i++; } skipActions(t, pr); tb.fks.push({ cols: [cname], table: target, tcols: tcols }); q.i = pr.i; continue; }
            if (mv === 'comment') { q.i++; if (t[q.i] && t[q.i].k === 's') { col.note = t[q.i].v; q.i++; } continue; }
            if (mv === 'on') { var pr2 = { i: q.i }; skipActions(t, pr2); if (pr2.i === q.i) { q.i += 2; if (t[q.i] && t[q.i].k === 'p') q.i++; } else q.i = pr2.i; continue; }
            if (mv === 'collate') { q.i += 2; continue; }
            if (mv === 'character') { q.i += 3; continue; }
            if (mv === 'check') { q.i++; if (t[q.i] && t[q.i].k === 'p') q.i++; continue; }
            if (mv === 'as') { q.i++; if (t[q.i] && t[q.i].k === 'p') q.i++; continue; }
            q.i++;
          }
          tb.cols.push(col);
        });
        if (!tb.cols.length) { warnings.push('Skipped table "' + name + '": no columns found.'); return; }
        tables.push(tb); byKey[key(name)] = tb;
      }
      function parseAlter(stmt) {
        var toks = ddlTok(stmt), p = { i: 0 };
        while (toks[p.i] && !isW(toks[p.i], 'table')) p.i++;
        p.i++;
        if (isW(toks[p.i], 'only')) p.i++;
        if (isW(toks[p.i], 'if') && isW(toks[p.i + 1], 'exists')) p.i += 2;
        var name = readName(toks, p), tb = lookup(name);
        if (!tb) { ignored++; return; }
        var rest = stmt.slice(toks[p.i] ? toks[p.i].a : stmt.length);
        ddlSplitTop(rest).forEach(function (act) {
          var t = ddlTok(act.trim()), q = { i: 0 };
          if (!isW(t[0], 'add')) return; q.i = 1;
          if (isW(t[q.i], 'constraint')) q.i += 2;
          if (isW(t[q.i], 'primary') && isW(t[q.i + 1], 'key') && t[q.i + 2] && t[q.i + 2].k === 'p') { tb.pks = tb.pks.concat(colList(t[q.i + 2].v)); return; }
          if (isW(t[q.i], 'foreign') && isW(t[q.i + 1], 'key')) {
            q.i += 2; if (t[q.i] && t[q.i].k !== 'p') q.i++;
            var cp = t[q.i]; if (!cp || cp.k !== 'p') return; q.i++;
            if (!isW(t[q.i], 'references')) return; q.i++;
            addFk(tb, colList(cp.v), t, q); return;
          }
          if (isW(t[q.i], 'unique')) { q.i++; if (t[q.i] && t[q.i].k !== 'p') q.i++; if (t[q.i] && t[q.i].k === 'p') tb.uniques.push(colList(t[q.i].v)); }
        });
      }
      ddlStatements(String(sql)).forEach(function (stmt) {
        var toks = ddlTok(stmt), w = [];
        for (var i = 0; i < toks.length && w.length < 6; i++) if (toks[i].k === 'w') w.push(toks[i].v.toLowerCase());
        var head = w.join(' ');
        if (/^create (or replace )?((global |local )?(temp|temporary) |unlogged )?table\b/.test(head)) parseTable(stmt);
        else if (/^alter table\b/.test(head)) parseAlter(stmt);
        else if (/^create type\b/.test(head)) {
          var q = { i: 0 }; while (toks[q.i] && !isW(toks[q.i], 'type')) q.i++; q.i++;
          var nm = readName(toks, q);
          if (isW(toks[q.i], 'as') && isW(toks[q.i + 1], 'enum') && toks[q.i + 2] && toks[q.i + 2].k === 'p') addEnum(nm, ddlSplitTop(toks[q.i + 2].v).map(function (x) { var tt = ddlTok(x.trim())[0]; return tt ? tt.v : ''; }).filter(Boolean));
          else ignored++;
        } else ignored++;
      });
      if (!tables.length) return { ok: false, err: 'No CREATE TABLE statements found.' };
      function dq(n) { return /^[A-Za-z_][A-Za-z0-9_]*$/.test(n) ? n : '"' + n.replace(/"/g, '\\"') + '"'; }
      function dqn(n) { return n.split('.').map(dq).join('.'); }
      function str(s) { return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; }
      var out = [];
      enums.forEach(function (e) { out.push('Enum ' + dqn(e.name) + ' {\n' + e.values.map(function (v) { return '  ' + dq(v); }).join('\n') + '\n}\n'); });
      var refLines = [];
      tables.forEach(function (tb) {
        var pkSet = {}; tb.pks.forEach(function (c) { pkSet[c.toLowerCase()] = 1; });
        var single = tb.pks.length === 1;
        var lines = tb.cols.map(function (c) {
          var s = [];
          if (c.pk || (single && pkSet[c.name.toLowerCase()])) s.push('pk');
          if (c.increment) s.push('increment');
          if (c.notNull && !(c.pk || (single && pkSet[c.name.toLowerCase()]))) s.push('not null');
          var uniq = c.unique || tb.uniques.some(function (u) { return u.length === 1 && u[0].toLowerCase() === c.name.toLowerCase(); });
          if (uniq) s.push('unique');
          if (c.def !== null) s.push('default: ' + c.def);
          if (c.note) s.push('note: ' + str(c.note));
          var ty = /^[A-Za-z_][A-Za-z0-9_]*(\(.*\))?(\[\])?$/.test(c.type) || c.type.charAt(0) === '"' ? c.type : '"' + c.type + '"';
          return '  ' + dq(c.name) + ' ' + ty + (s.length ? ' [' + s.join(', ') + ']' : '');
        });
        var idx = [];
        if (tb.pks.length > 1) idx.push('    (' + tb.pks.map(dq).join(', ') + ') [pk]');
        tb.uniques.forEach(function (u) { if (u.length > 1) idx.push('    (' + u.map(dq).join(', ') + ') [unique]'); });
        out.push('Table ' + dqn(tb.name) + ' {\n' + lines.join('\n') + (idx.length ? '\n\n  indexes {\n' + idx.join('\n') + '\n  }' : '') + '\n}\n');
        tb.fks.forEach(function (fk) {
          var target = lookup(fk.table);
          if (!target) { warnings.push('Skipped a foreign key from "' + tb.name + '" to "' + fk.table + '": that table is not in the input.'); return; }
          var tcols = fk.tcols && fk.tcols.length ? fk.tcols : (target.pks.length ? target.pks : target.cols.filter(function (c) { return c.pk; }).map(function (c) { return c.name; }));
          if (!tcols.length || tcols.length !== fk.cols.length) { warnings.push('Skipped a foreign key from "' + tb.name + '" to "' + target.name + '": cannot match the columns.'); return; }
          var bad = fk.cols.some(function (c) { return !tb.cols.some(function (x) { return x.name.toLowerCase() === c.toLowerCase(); }); }) || tcols.some(function (c) { return !target.cols.some(function (x) { return x.name.toLowerCase() === c.toLowerCase(); }); });
          if (bad) { warnings.push('Skipped a foreign key from "' + tb.name + '" to "' + target.name + '": a column name does not exist.'); return; }
          function fix(tbl, cols) { return cols.map(function (c) { return tbl.cols.filter(function (x) { return x.name.toLowerCase() === c.toLowerCase(); })[0].name; }); }
          var fc = fix(tb, fk.cols), tc = fix(target, tcols);
          function ep(n, cs) { return dqn(n) + '.' + (cs.length === 1 ? dq(cs[0]) : '(' + cs.map(dq).join(', ') + ')'); }
          var oneToOne = fk.cols.length === 1 && (tb.cols.some(function (x) { return x.name.toLowerCase() === fk.cols[0].toLowerCase() && (x.unique || (tb.pks.length === 1 && pkSet[x.name.toLowerCase()]) || x.pk && tb.pks.length < 2); }) || tb.uniques.some(function (u) { return u.length === 1 && u[0].toLowerCase() === fk.cols[0].toLowerCase(); }));
          refLines.push('Ref: ' + ep(tb.name, fc) + ' ' + (oneToOne ? '-' : '>') + ' ' + ep(target.name, tc));
        });
      });
      var dbml = out.join('\n') + (refLines.length ? '\n' + refLines.join('\n') + '\n' : '');
      if (ignored) warnings.push('Ignored ' + ignored + ' other statement' + (ignored === 1 ? '' : 's') + ' (indexes, inserts, views and so on).');
      var chk = dbmlParse(dbml);
      if (!chk.ok) return { ok: false, err: 'Converted, but the result did not parse: ' + chk.err, dbml: dbml };
      return { ok: true, dbml: dbml, tables: tables.length, refs: refLines.length, warnings: warnings };
    } catch (e) { return { ok: false, err: e.message }; }
  }

  /* ---- Database connection string parser / builder (MySQL, MariaDB, PostgreSQL) ---- */
  function connEngine(s) {
    s = String(s).toLowerCase();
    if (/^(mysql|mysql2|mariadb|mysqlx)$/.test(s)) return 'mysql';
    if (/^(postgres|postgresql|postgis|pgsql)$/.test(s)) return 'postgres';
    return null;
  }
  function connDecode(s) { try { return decodeURIComponent(s); } catch (e) { throw new Error('bad percent-encoding in "' + s + '"'); } }
  function connEnc(s) { return encodeURIComponent(String(s)).replace(/[!'()*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }); }
  function connHostPort(h) {
    h = h.trim(); var m;
    if ((m = /^\[([^\]]+)\](?::(\d*))?$/.exec(h))) return { host: m[1], port: m[2] || '' };
    var i = h.lastIndexOf(':');
    if (i >= 0 && h.indexOf(':') === i) return { host: h.slice(0, i), port: h.slice(i + 1) };
    return { host: h, port: '' };
  }
  function connParse(input) {
    try {
      var s = String(input).trim();
      if (!s) throw new Error('Paste a connection string first.');
      var r = { engine: null, user: '', password: '', hosts: [], db: '', params: {}, format: '' };
      var m = /^(jdbc:)?([a-z][a-z0-9+.\-]*):\/\/(.*)$/i.exec(s);
      if (m) {
        var eng = connEngine(m[2]);
        if (!eng) throw new Error('Unsupported scheme "' + m[2] + '". This tool reads MySQL, MariaDB and PostgreSQL strings.');
        r.engine = eng; r.format = m[1] ? 'JDBC URL' : 'URL';
        var rest = m[3], q = '', hash = rest.indexOf('#');
        if (hash >= 0) rest = rest.slice(0, hash);
        var qi = rest.indexOf('?'); if (qi >= 0) { q = rest.slice(qi + 1); rest = rest.slice(0, qi); }
        var si = rest.indexOf('/'), auth = si >= 0 ? rest.slice(0, si) : rest, path = si >= 0 ? rest.slice(si + 1) : '';
        var at = auth.lastIndexOf('@');
        if (at >= 0) {
          var ui = auth.slice(0, at), ci = ui.indexOf(':');
          r.user = connDecode(ci >= 0 ? ui.slice(0, ci) : ui); r.password = ci >= 0 ? connDecode(ui.slice(ci + 1)) : '';
          auth = auth.slice(at + 1);
        }
        if (auth) {
          var hs = []; var depth = 0, cur = '';
          for (var i = 0; i < auth.length; i++) { var c = auth.charAt(i); if (c === '[') depth++; if (c === ']') depth--; if (c === ',' && !depth) { hs.push(cur); cur = ''; } else cur += c; }
          hs.push(cur);
          r.hosts = hs.map(function (h) { var hp = connHostPort(connDecode(h)); return hp; }).filter(function (h) { return h.host || h.port; });
        }
        r.db = connDecode(path.split('/')[0] || '');
        if (q) q.split(/[&;]/).forEach(function (kv) { if (!kv) return; var e = kv.indexOf('='); var k = connDecode((e >= 0 ? kv.slice(0, e) : kv).replace(/\+/g, ' ')), v = e >= 0 ? connDecode(kv.slice(e + 1).replace(/\+/g, ' ')) : ''; r.params[k] = v; });
        if (m[1]) {
          if (r.params.user !== undefined) { r.user = r.user || r.params.user; delete r.params.user; }
          if (r.params.password !== undefined) { r.password = r.password || r.params.password; delete r.params.password; }
        }
      } else if (/^\s*[\w ]+\s*=/.test(s) && s.indexOf(';') >= 0 || /^\s*(server|host|data source|hostname)\s*=/i.test(s) && s.indexOf(' ') < 0 && s.indexOf(';') >= 0) {
        r.format = 'ADO.NET style';
        var keys = {};
        var segs = [], sc = '', sq = '';
        for (var si2 = 0; si2 < s.length; si2++) {
          var ch2 = s.charAt(si2);
          if (sq) { sc += ch2; if (ch2 === sq) sq = ''; }
          else if (ch2 === '"' || ch2 === "'") { sc += ch2; if (/=\s*$/.test(sc.slice(0, -1))) sq = ch2; }
          else if (ch2 === ';') { segs.push(sc); sc = ''; }
          else sc += ch2;
        }
        segs.push(sc);
        segs.forEach(function (part) {
          if (!part.trim()) return; var e = part.indexOf('='); if (e < 0) throw new Error('Expected key=value, got "' + part.trim() + '"');
          var k = part.slice(0, e).trim().toLowerCase(), v = part.slice(e + 1).trim();
          if (v.charAt(0) === '"' && v.charAt(v.length - 1) === '"') v = v.slice(1, -1).replace(/""/g, '"');
          else if (v.charAt(0) === "'" && v.charAt(v.length - 1) === "'") v = v.slice(1, -1).replace(/''/g, "'");
          keys[k] = v;
        });
        var host = null, port = '';
        ['host', 'server', 'data source', 'datasource', 'hostname', 'address', 'addr', 'network address'].forEach(function (k) { if (host === null && keys[k] !== undefined) { host = keys[k]; delete keys[k]; } });
        ['port'].forEach(function (k) { if (keys[k] !== undefined) { port = keys[k]; delete keys[k]; } });
        var hp = connHostPort(host || ''); if (!port) port = hp.port;
        r.hosts = host === null ? [] : [{ host: hp.host, port: port }];
        ['database', 'initial catalog', 'dbname'].forEach(function (k) { if (keys[k] !== undefined) { r.db = keys[k]; delete keys[k]; } });
        var mysqlish = keys.uid !== undefined || keys.pwd !== undefined || keys['user id'] !== undefined && keys.username === undefined && false;
        ['username', 'user id', 'uid', 'user', 'userid'].forEach(function (k) { if (keys[k] !== undefined) { if (!r.user) r.user = keys[k]; delete keys[k]; } });
        ['password', 'pwd'].forEach(function (k) { if (keys[k] !== undefined) { if (!r.password) r.password = keys[k]; delete keys[k]; } });
        Object.keys(keys).forEach(function (k) { r.params[k] = keys[k]; });
        r.engine = mysqlish || r.hosts[0] && r.hosts[0].port === '3306' ? 'mysql' : 'postgres';
        r.guessed = true;
      } else if (/^\s*[A-Za-z_]+\s*=/.test(s)) {
        r.format = 'libpq keywords'; r.engine = 'postgres';
        var i2 = 0, n = s.length, kv = {};
        while (i2 < n) {
          while (i2 < n && /\s/.test(s.charAt(i2))) i2++;
          if (i2 >= n) break;
          var ks = i2; while (i2 < n && /[A-Za-z_]/.test(s.charAt(i2))) i2++;
          var key = s.slice(ks, i2); while (i2 < n && /\s/.test(s.charAt(i2))) i2++;
          if (!key || s.charAt(i2) !== '=') throw new Error('Expected key=value near "' + s.slice(ks, ks + 12) + '"');
          i2++; while (i2 < n && /\s/.test(s.charAt(i2))) i2++;
          var val = '';
          if (s.charAt(i2) === "'") { i2++; while (i2 < n && s.charAt(i2) !== "'") { if (s.charAt(i2) === '\\' && i2 + 1 < n) i2++; val += s.charAt(i2); i2++; } if (i2 >= n) throw new Error('Unclosed quote in the connection string.'); i2++; }
          else { while (i2 < n && !/\s/.test(s.charAt(i2))) { if (s.charAt(i2) === '\\' && i2 + 1 < n) i2++; val += s.charAt(i2); i2++; } }
          kv[key.toLowerCase()] = val;
        }
        var hosts = (kv.host || kv.hostaddr || '').split(',').filter(function (x) { return x !== ''; }), ports = (kv.port || '').split(',');
        r.hosts = hosts.map(function (h, ix) { return { host: h, port: ports[ix] !== undefined ? ports[ix] : (ports.length === 1 ? ports[0] : '') }; });
        r.user = kv.user || ''; r.password = kv.password || ''; r.db = kv.dbname || '';
        ['host', 'hostaddr', 'port', 'user', 'password', 'dbname'].forEach(function (k) { delete kv[k]; });
        Object.keys(kv).forEach(function (k) { r.params[k] = kv[k]; });
      } else throw new Error('Not a recognised connection string. Use a URL (mysql://..., postgresql://...), a JDBC URL, libpq keywords (host=... dbname=...) or key=value;key=value.');
      for (var hi = 0; hi < r.hosts.length; hi++) {
        var pt = r.hosts[hi].port;
        if (pt !== '' && (!/^\d+$/.test(pt) || +pt < 1 || +pt > 65535)) throw new Error('Port "' + pt + '" is not a number from 1 to 65535.');
      }
      return { ok: true, conn: r };
    } catch (e) { return { ok: false, err: e.message }; }
  }
  function connBuild(c, maskPassword) {
    var eng = c.engine === 'mysql' ? 'mysql' : 'postgres';
    var defPort = eng === 'mysql' ? '3306' : '5432';
    var pw = c.password ? (maskPassword ? '****' : c.password) : '';
    var hosts = (c.hosts && c.hosts.length ? c.hosts : [{ host: '', port: '' }]);
    function hp(h, enc) { var host = h.host.indexOf(':') >= 0 && h.host.charAt(0) !== '[' ? '[' + h.host + ']' : h.host; return (enc ? host : host) + (h.port ? ':' + h.port : ''); }
    var params = c.params || {}, pk = Object.keys(params);
    function qs(extra) {
      var items = (extra || []).concat(pk.map(function (k) { return [k, params[k]]; }));
      return items.length ? '?' + items.map(function (p) { return connEnc(p[0]) + (p[1] !== '' ? '=' + connEnc(p[1]) : ''); }).join('&') : '';
    }
    var auth = c.user ? connEnc(c.user) + (pw ? ':' + (maskPassword ? '****' : connEnc(c.password)) : '') + '@' : '';
    var hostPart = hosts.map(function (h) { return hp(h); }).join(',');
    var dbPart = c.db ? '/' + connEnc(c.db) : '';
    var out = {};
    out.url = (eng === 'mysql' ? 'mysql' : 'postgresql') + '://' + auth + hostPart + dbPart + qs();
    var ju = [];
    if (c.user) ju.push(['user', c.user]); if (c.password) ju.push(['password', maskPassword ? '****' : c.password]);
    out.jdbc = 'jdbc:' + (eng === 'mysql' ? 'mysql' : 'postgresql') + '://' + hostPart + dbPart + qs(ju).replace('%2A%2A%2A%2A', maskPassword ? '****' : '%2A%2A%2A%2A');
    function adoV(v) { v = String(v); return /[;"'\s=]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var h0 = hosts[0];
    var ado = eng === 'mysql'
      ? [['Server', h0.host], ['Port', h0.port], ['Database', c.db], ['Uid', c.user], ['Pwd', pw]]
      : [['Host', h0.host], ['Port', h0.port], ['Database', c.db], ['Username', c.user], ['Password', pw]];
    pk.forEach(function (k) { ado.push([k, params[k]]); });
    out.ado = ado.filter(function (p) { return p[1] !== '' && p[1] !== undefined; }).map(function (p) { return p[0] + '=' + adoV(p[1]); }).join(';') + ';';
    if (eng === 'postgres') {
      function lq(v) { v = String(v); return v === '' || /[\s'\\]/.test(v) ? "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'" : v; }
      var kv = [];
      var hs = hosts.map(function (h) { return h.host; }).join(','), ps = hosts.some(function (h) { return h.port; }) ? hosts.map(function (h) { return h.port || defPort; }).join(',') : '';
      if (hs) kv.push('host=' + lq(hs)); if (ps) kv.push('port=' + lq(ps)); if (c.db) kv.push('dbname=' + lq(c.db)); if (c.user) kv.push('user=' + lq(c.user)); if (c.password) kv.push('password=' + lq(pw));
      pk.forEach(function (k) { kv.push(k + '=' + lq(params[k])); });
      out.libpq = kv.join(' ');
      out.cli = 'psql' + (h0.host ? ' -h ' + shq(h0.host) : '') + (h0.port ? ' -p ' + shq(h0.port) : '') + (c.user ? ' -U ' + shq(c.user) : '') + (c.db ? ' -d ' + shq(c.db) : '');
    } else {
      out.cli = 'mysql' + (h0.host ? ' -h ' + shq(h0.host) : '') + (h0.port ? ' -P ' + shq(h0.port) : '') + (c.user ? ' -u ' + shq(c.user) : '') + ' -p' + (c.db ? ' ' + shq(c.db) : '');
    }
    out.env = 'DATABASE_URL=' + shq(out.url);
    return out;
  }
  function shq(v) { v = String(v); return /^[A-Za-z0-9_@%+=:,.\/-]+$/.test(v) ? v : "'" + v.replace(/'/g, "'\\''") + "'"; }

  /* ---- Folder compare: file lists are abstract {path,size,mtime,read(start,end)} so the engine runs anywhere ---- */
  function fcIgnored(path, ignore) {
    var parts = path.split('/');
    for (var i = 0; i < parts.length; i++) if (ignore.indexOf(parts[i]) >= 0) return true;
    return false;
  }
  function fcFirstDiff(a, b, chunk) {
    chunk = chunk || 1048576;
    var n = Math.min(a.size, b.size);
    var pos = 0;
    function step() {
      if (pos >= n) return Promise.resolve(a.size === b.size ? -1 : n);
      var end = Math.min(pos + chunk, n);
      return Promise.all([a.read(pos, end), b.read(pos, end)]).then(function (r) {
        var x = r[0], y = r[1];
        for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return pos + i;
        if (x.length !== y.length) return pos + Math.min(x.length, y.length);
        pos = end; return step();
      });
    }
    return step();
  }
  function fcCompare(aFiles, bFiles, opts) {
    opts = opts || {};
    var ignore = opts.ignore || [];
    var mapA = {}, mapB = {}, paths = {};
    aFiles.forEach(function (f) { if (!fcIgnored(f.path, ignore)) { mapA[f.path] = f; paths[f.path] = 1; } });
    bFiles.forEach(function (f) { if (!fcIgnored(f.path, ignore)) { mapB[f.path] = f; paths[f.path] = 1; } });
    var list = Object.keys(paths).sort(function (x, y) { return x < y ? -1 : x > y ? 1 : 0; });
    var rows = [], i = 0;
    function next() {
      if (i >= list.length) {
        var c = { same: 0, diff: 0, onlyA: 0, onlyB: 0 };
        rows.forEach(function (r) { c[r.status]++; });
        return Promise.resolve({ rows: rows, counts: c, total: list.length });
      }
      var p = list[i++], fa = mapA[p], fb = mapB[p];
      if (opts.onProgress) opts.onProgress(i, list.length);
      if (!fb) { rows.push({ path: p, status: 'onlyA', sizeA: fa.size, sizeB: null, mtimeA: fa.mtime, mtimeB: null }); return next(); }
      if (!fa) { rows.push({ path: p, status: 'onlyB', sizeA: null, sizeB: fb.size, mtimeA: null, mtimeB: fb.mtime }); return next(); }
      var base = { path: p, sizeA: fa.size, sizeB: fb.size, mtimeA: fa.mtime, mtimeB: fb.mtime };
      if (fa.size !== fb.size) { base.status = 'diff'; base.diffAt = null; rows.push(base); return next(); }
      return fcFirstDiff(fa, fb, opts.chunk).then(function (at) {
        base.status = at < 0 ? 'same' : 'diff'; base.diffAt = at < 0 ? null : at; rows.push(base); return next();
      });
    }
    return next();
  }
  function fcHexDump(bytes, base) {
    var lines = [];
    for (var o = 0; o < bytes.length; o += 16) {
      var hex = [], asc = '';
      for (var j = 0; j < 16; j++) {
        if (o + j < bytes.length) { var b = bytes[o + j]; hex.push((b < 16 ? '0' : '') + b.toString(16)); asc += b >= 32 && b < 127 ? String.fromCharCode(b) : '.'; }
        else hex.push('  ');
      }
      var off = (base + o).toString(16); while (off.length < 8) off = '0' + off;
      lines.push(off + '  ' + hex.slice(0, 8).join(' ') + '  ' + hex.slice(8).join(' ') + '  |' + asc + '|');
    }
    return lines.join('\n');
  }
  function fcIsText(bytes) {
    var n = Math.min(bytes.length, 8000);
    var ctl = 0;
    for (var i = 0; i < n; i++) { var b = bytes[i]; if (b === 0) return false; if ((b < 9 || (b > 13 && b < 32)) && b !== 27) ctl++; }
    if (n && ctl / n > 0.02) return false;
    try { new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, bytes.length)); return true; } catch (e) { return false; }
  }

  /* ---- JSON graph viewer: containers become boxes, nested containers become linked boxes ---- */
  function jgPath(parts) {
    return '$' + parts.map(function (p) { return typeof p === 'number' ? '[' + p + ']' : (/^[A-Za-z_$][\w$]*$/.test(p) ? '.' + p : '["' + String(p).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"]'); }).join('');
  }
  function jsonGraphBuild(value) {
    var nodes = [];
    function short(v) { var s = typeof v === 'string' ? JSON.stringify(v) : String(v); return s.length > 40 ? s.slice(0, 37) + '...' : s; }
    function add(v, path, depth) {
      var node = { id: nodes.length, path: path, depth: depth, kind: Array.isArray(v) ? 'array' : 'object', rows: [], kids: [] };
      nodes.push(node);
      var keys = node.kind === 'array' ? v.map(function (_, i) { return i; }) : Object.keys(v);
      keys.forEach(function (k) {
        var x = v[k], isC = x !== null && typeof x === 'object';
        var row = { k: String(k), path: path.concat([k]), type: x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x, text: isC ? (Array.isArray(x) ? '[' + x.length + ']' : '{' + Object.keys(x).length + '}') : short(x), child: null };
        node.rows.push(row);
        if (isC) { var c = add(x, row.path, depth + 1); row.child = c.id; node.kids.push(c.id); }
      });
      return node;
    }
    if (value !== null && typeof value === 'object') add(value, [], 0);
    else { var n = { id: 0, path: [], depth: 0, kind: 'value', rows: [{ k: '', path: [], type: value === null ? 'null' : typeof value, text: short(value), child: null }], kids: [] }; nodes.push(n); }
    return { nodes: nodes, count: nodes.length };
  }
  function jsonGraphLayout(g, collapsed) {
    var HEAD = 24, RH = 20, GX = 70, GY = 14, CW = 7;
    g.nodes.forEach(function (n) {
      var longest = 4; n.rows.forEach(function (r) { longest = Math.max(longest, (n.kind === 'array' ? r.k.length + 2 : r.k.length + 2) + r.text.length + 2); });
      n.w = Math.max(110, Math.ceil(longest * CW + 24)); n.h = HEAD + RH * n.rows.length;
    });
    var vis = [], edges = [];
    function sub(n) {
      var kids = collapsed && collapsed[n.id] ? [] : n.kids.map(function (id) { return g.nodes[id]; });
      var total = 0; kids.forEach(function (k) { total += sub(k) + GY; });
      n.sh = Math.max(n.h, total ? total - GY : 0); n.vk = kids; return n.sh;
    }
    sub(g.nodes[0]);
    var colW = [];
    (function widths(n, d) { colW[d] = Math.max(colW[d] || 0, n.w); n.vk.forEach(function (k) { widths(k, d + 1); }); })(g.nodes[0], 0);
    var colX = [20]; for (var i = 1; i < colW.length; i++) colX[i] = colX[i - 1] + colW[i - 1] + GX;
    var maxY = 0;
    (function place(n, d, top) {
      n.x = colX[d]; n.y = top + (n.sh - n.h) / 2; vis.push(n); maxY = Math.max(maxY, n.y + n.h);
      var cur = top + (n.sh - (n.vk.reduce(function (s, k) { return s + k.sh + GY; }, 0) - GY)) / 2;
      if (!n.vk.length) return;
      n.vk.forEach(function (k) {
        place(k, d + 1, cur);
        var ri = n.rows.findIndex(function (r) { return r.child === k.id; });
        edges.push({ x1: n.x + n.w, y1: n.y + HEAD + RH * ri + RH / 2, x2: k.x, y2: k.y + HEAD / 2 });
        cur += k.sh + GY;
      });
    })(g.nodes[0], 0, 20);
    return { nodes: vis, edges: edges, width: colX[colX.length - 1] + colW[colW.length - 1] + 20, height: maxY + 20, HEAD: HEAD, RH: RH };
  }
  function jsonGraphSvg(g, collapsed, query) {
    var L = jsonGraphLayout(g, collapsed), out = [], q = query ? String(query).toLowerCase() : '';
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    var colors = { string: '#0a7d2c', number: '#b45309', boolean: '#7c3aed', null: '#6b7280', object: '#0b5c7a', array: '#0b5c7a' };
    out.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.ceil(L.width) + '" height="' + Math.ceil(L.height) + '" viewBox="0 0 ' + Math.ceil(L.width) + ' ' + Math.ceil(L.height) + '" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="12"><rect width="100%" height="100%" fill="#fff"/>');
    L.edges.forEach(function (e) { var dx = Math.max(24, (e.x2 - e.x1) / 2); out.push('<path d="M' + e.x1 + ',' + e.y1 + ' C' + (e.x1 + dx) + ',' + e.y1 + ' ' + (e.x2 - dx) + ',' + e.y2 + ' ' + e.x2 + ',' + e.y2 + '" fill="none" stroke="#9aa5b5" stroke-width="1.5"/>'); });
    L.nodes.forEach(function (n) {
      var hit = q && n.rows.some(function (r) { return (r.k + ' ' + r.text).toLowerCase().indexOf(q) >= 0; });
      var isCol = collapsed && collapsed[n.id];
      out.push('<g data-node="' + n.id + '"><rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="6" fill="#fff" stroke="' + (hit ? '#e11d48' : '#9aa5b5') + '" stroke-width="' + (hit ? 3 : 1) + '"/>');
      out.push('<g data-toggle="' + n.id + '" style="cursor:pointer"><path d="M' + n.x + ',' + (n.y + L.HEAD) + ' v-' + (L.HEAD - 6) + ' a6,6 0 0 1 6,-6 h' + (n.w - 12) + ' a6,6 0 0 1 6,6 v' + (L.HEAD - 6) + ' z" fill="#0b5c7a"/>');
      var label = (n.path.length ? String(n.path[n.path.length - 1]) : 'root') + '  ' + (n.kind === 'array' ? '[' + n.rows.length + ']' : n.kind === 'object' ? '{' + n.rows.length + '}' : '');
      out.push('<text x="' + (n.x + 10) + '" y="' + (n.y + 16) + '" fill="#fff" font-weight="bold">' + (n.kids.length ? (isCol ? '\u25B6 ' : '\u25BC ') : '') + esc(label) + '</text></g>');
      n.rows.forEach(function (r, i) {
        var y = n.y + L.HEAD + L.RH * i;
        out.push('<g data-path="' + esc(jgPath(r.path)) + '"' + (i % 2 ? '' : '') + '><rect x="' + (n.x + 1) + '" y="' + y + '" width="' + (n.w - 2) + '" height="' + L.RH + '" fill="' + (i % 2 ? '#f3f6fa' : '#fff') + '"/>');
        out.push('<text x="' + (n.x + 10) + '" y="' + (y + 14) + '" fill="#111827">' + (n.kind === 'array' ? '' : esc(r.k) + ': ') + '<tspan fill="' + (colors[r.type] || '#111827') + '">' + esc(r.text) + '</tspan></text></g>');
      });
      out.push('</g>');
    });
    out.push('</svg>');
    return out.join('\n');
  }

  /* ---- Mermaid editor (engine: mermaid, MIT, loaded on demand from vendor/mermaid) ---- */
  var MERMAID_SAMPLES = {
    flowchart: 'flowchart LR\n  A[Start] --> B{Valid?}\n  B -- yes --> C[Save]\n  B -- no --> D[Show error]\n  C --> E[Done]\n  D --> A',
    sequence: 'sequenceDiagram\n  participant U as User\n  participant S as Server\n  U->>S: POST /login\n  S-->>U: 200 token\n  U->>S: GET /me\n  S-->>U: profile',
    er: 'erDiagram\n  USER ||--o{ ORDER : places\n  ORDER ||--|{ ITEM : contains\n  USER {\n    int id PK\n    string email\n  }\n  ORDER {\n    int id PK\n    int user_id FK\n  }',
    gantt: 'gantt\n  title Release plan\n  dateFormat YYYY-MM-DD\n  section Build\n  Design :a1, 2026-01-05, 7d\n  Code   :after a1, 10d\n  section Ship\n  Test   :5d\n  Release :milestone, 0d',
    state: 'stateDiagram-v2\n  [*] --> Idle\n  Idle --> Running : start\n  Running --> Idle : stop\n  Running --> [*] : crash',
    class: 'classDiagram\n  class Animal {\n    +String name\n    +eat()\n  }\n  Animal <|-- Dog\n  Animal <|-- Cat'
  };
  /* ---- OpenAPI / Swagger validator and endpoint list (own implementation, offline) ---- */
  function openapiValidate(text) {
    var doc, issues = [];
    var src = String(text);
    if (!src.trim()) return { ok: false, err: 'Paste an OpenAPI or Swagger document (JSON or YAML)' };
    try { doc = JSON.parse(src); }
    catch (e) { var y = yamlToJSON(src); if (!y.ok) return { ok: false, err: 'Not valid JSON or YAML: ' + y.err }; doc = y.json; }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { ok: false, err: 'The document must be an object at the top level' };
    function err(path, msg) { issues.push({ level: 'error', path: path, msg: msg }); }
    function warn(path, msg) { issues.push({ level: 'warning', path: path, msg: msg }); }
    function enc(seg) { return String(seg).replace(/~/g, '~0').replace(/\//g, '~1'); }
    function P() { return '/' + Array.prototype.map.call(arguments, enc).join('/'); }
    function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
    function resolve(ref) {
      if (typeof ref !== 'string' || ref.charAt(0) !== '#') return undefined;
      var parts = ref.slice(1).split('/').slice(1), cur = doc;
      for (var i = 0; i < parts.length; i++) {
        var k = decodeURIComponent(parts[i]).replace(/~1/g, '/').replace(/~0/g, '~');
        if (cur === null || typeof cur !== 'object' || !Object.prototype.hasOwnProperty.call(cur, k)) return undefined;
        cur = cur[k];
      }
      return cur;
    }
    function deref(x) { var n = 0; while (isObj(x) && typeof x.$ref === 'string' && n++ < 20) { var r = resolve(x.$ref); if (r === undefined) return x; x = r; } return x; }
    var v2 = typeof doc.swagger === 'string', v3 = typeof doc.openapi === 'string', ver = '';
    if (v2) { ver = doc.swagger; if (ver !== '2.0') err(P('swagger'), 'Swagger version must be "2.0"'); }
    else if (v3) { ver = doc.openapi; if (!/^3\.[01]\.\d+(-.+)?$/.test(ver)) err(P('openapi'), 'Unsupported openapi version "' + ver + '" (expected 3.0.x or 3.1.x)'); }
    else err('/', 'Missing "openapi" (3.x) or "swagger" ("2.0") version field');
    var is31 = /^3\.1/.test(ver);
    if (!isObj(doc.info)) err(P('info'), 'Missing "info" object');
    else {
      if (typeof doc.info.title !== 'string' || !doc.info.title) err(P('info', 'title'), 'info.title is required');
      if (typeof doc.info.version !== 'string' || !doc.info.version) err(P('info', 'version'), 'info.version is required and must be a string (quote it in YAML)');
    }
    if (v3 && doc.servers !== undefined) {
      if (!Array.isArray(doc.servers)) err(P('servers'), 'servers must be an array');
      else doc.servers.forEach(function (s, i) { if (!isObj(s) || typeof s.url !== 'string') err(P('servers', i, 'url'), 'Server url is required'); });
    }
    if (v2 && doc.host !== undefined && typeof doc.host === 'string' && /^https?:\/\//.test(doc.host)) err(P('host'), 'host must not include the scheme');
    if (v2 && doc.basePath !== undefined && String(doc.basePath).charAt(0) !== '/') err(P('basePath'), 'basePath must start with /');
    var schemeDefs = v2 ? doc.securityDefinitions : (isObj(doc.components) ? doc.components.securitySchemes : undefined);
    function checkSecurity(sec, path) {
      if (!Array.isArray(sec)) { err(path, 'security must be an array'); return; }
      sec.forEach(function (req, i) { if (!isObj(req)) { err(path + '/' + i, 'security requirement must be an object'); return; } Object.keys(req).forEach(function (n) { if (!isObj(schemeDefs) || !schemeDefs[n]) err(path + '/' + i + '/' + enc(n), 'Security scheme "' + n + '" is not defined'); }); });
    }
    if (doc.security !== undefined) checkSecurity(doc.security, P('security'));

    var tagsDeclared = {}; (Array.isArray(doc.tags) ? doc.tags : []).forEach(function (t) { if (isObj(t) && t.name) tagsDeclared[t.name] = 1; });
    var opIds = {}, endpoints = [], normPaths = {};
    var METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
    var paths = doc.paths;
    if (paths === undefined) { if (!(is31 && (doc.components || doc.webhooks))) err(P('paths'), 'Missing "paths"'); }
    else if (!isObj(paths)) err(P('paths'), 'paths must be an object');
    else Object.keys(paths).forEach(function (pk) {
      var pp = P('paths', pk), item = paths[pk];
      if (pk.charAt(0) !== '/' && pk.indexOf('x-') !== 0) { err(pp, 'Path must start with "/"'); return; }
      if (pk.indexOf('x-') === 0) return;
      var norm = pk.replace(/\{[^}]*\}/g, '{}');
      if (normPaths[norm] && normPaths[norm] !== pk) err(pp, 'Path is equivalent to "' + normPaths[norm] + '" (same template, different parameter names)'); else normPaths[norm] = pk;
      if (!isObj(item)) { err(pp, 'Path item must be an object'); return; }
      if (typeof item.$ref === 'string') { item = deref(item); if (!isObj(item)) return; }
      var tmpl = []; pk.replace(/\{([^}]*)\}/g, function (_, n) { tmpl.push(n); });
      var dupT = tmpl.filter(function (n, i) { return tmpl.indexOf(n) !== i; }); dupT.forEach(function (n) { err(pp, 'Path parameter {' + n + '} appears twice in the template'); });
      Object.keys(item).forEach(function (k) { if (METHODS.indexOf(k) < 0 && ['summary', 'description', 'servers', 'parameters', '$ref'].indexOf(k) < 0 && k.indexOf('x-') !== 0) warn(pp + '/' + enc(k), 'Unknown field "' + k + '" in path item'); });
      var shared = Array.isArray(item.parameters) ? item.parameters : [];
      METHODS.forEach(function (m) {
        var op = item[m]; if (op === undefined) return;
        var op_p = pp + '/' + m;
        if (!isObj(op)) { err(op_p, 'Operation must be an object'); return; }
        var params = [], seen = {};
        function addParams(list, base) {
          if (!Array.isArray(list)) { err(base, 'parameters must be an array'); return; }
          list.forEach(function (pr, i) {
            var raw = pr, d = deref(pr);
            if (isObj(raw) && typeof raw.$ref === 'string' && !isObj(d)) return;
            if (isObj(raw) && typeof raw.$ref === 'string' && d === raw) return; // unresolved, reported by the $ref walk
            if (!isObj(d)) { err(base + '/' + i, 'Parameter must be an object'); return; }
            if (typeof d.name !== 'string' || !d.name) err(base + '/' + i, 'Parameter name is required');
            var okIn = v2 ? ['query', 'header', 'path', 'formData', 'body'] : ['query', 'header', 'path', 'cookie'];
            if (okIn.indexOf(d.in) < 0) err(base + '/' + i, 'Parameter "in" must be one of ' + okIn.join(', '));
            if (d.in === 'path' && d.required !== true) err(base + '/' + i, 'Path parameter "' + d.name + '" must have required: true');
            if (v3 && d.schema === undefined && d.content === undefined) err(base + '/' + i, 'Parameter "' + d.name + '" needs a schema or content');
            if (v2 && d.in !== 'body' && d.type === undefined) err(base + '/' + i, 'Parameter "' + d.name + '" needs a type');
            if (v2 && d.in === 'body' && d.schema === undefined) err(base + '/' + i, 'Body parameter "' + d.name + '" needs a schema');
            var key = d.in + ':' + d.name;
            if (seen[key] === base) err(base + '/' + i, 'Duplicate parameter "' + d.name + '" in ' + d.in); seen[key] = base;
            params = params.filter(function (x) { return !(x.name === d.name && x.in === d.in); });
            params.push({ name: d.name, in: d.in, required: d.required === true, type: isObj(d.schema) ? (d.schema.type || (d.schema.$ref ? String(d.schema.$ref).split('/').pop() : '')) : (d.type || '') });
          });
        }
        addParams(shared, pp + '/parameters'); seen = {}; if (op.parameters !== undefined) addParams(op.parameters, op_p + '/parameters');
        var declared = params.filter(function (x) { return x.in === 'path'; }).map(function (x) { return x.name; });
        tmpl.forEach(function (n) { if (declared.indexOf(n) < 0) err(op_p, 'Path parameter {' + n + '} is in the path but not declared as a parameter'); });
        declared.forEach(function (n) { if (tmpl.indexOf(n) < 0) err(op_p, 'Parameter "' + n + '" is declared in: path but "{' + n + '}" is not in the path'); });
        if (op.operationId !== undefined) {
          if (typeof op.operationId !== 'string') err(op_p + '/operationId', 'operationId must be a string');
          else if (opIds[op.operationId]) err(op_p + '/operationId', 'Duplicate operationId "' + op.operationId + '" (also at ' + opIds[op.operationId] + ')'); else opIds[op.operationId] = op_p;
        }
        if (op.tags !== undefined) { if (!Array.isArray(op.tags)) err(op_p + '/tags', 'tags must be an array'); else op.tags.forEach(function (tg) { if (doc.tags && !tagsDeclared[tg]) warn(op_p + '/tags', 'Tag "' + tg + '" is not declared in the top-level tags list'); }); }
        if (op.security !== undefined) checkSecurity(op.security, op_p + '/security');
        if (v3 && op.requestBody !== undefined) {
          var rb = deref(op.requestBody);
          if (isObj(rb) && !(typeof op.requestBody.$ref === 'string' && rb === op.requestBody)) { if (!isObj(rb.content)) err(op_p + '/requestBody', 'requestBody needs a content object'); }
          if (['get', 'head', 'delete', 'trace'].indexOf(m) >= 0 && !is31) warn(op_p + '/requestBody', 'requestBody on ' + m.toUpperCase() + ' has no defined meaning in OpenAPI 3.0');
        }
        var resp = [];
        if (!isObj(op.responses)) err(op_p + '/responses', 'responses is required');
        else {
          var rk = Object.keys(op.responses);
          if (!rk.length) err(op_p + '/responses', 'responses must have at least one entry');
          rk.forEach(function (code) {
            var cp = op_p + '/responses/' + enc(code);
            if (code.indexOf('x-') === 0) return;
            if (!(code === 'default' || /^[1-5]\d\d$/.test(code) || (v3 && /^[1-5]XX$/.test(code)))) err(cp, 'Invalid response code "' + code + '"');
            var r = deref(op.responses[code]);
            if (isObj(r) && !(isObj(op.responses[code]) && typeof op.responses[code].$ref === 'string' && r === op.responses[code])) { if (typeof r.description !== 'string') err(cp, 'Response needs a description'); resp.push({ code: code, description: typeof r.description === 'string' ? r.description : '' }); }
            else resp.push({ code: code, description: '' });
          });
          if (rk.length && !rk.some(function (c) { return /^2/.test(c) || c === 'default' || /^2XX$/.test(c); })) warn(op_p + '/responses', 'No success (2xx) or default response defined');
        }
        endpoints.push({ method: m.toUpperCase(), path: pk, summary: op.summary || '', operationId: op.operationId || '', tags: Array.isArray(op.tags) && op.tags.length ? op.tags : ['(no tag)'], params: params, responses: resp, deprecated: op.deprecated === true });
      });
    });
    // schemas: structure hints
    var schemas = v2 ? doc.definitions : (isObj(doc.components) ? doc.components.schemas : undefined), usedRefs = {}, refCount = 0;
    var TYPES = ['string', 'number', 'integer', 'boolean', 'array', 'object', 'null'];
    function checkSchema(s, path) {
      if (!isObj(s)) return;
      if (typeof s.type === 'string') { if (TYPES.indexOf(s.type) < 0 || (s.type === 'null' && !is31 && v3)) err(path + '/type', 'Invalid schema type "' + s.type + '"'); }
      if (s.type === 'array' && s.items === undefined && typeof s.$ref !== 'string') err(path, 'Array schema needs "items"');
      if (Array.isArray(s.required) && isObj(s.properties) && !s.allOf) s.required.forEach(function (n) { if (!(n in s.properties)) warn(path + '/required', 'Required property "' + n + '" is not in properties'); });
      if (s.enum !== undefined && (!Array.isArray(s.enum) || !s.enum.length)) err(path + '/enum', 'enum must be a non-empty array');
    }
    // walk everything for $ref and schemas
    (function walk(x, path, inSchemaCtx) {
      if (Array.isArray(x)) { x.forEach(function (v, i) { walk(v, path + '/' + i, inSchemaCtx); }); return; }
      if (!isObj(x)) return;
      if (typeof x.$ref === 'string') {
        refCount++;
        if (x.$ref.charAt(0) !== '#') warn(path, 'External $ref "' + x.$ref + '" is not checked here (offline)');
        else if (resolve(x.$ref) === undefined) err(path + '/$ref', '$ref "' + x.$ref + '" does not point to anything');
        else usedRefs[x.$ref] = 1;
      }
      Object.keys(x).forEach(function (k) {
        if ((k === 'schema' || k === 'items' || k === 'additionalProperties') && isObj(x[k])) checkSchema(x[k], path + '/' + enc(k));
        if (k === 'properties' && isObj(x[k])) Object.keys(x[k]).forEach(function (pn) { checkSchema(x[k][pn], path + '/properties/' + enc(pn)); });
        walk(x[k], path + '/' + enc(k), inSchemaCtx);
      });
    })(doc, '', false);
    if (isObj(schemas)) {
      Object.keys(schemas).forEach(function (n) {
        var sp = (v2 ? '/definitions/' : '/components/schemas/') + enc(n);
        if (!/^[A-Za-z0-9._-]+$/.test(n)) warn(sp, 'Schema name "' + n + '" has characters outside A-Z a-z 0-9 . _ -');
        checkSchema(schemas[n], sp);
        // direct $ref cycles (a -> b -> a) can never resolve
        var seenC = {}, cur = schemas[n], guard = 0, here = (v2 ? '#/definitions/' : '#/components/schemas/') + n;
        seenC[here] = 1;
        while (isObj(cur) && typeof cur.$ref === 'string' && guard++ < 50) { if (seenC[cur.$ref]) { err(sp, 'Circular $ref chain that never resolves (' + cur.$ref + ')'); break; } seenC[cur.$ref] = 1; cur = resolve(cur.$ref); }
        if (refCount && !usedRefs[here]) warn(sp, 'Schema "' + n + '" is never referenced');
      });
    }
    var errors = issues.filter(function (i) { return i.level === 'error'; }).length, warnings = issues.length - errors;
    return { ok: true, version: ver || '?', kind: v2 ? 'Swagger 2.0' : v3 ? 'OpenAPI ' + ver : 'unknown', title: isObj(doc.info) ? doc.info.title || '' : '', issues: issues, errors: errors, warnings: warnings, endpoints: endpoints, valid: errors === 0 };
  }

  /* Search index per tool, in the order sections are built in page(). */
  var TOOLS_META = [
    { search: 'json formatter minify validator منسّق تحقق ضغط جيسون' },
    { search: 'base64 encode decode بيس64 ترميز فك' },
    { search: 'url encode decode percent رابط روابط ترميز' },
    { search: 'uuid v4 generator guid nil max urn braces uppercase معرّف معرف توليد عشوائي' },
    { search: 'unix timestamp epoch time date converter طابع زمني تاريخ يونكس' },
    { search: 'regex regular expression tester تعابير نمطية مختبر ريجكس' },
    { search: 'colour color converter hex rgb hsl ألوان لون محوّل' },
    { search: 'diff compare lines مقارنة أسطر فرق' },
    { search: 'jwt decoder token json web فك رمز توكن' },
    { search: 'hash sha generator sha256 sha512 بصمة بصمات تشفير هاش' },
    { search: 'number base converter binary octal hex decimal bigint أسس عددية ثنائي ثماني عشري' },
    { search: 'case converter camel pascal snake kebab title lower حالات أسماء تحويل' },
    { search: 'cron crontab schedule expression next runs كرون جدولة مواعيد' },
    { search: 'csv json converter comma separated values سي إس في تحويل جداول' },
    { search: 'html entities escape unescape كيانات اتش تي ام ال تهريب' },
    { search: 'password secret token generator random كلمة سر مرور مولد عشوائي' },
    { search: 'lorem ipsum placeholder text نص تجريبي لوريم' },
    { search: 'word counter string length text statistics عداد كلمات إحصائيات نص طول' },
    { search: 'json escape unescape string تهريب سلسلة جيسون فك' },
    { search: 'slug url friendly slugify سلاج رابط صديق' },
    { search: 'ai regex explainer artificial intelligence llm webgpu model ذكاء اصطناعي شارح ريجكس نموذج لاما' },
    { search: 'markdown preview md render markup readme template github معاينة ماركداون عرض قالب' },
    { search: 'yaml json converter yml parser يامل تحويل جيسون' },
    { search: 'hmac keyed hash sha signature secret بصمة مفتاح توقيع هاش اتش ماك' },
    { search: 'ulid nanoid generator random id unique معرف فريد توليد عشوائي نانو' },
    { search: 'cidr subnet mask ip network netmask calculator شبكة قناع عنوان حاسبة' },
    { search: 'jsonpath json path query tester مسار استعلام جيسون' },
    { search: 'date difference days between calendar فرق تواريخ أيام بين' },
    { search: 'chmod permissions unix file octal symbolic صلاحيات ملفات لينكس' },
    { search: 'ascii table character codes reference جدول اسكي رموز أكواد' },
    { search: 'sql formatter beautify query format select تنسيق استعلام قاعدة بيانات' },
    { search: 'time zone timezone compare convert world clock meeting منطقة زمنية توقيت مقارنة تحويل' },
    { search: 'json to code typescript go python pydantic zod csharp models generate تحويل جيسون نماذج كود بايثون جو' },
    { search: 'qr code generator svg barcode رمز كيو آر باركود توليد' },
    { search: 'mock data generator fake test json csv sql insert mockaroo بيانات وهمية اختبار توليد' },
    { search: 'sqlite viewer database db file query sql tableplus browser قاعدة بيانات سكولايت عارض استعلام' },
    { search: 'dbml er diagram sql ddl create table import database schema entity relationship dbdiagram مخطط علاقات قاعدة بيانات جداول' },
    { search: 'json graph viewer tree visualize crack diagram nodes مخطط جيسون رسم شجرة عرض' },
    { search: 'mermaid diagram editor flowchart sequence gantt er class state live preview مخطط ميرميد محرر رسم انسيابي' },
    { search: 'openapi swagger validator api spec yaml json endpoints docs preview تحقق واجهة برمجة مواصفات توثيق' },
    { search: 'database connection string parser builder mysql postgres postgresql jdbc url libpq dsn uri سلسلة اتصال قاعدة بيانات' },
    { search: 'folder compare directory diff sync beyond compare ultracompare winmerge مقارنة مجلدات اختلاف ملفات' },
    { search: 'disassembler disassemble capstone elf pe header viewer x86 arm arm64 thumb mips riscv assembly machine code hex objdump ida binary مفكك تجميع ثنائي رأس ملف' },
    { search: 'vector search benchmark hnsw flat scan pgvector sqlite-vec embeddings ann nearest neighbor latency crossover rag اختبار بحث المتجهات تضمين أقرب جار' },
    { search: 'redact secrets before pasting into ai chatgpt claude api keys tokens emails ip hostnames placeholders restore sanitize mask privacy إخفاء الأسرار قبل اللصق الذكاء الاصطناعي مفاتيح' },
    { search: 'agent cost simulator llm tokens turns tool output prompt cache break ttl idle gap price table claude codex coding agent bill محاكي تكلفة الوكيل رموز كاش' },
    { search: 'llm routing savings calculator cheap model strong model router easy hard requests blended cost escalate cascade حاسبة توفير توجيه النماذج' },
    { search: 'mcp tool lockfile hash tools/list pin rug pull tool poisoning diff hidden unicode description model context protocol أداة قفل ملف أدوات mcp' },
    { search: 'architecture graph dependency imports modules cycles codebase map context summary ai coding repo zip folder مخطط معمارية اعتماديات استيراد وحدات مستودع شيفرة' },
    { search: 'cost per commit accepted change claude code session log jsonl git log tokens price estimate ai coding spend تكلفة لكل تعديل مقبول سجل جلسة كلود كود' },
    { search: 'chain pipeline several tools in a row base64 decode json format hash output feeds next share link url steps workflow سلسلة أدوات ربط خطوات تنسيق تجزئة رابط مشاركة' },
    { search: 'coding session redactor claude code jsonl scrub sanitize tool output privacy تنظيف سجل جلسة البرمجة إخفاء البيانات الحساسة' },
    { search: 'json diff structured compare fields patch rfc 6902 changes missing empty مقارنة جيسون حقول تغييرات باتش' },
    { search: 'json schema validate validation rules types required draft تحقق مخطط جيسون قواعد' },
    { search: 'env dotenv example template compare keys missing duplicate secrets masked إعدادات بيئة مقارنة مفاتيح أسرار' },
    { search: 'curl convert code fetch python requests http parse command no execute تحويل كيرل كود طلب' },
    { search: 'har analyzer timings errors cors redact headers cookies tokens network devtools تحليل هار طلبات شبكة أخطاء إخفاء' },
    { search: 'toml json converter config files تومل تحويل إعدادات' },
    { search: 'xml json converter markup svg إكس إم ال تحويل' },
    { search: 'base32 base58 encode decode bitcoin بيس ترميز فك' },
    { search: 'url parser split link query parameters host port تحليل رابط معاملات' },
    { search: 'backslash escape unescape string literal code تهريب شرطة مائلة نص' },
    { search: 'totp hotp 2fa two factor authenticator one time password code otp رمز تحقق خطوتين مصادقة' },
    { search: 'password strength entropy crack time meter estimate قوة كلمة مرور تقدير' },
    { search: 'bcrypt hash verify password cost بصمة تشفير كلمات مرور تحقق' },
    { search: 'rsa key pair generator pem public private مفاتيح تشفير توليد عام خاص' },
    { search: 'http status codes reference response 404 500 أكواد استجابة مرجع' },
    { search: 'colour color contrast checker wcag accessibility aa aaa تباين ألوان إتاحة وصول' },
    { search: 'aes gcm encrypt decrypt password pbkdf2 symmetric تشفير نص فك كلمة سر' },
    { search: 'unicode inspector codepoint utf8 utf16 character name block يونيكود رموز حروف فحص' },
    { search: 'markdown to html export convert ماركداون اتش تي ام ال تحويل تصدير' },
    { search: 'http headers reference request response security cors ترويسات مرجع طلب استجابة' },
    { search: 'mime types content-type file extensions reference أنواع ملفات امتدادات مرجع' },
    { search: 'semver semantic version compare newer older إصدارات مقارنة أرقام' },
    { search: 'docker run compose convert yaml container دوكر تحويل حاوية' },
    { search: 'css formatter beautify minify تنسيق ضغط سي إس إس' },
    { search: 'image resize convert compress png jpeg webp base64 favicon صور تغيير حجم تحويل ضغط' },
    { search: 'html formatter beautify minify pretty اتش تي ام ال تنسيق ضغط' },
    { search: 'php array json converter بي اتش بي مصفوفة تحويل' },
    { search: 'css gradient generator linear radial background تدرج ألوان مولد' },
    { search: 'box shadow generator css ظل صندوق مولد' },
    { search: 'emoji picker search copy faces symbols إيموجي وجوه رموز نسخ' },
    { search: 'cheatsheet git docker linux kubectl commands reference قائمة أوامر مرجع' },
    { search: 'favicon generator pack sizes zip أيقونة موقع مفضلة توليد' },
    { search: 'passphrase diceware generator words password عبارة مرور كلمات توليد' },
    { search: 'cron describe human readable explanation كرون شرح وصف بشري' },
    { search: 'ini env properties json converter config إعدادات تحويل ملف' },
    { search: 'robots.txt tester parser allow disallow crawler روبوتات محركات بحث فحص' },
    { search: 'open graph twitter card meta tags builder social preview وسوم مشاركة روابط معاينة' },
    { search: 'svg optimizer minify compress vector تحسين ضغط رسوم' },
    { search: 'ipv6 address expand compress ipv4 mapped converter عنوان شبكة تحويل' },
    { search: 'idn punycode internationalized domain converter نطاق عربي دولي تحويل' },
    { search: 'markdown table csv json converter جدول ماركداون تحويل' },
    { search: 'file hash checksum sha256 verify integrity بصمة ملف تحقق سلامة' },
    { search: 'email headers analyzer received spf dkim dmarc hops ترويسات بريد تحليل' },
    { search: 'morse code encode decode translator مورس شفرة تحويل' },
    { search: 'keyboard event keycode inspector javascript keys لوحة مفاتيح أزرار فحص' },
    { search: 'color palette from image dominant colors extract ألوان صورة استخراج لوحة' },
    { search: 'colour color shade tint scale tailwind css variables palette درجات لون تيلويند متغيرات' },
    { search: 'cubic bezier easing animation css timing transition bounce منحنى حركة انتقال تخفيف' },
    { search: 'ieee 754 float double precision binary mantissa exponent bits فاصلة عائمة ثنائي بت' },
    { search: 'bitwise and or xor not shift rotate binary bits calculator عمليات ثنائية بت إزاحة' },
    { search: 'hash identifier detect algorithm md5 sha bcrypt argon2 ntlm بصمة تعرّف خوارزمية' },
    { search: 'ssh key fingerprint public ed25519 rsa ecdsa openssh مفتاح بصمة عام' },
    { search: 'gzip deflate compress decompress text base64 ضغط نص فك' },
    { search: 'svg placeholder image dummy mockup dimensions size صورة مؤقتة أبعاد نموذج' },
    { search: 'pwa manifest json app install icons theme تطبيق ويب تثبيت أيقونات' },
    { search: 'security txt rfc 9116 vulnerability disclosure contact أمان ثغرات إبلاغ' },
    { search: 'sort lines dedupe unique compare lists shuffle فرز أسطر تكرار مقارنة' },
    { search: 'text shadow css generator ظل نص مولد' },
    { search: 'clip path css shape polygon circle mask قص شكل مسار' },
    { search: 'html table csv json generator markup جدول تحويل' },
    { search: 'saml response decoder base64 xml sso assertion فك استجابة تسجيل' },
    { search: 'aspect ratio calculator width height css padding نسبة عرض ارتفاع' },
    { search: 'license mit isc bsd unlicense copyright text رخصة حقوق نص' },
    { search: 'px rem em converter root font size css units تحويل وحدات بكسل' },
    { search: 'border radius blob organic shape generator css شكل عضوي زوايا' },
    { search: 'email address validator syntax check بريد إلكتروني تحقق صياغة' },
    { search: 'html to markdown convert markup تحويل ماركداون' },
    { search: 'json query string url parameters converter استعلام رابط تحويل' },
    { search: 'exif metadata viewer jpeg camera gps photo بيانات صورة كاميرا' },
    { search: 'code to image snippet png screenshot share carbon شيفرة صورة مشاركة' },
    { search: 'barcode code128 generator svg product label باركود مولد ملصق' },
    { search: 'x509 certificate pem decoder inspect ssl tls شهادة فحص تفكيك' },
    { search: 'svg jsx react component convert stroke-width className تحويل مكوّن' },
    { search: 'dns record types reference a aaaa cname mx txt srv caa سجلات مرجع' },
    { search: 'javascript formatter prettier beautify minify lazy local vendored منسّق جافاسكريبت' },
    { search: 'openpgp pgp encrypt public key message armor recipient gpg تشفير مفتاح عام' },
    { search: 'openpgp pgp verify detached signature public key check gpg تحقق توقيع منفصل' },
    { search: 'whitespace line endings crlf lf tabs trailing spaces convert مسافات نهايات أسطر' },
    { search: 'regex find replace capture groups substitute بحث استبدال ريجكس' },
    { search: 'lines comma separated list sql in clause quote join split أسطر فواصل قائمة' },
    { search: 'prefix suffix number lines append prepend بادئة لاحقة ترقيم أسطر' },
    { search: 'word frequency count occurrences text analysis تكرار الكلمات عد' },
    { search: 'remove diacritics accents strip ascii transliterate إزالة تشكيل أحرف' },
    { search: 'smart quotes curly dashes ellipsis typographic straight علامات اقتباس شرطات' },
    { search: 'invisible zero width characters bidi trojan source unicode finder strip أحرف غير مرئية' },
    { search: 'full width half width cjk converter عرض كامل نصفي' },
    { search: 'digit systems western arabic indic persian numbers convert أرقام عربية فارسية' },
    { search: 'text hex hexadecimal bytes utf8 نص ست عشري بايتات' },
    { search: 'text binary bits bytes utf8 نص ثنائي بتات' },
    { search: 'rot13 caesar cipher shift letters شيفرة قيصر إزاحة' },
    { search: 'quoted printable email encoding mime ترميز بريد' },
    { search: 'unit converter data bytes length mass temperature speed angle time وحدات تحويل' },
    { search: 'file transfer download upload time bandwidth speed مدة تنزيل رفع نقل' },
    { search: 'percentage calculator percent change نسبة مئوية حاسبة' },
    { search: 'prime factorisation gcd lcm number theory أولي عوامل قاسم مضاعف' },
    { search: 'roman numerals convert أرقام رومانية' },
    { search: 'number words spell out english رقم كلمات إنجليزية' },
    { search: 'iso 8601 duration parse period مدة' },
    { search: 'week number day of year leap quarter أسبوع سنة كبيسة' },
    { search: 'date format strftime tokens تنسيق تاريخ' },
    { search: 'ascii85 z85 base85 encode decode ترميز' },
    { search: 'crc32 adler32 checksum integrity بصمة تحقق سلامة' },
    { search: 'md5 hash legacy checksum digest بصمة' },
    { search: 'sha3 keccak hash ethereum 256 512 بصمة شا' },
    { search: 'xxhash fast hash checksum non cryptographic بصمة سريعة' },
    { search: 'jwt hs256 sign verify token secret hmac توقيع رمز تحقق' },
    { search: 'pkce oauth code verifier challenge s256 orpc مولد' },
    { search: 'webhook signature hmac github stripe verify local توقيع خطاف تحقق' },
    { search: 'sri subresource integrity hash script stylesheet سلامة مورد بصمة' },
    { search: 'htpasswd bcrypt basic auth apache nginx كلمة مرور' },
    { search: 'pem der converter certificate base64 تحويل شهادة' },
    { search: 'security headers checker hsts csp x-frame referrer policy ترويسات أمان فحص' },
    { search: 'content security policy csp builder directives header سياسة أمان محتوى' },
    { search: 'user agent parser browser os device engine detect وكيل مستخدم متصفح' },
    { search: 'port numbers tcp udp reference well known منافذ أرقام مرجع' },
    { search: 'spf record email dns txt builder checker sender سجل بريد' },
    { search: 'dmarc record email dns policy builder سجل بريد سياسة' },
    { search: 'cors headers access control allow origin methods credentials ترويسات' },
    { search: 'cache control header max-age no-store no-cache immutable ترويسة تخزين مؤقت' },
    { search: 'http authorization basic bearer header base64 مصادقة ترويسة' },
    { search: 'set-cookie cookie parser builder samesite httponly secure كعكات' },
    { search: 'sitemap xml generator validator urls خريطة موقع' },
    { search: 'mongodb objectid timestamp decode معرف قاعدة بيانات' },
    { search: 'snowflake id discord twitter decode timestamp معرف' },
    { search: 'access log analyzer apache nginx combined common ip path status سجل وصول تحليل' },
    { search: 'jsonl ndjson validate pretty lines سطور تحقق تنسيق' },
    { search: 'javascript js quickjs sandbox scratchpad browser run code console playground مختبر جافاسكريبت تشغيل شيفرة' },
    { search: 'static page studio html css sandbox local editor playground محرر صفحات محلي معاينة' },
    { search: 'git log commits filter three way merge conflicts base left right مراجعة دمج تعارض' },
    { search: 'project recipes docsify mermaid node environment env jest fake timers إعدادات مشروع دوسيفاي نود جيست' }
  ];

  /* Lazily created Web Worker running the model off the UI thread; one worker per page. */
  var AI_EXPLAIN = (function () {
    var worker = null, cbs = null;
    function ask(prompt, handlers) {
      cbs = handlers;
      if (!worker) {
        worker = new Worker('ai-worker.js', { type: 'module' });
        worker.onmessage = function (e) {
          var m = e.data || {};
          if (!cbs) return;
          if (m.type === 'progress' && cbs.progress) cbs.progress(Math.round((m.progress || 0) * 100));
          else if (m.type === 'ready' && cbs.progress) cbs.progress(100);
          else if (m.type === 'token' && cbs.token) cbs.token(m.text);
          else if (m.type === 'done' && cbs.done) cbs.done();
          else if (m.type === 'error' && cbs.error) cbs.error(m.message || '?');
        };
        worker.onerror = function (ev) { if (cbs && cbs.error) cbs.error(ev.message || 'worker failed'); };
      }
      worker.postMessage({ type: 'explain', system: prompt.system, user: prompt.user });
    }
    return { ask: ask };
  })();


  /* ---- Structured JSON diff + RFC 6902 patch ---- */
  function jdEsc(seg) { return String(seg).replace(/~/g, '~0').replace(/\//g, '~1'); }
  function jdIsObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function jdEmpty(v) { return v === null || v === '' || (Array.isArray(v) && !v.length) || (jdIsObj(v) && !Object.keys(v).length); }
  function jdEq(a, b) {
    if (a === b) return true;
    if (typeof a === 'number' && typeof b === 'number' && isNaN(a) && isNaN(b)) return true;
    return false;
  }
  /* Walk a and b; collect human changes and RFC 6902 ops (a -> b). Arrays compare by index. */
  function jdWalk(a, b, path, changes, patch) {
    if (jdEq(a, b)) return;
    var ta = Array.isArray(a) ? 'array' : (a === null ? 'null' : typeof a);
    var tb = Array.isArray(b) ? 'array' : (b === null ? 'null' : typeof b);
    var p = path || '';
    if (ta !== tb || (ta !== 'array' && ta !== 'object')) {
      if (ta !== tb && (ta === 'object' || ta === 'array') && (tb === 'object' || tb === 'array')) {
        /* both containers of different kind: replace */
      }
      if (a === undefined) { changes.push({ path: p, op: 'added', to: b, toEmpty: jdEmpty(b) }); patch.push({ op: 'add', path: p || '', value: b }); return; }
      if (b === undefined) { changes.push({ path: p, op: 'removed', from: a, fromEmpty: jdEmpty(a) }); patch.push({ op: 'remove', path: p || '' }); return; }
      changes.push({ path: p, op: ta !== tb ? 'type' : 'changed', from: a, to: b, fromType: ta, toType: tb, fromEmpty: jdEmpty(a), toEmpty: jdEmpty(b) });
      patch.push({ op: 'replace', path: p || '', value: b });
      return;
    }
    if (ta === 'object') {
      var ka = Object.keys(a), kb = Object.keys(b), i, k;
      for (i = 0; i < ka.length; i++) { k = ka[i]; jdWalk(a[k], Object.prototype.hasOwnProperty.call(b, k) ? b[k] : undefined, p + '/' + jdEsc(k), changes, patch); }
      for (i = 0; i < kb.length; i++) { k = kb[i]; if (!Object.prototype.hasOwnProperty.call(a, k)) jdWalk(undefined, b[k], p + '/' + jdEsc(k), changes, patch); }
      return;
    }
    /* arrays: index-wise; extra tail items are added/removed from the end so indices stay valid */
    var n = Math.min(a.length, b.length);
    for (var j = 0; j < n; j++) jdWalk(a[j], b[j], p + '/' + j, changes, patch);
    if (a.length > b.length) { for (var x = a.length - 1; x >= b.length; x--) { changes.push({ path: p + '/' + x, op: 'removed', from: a[x], fromEmpty: jdEmpty(a[x]) }); patch.push({ op: 'remove', path: p + '/' + x }); } }
    else if (b.length > a.length) { for (var y = a.length; y < b.length; y++) { changes.push({ path: p + '/-', op: 'added', to: b[y], toEmpty: jdEmpty(b[y]) }); patch.push({ op: 'add', path: p + '/-', value: b[y] }); } }
  }
  function jdNumber(k,v) { if (typeof v === 'number' && (!Number.isFinite(v) || (Number.isInteger(v) && !Number.isSafeInteger(v)))) throw Error('Number exceeds JavaScript safe precision'); return v; }
  function jsonDiff(textA, textB) {
    var a, b;
    if (textA.length + textB.length > 2000000) return {ok:false,err:'Combined input exceeds 2 million characters'};
    try { a = JSON.parse(textA, jdNumber);  } catch (e) { return { ok: false, err: 'A: ' + String((e && e.message) || e) }; }
    try { b = JSON.parse(textB,jdNumber); } catch (e) { return { ok: false, err: 'B: ' + String((e && e.message) || e) }; }
    var changes = [], patch = [];
    try { jdWalk(a, b, '', changes, patch); } catch(e) { return {ok:false,err:'JSON nesting is too deep to compare'}; }
    return { ok: true, changes: changes, patch: patch };
  }
  function jdShort(v) {
    var s;
    try { s = JSON.stringify(v); } catch (e) { s = String(v); }
    if (s === undefined) s = 'undefined';
    return s.length > 60 ? s.slice(0, 57) + '...' : s;
  }

  /* ---- JSON Schema validation (documented subset) ---- */
  var JSV_KEYWORDS = ['$ref','type','enum','const','required','properties','patternProperties','additionalProperties','items','minItems','maxItems','uniqueItems','minLength','maxLength','pattern','minimum','maximum','exclusiveMinimum','exclusiveMaximum','multipleOf','minProperties','maxProperties','allOf','anyOf','oneOf','not','format','title','description','default','examples','$id','$schema','$comment','definitions','$defs','readOnly','writeOnly','deprecated'];
  function jsvType(v) { return Array.isArray(v) ? 'array' : (v === null ? 'null' : typeof v === 'number' ? 'number' : typeof v); }
  function jsvTypeOk(v, t) {
    if (t === 'integer') return typeof v === 'number' && isFinite(v) && Math.floor(v) === v;
    if (t === 'number') return typeof v === 'number' && isFinite(v);
    if (t === 'boolean') return typeof v === 'boolean';
    if (t === 'object') return jdIsObj(v);
    if (t === 'array') return Array.isArray(v);
    if (t === 'null') return v === null;
    return typeof v === t;
  }
  function jsvResolve(ref, root) {
    if (typeof ref !== 'string' || ref.slice(0, 2) !== '#/') return null;
    var parts = ref.slice(2).split('/'), cur = root;
    for (var i = 0; i < parts.length; i++) {
      var k = parts[i].replace(/~1/g, '/').replace(/~0/g, '~');
      if (!jdIsObj(cur) || !Object.prototype.hasOwnProperty.call(cur, k)) return null;
      cur = cur[k];
    }
    return cur;
  }
  function jsvCheck(schema, data, path, root, errors, unsupported, depth) {
    if (depth > 50) throw Error('Validation exceeds the supported nesting limit');
    if (schema === true || schema === undefined) return;
    if (schema === false) { errors.push({ path: path, msg: 'not allowed here' }); return; }
    if (!jdIsObj(schema)) { errors.push({ path: path, msg: 'schema is not an object' }); return; }
    Object.keys(schema).forEach(function (k) {
      if (JSV_KEYWORDS.indexOf(k) < 0 && unsupported.indexOf(k) < 0) unsupported.push(k);
    });
    if (typeof schema.$ref === 'string') {
      var target = jsvResolve(schema.$ref, root);
      if (target === null || (typeof target !== 'boolean' && !jdIsObj(target))) throw Error('Unresolvable local schema reference');
      jsvCheck(target, data, path, root, errors, unsupported, depth + 1);
    }
    var i;
    if (schema.type !== undefined) {
      var types = Array.isArray(schema.type) ? schema.type : [schema.type], okT = false;
      for (i = 0; i < types.length; i++) if (jsvTypeOk(data, types[i])) { okT = true; break; }
      if (!okT) { errors.push({ path: path, msg: 'expected ' + types.join(' or ') + ', got ' + jsvType(data) }); return; }
    }
    if (schema.const !== undefined && !jdEq(schema.const, data) && jsvCanonical(schema.const) !== jsvCanonical(data)) errors.push({ path: path, msg: 'must equal ' + jdShort(schema.const) });
    if (Array.isArray(schema.enum)) {
      var okE = false, es = jsvCanonical(data);
      for (i = 0; i < schema.enum.length; i++) if (jdEq(schema.enum[i], data) || jsvCanonical(schema.enum[i]) === es) { okE = true; break; }
      if (!okE) errors.push({ path: path, msg: 'not one of the allowed values' });
    }
    if (typeof data === 'number') {
      if (typeof schema.minimum === 'number' && data < schema.minimum) errors.push({ path: path, msg: 'below minimum ' + schema.minimum });
      if (typeof schema.maximum === 'number' && data > schema.maximum) errors.push({ path: path, msg: 'above maximum ' + schema.maximum });
      if (typeof schema.exclusiveMinimum === 'number' && data <= schema.exclusiveMinimum) errors.push({ path: path, msg: 'must be above ' + schema.exclusiveMinimum });
      if (typeof schema.exclusiveMaximum === 'number' && data >= schema.exclusiveMaximum) errors.push({ path: path, msg: 'must be below ' + schema.exclusiveMaximum });
      if (typeof schema.multipleOf === 'number' && schema.multipleOf > 0 && Math.abs(data / schema.multipleOf - Math.round(data / schema.multipleOf)) > 1e-9) errors.push({ path: path, msg: 'not a multiple of ' + schema.multipleOf });
    }
    if (typeof data === 'string') {
      if (typeof schema.minLength === 'number' && Array.from(data).length < schema.minLength) errors.push({ path: path, msg: 'shorter than minLength ' + schema.minLength });
      if (typeof schema.maxLength === 'number' && Array.from(data).length > schema.maxLength) errors.push({ path: path, msg: 'longer than maxLength ' + schema.maxLength });
      if (typeof schema.pattern === 'string') {
        var re = null; try { re = new RegExp(schema.pattern,'u'); } catch (e) { errors.push({ path: path, msg: 'bad schema pattern: ' + schema.pattern }); }
        if (re && !re.test(data)) errors.push({ path: path, msg: 'does not match pattern ' + schema.pattern });
      }
      if (typeof schema.format === 'string' && unsupported.indexOf('format:' + schema.format) < 0) unsupported.push('format:' + schema.format);
    }
    if (Array.isArray(data)) {
      if (typeof schema.minItems === 'number' && data.length < schema.minItems) errors.push({ path: path, msg: 'fewer than minItems ' + schema.minItems });
      if (typeof schema.maxItems === 'number' && data.length > schema.maxItems) errors.push({ path: path, msg: 'more than maxItems ' + schema.maxItems });
      if (schema.uniqueItems === true) {
        var seen = {};
        for (i = 0; i < data.length; i++) { var key = jsvCanonical(data[i]); if (seen[key]) { errors.push({ path: path, msg: 'duplicate item at index ' + i }); break; } seen[key] = 1; }
      }
      if (Array.isArray(schema.items)) {
        for (i = 0; i < Math.min(data.length, schema.items.length); i++) jsvCheck(schema.items[i], data[i], path + '/' + i, root, errors, unsupported, depth + 1);
      } else if (schema.items !== undefined) {
        for (i = 0; i < data.length; i++) jsvCheck(schema.items, data[i], path + '/' + i, root, errors, unsupported, depth + 1);
      }
    }
    if (jdIsObj(data)) {
      var keys = Object.keys(data);
      if (typeof schema.minProperties === 'number' && keys.length < schema.minProperties) errors.push({ path: path, msg: 'fewer than minProperties ' + schema.minProperties });
      if (typeof schema.maxProperties === 'number' && keys.length > schema.maxProperties) errors.push({ path: path, msg: 'more than maxProperties ' + schema.maxProperties });
      if (Array.isArray(schema.required)) schema.required.forEach(function (rk) {
        if (!Object.prototype.hasOwnProperty.call(data, rk)) errors.push({ path: path, msg: 'missing required field "' + rk + '"' });
      });
      var props = jdIsObj(schema.properties) ? schema.properties : {};
      var patProps = jdIsObj(schema.patternProperties) ? schema.patternProperties : {};
      keys.forEach(function (k) {
        var matched = false, sub = path + '/' + jdEsc(k);
        if (Object.prototype.hasOwnProperty.call(props, k)) { matched = true; jsvCheck(props[k], data[k], sub, root, errors, unsupported, depth + 1); }
        Object.keys(patProps).forEach(function (pp) {
          var pre = null; try { pre = new RegExp(pp); } catch (e) { errors.push({ path: sub, msg: 'bad patternProperty: ' + pp }); }
          if (pre && pre.test(k)) { matched = true; jsvCheck(patProps[pp], data[k], sub, root, errors, unsupported, depth + 1); }
        });
        if (!matched && schema.additionalProperties !== undefined) {
          if (schema.additionalProperties === false) errors.push({ path: sub, msg: 'unexpected field "' + k + '"' });
          else if (jdIsObj(schema.additionalProperties)) jsvCheck(schema.additionalProperties, data[k], sub, root, errors, unsupported, depth + 1);
        }
      });
    }
    function subs(list, countOk) {
      var n = 0;
      (list || []).forEach(function (s) {
        var e2 = [], u2 = [];
        jsvCheck(s, data, path, root, e2, unsupported, depth + 1);
        if (!e2.length) n++;
      });
      return n;
    }
    if (Array.isArray(schema.allOf)) { var na = subs(schema.allOf); if (na < schema.allOf.length) errors.push({ path: path, msg: 'fails allOf (' + na + '/' + schema.allOf.length + ' matched)' }); }
    if (Array.isArray(schema.anyOf)) { var nb = subs(schema.anyOf); if (!nb && schema.anyOf.length) errors.push({ path: path, msg: 'matches no anyOf branch' }); }
    if (Array.isArray(schema.oneOf)) { var nc = subs(schema.oneOf); if (nc !== 1) errors.push({ path: path, msg: 'oneOf needs exactly one match, got ' + nc }); }
    if (schema.not !== undefined) { var e3 = [], u3 = []; jsvCheck(schema.not, data, path, root, e3, unsupported, depth + 1); if (!e3.length) errors.push({ path: path, msg: 'matches a forbidden "not" schema' }); }
  }
  function jsvPreflight(schema, unsupported, depth) {
    if (depth > 50) throw Error('Schema exceeds the supported nesting limit');
    if (typeof schema === 'boolean') return;
    if (!jdIsObj(schema)) throw Error('Expected a schema object or boolean');
    Object.keys(schema).forEach(function(k){
      var v=schema[k];
      if (JSV_KEYWORDS.indexOf(k)<0 || k==='format') { if(!unsupported.includes(k)) unsupported.push(k); return; }
      if (k==='$schema' && v!=='http://json-schema.org/draft-07/schema#' && v!=='https://json-schema.org/draft/2020-12/schema') { if(!unsupported.includes(k)) unsupported.push(k); }
      if (k==='$ref' && (typeof v!=='string' || !v.startsWith('#/'))) throw Error('Only local JSON Pointer references are supported');
      if (['properties','patternProperties','definitions','$defs'].includes(k)) {
        if (!jdIsObj(v)) throw Error('Expected an object for '+k);
        Object.keys(v).forEach(function(key){jsvPreflight(v[key],unsupported,depth+1);});
      }
      if (['allOf','anyOf','oneOf'].includes(k)) {
        if (!Array.isArray(v)||!v.length) throw Error('Expected a nonempty schema array for '+k);
        v.forEach(function(sub){jsvPreflight(sub,unsupported,depth+1);});
      }
      if (['items','additionalProperties','not'].includes(k)) {
        if (Array.isArray(v) && k==='items') {if(!unsupported.includes('tuple items'))unsupported.push('tuple items');}
        else jsvPreflight(v,unsupported,depth+1);
      }
      if (k==='required' && (!Array.isArray(v)||v.some(function(x){return typeof x!=='string';}))) throw Error('Invalid required list');
      if (k==='type' && !(Array.isArray(v)?v:[v]).every(function(x){return ['object','array','null','boolean','number','integer','string'].includes(x);})) throw Error('Invalid type');
      if (['minLength','maxLength','minItems','maxItems','minProperties','maxProperties'].includes(k) && (!Number.isInteger(v)||v<0)) throw Error('Invalid '+k);
      if (['minimum','maximum','exclusiveMinimum','exclusiveMaximum','multipleOf'].includes(k) && (!Number.isFinite(v)||(k==='multipleOf'&&v<=0))) throw Error('Invalid '+k);
      if (k==='pattern') {if(typeof v!=='string')throw Error('Invalid pattern'); new RegExp(v,'u');}
      if (k==='enum' && (!Array.isArray(v)||!v.length)) throw Error('Invalid enum');
      if (k==='uniqueItems' && typeof v!=='boolean') throw Error('Invalid uniqueItems');
    });
  }
  function jsvCanonical(v) {
    if (Array.isArray(v)) return '['+v.map(jsvCanonical).join(',')+']';
    if (jdIsObj(v)) return '{'+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+':'+jsvCanonical(v[k]);}).join(',')+'}';
    return JSON.stringify(v);
  }
  function jsonSchemaValidate(schemaText, dataText) {
    var schema, data;
    if (schemaText.length + dataText.length > 500000) return {ok:false,err:'Combined input exceeds 500,000 characters'};
    try { schema = JSON.parse(schemaText); } catch (e) { return { ok: false, err: 'schema: ' + String((e && e.message) || e) }; }
    try { data = JSON.parse(dataText); } catch (e) { return { ok: false, err: 'data: ' + String((e && e.message) || e) }; }
    var errors = [], unsupported = [];
    try { jsvPreflight(schema,unsupported,0); if (!unsupported.length) jsvCheck(schema, data, '', schema, errors, unsupported, 0); }
    catch(e){return {ok:false,err:String(e.message || e)};}
    return { ok: true, valid: unsupported.length ? null : errors.length === 0, errors: errors.slice(0, 200), moreErrors: Math.max(0, errors.length - 200), unsupported: unsupported };
  }

  /* ---- .env vs template comparison. Values are never shown, only key names and line numbers. ---- */
  function envParse(text) {
    var entries = [], dupes = [], seen = new Set(), open = null;
    String(text).split(/\r\n|\r|\n/).forEach(function (line, ix) {
      if (open) {
        if (line.indexOf(open.quote) >= 0) { open.entry.empty = false; open = null; }
        return;
      }
      var m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      if (!m) return;
      var key = m[1], val = m[2].trim(), q = val.charAt(0), end = -1;
      if (q === '"' || q === "'" || q === '`') end = val.indexOf(q, 1);
      var quoted = q === '"' || q === "'" || q === '`';
      var entry = {key: key, line: ix+1, value: quoted ? (end < 0 ? null : val.slice(1,end)) : val.split('#',1)[0].trim()};
      entry.empty = entry.value === '';
      if (quoted && end < 0) open = {quote:q,entry:entry};
      if (seen.has(key)) dupes.push(key); else seen.add(key);
      entries.push(entry);
    });
    return {entries:entries, dupes:dupes};
  }
  function envSecretish(key) { return /(SECRET|PASSWORD|PASSWD|TOKEN|KEY|PRIVATE|CREDENTIAL|AUTH|SALT)/i.test(key); }
  function envCompare(templateText, actualText) {
    var tpl = envParse(templateText), act = envParse(actualText);
    var tKeys = Object.create(null), aKeys = Object.create(null), i, k;
    for (i = 0; i < tpl.entries.length; i++) { k = tpl.entries[i].key; if (!tKeys[k]) tKeys[k] = tpl.entries[i]; }
    for (i = 0; i < act.entries.length; i++) { k = act.entries[i].key; if (!aKeys[k]) aKeys[k] = act.entries[i]; }
    var missing = [], extra = [], emptyVals = [], unchanged = [];
    Object.keys(tKeys).forEach(function (k) {
      var a = aKeys[k];
      if (!a) { missing.push({ key: k, line: tKeys[k].line }); return; }
      if (!a.empty && envSecretish(k) && a.value !== null && tKeys[k].value !== null && a.value === tKeys[k].value && a.value !== '') unchanged.push({ key: k, line: a.line });
    });
    Object.keys(aKeys).forEach(function (k) { if (!tKeys[k]) extra.push({ key: k, line: aKeys[k].line }); });
    act.entries.forEach(function (a) { if (a.empty) emptyVals.push({key:a.key,line:a.line}); });
    return { ok: true, missing: missing, extra: extra, emptyVals: emptyVals, unchanged: unchanged, tplDupes: tpl.dupes, actDupes: act.dupes, tplCount: tpl.entries.length, actCount: act.entries.length };
  }

  /* ---- cURL command parsing (never executes) and code generation ---- */
  function curlTokens(cmd) {
    var s = String(cmd).replace(/\r\n/g, '\n').replace(/\\\r?\n/g, ' ');
    var toks = [], cur = '', q = null, word = false, i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (q === "'") { if (c === "'") q = null; else cur += c; continue; }
      if (q !== "'" && (c === '$' || c === '`')) return null;
      if (q === '"') { if (c === '"') q = null; else if (c === '\\' && i + 1 < s.length && '"\\$`'.indexOf(s.charAt(i + 1)) >= 0) { cur += s.charAt(i + 1); i++; } else cur += c; continue; }
      if (c === "'") { q = "'"; word = true; continue; }
      if (c === '"') { q = '"'; word = true; continue; }
      if (c === '\\' && i + 1 < s.length) { cur += s.charAt(i + 1); word = true; i++; continue; }
      if (/\s/.test(c)) { if (word) { toks.push(cur); cur = ''; word = false; } continue; }
      if (/[;&|<>()[\]{}*?]/.test(c) && !/[?]/.test(c)) return null;
      cur += c; word = true;
    }
    if (q) return null;
    if (word) toks.push(cur);
    return toks;
  }
  function curlParse(cmd) {
    var toks = curlTokens(cmd);
    if (!toks) return {ok:false,err:'Expected literal arguments in one curl command, with balanced quotes.'};
    if (!toks.length) return { ok: false, err: 'empty command' };
    if (toks[0] !== 'curl') return {ok:false,err:'Expected a curl command'};
    var req = { method: null, url: null, headers: [], data: null, form: [], auth: null, ua: null, referer: null, cookie: null, insecure: false, follow: false, head: false, getWithData: false, output: null };
    var needsValue = { '-X': 'm', '--request': 'm', '-H': 'h', '--header': 'h', '-d': 'd', '--data': 'd', '--data-raw': 'd', '--data-binary': 'd', '--data-ascii': 'd', '--data-urlencode': 'd', '-u': 'u', '--user': 'u', '-A': 'a', '--user-agent': 'a', '-e': 'r', '--referer': 'r', '-b': 'c', '--cookie': 'c', '-F': 'f', '--form': 'f', '--url': 'U', '-o': 'o', '--output': 'o', '--max-time': 'x', '--connect-timeout': 'x', '--resolve': 'x', '--cacert': 'x', '--cert': 'x', '--proxy': 'x', '-x': 'x' };
    var flags = { '-k': 'insecure', '--insecure': 'insecure', '-L': 'follow', '--location': 'follow', '-I': 'head', '--head': 'head', '-G': 'getd', '--get': 'getd', '-s': 1, '-S': 1, '-i': 1, '-v': 1, '--compressed': 'compressed', '-0': 1, '--http1.0': 1, '--http1.1': 1, '--http2': 1 };
    for (var i = 1; i < toks.length; i++) {
      var t = toks[i], kind = null, val = null;
      var eqm = /^(--[a-z][a-z0-9-]*)=(.*)$/i.exec(t);
      if (eqm && needsValue[eqm[1]]) { kind = needsValue[eqm[1]]; val = eqm[2]; }
      else if (needsValue[t]) { kind = needsValue[t]; val = toks[++i]; if (val === undefined) return { ok: false, err: 'flag ' + t + ' needs a value' }; }
      else if (flags[t]) { var f = flags[t]; if (f === 1) continue; req[f === 'getd' ? 'getWithData' : f] = true; continue; }
      else if (t.charAt(0) === '-' || req.url !== null) return {ok:false,err:'Unsupported option or multiple URLs'};
      else { req.url = t; continue; }
      if (kind === 'x' || kind === 'o' || kind === 'f' || (kind === 'd' && (val.charAt(0) === '@' || t.startsWith('--data-urlencode'))) || (kind === 'c' && val.indexOf('=') < 0)) return {ok:false,err:'This option cannot be translated faithfully'};
      if (kind === 'm') req.method = String(val).toUpperCase();
      else if (kind === 'h') { var ci = val.indexOf(':'); if (ci < 0) return { ok: false, err: 'bad header: ' + val.slice(0, 24) }; req.headers.push([val.slice(0, ci).trim(), val.slice(ci + 1).trim()]); }
      else if (kind === 'd') req.data = req.data === null ? String(val) : req.data + '&' + val;
      else if (kind === 'u') req.auth = String(val);
      else if (kind === 'a') req.ua = String(val);
      else if (kind === 'r') req.referer = String(val);
      else if (kind === 'c') req.cookie = String(val);
      else if (kind === 'f') req.form.push(String(val));
      else if (kind === 'U') req.url = String(val);
      else if (kind === 'o') req.output = String(val);
    }
    if (!req.url) return { ok: false, err: 'no URL found' };
    if (!/^https?:\/\//i.test(req.url)) req.url = 'http://' + req.url;
    try { var u = new URL(req.url); if (u.username || u.password || /[\r\n]/.test(req.url)) throw Error(); }
    catch(e) { return {ok:false,err:'Expected an HTTP(S) URL without embedded credentials'}; }
    if (req.head) req.method = 'HEAD';
    if (!req.method) req.method = (req.data !== null || req.form.length) ? 'POST' : 'GET';
    if (req.getWithData && req.data !== null) {
      req.url += (req.url.indexOf('?') >= 0 ? '&' : '?') + req.data;
      req.data = null; req.method = 'GET';
    }
    if (!/^[A-Z][A-Z0-9_-]*$/.test(req.method) || req.headers.some(function(h){return !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(h[0]) || /[\r\n]/.test(h[1]);})) return {ok:false,err:'Invalid method or header'};
    if (req.data !== null && !req.headers.some(function(h){ return h[0].toLowerCase()==='content-type'; })) req.headers.push(['Content-Type','application/x-www-form-urlencoded']);
    return { ok: true, req: req };
  }

  function curlQ(s) { return JSON.stringify(String(s)).slice(1,-1).replace(/'/g,"\\'"); }
  function curlQP(s) { return JSON.stringify(String(s)).slice(1,-1); }
  function curlToFetch(req) {
    var o = ["fetch('" + curlQ(req.url) + "', {", "  method: '" + req.method + "',"];
    o.push("  redirect: '" + (req.follow ? 'follow' : 'manual') + "',");
    if (req.headers.length || req.ua || req.referer || req.cookie || req.auth) {
      o.push('  headers: {');
      req.headers.forEach(function (h) { o.push("    '" + curlQ(h[0]) + "': '" + curlQ(h[1]) + "',"); });
      if (req.ua) o.push("    'User-Agent': '" + curlQ(req.ua) + "',");
      if (req.referer) o.push("    'Referer': '" + curlQ(req.referer) + "',");
      if (req.cookie) o.push("    'Cookie': '" + curlQ(req.cookie) + "',");
      if (req.auth) { var b = ''; try { b = b64encode(req.auth); } catch (e) { b = 'BASE64(' + req.auth + ')'; } o.push("    'Authorization': 'Basic " + b + "',"); }
      o.push('  },');
    }
    if (req.data !== null) o.push("  body: '" + curlQ(req.data) + "',");
    if (req.form.length) {
      o.push('  body: (function () { var f = new FormData();');
      req.form.forEach(function (f) { var eq = f.indexOf('='); if (eq > 0) o.push("    f.append('" + curlQ(f.slice(0, eq)) + "', '" + curlQ(f.slice(eq + 1)) + "');"); });
      o.push('    return f; })(),');
    }
    o.push('}).then(function (r) { return r.text(); }).then(console.log);');
    return o.join('\n');
  }
  function curlToPython(req) {
    var o = ['import requests', ''];
    if (req.headers.length || req.ua || req.referer || req.cookie) {
      o.push('headers = {');
      req.headers.forEach(function (h) { o.push('    "' + curlQP(h[0]) + '": "' + curlQP(h[1]) + '",'); });
      if (req.ua) o.push('    "User-Agent": "' + curlQP(req.ua) + '",');
      if (req.referer) o.push('    "Referer": "' + curlQP(req.referer) + '",');
      if (req.cookie) o.push('    "Cookie": "' + curlQP(req.cookie) + '",');
      o.push('}', '');
    }
    if (req.data !== null) o.push('data = "' + curlQP(req.data) + '"', '');
    if (req.form.length) {
      o.push('files = {');
      req.form.forEach(function (f) { var eq = f.indexOf('='); if (eq > 0) o.push('    "' + curlQP(f.slice(0, eq)) + '": "' + curlQP(f.slice(eq + 1)) + '",'); });
      o.push('}', '');
    }
    var args = ["'" + curlQ(req.url) + "'"];
    if (req.headers.length || req.ua || req.referer || req.cookie) args.push('headers=headers');
    if (req.data !== null) args.push('data=data');
    if (req.form.length) args.push('files=files');
    if (req.auth) { var p = req.auth.split(':'); args.push("auth=('" + curlQ(p[0]) + "', '" + curlQ(p.slice(1).join(':')) + "')"); }
    args.push('allow_redirects=' + (req.follow ? 'True' : 'False'), 'timeout=30');
    o.push('r = requests.request(' + JSON.stringify(req.method) + ', ' + args.join(', ') + ')');
    o.push('print(r.status_code, r.text)');
    return o.join('\n');
  }
  function curlToRaw(req) {
    var u;
    try { u = new URL(req.url); } catch (e) { return req.method + ' ' + req.url + ' HTTP/1.1'; }
    var o = [req.method + ' ' + (u.pathname || '/') + u.search + ' HTTP/1.1', 'Host: ' + u.host];
    req.headers.forEach(function (h) { o.push(h[0] + ': ' + h[1]); });
    if (req.ua) o.push('User-Agent: ' + req.ua);
    if (req.referer) o.push('Referer: ' + req.referer);
    if (req.cookie) o.push('Cookie: ' + req.cookie);
    if (req.auth) { var b = ''; try { b = b64encode(req.auth); } catch (e) { b = 'BASE64(' + req.auth + ')'; } o.push('Authorization: Basic ' + b); }
    if (req.data !== null) { o.push('Content-Length: ' + new TextEncoder().encode(req.data).length); o.push('', req.data); }
    else o.push('');
    return o.join('\n');
  }
  function curlConvert(cmd, target) {
    var p = curlParse(cmd);
    if (!p.ok) return p;
    var req = p.req, code;
    if (req.insecure) return {ok:false,err:'Cannot translate a command that disables HTTPS verification.'};
    if (target !== 'python' && target !== 'raw' && (req.cookie || req.referer || req.headers.some(function(h){return /^(cookie|host|origin|referer|content-length|user-agent|connection|proxy-|sec-)/i.test(h[0]);}) || (req.data !== null && /^(GET|HEAD)$/.test(req.method)))) return {ok:false,err:'This command does not map to browser Fetch. Try Python requests.'};
    if (target === 'python') code = curlToPython(req);
    else if (target === 'raw') code = curlToRaw(req);
    else code = curlToFetch(req);
    return { ok: true, req: req, out: code };
  }

  /* ---- HAR analysis (local only) ---- */
  function harParse(text) {
    var h;
    if (new TextEncoder().encode(text).length > 20 * 1024 * 1024) return {ok:false,err:'File exceeds the 20 MB limit.'};
    try { h = JSON.parse(text); } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
    var entries = h && h.log && Array.isArray(h.log.entries) ? h.log.entries : null;
    if (!entries || entries.length > 10000 || entries.some(function(e) {
      return !jdIsObj(e) || !jdIsObj(e.request) || !jdIsObj(e.response) || typeof e.request.url !== 'string' ||
        (e.response.content && typeof e.response.content.mimeType !== 'undefined' && typeof e.response.content.mimeType !== 'string') ||
        [e.request.headers,e.response.headers,e.request.cookies,e.response.cookies,e.request.queryString].some(function(v) {
          return v !== undefined && (!Array.isArray(v) || v.some(function(x) { return !jdIsObj(x) || typeof x.name !== 'string'; }));
        });
    })) return { ok: false, err: 'Expected a HAR log with up to 10,000 valid entries.' };
    return { ok: true, har: h, entries: entries };
  }
  function harHost(u) { try { return new URL(u).origin; } catch (e) { return ''; } }
  function harAnalyze(har) {
    var entries = har.log.entries, rows = [], totalMs = 0, totalBytes = 0, errCount = 0;
    var pageOrigin = '';
    if (har.log.pages && har.log.pages[0] && har.log.pages[0].title) { try { pageOrigin = new URL(har.log.pages[0].title).origin; } catch (e) {} }
    entries.forEach(function (en, i) {
      var st = en.response ? en.response.status : 0;
      var ms = typeof en.time === 'number' ? Math.round(en.time) : null;
      var t = en.timings || {};
      var bytes = 0;
      if (en.response) {
        if (typeof en.response.bodySize === 'number' && en.response.bodySize > 0) bytes += en.response.bodySize;
        if (typeof en.response.headersSize === 'number' && en.response.headersSize > 0) bytes += en.response.headersSize;
      }
      var flags = [];
      if (st >= 400) flags.push('HTTP ' + st);
      if (!st || st >= 400 || (en.response && en.response._error)) errCount++;
      if (st === 0 || (en.response && en.response.status === 0)) flags.push('failed');
      if (en.response && en.response._error) flags.push('network error');
      if (st >= 300 && st < 400) flags.push('redirect');
      if (t.wait != null && t.wait > 2000) flags.push('slow wait ' + Math.round(t.wait) + 'ms');
      /* CORS suspicion: cross-origin XHR with no ACAO header on the response */
      var reqHeads = {}, resHeads = {};
      ((en.request && en.request.headers) || []).forEach(function (h) { reqHeads[String(h.name).toLowerCase()] = h.value; });
      ((en.response && en.response.headers) || []).forEach(function (h) { resHeads[String(h.name).toLowerCase()] = h.value; });
      var origin = reqHeads['origin'];
      if (origin && harHost(en.request && en.request.url) && origin !== harHost(en.request.url) && !resHeads['access-control-allow-origin']) flags.push('no ACAO (CORS?)');
      if (ms !== null) totalMs += ms;
      totalBytes += bytes;
      var mime = (en.response && en.response.content && en.response.content.mimeType) || '';
      rows.push({ i: i, method: (en.request && en.request.method) || '?', url: (en.request && en.request.url) || '', status: st, ms: ms, wait: t.wait != null ? Math.round(t.wait) : null, receive: t.receive != null ? Math.round(t.receive) : null, bytes: bytes, mime: mime.split(';')[0], flags: flags });
    });
    rows.sort(function (a, b) { return (b.ms || 0) - (a.ms || 0); });
    return { ok: true, rows: rows, count: entries.length, errCount: errCount, totalMs: totalMs, totalBytes: totalBytes };
  }
  var HAR_SENS_HEADERS = ['authorization', 'proxy-authorization', 'cookie', 'set-cookie', 'x-api-key', 'x-auth-token', 'x-access-token', 'x-csrf-token', 'x-xsrf-token', 'api-key'];
  var HAR_SENS_PARAMS = /^(token|access_token|id_token|refresh_token|api[_-]?key|apikey|key|secret|password|passwd|pwd|sig|signature|auth|session|sessionid|jwt)$/i;
  var HAR_BEARER = /^(Bearer|Basic)\s+\S+/i;
  function harRedactions(har, keep, apply) {
    var hits = [], masked = '[REDACTED]';
    function val(path, kind, old, set) {
      if (apply) { if (!Object.prototype.hasOwnProperty.call(keep,path)) set(masked); }
      else hits.push({path:path,kind:kind,sample:String(old).slice(0,80)});
    }
    har.log.entries.forEach(function(en,i) {
      var base = 'entries/' + i;
      ['request','response'].forEach(function(side) {
        var obj = en[side] || {};
        (obj.headers || []).forEach(function(h,k) {
          var name = h.name.toLowerCase();
          if (HAR_SENS_HEADERS.indexOf(name) >= 0 || /token|secret|credential|^location$|^referer$/i.test(name) || HAR_BEARER.test(String(h.value || ''))) {
            val(base+'/'+side+'/headers/'+k+' ('+h.name+')','header',h.value,function(v){h.value=v;});
          }
        });
        (obj.cookies || []).forEach(function(c,k) { val(base+'/'+side+'/cookies/'+k,'cookie',c.value,function(v){c.value=v;}); });
      });
      var req=en.request || {}, res=en.response || {};
      try {
        var u=new URL(req.url), changes=false;
        if(u.username || u.password || u.hash) val(base+'/url credentials or fragment','URL',req.url,function(){u.username='';u.password='';u.hash='';changes=true;});
        var params=Array.from(u.searchParams.entries()), seen=new Set();
        params.forEach(function(pair) {
          var name=pair[0]; if(!HAR_SENS_PARAMS.test(name) || seen.has(name))return;
          seen.add(name);
          val(base+'/url param ('+name+')','url-param',u.searchParams.getAll(name).join(', '),function(v){
            params.forEach(function(p){if(p[0]===name)p[1]=v;});
            (req.queryString||[]).forEach(function(p){if(p.name===name)p.value=v;}); changes=true;
          });
        });
        if(changes){ u.search=new URLSearchParams(params).toString(); req.url=u.toString(); }
        (req.queryString||[]).forEach(function(p,k){if(HAR_SENS_PARAMS.test(p.name)&&!seen.has(p.name))val(base+'/queryString/'+k,'url-param',p.value,function(v){p.value=v;});});
      } catch(e) {
        if(req.url)val(base+'/unparsed URL','URL',req.url,function(){req.url='https://redacted.invalid/'; req.queryString=[];});
      }
      if (res.redirectURL) val(base+'/response/redirectURL','URL',res.redirectURL,function(){res.redirectURL='';});
      if(req.postData && (req.postData.text || (req.postData.params||[]).length)) val(base+'/request postData','body',req.postData.text || '[form data]',function(){delete req.postData;});
      if(res.content && res.content.text) val(base+'/response content','body',res.content.text,function(){delete res.content.text;delete res.content.encoding;});
    });
    return hits;
  }
  function harFindSensitive(har) { return harRedactions(har, {}, false); }
  function harRedact(har, keep) {
    var copy = JSON.parse(JSON.stringify(har));
    harRedactions(copy, keep || {}, true);
    return copy;
  }

  /* ---- 2026-12-11 competitor sweep: TOML, XML, Base32/Base58, URL parser, TOTP/HOTP,
     password strength, RSA key pairs, JWT HS256 verify, UUID v7 + ID decoder,
     WCAG contrast, HTTP status reference, JSON to code ---- */

  /* Base32 (RFC 4648 alphabet, padding optional) */
  var B32A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function b32encodeBytes(bytes) {
    var out = '', val = 0, bits = 0;
    for (var i = 0; i < bytes.length; i++) {
      val = (val << 8) | bytes[i]; bits += 8;
      while (bits >= 5) { out += B32A[(val >>> (bits - 5)) & 31]; bits -= 5; }
    }
    if (bits > 0) out += B32A[(val << (5 - bits)) & 31];
    while (out.length % 8 !== 0) out += '=';
    return out;
  }
  function b32decodeBytes(s) {
    var clean = String(s).replace(/[\s=]+/g, '').toUpperCase();
    if (!/^[A-Z2-7]*$/.test(clean)) return { ok: false, err: 'invalid Base32 characters' };
    var val = 0, bits = 0, out = [];
    for (var i = 0; i < clean.length; i++) {
      val = (val << 5) | B32A.indexOf(clean[i]); bits += 5;
      if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
    }
    return { ok: true, bytes: new Uint8Array(out) };
  }
  function b32encode(s) { return b32encodeBytes(new TextEncoder().encode(String(s))); }
  function b32decode(s) {
    var r = b32decodeBytes(s);
    if (!r.ok) return r;
    try { return { ok: true, out: new TextDecoder('utf-8', { fatal: true }).decode(r.bytes) }; }
    catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }
  /* Base58 (Bitcoin alphabet) */
  var B58A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  function b58encode(s) {
    var bytes = new TextEncoder().encode(String(s));
    if (!bytes.length) return '';
    var zeros = 0; while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
    var n = 0n;
    for (var i = zeros; i < bytes.length; i++) n = n * 256n + BigInt(bytes[i]);
    var out = '';
    while (n > 0n) { out = B58A[Number(n % 58n)] + out; n = n / 58n; }
    return '1'.repeat(zeros) + out;
  }
  function b58decode(s) {
    var clean = String(s).replace(/\s+/g, '');
    if (!/^[1-9A-HJ-NP-Za-km-z]*$/.test(clean)) return { ok: false, err: 'invalid Base58 characters' };
    var zeros = 0; while (zeros < clean.length && clean[zeros] === '1') zeros++;
    var n = 0n;
    for (var i = zeros; i < clean.length; i++) n = n * 58n + BigInt(B58A.indexOf(clean[i]));
    var hex = n.toString(16); if (hex.length % 2) hex = '0' + hex;
    var bytes = [];
    for (var z = 0; z < zeros; z++) bytes.push(0);
    for (var j = 0; j < hex.length; j += 2) bytes.push(parseInt(hex.slice(j, j + 2), 16));
    try { return { ok: true, out: new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)) }; }
    catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }

  /* Backslash escape / unescape for embedding text in code strings */
  function bkEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t').replace(/"/g, '\\"').replace(/'/g, "\\'");
  }
  function bkUnescape(s) {
    s = String(s);
    var out = '', i = 0;
    while (i < s.length) {
      var c = s[i];
      if (c !== '\\') { out += c; i++; continue; }
      if (i + 1 >= s.length) return { ok: false, err: 'trailing backslash at position ' + i };
      var e = s[i + 1];
      if (e === 'n') out += '\n'; else if (e === 'r') out += '\r'; else if (e === 't') out += '\t';
      else if (e === '\\') out += '\\'; else if (e === '"') out += '"'; else if (e === "'") out += "'";
      else return { ok: false, err: 'unknown escape \\' + e + ' at position ' + i };
      i += 2;
    }
    return { ok: true, out: out };
  }

  /* TOML subset: sections, dotted keys, key = value, arrays, inline tables, dates kept as strings */
  function tomlParse(text) {
    var src = String(text), pos = 0, line = 1, dates = 0;
    function err(msg) { return { ok: false, err: 'line ' + line + ': ' + msg }; }
    function peek() { return src[pos]; }
    function next() { if (src[pos] === '\n') line++; return src[pos++]; }
    function skipWsNl(nl) {
      for (;;) {
        while (pos < src.length && /[ \t\r]/.test(src[pos])) pos++;
        if (src[pos] === '#' ) { while (pos < src.length && src[pos] !== '\n') pos++; }
        if (nl && src[pos] === '\n') { next(); continue; }
        break;
      }
    }
    function bareKey() {
      var m = /^[A-Za-z0-9_-]+/.exec(src.slice(pos));
      if (!m) return null;
      pos += m[0].length; return m[0];
    }
    function basicStr() {
      var out = '';
      next(); // opening quote
      while (pos < src.length) {
        var c = next();
        if (c === '"') return { ok: true, out: out };
        if (c === '\n') return err('unterminated string');
        if (c === '\\') {
          var e = next();
          if (e === 'n') out += '\n'; else if (e === 't') out += '\t'; else if (e === 'r') out += '\r';
          else if (e === 'b') out += '\b'; else if (e === 'f') out += '\f'; else if (e === '"') out += '"';
          else if (e === '\\') out += '\\';
          else if (e === 'u' || e === 'U') {
            var n = e === 'u' ? 4 : 8, h = src.slice(pos, pos + n);
            if (!/^[0-9A-Fa-f]+$/.test(h) || h.length < n) return err('bad unicode escape');
            pos += n; out += String.fromCodePoint(parseInt(h, 16));
          } else return err('unknown escape \\' + e);
        } else out += c;
      }
      return err('unterminated string');
    }
    function literalStr() {
      var e = src.indexOf("'", pos + 1);
      if (e < 0) return err('unterminated literal string');
      var out = src.slice(pos + 1, e);
      if (/\r?\n/.test(out)) return err('unterminated literal string');
      pos = e + 1; return { ok: true, out: out };
    }
    function value() {
      skipWsNl(false);
      var c = peek();
      if (c === '"') return basicStr();
      if (c === "'") return literalStr();
      if (c === '[') {
        next(); var arr = [];
        for (;;) {
          skipWsNl(true);
          if (peek() === ']') { next(); return { ok: true, out: arr }; }
          var v = value(); if (!v.ok) return v;
          arr.push(v.out); skipWsNl(true);
          if (peek() === ',') { next(); continue; }
          if (peek() === ']') { next(); return { ok: true, out: arr }; }
          return err('expected , or ] in array');
        }
      }
      if (c === '{') {
        next(); var obj = {};
        for (;;) {
          skipWsNl(false);
          if (peek() === '}') { next(); return { ok: true, out: obj }; }
          var k = keyPath(); if (!k.ok) return k;
          skipWsNl(false);
          if (next() !== '=') return err('expected = in inline table');
          var v = value(); if (!v.ok) return v;
          setPath(obj, k.out, v.out); skipWsNl(false);
          if (peek() === ',') { next(); continue; }
          if (peek() === '}') { next(); return { ok: true, out: obj }; }
          return err('expected , or } in inline table');
        }
      }
      var m = /^[^\s,\]}#]+/.exec(src.slice(pos));
      if (!m) return err('expected a value');
      pos += m[0].length;
      var t = m[0];
      if (t === 'true') return { ok: true, out: true };
      if (t === 'false') return { ok: true, out: false };
      if (/^(\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?|\d{2}:\d{2}(:\d{2}(\.\d+)?)?)$/.test(t)) { dates++; return { ok: true, out: t }; }
      var num = t.replace(/_/g, '');
      if (/^[+-]?(0x[0-9a-fA-F]+|0o[0-7]+|0b[01]+)$/.test(num)) {
        var sign = num[0] === '-' ? -1 : 1, body = num.replace(/^[+-]/, '');
        var base = body.slice(0, 2) === '0x' ? 16 : body.slice(0, 2) === '0o' ? 8 : 2;
        return { ok: true, out: sign * parseInt(body.slice(2), base) };
      }
      if (/^[+-]?(\d+(\.\d+)?([eE][+-]?\d+)?|inf|nan)$/.test(num)) return { ok: true, out: Number(num) };
      return err('unrecognised value "' + t + '"');
    }
    function keyPath() {
      var parts = [];
      for (;;) {
        skipWsNl(false);
        var c = peek(), k;
        if (c === '"') { var s = basicStr(); if (!s.ok) return s; k = s.out; }
        else if (c === "'") { var l = literalStr(); if (!l.ok) return l; k = l.out; }
        else { k = bareKey(); if (k === null) return err('expected a key'); }
        parts.push(k); skipWsNl(false);
        if (peek() === '.') { next(); continue; }
        break;
      }
      return { ok: true, out: parts };
    }
    function setPath(obj, parts, v) {
      for (var i = 0; i < parts.length - 1; i++) {
        var k = parts[i];
        if (obj[k] === undefined) obj[k] = {};
        if (Array.isArray(obj[k])) obj[k] = obj[k][obj[k].length - 1];
        if (typeof obj[k] !== 'object' || obj[k] === null) obj[k] = {};
        obj = obj[k];
      }
      obj[parts[parts.length - 1]] = v;
    }
    var root = {}, cur = root;
    while (pos < src.length) {
      skipWsNl(true);
      if (pos >= src.length) break;
      if (peek() === '[') {
        next();
        var arrTable = false;
        if (peek() === '[') { next(); arrTable = true; }
        var p = keyPath(); if (!p.ok) return p;
        skipWsNl(false);
        if (next() !== ']') return err('expected ] after section name');
        if (arrTable && next() !== ']') return err('expected ]] after array-of-tables name');
        cur = root;
        for (var i = 0; i < p.out.length; i++) {
          var k = p.out[i], last = i === p.out.length - 1;
          if (last && arrTable) {
            if (cur[k] === undefined) cur[k] = [];
            if (!Array.isArray(cur[k])) return err('[' + p.out.join('.') + '] conflicts with an earlier key');
            cur[k].push({}); cur = cur[k][cur[k].length - 1];
          } else {
            if (cur[k] === undefined) cur[k] = {};
            if (Array.isArray(cur[k])) cur[k] = cur[k][cur[k].length - 1];
            if (typeof cur[k] !== 'object' || cur[k] === null) return err('[' + p.out.join('.') + '] conflicts with an earlier value');
            cur = cur[k];
          }
        }
        continue;
      }
      var kp = keyPath(); if (!kp.ok) return kp;
      skipWsNl(false);
      if (next() !== '=') return err('expected = after key');
      var v2 = value(); if (!v2.ok) return v2;
      setPath(cur, kp.out, v2.out);
      skipWsNl(false);
      if (pos < src.length && peek() !== '\n') return err('unexpected text after value');
    }
    return { ok: true, obj: root, dates: dates };
  }
  function tomlStringify(v) {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, err: 'TOML needs a JSON object at the top level' };
    var skipped = 0;
    function escKey(k) { return /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k); }
    function escStr(s) { return JSON.stringify(String(s)); }
    function scalar(x) {
      if (x === null) return null;
      if (typeof x === 'boolean') return x ? 'true' : 'false';
      if (typeof x === 'number') { if (!isFinite(x)) return null; return String(x); }
      if (typeof x === 'string') return escStr(x);
      return null;
    }
    var head = [], secs = [];
    function walk(obj, path) {
      var scalars = [], tables = [], aots = [];
      Object.keys(obj).forEach(function (k) {
        var x = obj[k];
        if (x === null) { skipped++; return; }
        if (Array.isArray(x) && x.length && x.every(function (e) { return typeof e === 'object' && e !== null && !Array.isArray(e); })) aots.push(k);
        else if (typeof x === 'object' && !Array.isArray(x)) tables.push(k);
        else scalars.push(k);
      });
      scalars.forEach(function (k) {
        var x = obj[k];
        if (Array.isArray(x)) {
          var parts = x.map(function (e) { return scalar(e) === null && typeof e !== 'string' ? escStr(e === null ? '' : String(e)) : scalar(e); });
          head.push(escKey(k) + ' = [' + parts.join(', ') + ']');
        } else head.push(escKey(k) + ' = ' + scalar(x));
      });
      tables.forEach(function (k) {
        var p = path.concat([k]);
        secs.push('', '[' + p.map(escKey).join('.') + ']');
        walkInto(obj[k], p);
      });
      aots.forEach(function (k) {
        obj[k].forEach(function (row) {
          var p = path.concat([k]);
          secs.push('', '[[' + p.map(escKey).join('.') + ']]');
          walkInto(row, p);
        });
      });
    }
    var out = [];
    function walkInto(obj, path) {
      Object.keys(obj).forEach(function (k) {
        var x = obj[k];
        if (x === null) { skipped++; return; }
        if (Array.isArray(x)) {
          if (x.length && x.every(function (e) { return typeof e === 'object' && e !== null && !Array.isArray(e); })) {
            x.forEach(function (row) {
              var p = path.concat([k]);
              out.push('', '[[' + p.map(escKey).join('.') + ']]');
              walkInto(row, p);
            });
            return;
          }
          var parts = x.map(function (e) { var s = scalar(e); return s === null ? escStr('') : s; });
          out.push(escKey(k) + ' = [' + parts.join(', ') + ']');
          return;
        }
        if (typeof x === 'object') {
          var p = path.concat([k]);
          out.push('', '[' + p.map(escKey).join('.') + ']');
          walkInto(x, p);
          return;
        }
        out.push(escKey(k) + ' = ' + scalar(x));
      });
    }
    walkInto(v, []);
    return { ok: true, out: out.join('\n').replace(/^\n+/, '') + '\n', skipped: skipped };
  }

  /* XML subset parser: elements, attributes, text, CDATA, comments, entity refs */
  function xmlParse(text) {
    var src = String(text), pos = 0, line = 1;
    function err(msg) { return { ok: false, err: 'line ' + line + ': ' + msg }; }
    function adv(n) { for (var i = 0; i < n; i++) { if (src[pos] === '\n') line++; pos++; } }
    function starts(s) { return src.slice(pos, pos + s.length) === s; }
    function entity(s) {
      return s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, function (_, e) {
        if (e === 'lt') return '<'; if (e === 'gt') return '>'; if (e === 'amp') return '&';
        if (e === 'quot') return '"'; if (e === 'apos') return "'";
        return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1));
      });
    }
    function name() {
      var m = /^[A-Za-z_؀-ۿ豈-﷿][\w.؀-ۿ豈-﷿:-]*/.exec(src.slice(pos));
      if (!m) return null;
      adv(m[0].length); return m[0];
    }
    function skipMisc() {
      for (;;) {
        while (pos < src.length && /\s/.test(src[pos])) adv(1);
        if (starts('<!--')) { var e = src.indexOf('-->', pos); if (e < 0) return false; adv(e - pos + 3); continue; }
        if (starts('<?')) { var p = src.indexOf('?>', pos); if (p < 0) return false; adv(p - pos + 2); continue; }
        if (starts('<!DOCTYPE') || starts('<!doctype')) { var d = src.indexOf('>', pos); if (d < 0) return false; adv(d - pos + 1); continue; }
        return true;
      }
    }
    function parseElement() {
      adv(1); // <
      var tag = name();
      if (!tag) return err('expected an element name');
      var attrs = {}, children = [], text = '';
      for (;;) {
        while (pos < src.length && /\s/.test(src[pos])) adv(1);
        if (pos >= src.length) return err('unterminated <' + tag + '>');
        if (starts('/>')) { adv(2); return { ok: true, tag: tag, attrs: attrs, children: children, text: text }; }
        if (starts('>')) { adv(1); break; }
        var an = name();
        if (!an) return err('bad attribute in <' + tag + '>');
        while (pos < src.length && /\s/.test(src[pos])) adv(1);
        if (src[pos] !== '=') return err('expected = after attribute ' + an);
        adv(1);
        while (pos < src.length && /\s/.test(src[pos])) adv(1);
        var q = src[pos];
        if (q !== '"' && q !== "'") return err('attribute ' + an + ' needs quotes');
        adv(1);
        var end = src.indexOf(q, pos);
        if (end < 0) return err('unterminated attribute ' + an);
        attrs[an] = entity(src.slice(pos, end));
        adv(end - pos + 1);
      }
      for (;;) {
        if (pos >= src.length) return err('missing </' + tag + '>');
        if (starts('</')) {
          adv(2);
          var ct = name();
          if (ct !== tag) return err('expected </' + tag + '> but found </' + (ct || '?') + '>');
          while (pos < src.length && /\s/.test(src[pos])) adv(1);
          if (src[pos] !== '>') return err('bad closing tag for ' + tag);
          adv(1);
          return { ok: true, tag: tag, attrs: attrs, children: children, text: text };
        }
        if (starts('<!--')) { var c = src.indexOf('-->', pos); if (c < 0) return err('unterminated comment'); adv(c - pos + 3); continue; }
        if (starts('<![CDATA[')) {
          var cd = src.indexOf(']]>', pos); if (cd < 0) return err('unterminated CDATA');
          text += src.slice(pos + 9, cd); adv(cd - pos + 3); continue;
        }
        if (starts('<?')) { var pi = src.indexOf('?>', pos); if (pi < 0) return err('unterminated processing instruction'); adv(pi - pos + 2); continue; }
        if (starts('<')) { var sub = parseElement(); if (!sub.ok) return sub; children.push(sub); continue; }
        var amp = src.indexOf('<', pos);
        text += entity(src.slice(pos, amp));
        adv(amp - pos);
      }
    }
    function collapse(elx) {
      var hasKids = elx.children.length > 0, hasAttrs = Object.keys(elx.attrs).length > 0;
      var txt = elx.text.replace(/^\s+|\s+$/g, '');
      if (!hasKids && !hasAttrs) return txt;
      var o = {};
      Object.keys(elx.attrs).forEach(function (k) { o['@' + k] = elx.attrs[k]; });
      if (txt) o['#text'] = txt;
      elx.children.forEach(function (c) {
        var v = collapse(c);
        if (o[c.tag] === undefined) o[c.tag] = v;
        else if (Array.isArray(o[c.tag])) o[c.tag].push(v);
        else o[c.tag] = [o[c.tag], v];
      });
      return o;
    }
    if (!skipMisc()) return err('unterminated markup before the root element');
    if (!starts('<') || starts('</')) return err('no root element found');
    var rootEl = parseElement();
    if (!rootEl.ok) return rootEl;
    var out = {}; out[rootEl.tag] = collapse(rootEl);
    return { ok: true, obj: out, root: rootEl.tag };
  }
  function xmlEscapeText(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function xmlEscapeAttr(s) { return xmlEscapeText(s).replace(/"/g, '&quot;'); }
  function xmlName(n) {
    var s = String(n).replace(/[^\w.:-]/g, '_');
    if (!/^[A-Za-z_]/.test(s)) s = '_' + s;
    return s;
  }
  function xmlStringify(v, rootName) {
    function emit(name, val, ind) {
      var pad = new Array(ind + 1).join('  ');
      if (val === null || typeof val !== 'object') return [pad + '<' + name + '>' + xmlEscapeText(val === null ? '' : String(val)) + '</' + name + '>'];
      if (Array.isArray(val)) {
        var lines = [];
        val.forEach(function (x) { emit(name, x, ind).forEach(function (l) { lines.push(l); }); });
        return lines;
      }
      var attrs = '', kids = [], text = null;
      Object.keys(val).forEach(function (k) {
        if (k[0] === '@') attrs += ' ' + xmlName(k.slice(1)) + '="' + xmlEscapeAttr(val[k]) + '"';
        else if (k === '#text') text = String(val[k]);
        else kids.push(k);
      });
      if (!kids.length) return [pad + '<' + name + attrs + '>' + (text === null ? '' : xmlEscapeText(text)) + '</' + name + '>'];
      var lines = [pad + '<' + name + attrs + '>'];
      if (text !== null && text.trim()) lines.push(pad + '  ' + xmlEscapeText(text));
      kids.forEach(function (k) { emit(xmlName(k), val[k], ind + 1).forEach(function (l) { lines.push(l); }); });
      lines.push(pad + '</' + name + '>');
      return lines;
    }
    var out = ['<?xml version="1.0" encoding="UTF-8"?>'];
    if (typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === 1 && !/^[@#]/.test(Object.keys(v)[0])) {
      var k = Object.keys(v)[0];
      emit(xmlName(k), v[k], 0).forEach(function (l) { out.push(l); });
    } else {
      emit(xmlName(rootName || 'root'), v, 0).forEach(function (l) { out.push(l); });
    }
    return { ok: true, out: out.join('\n') + '\n' };
  }

  /* URL parser */
  function urlParseParts(text) {
    var s = String(text).trim();
    if (!s) return { ok: false, err: 'empty input' };
    var u = null, assumed = false, hasScheme = /^[A-Za-z][A-Za-z0-9+.-]*:/.test(s);
    try { u = new URL(s); } catch (e) {
      if (hasScheme) return { ok: false, err: 'not a URL' };
      try { u = new URL('https://' + s); assumed = true; }
      catch (e2) { return { ok: false, err: 'not a URL' }; }
    }
    var rows = [
      ['scheme', u.protocol.replace(/:$/, '')], ['username', u.username], ['password', u.password],
      ['hostname', u.hostname], ['port', u.port || ''], ['path', u.pathname],
      ['query', u.search.replace(/^\?/, '')], ['fragment', u.hash.replace(/^#/, '')], ['origin', u.origin]
    ];
    var params = [];
    u.searchParams.forEach(function (v, k) { params.push([k, v]); });
    return { ok: true, assumed: assumed, rows: rows, params: params, href: u.href };
  }

  /* HOTP (RFC 4226) and TOTP (RFC 6238, SHA-1) */
  function hotpCode(secretBytes, counter, digits) {
    digits = digits || 6;
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    if (!isFinite(counter) || counter < 0 || counter > 9007199254740991) return Promise.resolve({ ok: false, err: 'bad counter' });
    var msg = new Uint8Array(8), c = Math.floor(counter);
    for (var i = 7; i >= 0; i--) { msg[i] = c % 256; c = Math.floor(c / 256); }
    return subtle.importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
      .then(function (k) { return subtle.sign('HMAC', k, msg); })
      .then(function (sig) {
        var h = new Uint8Array(sig), off = h[19] & 0xf;
        var code = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
        var d = Math.pow(10, digits);
        return { ok: true, out: String(code % d).padStart(digits, '0') };
      }, function (e) { return { ok: false, err: String((e && e.message) || e) }; });
  }
  function totpCode(secretB32, timeMs, digits, period) {
    var s = b32decodeBytes(secretB32);
    if (!s.ok) return Promise.resolve({ ok: false, err: s.err });
    if (!s.bytes.length) return Promise.resolve({ ok: false, err: 'empty secret' });
    var p = period || 30;
    var counter = Math.floor(Math.floor(timeMs / 1000) / p);
    return hotpCode(s.bytes, counter, digits);
  }

  /* Password strength: pool entropy minus pattern penalties */
  var PWS_COMMON = ['password', 'qwerty', 'letmein', 'welcome', 'admin', 'iloveyou', 'dragon', 'monkey', 'football', 'shadow', 'master', 'sunshine', 'princess', 'superman', 'batman', 'trustno1', 'whatever', '123456', '1234567', '12345678', '123456789', '1234567890', '12345', '1234', '111111', '000000', 'abc123', 'password1', 'qwerty123', '1q2w3e', '1q2w3e4r', 'qazwsx', 'p@ssw0rd', 'passw0rd', 'hunter2'];
  function passwordStrength(pw) {
    pw = String(pw);
    if (!pw) return { ok: false, err: 'empty password' };
    var pool = 0;
    if (/[a-z]/.test(pw)) pool += 26;
    if (/[A-Z]/.test(pw)) pool += 26;
    if (/[0-9]/.test(pw)) pool += 10;
    if (/[^a-zA-Z0-9\s-퟿-�]/.test(pw)) pool += 33;
    if (/[^\x00-\x7F]/.test(pw)) pool += 60;
    var bits = pw.length * Math.log2(Math.max(pool, 1));
    var penalties = [];
    var low = pw.toLowerCase().replace(/[@4]/g, 'a').replace(/1/g, 'l').replace(/3/g, 'e').replace(/0/g, 'o').replace(/5/g, 's').replace(/\$/g, 's').replace(/7/g, 't');
    if (PWS_COMMON.indexOf(low) >= 0) { penalties.push('common password'); bits = Math.min(bits, 6); }
    PWS_COMMON.forEach(function (w) { if (w.length >= 6 && low.indexOf(w) >= 0 && low !== w) { penalties.push('contains "' + w + '"'); bits -= 12; } });
    var m, re = /(.)\1{2,}/g;
    while ((m = re.exec(pw))) { penalties.push('repeated "' + m[1] + '"'); bits -= (m[0].length - 2) * 2; }
    var rows = ['abcdefghijklmnopqrstuvwxyz', 'zyxwvutsrqponmlkjihgfedcba', '0123456789', '9876543210', 'qwertyuiop', 'poiuytrewq', 'asdfghjkl', 'lkjhgfdsa', 'zxcvbnm', 'mnbvcxz'];
    rows.forEach(function (row) {
      for (var i = 0; i + 4 <= row.length; i++) {
        var run = row.slice(i, i + 4);
        if (low.indexOf(run) >= 0) { penalties.push('sequence "' + run + '"'); bits -= 6; break; }
      }
    });
    if (/(19|20)\d{2}/.test(pw)) { penalties.push('looks like a year'); bits -= 4; }
    if (/^[a-z]+[0-9!@#$%^&*]{1,4}$/i.test(pw)) { penalties.push('word plus short tail'); bits -= 6; }
    bits = Math.max(0, Math.min(bits, 160));
    var score = bits < 28 ? 0 : bits < 36 ? 1 : bits < 60 ? 2 : bits < 90 ? 3 : 4;
    var guesses = Math.pow(2, Math.max(bits - 1, 0));
    return { ok: true, bits: Math.round(bits), score: score, penalties: penalties.slice(0, 6),
             secsOnline: guesses / 100, secsFastHash: guesses / 1e10, secsSlowHash: guesses / 1e5 };
  }

  /* UUID v7 (RFC 9562) and UUID/ULID inspection */
  function uuid7(rand, timeMs) {
    var t = (timeMs === undefined ? Date.now() : Math.floor(Number(timeMs)));
    if (!isFinite(t) || t < 0 || t > 281474976710655) return { ok: false, err: 'time out of UUIDv7 range' };
    var rnd = new Uint8Array(10);
    if (rand) { for (var i = 0; i < 10; i++) rnd[i] = rand[i]; }
    else if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(rnd);
    else for (var j = 0; j < 10; j++) rnd[j] = Math.floor(Math.random() * 256);
    var b = new Uint8Array(16), tt = t;
    for (var k = 5; k >= 0; k--) { b[k] = tt % 256; tt = Math.floor(tt / 256); }
    for (var x = 0; x < 10; x++) b[6 + x] = rnd[x];
    b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80;
    var h = []; for (var q = 0; q < 16; q++) h[q] = ('0' + b[q].toString(16)).slice(-2);
    return { ok: true, out: h[0]+h[1]+h[2]+h[3]+'-'+h[4]+h[5]+'-'+h[6]+h[7]+'-'+h[8]+h[9]+'-'+h[10]+h[11]+h[12]+h[13]+h[14]+h[15] };
  }
  function idInfo(s) {
    s = String(s).trim();
    var um = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.exec(s);
    if (um) {
      var hex = s.replace(/-/g, '').toLowerCase();
      var ver = parseInt(hex[12], 16), vc = parseInt(hex[16], 16);
      var variant = vc < 8 ? 'NCS (legacy)' : vc < 12 ? 'RFC 9562' : vc < 14 ? 'Microsoft (legacy)' : 'reserved';
      var time = null;
      if (ver === 7) time = new Date(parseInt(hex.slice(0, 12), 16)).toISOString();
      else if (ver === 1) {
        var t100 = BigInt('0x' + hex.slice(13, 16) + hex.slice(8, 12) + hex.slice(0, 8)) - 122192928000000000n;
        time = new Date(Number(t100 / 10000n)).toISOString();
      }
      return { ok: true, kind: 'UUID', version: String(ver), variant: variant, time: time };
    }
    if (/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(s)) {
      var up = s.toUpperCase(), t = 0;
      for (var i = 0; i < 10; i++) { t = t * 32 + CROCK.indexOf(up[i]); }
      return { ok: true, kind: 'ULID', version: '', variant: '', time: new Date(t).toISOString() };
    }
    return { ok: false, err: 'not a UUID or ULID' };
  }

  var UUID_NIL = '00000000-0000-0000-0000-000000000000';
  var UUID_MAX = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  function uuidFormat(u, style) {
    u = String(u).trim().toLowerCase();
    var m = u.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
    if (!m) {
      var flat = u.replace(/[^0-9a-f]/g, '');
      if (/^[0-9a-f]{32}$/.test(flat)) {
        m = [flat.slice(0, 8) + '-' + flat.slice(8, 12) + '-' + flat.slice(12, 16) + '-' + flat.slice(16, 20) + '-' + flat.slice(20)];
      }
    }
    if (!m) return { ok: false, err: 'not a UUID' };
    u = m[0];
    if (style === 'upper') return { ok: true, out: u.toUpperCase() };
    if (style === 'braces') return { ok: true, out: '{' + u.toUpperCase() + '}' };
    if (style === 'compact') return { ok: true, out: u.replace(/-/g, '') };
    if (style === 'urn') return { ok: true, out: 'urn:uuid:' + u };
    return { ok: false, err: 'unknown style' };
  }

  /* WCAG 2.1 contrast ratio between two colours */
  function contrastRatio(a, b) {
    var pa = parseColor(a), pb = parseColor(b);
    if (!pa.ok) return { ok: false, err: 'first colour: ' + pa.err };
    if (!pb.ok) return { ok: false, err: 'second colour: ' + pb.err };
    function lum(p) {
      var rgb = p.rgb.split(',').map(function (x) { return +x / 255; });
      var lin = rgb.map(function (c) { return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    }
    var l1 = lum(pa), l2 = lum(pb);
    var r = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    r = Math.round(r * 100) / 100;
    return { ok: true, ratio: r, aaNormal: r >= 4.5, aaLarge: r >= 3, aaaNormal: r >= 7, aaaLarge: r >= 4.5 };
  }

  /* HTTP status codes reference (code, name, one-line meaning) */
  var HTTP_STATUS = [
    [100, 'Continue', 'The server got the request headers; the client can send the body.'],
    [101, 'Switching Protocols', 'The server agrees to change protocol, for example to WebSocket.'],
    [102, 'Processing', 'WebDAV: the request was received and is still being worked on.'],
    [103, 'Early Hints', 'Preload headers sent before the final response.'],
    [200, 'OK', 'The request succeeded.'],
    [201, 'Created', 'The request succeeded and a new resource was created.'],
    [202, 'Accepted', 'Received but not processed yet; used for asynchronous work.'],
    [203, 'Non-Authoritative Information', 'A proxy changed the response metadata.'],
    [204, 'No Content', 'Success, with no body to return.'],
    [205, 'Reset Content', 'Success; the client should reset the document view.'],
    [206, 'Partial Content', 'Answer to a Range request: only part of the resource.'],
    [207, 'Multi-Status', 'WebDAV: per-resource statuses in the body.'],
    [208, 'Already Reported', 'WebDAV: members already listed, not repeated.'],
    [226, 'IM Used', 'Response is a delta-encoding of the resource.'],
    [300, 'Multiple Choices', 'Several representations exist; the client picks one.'],
    [301, 'Moved Permanently', 'The resource has a new permanent URL; update bookmarks and links.'],
    [302, 'Found', 'Temporary redirect to another URL.'],
    [303, 'See Other', 'Fetch the result with a GET to another URL.'],
    [304, 'Not Modified', 'Cached copy is still valid; use it.'],
    [307, 'Temporary Redirect', 'Temporary redirect; the method and body stay the same.'],
    [308, 'Permanent Redirect', 'Permanent redirect; the method and body stay the same.'],
    [400, 'Bad Request', 'The server cannot understand the request.'],
    [401, 'Unauthorized', 'Authentication is missing or failed.'],
    [402, 'Payment Required', 'Reserved; some APIs use it for billing limits.'],
    [403, 'Forbidden', 'Authenticated or not, you are not allowed.'],
    [404, 'Not Found', 'No resource at this URL.'],
    [405, 'Method Not Allowed', 'The URL exists but not for this HTTP method.'],
    [406, 'Not Acceptable', 'No response matches the Accept headers.'],
    [407, 'Proxy Authentication Required', 'Authenticate with the proxy first.'],
    [408, 'Request Timeout', 'The server gave up waiting for the request.'],
    [409, 'Conflict', 'The request conflicts with the current state, e.g. an edit clash.'],
    [410, 'Gone', 'The resource existed and was deleted permanently.'],
    [411, 'Length Required', 'Content-Length header is required.'],
    [412, 'Precondition Failed', 'An If-* header condition was not met.'],
    [413, 'Content Too Large', 'The request body is bigger than the server allows.'],
    [414, 'URI Too Long', 'The request URL is longer than the server allows.'],
    [415, 'Unsupported Media Type', 'The body format is not supported.'],
    [416, 'Range Not Satisfiable', 'The requested Range does not overlap the resource.'],
    [417, 'Expectation Failed', 'The Expect header cannot be met.'],
    [418, "I'm a Teapot", 'April Fools 1998 (RFC 2324); some servers use it playfully to refuse.'],
    [421, 'Misdirected Request', 'Sent to a server that cannot produce a response for this authority.'],
    [422, 'Unprocessable Content', 'Well-formed request with semantic errors, e.g. validation failures.'],
    [423, 'Locked', 'WebDAV: the resource is locked.'],
    [424, 'Failed Dependency', 'WebDAV: a preceding request failed.'],
    [425, 'Too Early', 'The server will not replay an early-data request.'],
    [426, 'Upgrade Required', 'The client must switch protocol, e.g. to TLS.'],
    [428, 'Precondition Required', 'The server requires If-* headers to avoid lost updates.'],
    [429, 'Too Many Requests', 'Rate limit hit; slow down and retry.'],
    [431, 'Request Header Fields Too Large', 'Headers, individually or in total, are too big.'],
    [451, 'Unavailable For Legal Reasons', 'Blocked for legal demands, named after Fahrenheit 451.'],
    [500, 'Internal Server Error', 'Generic server-side failure.'],
    [501, 'Not Implemented', 'The server does not support this method or feature.'],
    [502, 'Bad Gateway', 'A proxy or gateway got an invalid reply from upstream.'],
    [503, 'Service Unavailable', 'Down for maintenance or overloaded; try later.'],
    [504, 'Gateway Timeout', 'A proxy or gateway waited too long for upstream.'],
    [505, 'HTTP Version Not Supported', 'The server refuses this HTTP version.'],
    [506, 'Variant Also Negotiates', 'Content negotiation misconfiguration.'],
    [507, 'Insufficient Storage', 'WebDAV: no space left to store the representation.'],
    [508, 'Loop Detected', 'WebDAV: an infinite loop was found while processing.'],
    [510, 'Not Extended', 'Further extensions to the request are required.'],
    [511, 'Network Authentication Required', 'A captive portal wants you to sign in.']
  ];
  function httpStatusRows(q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return HTTP_STATUS;
    return HTTP_STATUS.filter(function (r) {
      return String(r[0]).indexOf(q) >= 0 || r[1].toLowerCase().indexOf(q) >= 0 || r[2].toLowerCase().indexOf(q) >= 0;
    });
  }

  /* JSON sample to typed models in several languages */
  function jsonToCode(value, target, rootName) {
    if (target === 'ts') return tsFromJSON(value, rootName);
    function infer(v) {
      if (v === null) return { k: 'null' };
      if (Array.isArray(v)) {
        var el = null;
        v.forEach(function (x) { var t = infer(x); el = el ? merge(el, t) : t; });
        return { k: 'arr', el: el };
      }
      if (typeof v === 'object') {
        var props = {};
        Object.keys(v).forEach(function (k) { props[k] = { t: infer(v[k]), opt: false }; });
        return { k: 'obj', props: props };
      }
      if (typeof v === 'number') return { k: Number.isInteger(v) && Math.abs(v) < 9007199254740992 ? 'int' : 'num' };
      if (typeof v === 'boolean') return { k: 'bool' };
      return { k: 'str' };
    }
    function merge(a, b) {
      if (a.k === 'null') return b; if (b.k === 'null') return a;
      if ((a.k === 'int' && b.k === 'num') || (a.k === 'num' && b.k === 'int')) return { k: 'num' };
      if (a.k !== b.k) return { k: 'any' };
      if (a.k === 'arr') return { k: 'arr', el: a.el && b.el ? merge(a.el, b.el) : (a.el || b.el) };
      if (a.k === 'obj') {
        var props = {};
        Object.keys(a.props).forEach(function (k) {
          if (b.props[k]) props[k] = { t: merge(a.props[k].t, b.props[k].t), opt: a.props[k].opt || b.props[k].opt };
          else props[k] = { t: a.props[k].t, opt: true };
        });
        Object.keys(b.props).forEach(function (k) { if (!a.props[k]) props[k] = { t: b.props[k].t, opt: true }; });
        return { k: 'obj', props: props };
      }
      return a;
    }
    function nullable(t) { return t.k === 'null'; }
    var pascal = function (s) { var r = String(s).replace(/[^A-Za-z0-9]+(.)?/g, function (_, c) { return c ? c.toUpperCase() : ''; }); r = r.charAt(0).toUpperCase() + r.slice(1); if (!r || /^\d/.test(r)) r = 'Item' + r; return r; };
    var camel = function (s) { var p = pascal(s); return p.charAt(0).toLowerCase() + p.slice(1); };
    var snake = function (s) { var r = String(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').toLowerCase().replace(/^_+|_+$/g, ''); if (!r || /^\d/.test(r)) r = 'field_' + r; return r; };
    var names = {};
    var uniq = function (base) { var n = base, c = 2; while (names[n]) n = base + c++; names[n] = true; return n; };
    var decls = [];
    var root = rootName || 'Root';
    var rootT = infer(value);
    var emitters = {
      go: {
        prim: { int: 'int64', num: 'float64', bool: 'bool', str: 'string', null: 'interface{}', any: 'interface{}' },
        pre: function () {},
        obj: function (name, fields) {
          return 'type ' + name + ' struct {\n' + fields.map(function (f) {
            return '\t' + f.name + ' ' + f.type + ' `json:"' + f.key + (f.opt ? ',omitempty' : '') + '"`';
          }).join('\n') + '\n}';
        },
        arr: function (t) { return '[]' + t; },
        optWrap: function (t) { return t; }
      },
      py: {
        prim: { int: 'int', num: 'float', bool: 'bool', str: 'str', null: 'Any', any: 'Any' },
        obj: function (name, fields) {
          return '@dataclass\nclass ' + name + ':\n' + (fields.length ? fields.map(function (f) {
            return '    ' + f.name + ': ' + (f.opt ? 'Optional[' + f.type + '] = None' : f.type);
          }).join('\n') : '    pass');
        },
        arr: function (t) { return 'list[' + t + ']'; },
        name: snake,
        header: 'from dataclasses import dataclass\nfrom typing import Any, Optional'
      },
      pydantic: {
        prim: { int: 'int', num: 'float', bool: 'bool', str: 'str', null: 'Any', any: 'Any' },
        obj: function (name, fields) {
          return 'class ' + name + '(BaseModel):\n' + (fields.length ? fields.map(function (f) {
            return '    ' + f.name + ': ' + (f.opt ? 'Optional[' + f.type + '] = None' : f.type);
          }).join('\n') : '    pass');
        },
        arr: function (t) { return 'list[' + t + ']'; },
        name: snake,
        header: 'from typing import Any, Optional\n\nfrom pydantic import BaseModel'
      },
      zod: {
        prim: { int: 'z.number().int()', num: 'z.number()', bool: 'z.boolean()', str: 'z.string()', null: 'z.unknown()', any: 'z.unknown()' },
        obj: function (name, fields) {
          return 'const ' + name + ' = z.object({\n' + fields.map(function (f) {
            var t = f.type + (f.opt ? '.optional()' : '');
            return '  ' + (/^[A-Za-z_$][\w$]*$/.test(f.key) ? f.key : JSON.stringify(f.key)) + ': ' + t + ',';
          }).join('\n') + '\n});';
        },
        arr: function (t) { return 'z.array(' + t + ')'; },
        name: camel,
        header: 'import { z } from "zod";'
      },
      csharp: {
        prim: { int: 'long', num: 'double', bool: 'bool', str: 'string', null: 'object', any: 'object' },
        obj: function (name, fields) {
          return 'public class ' + name + '\n{\n' + fields.map(function (f) {
            var t = f.type + ((f.opt || !/^(long|double|bool)$/.test(f.type.replace(/^List<.*>$/, 'x'))) ? '?' : '');
            return '    [JsonPropertyName("' + f.key + '")]\n    public ' + t + ' ' + f.name + ' { get; set; }';
          }).join('\n\n') + '\n}';
        },
        arr: function (t) { return 'List<' + t + '>'; },
        name: pascal,
        header: 'using System.Collections.Generic;\nusing System.Text.Json.Serialization;'
      }
    };
    var E = emitters[target];
    if (!E) return { ok: false, err: 'unknown target ' + target };
    function emit(t, hint) {
      if (E.prim[t.k]) return E.prim[t.k];
      if (t.k === 'arr') { if (!t.el) return E.arr(E.prim.any); return E.arr(emit(t.el, hint.replace(/s$/, ''))); }
      var nm = uniq(pascal(hint));
      var fields = Object.keys(t.props).map(function (k) {
        var ft = t.props[k];
        return { key: k, name: (E.name || pascal)(k), type: emit(ft.t, k), opt: ft.opt || nullable(ft.t) };
      });
      decls.push(E.obj(nm, fields));
      return nm;
    }
    var top = emit(rootT, root);
    var body = decls.reverse().join('\n\n');
    if (rootT.k !== 'obj') body += (body ? '\n\n' : '') + (target === 'zod' ? 'const ' + pascal(root) + 'Value = ' + top + ';' : target === 'go' ? '// top-level type: ' + top : target === 'csharp' ? '// top-level type: ' + top : pascal(root) + ' = ' + top);
    return { ok: true, out: (E.header ? E.header + '\n\n' : '') + body + '\n' };
  }

  /* JWT HS256 verification (HMAC-SHA256 via WebCrypto) */
  function jwtVerifyHs256(token, secret) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    var parts = String(token).trim().split('.');
    if (parts.length !== 3) return Promise.resolve({ ok: false, err: 'a JWT has exactly three dot-separated parts' });
    var h = b64urlToText(parts[0]);
    if (!h.ok) return Promise.resolve({ ok: false, err: 'header: ' + h.err });
    var alg = '';
    try { alg = (JSON.parse(h.out) || {}).alg || ''; } catch (e) { return Promise.resolve({ ok: false, err: 'header is not JSON' }); }
    if (alg !== 'HS256') return Promise.resolve({ ok: true, checked: false, alg: alg || '?' });
    var data = new TextEncoder().encode(parts[0] + '.' + parts[1]);
    return subtle.importKey('raw', new TextEncoder().encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      .then(function (k) { return subtle.sign('HMAC', k, data); })
      .then(function (sig) {
        var b = new Uint8Array(sig), bin = '';
        for (var i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
        var mine = _btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        var theirs = parts[2].replace(/=+$/, '');
        return { ok: true, checked: true, alg: 'HS256', match: mine === theirs };
      }, function (e) { return { ok: false, err: String((e && e.message) || e) }; });
  }

  /* RSA-OAEP key pair as PEM (SPKI public / PKCS8 private) */
  function pemWrap(label, der) {
    var b = new Uint8Array(der), bin = '';
    for (var i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    var b64 = _btoa(bin), lines = [];
    for (var j = 0; j < b64.length; j += 64) lines.push(b64.slice(j, j + 64));
    return '-----BEGIN ' + label + '-----\n' + lines.join('\n') + '\n-----END ' + label + '-----';
  }
  function rsaKeyPairPEM(bits) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    bits = bits === 4096 ? 4096 : 2048;
    return subtle.generateKey({ name: 'RSA-OAEP', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt'])
      .then(function (pair) {
        return Promise.all([subtle.exportKey('spki', pair.publicKey), subtle.exportKey('pkcs8', pair.privateKey)]);
      })
      .then(function (eks) {
        return { ok: true, pub: pemWrap('PUBLIC KEY', eks[0]), priv: pemWrap('PRIVATE KEY', eks[1]), bits: bits };
      }, function (e) { return { ok: false, err: String((e && e.message) || e) }; });
  }

  /* ---- 2026-12-11 wave 2: AES-GCM, unicode inspector, markdown to HTML, semver,
     docker run to compose, CSS format/minify, HTTP headers + MIME references ---- */

  /* AES-GCM with PBKDF2 password derivation; payload: AESGCM1.<salt b64>.<iv b64>.<ct b64> */
  function aesKey(password, salt, iterations) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve(null);
    return subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      });
  }
  function bytesToB64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return _btoa(bin);
  }
  function b64ToBytes(s) {
    var bin = _atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function aesEncrypt(text, password) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    if (!password) return Promise.resolve({ ok: false, err: 'empty password' });
    var salt = new Uint8Array(16), iv = new Uint8Array(12);
    crypto.getRandomValues(salt); crypto.getRandomValues(iv);
    var iterations = 250000;
    return aesKey(password, salt, iterations).then(function (key) {
      if (!key) return { ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' };
      return subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(String(text)));
    }).then(function (ct) {
      if (ct && ct.ok === false) return ct;
      return { ok: true, out: 'AESGCM1.' + bytesToB64(salt) + '.' + bytesToB64(iv) + '.' + bytesToB64(new Uint8Array(ct)) };
    }, function (e) { return { ok: false, err: String((e && e.message) || e) }; });
  }
  function aesDecrypt(payload, password) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    var parts = String(payload).trim().split('.');
    if (parts.length !== 4 || parts[0] !== 'AESGCM1') return Promise.resolve({ ok: false, err: 'expected AESGCM1.<salt>.<iv>.<data> from this page' });
    var salt, iv, ct;
    try { salt = b64ToBytes(parts[1]); iv = b64ToBytes(parts[2]); ct = b64ToBytes(parts[3]); }
    catch (e) { return Promise.resolve({ ok: false, err: 'bad base64 in the payload' }); }
    if (salt.length !== 16 || iv.length !== 12) return Promise.resolve({ ok: false, err: 'bad salt or IV length' });
    return aesKey(password, salt, 250000).then(function (key) {
      if (!key) return { ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' };
      return subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
    }).then(function (plain) {
      if (plain && plain.ok === false) return plain;
      return { ok: true, out: new TextDecoder().decode(plain) };
    }, function () { return { ok: false, err: 'wrong password or corrupted data' }; });
  }

  /* Unicode inspector: codepoints, UTF-8/UTF-16, names for common characters */
  var UNI_NAMES = { 9: 'TAB', 10: 'LINE FEED', 13: 'CARRIAGE RETURN', 32: 'SPACE', 160: 'NO-BREAK SPACE', 8203: 'ZERO WIDTH SPACE', 8204: 'ZERO WIDTH NON-JOINER', 8205: 'ZERO WIDTH JOINER', 65279: 'BYTE ORDER MARK' };
  var UNI_BLOCKS = [[0x0000, 'Basic Latin'], [0x0080, 'Latin-1 Supplement'], [0x0100, 'Latin Extended-A'], [0x0180, 'Latin Extended-B'], [0x0250, 'IPA Extensions'], [0x02B0, 'Spacing Modifier Letters'], [0x0300, 'Combining Diacritical Marks'], [0x0370, 'Greek'], [0x0400, 'Cyrillic'], [0x0530, 'Armenian'], [0x0590, 'Hebrew'], [0x0600, 'Arabic'], [0x0700, 'Syriac'], [0x0750, 'Arabic Supplement'], [0x0780, 'Thaana'], [0x0900, 'Devanagari'], [0x0980, 'Bengali'], [0x0A00, 'Gurmukhi'], [0x0A80, 'Gujarati'], [0x0B00, 'Oriya'], [0x0B80, 'Tamil'], [0x0C00, 'Telugu'], [0x0C80, 'Kannada'], [0x0D00, 'Malayalam'], [0x0E00, 'Thai'], [0x0E80, 'Lao'], [0x1000, 'Myanmar'], [0x10A0, 'Georgian'], [0x1100, 'Hangul Jamo'], [0x1200, 'Ethiopic'], [0x13A0, 'Cherokee'], [0x1780, 'Khmer'], [0x1E00, 'Latin Extended Additional'], [0x2000, 'General Punctuation'], [0x2070, 'Superscripts and Subscripts'], [0x20A0, 'Currency Symbols'], [0x20D0, 'Combining Diacritical Marks for Symbols'], [0x2100, 'Letterlike Symbols'], [0x2150, 'Number Forms'], [0x2190, 'Arrows'], [0x2200, 'Mathematical Operators'], [0x2300, 'Miscellaneous Technical'], [0x2460, 'Enclosed Alphanumerics'], [0x2500, 'Box Drawing'], [0x2580, 'Block Elements'], [0x25A0, 'Geometric Shapes'], [0x2600, 'Miscellaneous Symbols'], [0x2700, 'Dingbats'], [0x2E80, 'CJK Radicals'], [0x3040, 'Hiragana'], [0x30A0, 'Katakana'], [0x3100, 'Bopomofo'], [0x3130, 'Hangul Compatibility Jamo'], [0x31F0, 'Katakana Phonetic Extensions'], [0x3400, 'CJK Unified Ideographs Extension A'], [0x4E00, 'CJK Unified Ideographs'], [0xAC00, 'Hangul Syllables'], [0xD800, 'Surrogates'], [0xE000, 'Private Use Area'], [0xF900, 'CJK Compatibility Ideographs'], [0xFB00, 'Alphabetic Presentation Forms'], [0xFB50, 'Arabic Presentation Forms-A'], [0xFE00, 'Variation Selectors'], [0xFE70, 'Arabic Presentation Forms-B'], [0xFF00, 'Halfwidth and Fullwidth Forms'], [0x10000, 'Linear B / ancient scripts'], [0x1F300, 'Miscellaneous Symbols and Pictographs'], [0x1F600, 'Emoticons'], [0x1F680, 'Transport and Map Symbols'], [0x1F900, 'Supplemental Symbols and Pictographs'], [0x20000, 'CJK Unified Ideographs Extension B']];
  function uniBlockName(cp) {
    var name = 'beyond BMP / unassigned area';
    for (var i = 0; i < UNI_BLOCKS.length; i++) { if (cp >= UNI_BLOCKS[i][0]) name = UNI_BLOCKS[i][1]; else break; }
    return name;
  }
  function uniName(cp, ch) {
    if (UNI_NAMES[cp]) return UNI_NAMES[cp];
    if (cp === 0x7f) return 'DELETE';
    if (cp < 0x20 || (cp >= 0x80 && cp < 0xa0)) return 'control character';
    if (cp >= 0xAC00 && cp <= 0xD7A3) {
      var s = cp - 0xAC00, l = Math.floor(s / 588), v = Math.floor((s % 588) / 28), t = s % 28;
      var L = ['G','KK','N','D','TT','R','M','B','PP','S','SS','','J','JJ','C','K','T','P','H'][l];
      var V = ['A','AE','YA','YAE','EO','E','YEO','YE','O','WA','WAE','OE','YO','U','WEO','WE','WI','YU','EU','UI','I'][v];
      var T = ['','G','GG','GS','N','NJ','NH','D','L','LG','LM','LB','LS','LT','LP','LH','M','B','BS','S','SS','NG','J','C','K','T','P','H'][t];
      return 'HANGUL SYLLABLE ' + L + V + T;
    }
    if (cp >= 0x4E00 && cp <= 0x9FFF) return 'CJK UNIFIED IDEOGRAPH-' + cp.toString(16).toUpperCase();
    if (cp >= 0x3400 && cp <= 0x4DBF) return 'CJK UNIFIED IDEOGRAPH-' + cp.toString(16).toUpperCase();
    return '';
  }
  function uniInspect(text) {
    var chars = [];
    var s = String(text);
    var iter = 0;
    for (var i = 0; i < s.length && chars.length < 50; i++) {
      var cp = s.codePointAt(i);
      var ch = String.fromCodePoint(cp);
      if (cp > 0xFFFF) i++;
      var utf8 = Array.from(new TextEncoder().encode(ch)).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join(' ');
      var utf16 = [];
      for (var j = 0; j < ch.length; j++) utf16.push(('000' + ch.charCodeAt(j).toString(16)).slice(-4));
      chars.push({ ch: ch, cp: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), dec: cp,
                   utf8: utf8, utf16: utf16.join(' '), name: uniName(cp, ch), block: uniBlockName(cp) });
      if (++iter > 5000) break;
    }
    return { ok: true, chars: chars, count: chars.length, truncated: Array.from(s).length > 50 };
  }

  /* Markdown to HTML (same safe subset as the preview: raw HTML is escaped) */
  function mdToHtml(src) { return { ok: true, out: mdRender(src) + '\n' }; }

  /* Semver parse/compare (semver.org 2.0.0 incl. prerelease) */
  function semverParse(v) {
    var m = /^\s*v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?\s*$/.exec(String(v));
    if (!m) return null;
    return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split('.') : null };
  }
  function semverCompare(a, b) {
    var pa = semverParse(a), pb = semverParse(b);
    if (!pa || !pb) return { ok: false, err: 'expected versions like 1.2.3 or 2.0.0-rc.1' };
    var keys = ['major', 'minor', 'patch'];
    for (var i = 0; i < 3; i++) { if (pa[keys[i]] !== pb[keys[i]]) return { ok: true, cmp: pa[keys[i]] < pb[keys[i]] ? -1 : 1, a: pa, b: pb }; }
    if (!pa.pre && !pb.pre) return { ok: true, cmp: 0, a: pa, b: pb };
    if (!pa.pre) return { ok: true, cmp: 1, a: pa, b: pb };
    if (!pb.pre) return { ok: true, cmp: -1, a: pa, b: pb };
    for (var j = 0; j < Math.max(pa.pre.length, pb.pre.length); j++) {
      if (j >= pa.pre.length) return { ok: true, cmp: -1, a: pa, b: pb };
      if (j >= pb.pre.length) return { ok: true, cmp: 1, a: pa, b: pb };
      var x = pa.pre[j], y = pb.pre[j], xn = /^\d+$/.test(x), yn = /^\d+$/.test(y);
      if (xn && yn) { if (+x !== +y) return { ok: true, cmp: +x < +y ? -1 : 1, a: pa, b: pb }; }
      else if (xn) return { ok: true, cmp: -1, a: pa, b: pb };
      else if (yn) return { ok: true, cmp: 1, a: pa, b: pb };
      else if (x !== y) return { ok: true, cmp: x < y ? -1 : 1, a: pa, b: pb };
    }
    return { ok: true, cmp: 0, a: pa, b: pb };
  }

  /* docker run command to a docker-compose service (honest subset) */
  function dockerRunToCompose(cmd) {
    var tokens = [], cur = '', q = null, i;
    var s = String(cmd).trim().replace(/\\\n/g, ' ');
    for (i = 0; i < s.length; i++) {
      var c = s[i];
      if (q) { if (c === q) q = null; else cur += c; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (/\s/.test(c)) { if (cur) { tokens.push(cur); cur = ''; } continue; }
      cur += c;
    }
    if (cur) tokens.push(cur);
    if (tokens[0] === 'sudo') tokens.shift();
    if (tokens[0] !== 'docker' || tokens[1] !== 'run') return { ok: false, err: 'expected a "docker run ..." command' };
    tokens = tokens.slice(2);
    var svc = {}, unsupported = [], command = [], image = null;
    function need(flag) { if (!tokens.length) throw flag + ' needs a value'; return tokens.shift(); }
    try {
      while (tokens.length) {
        var t = tokens.shift();
        if (t === '-d' || t === '--detach' || t === '--rm' || t === '-it' || t === '-i' || t === '-t' || t === '--init') continue;
        else if (t === '-p' || t === '--publish') { (svc.ports = svc.ports || []).push(need(t)); }
        else if (/^-p(.+)/.test(t)) { (svc.ports = svc.ports || []).push(/^-p(.+)/.exec(t)[1]); }
        else if (t === '-e' || t === '--env') { (svc.environment = svc.environment || []).push(need(t)); }
        else if (/^-e(.+)/.test(t)) { (svc.environment = svc.environment || []).push(/^-e(.+)/.exec(t)[1]); }
        else if (t === '-v' || t === '--volume') { (svc.volumes = svc.volumes || []).push(need(t)); }
        else if (/^-v(.+)/.test(t)) { (svc.volumes = svc.volumes || []).push(/^-v(.+)/.exec(t)[1]); }
        else if (t === '--name') { svc.container_name = need(t); }
        else if (/^--name=(.+)/.test(t)) { svc.container_name = /^--name=(.+)/.exec(t)[1]; }
        else if (t === '--restart') { svc.restart = need(t); }
        else if (/^--restart=(.+)/.test(t)) { svc.restart = /^--restart=(.+)/.exec(t)[1]; }
        else if (t === '-w' || t === '--workdir') { svc.working_dir = need(t); }
        else if (t === '-u' || t === '--user') { svc.user = need(t); }
        else if (t === '--network' || t === '--net') { svc.network_mode = need(t); }
        else if (/^--network=(.+)/.test(t)) { svc.network_mode = /^--network=(.+)/.exec(t)[1]; }
        else if (t === '--hostname') { svc.hostname = need(t); }
        else if (t === '--privileged') { svc.privileged = true; }
        else if (t === '--env-file') { (svc.env_file = svc.env_file || []).push(need(t)); }
        else if (t === '--entrypoint') { svc.entrypoint = need(t); }
        else if (t[0] === '-') { unsupported.push(t + (tokens.length && tokens[0][0] !== '-' ? ' ' + tokens.shift() : '')); }
        else if (!image) { image = t; }
        else command.push(t);
      }
    } catch (e) { return { ok: false, err: String(e) }; }
    if (!image) return { ok: false, err: 'no image name found' };
    svc.image = image;
    if (command.length) svc.command = command.join(' ');
    var name = (svc.container_name || image.split('/').pop().split(':')[0]).replace(/[^a-zA-Z0-9_.-]/g, '');
    var yq = function (v) { return /^[A-Za-z0-9_./:@%+=, -]+$/.test(v) && !/^(yes|no|true|false|null|on|off|\d)/i.test(v) ? v : JSON.stringify(v); };
    var lines = ['services:', '  ' + name + ':', '    image: ' + yq(svc.image)];
    var listKeys = { ports: 'ports', environment: 'environment', volumes: 'volumes', env_file: 'env_file' };
    Object.keys(listKeys).forEach(function (k) {
      if (!svc[k]) return;
      lines.push('    ' + listKeys[k] + ':');
      svc[k].forEach(function (v) {
        if (k === 'environment' && v.indexOf('=') > 0) { var p = v.split('='); lines.push('      ' + p[0] + ': ' + yq(p.slice(1).join('='))); }
        else lines.push('      - ' + JSON.stringify(v));
      });
    });
    ['container_name', 'restart', 'working_dir', 'user', 'network_mode', 'hostname', 'entrypoint', 'command'].forEach(function (k) {
      if (svc[k] !== undefined) lines.push('    ' + k + ': ' + (k === 'command' || k === 'entrypoint' ? JSON.stringify(svc[k]) : yq(String(svc[k]))));
    });
    if (svc.privileged) lines.push('    privileged: true');
    if (unsupported.length) lines.push('# not converted: ' + unsupported.join(', '));
    return { ok: true, out: lines.join('\n') + '\n', unsupported: unsupported };
  }

  /* CSS pretty-print and minify (rule-based; strings and comments preserved) */
  function cssFormat(css) {
    var out = [], depth = 0, tok = '', i;
    function flush() { var t = tok.trim(); tok = ''; if (t) out.push(new Array(depth + 1).join('  ') + t); }
    for (i = 0; i < css.length; i++) {
      var c = css[i];
      if (c === '{') { tok += c; flush(); depth++; }
      else if (c === '}') { flush(); depth = Math.max(0, depth - 1); tok = '}'; flush(); }
      else if (c === ';') { if (depth > 0) { tok += c; flush(); } else tok += c; }
      else if (c === '"' || c === "'") {
        var j = i + 1;
        while (j < css.length && css[j] !== c && css[j] !== '\n') { if (css[j] === '\\') j++; j++; }
        tok += c + css.slice(i + 1, j) + (css[j] || ''); i = j;
      }
      else if (c === '/' && css[i + 1] === '*') {
        var e = css.indexOf('*/', i + 2);
        if (e < 0) return { ok: false, err: 'unterminated comment' };
        flush(); out.push(new Array(depth + 1).join('  ') + css.slice(i, e + 2)); i = e + 1;
      }
      else tok += c;
    }
    flush();
    return { ok: true, out: out.join('\n') + '\n' };
  }
  function cssMinify(css) {
    var out = '', i = 0;
    while (i < css.length) {
      var c = css[i];
      if (c === '/' && css[i + 1] === '*') { var e = css.indexOf('*/', i + 2); if (e < 0) return { ok: false, err: 'unterminated comment' }; i = e + 2; continue; }
      if (c === '"' || c === "'") {
        var j = i + 1;
        while (j < css.length && css[j] !== c && css[j] !== '\n') { if (css[j] === '\\') j++; j++; }
        out += c + css.slice(i + 1, j) + (css[j] || ''); i = j + 1; continue;
      }
      out += c; i++;
    }
    out = out.replace(/\s+/g, ' ').replace(/\s*([{}:;,>+~])\s*/g, '$1').replace(/;}/g, '}').trim();
    return { ok: true, out: out };
  }

  /* Reference data: common HTTP headers and MIME types */
  var HTTP_HEADERS = [
    ['Accept', 'request', 'Media types the client can handle, e.g. text/html or application/json.'],
    ['Accept-Encoding', 'request', 'Compression the client accepts: gzip, br, deflate, zstd.'],
    ['Accept-Language', 'request', 'Preferred natural languages, e.g. ar,en;q=0.9.'],
    ['Authorization', 'request', 'Credentials, usually "Bearer <token>" or "Basic <base64>".'],
    ['Cache-Control', 'both', 'Caching rules: no-store, no-cache, max-age=3600, private/public.'],
    ['Connection', 'both', 'Keep-alive or close; hop-by-hop header.'],
    ['Content-Disposition', 'response', 'attachment; filename="x.pdf" makes the browser download.'],
    ['Content-Encoding', 'response', 'Compression applied to the body: gzip, br.'],
    ['Content-Length', 'both', 'Body size in bytes.'],
    ['Content-Type', 'both', 'Media type of the body, e.g. application/json; charset=utf-8.'],
    ['Cookie', 'request', 'Stored cookies sent to the server.'],
    ['ETag', 'response', 'Validator for conditional requests (If-None-Match).'],
    ['Host', 'request', 'Target host and port; required in HTTP/1.1.'],
    ['If-Modified-Since', 'request', 'Conditional GET: send only if newer.'],
    ['If-None-Match', 'request', 'Conditional GET against the ETag; 304 if it matches.'],
    ['Last-Modified', 'response', 'When the representation last changed.'],
    ['Location', 'response', 'Redirect target URL (with 3xx) or new resource URL (with 201).'],
    ['Origin', 'request', 'Where a cross-site request comes from; used by CORS.'],
    ['Referer', 'request', 'The page that linked to this request.'],
    ['Retry-After', 'response', 'How long to wait before retrying (429/503).'],
    ['Server', 'response', 'Server software banner.'],
    ['Set-Cookie', 'response', 'Stores a cookie: name=value; Path=/; HttpOnly; Secure; SameSite=Lax.'],
    ['User-Agent', 'request', 'Client software identifier.'],
    ['Vary', 'response', 'Request headers that change the response, e.g. Accept-Encoding.'],
    ['WWW-Authenticate', 'response', 'Challenge sent with 401: Basic realm="..." or Bearer.'],
    ['X-Forwarded-For', 'request', 'Original client IP list added by proxies.'],
    ['X-Forwarded-Proto', 'request', 'Original scheme (http/https) added by proxies.'],
    ['Strict-Transport-Security', 'response', 'HSTS: force HTTPS, e.g. max-age=31536000; includeSubDomains.'],
    ['Content-Security-Policy', 'response', 'CSP: allowed sources for scripts, styles, images and more.'],
    ['X-Content-Type-Options', 'response', 'nosniff: the browser must not guess the type.'],
    ['X-Frame-Options', 'response', 'DENY or SAMEORIGIN: clickjacking protection (use CSP frame-ancestors today).'],
    ['Referrer-Policy', 'response', 'How much Referer is sent, e.g. strict-origin-when-cross-origin.'],
    ['Permissions-Policy', 'response', 'Feature opt-out list, e.g. camera=(), microphone=().'],
    ['Cross-Origin-Opener-Policy', 'response', 'COOP: isolate the browsing context, e.g. same-origin.'],
    ['Cross-Origin-Resource-Policy', 'response', 'CORP: who may embed this resource: same-origin, same-site, cross-origin.'],
    ['Access-Control-Allow-Origin', 'response', 'CORS: which origins may read the response.'],
    ['Access-Control-Allow-Methods', 'response', 'CORS preflight: methods allowed.'],
    ['Access-Control-Allow-Headers', 'response', 'CORS preflight: request headers allowed.'],
    ['Access-Control-Max-Age', 'response', 'How long the preflight may be cached.'],
    ['Transfer-Encoding', 'response', 'chunked when the length is not known upfront.'],
    ['Upgrade', 'both', 'Protocol switch offer, e.g. websocket.'],
    ['Sec-WebSocket-Key', 'request', 'WebSocket handshake key.'],
    ['Sec-WebSocket-Accept', 'response', 'WebSocket handshake answer.'],
    ['DNT', 'request', 'Do Not Track preference (mostly ignored).'],
    ['X-Request-Id', 'both', 'Correlation ID for tracing a request through services.'],
    ['X-RateLimit-Limit', 'response', 'Requests allowed in the current window.'],
    ['X-RateLimit-Remaining', 'response', 'Requests left in the current window.']
  ];
  var MIME_TYPES = [
    ['text/html', '.html', 'HTML document'], ['text/css', '.css', 'Cascading Style Sheets'],
    ['text/javascript', '.js', 'JavaScript (also application/javascript)'], ['text/plain', '.txt', 'Plain text'],
    ['text/csv', '.csv', 'Comma-separated values'], ['text/markdown', '.md', 'Markdown document'],
    ['application/json', '.json', 'JSON data'], ['application/ld+json', '.jsonld', 'JSON-LD linked data'],
    ['application/xml', '.xml', 'XML document (text/xml also used)'], ['application/x-yaml', '.yaml', 'YAML document'],
    ['application/pdf', '.pdf', 'PDF document'], ['application/zip', '.zip', 'ZIP archive'],
    ['application/gzip', '.gz', 'GZip archive'], ['application/x-tar', '.tar', 'TAR archive'],
    ['application/x-7z-compressed', '.7z', '7-Zip archive'], ['application/x-rar-compressed', '.rar', 'RAR archive'],
    ['application/octet-stream', '.bin', 'Generic binary data'], ['application/wasm', '.wasm', 'WebAssembly module'],
    ['application/x-sh', '.sh', 'Shell script'], ['application/x-ndjson', '.ndjson', 'Newline-delimited JSON'],
    ['application/sql', '.sql', 'SQL script'], ['application/x-www-form-urlencoded', '', 'HTML form submission'],
    ['multipart/form-data', '', 'Form with file uploads'], ['application/graphql', '.graphql', 'GraphQL query'],
    ['application/manifest+json', '.webmanifest', 'Web app manifest (PWA)'], ['application/rss+xml', '.rss', 'RSS feed'],
    ['application/atom+xml', '.atom', 'Atom feed'], ['application/msword', '.doc', 'Microsoft Word (legacy)'],
    ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.docx', 'Microsoft Word'],
    ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx', 'Microsoft Excel'],
    ['application/vnd.openxmlformats-officedocument.presentationml.presentation', '.pptx', 'Microsoft PowerPoint'],
    ['application/x-pem-file', '.pem', 'PEM certificate or key'], ['application/pkcs8', '.p8', 'PKCS#8 private key'],
    ['application/pkix-cert', '.cer', 'X.509 certificate'], ['application/pgp-keys', '.asc', 'OpenPGP public key'],
    ['image/png', '.png', 'PNG image'], ['image/jpeg', '.jpg', 'JPEG image'], ['image/gif', '.gif', 'GIF image'],
    ['image/webp', '.webp', 'WebP image'], ['image/avif', '.avif', 'AVIF image'], ['image/svg+xml', '.svg', 'SVG vector image'],
    ['image/x-icon', '.ico', 'Icon (favicon)'], ['image/bmp', '.bmp', 'BMP image'], ['image/tiff', '.tiff', 'TIFF image'],
    ['audio/mpeg', '.mp3', 'MP3 audio'], ['audio/ogg', '.ogg', 'Ogg audio'], ['audio/wav', '.wav', 'WAV audio'],
    ['audio/webm', '.weba', 'WebM audio'], ['audio/aac', '.aac', 'AAC audio'], ['audio/flac', '.flac', 'FLAC audio'],
    ['video/mp4', '.mp4', 'MP4 video'], ['video/webm', '.webm', 'WebM video'], ['video/quicktime', '.mov', 'QuickTime video'],
    ['video/x-matroska', '.mkv', 'Matroska video'], ['video/mpeg', '.mpeg', 'MPEG video'],
    ['font/woff', '.woff', 'WOFF font'], ['font/woff2', '.woff2', 'WOFF2 font'], ['font/ttf', '.ttf', 'TrueType font'],
    ['font/otf', '.otf', 'OpenType font'], ['model/gltf+json', '.gltf', 'glTF 3D model'],
    ['text/calendar', '.ics', 'iCalendar event'], ['text/vcard', '.vcf', 'vCard contact']
  ];
  function refFilter(rows, q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(function (r) { return r.join(' ').toLowerCase().indexOf(q) >= 0; });
  }

  /* ---- 2026-12-11 wave 3: HTML formatter, cheatsheets, gradient/shadow builders,
     emoji data, JSON↔PHP ---- */

  /* HTML pretty-print (void elements, raw-text elements; tolerant of unquoted attrs) */
  var HTML_VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, param: 1, source: 1, track: 1, wbr: 1 };
  var HTML_RAW = { pre: 1, script: 1, style: 1, textarea: 1 };
  function htmlFormat(html) {
    var s = String(html), out = [], depth = 0, i = 0;
    function push(line) { if (line.trim()) out.push(new Array(depth + 1).join('  ') + line.trim()); }
    var text = '';
    function flushText() { var t = text.replace(/\s+/g, ' ').trim(); text = ''; if (t) push(t); }
    while (i < s.length) {
      if (s[i] === '<') {
        if (s.slice(i, i + 4) === '<!--') { var ce = s.indexOf('-->', i); if (ce < 0) return { ok: false, err: 'unterminated comment' }; flushText(); push(s.slice(i, ce + 3)); i = ce + 3; continue; }
        var te = s.indexOf('>', i);
        if (te < 0) return { ok: false, err: 'unterminated tag' };
        var tag = s.slice(i, te + 1);
        var tm = /^<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/.exec(tag);
        if (!tm) { text += tag; i = te + 1; continue; }
        var name = tm[1].toLowerCase(), closing = /^<\//.test(tag), selfClose = /\/>$/.test(tag) || HTML_VOID[name];
        if (HTML_RAW[name] && !closing) {
          flushText();
          var closeRe = new RegExp('</' + name + '\\s*>', 'i');
          var rest = s.slice(te + 1), cm = closeRe.exec(rest);
          var body = cm ? rest.slice(0, cm.index) : rest;
          out.push(new Array(depth + 1).join('  ') + tag);
          if (body.trim()) out.push(body.replace(/^\n+|\s+$/g, ''));
          if (cm) { out.push(new Array(depth + 1).join('  ') + rest.slice(cm.index, cm.index + cm[0].length)); i = te + 1 + cm.index + cm[0].length; }
          else i = s.length;
          continue;
        }
        flushText();
        if (closing) { depth = Math.max(0, depth - 1); push(tag); }
        else { push(tag); if (!selfClose) depth++; }
        i = te + 1;
      } else {
        var lt = s.indexOf('<', i);
        text += lt < 0 ? s.slice(i) : s.slice(i, lt);
        i = lt < 0 ? s.length : lt;
      }
    }
    flushText();
    return { ok: true, out: out.join('\n') + '\n' };
  }
  function htmlMinify(html) {
    var s = String(html).replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
    var parts = s.split(/(<(?:pre|script|style|textarea)[\s\S]*?<\/(?:pre|script|style|textarea)>)/i);
    for (var i = 0; i < parts.length; i += 2) parts[i] = parts[i].replace(/\s+/g, ' ');
    return { ok: true, out: parts.join('').replace(/>\s+</g, '><').trim() };
  }

  /* JSON ↔ PHP array */
  function jsonToPHP(v) {
    function esc(s) { return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; }
    function emit(x, ind) {
      var pad = new Array(ind + 1).join('    '), pad2 = new Array(ind + 2).join('    ');
      if (x === null) return 'null';
      if (typeof x === 'boolean') return x ? 'true' : 'false';
      if (typeof x === 'number') return String(x);
      if (typeof x === 'string') return esc(x);
      if (Array.isArray(x)) {
        if (!x.length) return '[]';
        return '[\n' + x.map(function (e) { return pad2 + emit(e, ind + 1); }).join(',\n') + ',\n' + pad + ']';
      }
      var keys = Object.keys(x);
      if (!keys.length) return '[]';
      return '[\n' + keys.map(function (k) { return pad2 + esc(k) + ' => ' + emit(x[k], ind + 1); }).join(',\n') + ',\n' + pad + ']';
    }
    return { ok: true, out: emit(v, 0) + ';\n' };
  }
  function phpToJSON(text) {
    var src = String(text).trim().replace(/^<\?php\s*/, '').replace(/^\$[A-Za-z_]\w*\s*=\s*/, '').replace(/;\s*$/, ''), pos = 0;
    function err(m) { return { ok: false, err: m + ' at position ' + pos }; }
    function skip() { while (pos < src.length && /[\s,]/.test(src[pos])) pos++; }
    function str() {
      var q = src[pos++], out = '';
      while (pos < src.length) {
        var c = src[pos++];
        if (c === q) return { ok: true, out: out };
        if (c === '\\') {
          if (pos >= src.length) break;
          var e = src[pos++];
          if (e === 'n') out += '\n'; else if (e === 't') out += '\t'; else if (e === 'r') out += '\r';
          else if (e === '\\') out += '\\'; else if (e === "'") out += "'"; else if (e === '"') out += '"';
          else if (e === '$') out += '$'; else out += e;
        } else out += c;
      }
      return err('unterminated string');
    }
    function value() {
      skip();
      if (pos >= src.length) return err('unexpected end');
      if (src[pos] === '[' || /^array\s*\(/i.test(src.slice(pos, pos + 7))) {
        var closing;
        if (src[pos] === '[') { pos++; closing = ']'; }
        else { pos += src.slice(pos).indexOf('(') + 1; closing = ')'; }
        var arr = [], obj = {}, assoc = false, idx = 0;
        for (;;) {
          skip();
          if (src[pos] === closing) { pos++; return { ok: true, out: assoc ? obj : arr }; }
          if (pos >= src.length) return err('unterminated array');
          var v = value(); if (!v.ok) return v;
          skip();
          if (src[pos] === '=' && src[pos + 1] === '>') {
            assoc = true;
            pos += 2; skip();
            var v2 = value(); if (!v2.ok) return v2;
            obj[String(v.out)] = v2.out;
          } else {
            if (assoc) return err('mixing keyed and unkeyed entries');
            arr.push(v.out); idx++;
          }
          skip();
          if (src[pos] === ',') pos++;
        }
      }
      if (src[pos] === "'" || src[pos] === '"') return str();
      var m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(pos));
      if (m) { pos += m[0].length; return { ok: true, out: Number(m[0]) }; }
      var w = /^[A-Za-z_]+/.exec(src.slice(pos));
      if (w) {
        pos += w[0].length;
        var lw = w[0].toLowerCase();
        if (lw === 'true') return { ok: true, out: true };
        if (lw === 'false') return { ok: true, out: false };
        if (lw === 'null') return { ok: true, out: null };
        return err('unexpected word "' + w[0] + '"');
      }
      return err('unexpected character "' + src[pos] + '"');
    }
    var r = value();
    if (!r.ok) return r;
    skip();
    if (pos < src.length) return err('trailing text');
    return { ok: true, obj: r.out };
  }

  /* Gradient and box-shadow CSS builders */
  function gradientCss(type, angle, c1, p1, c2, p2) {
    angle = Math.round(((+angle) % 360 + 360) % 360) || 0;
    p1 = Math.max(0, Math.min(100, Math.round(+p1) || 0));
    p2 = Math.max(0, Math.min(100, Math.round(+p2) || 0));
    if (type === 'radial') return 'radial-gradient(circle, ' + c1 + ' ' + p1 + '%, ' + c2 + ' ' + p2 + '%)';
    return 'linear-gradient(' + angle + 'deg, ' + c1 + ' ' + p1 + '%, ' + c2 + ' ' + p2 + '%)';
  }
  function hexToRgba(hex, alpha) {
    var p = parseColor(hex);
    if (!p.ok) return null;
    var parts = p.rgb.split(',').map(Number);
    return 'rgba(' + parts[0] + ', ' + parts[1] + ', ' + parts[2] + ', ' + Math.max(0, Math.min(1, +alpha)) + ')';
  }
  function shadowCss(x, y, blur, spread, color, inset) {
    return (inset ? 'inset ' : '') + Math.round(+x || 0) + 'px ' + Math.round(+y || 0) + 'px ' + Math.max(0, Math.round(+blur || 0)) + 'px ' + Math.round(+spread || 0) + 'px ' + color;
  }

  /* Cheatsheet reference data (command — meaning) */
  var GIT_CHEATS = [
    ['git status', 'Show changed and untracked files.'],
    ['git log --oneline --graph --all', 'Compact history with the branch graph.'],
    ['git diff', 'Unstaged changes. git diff --staged for staged ones.'],
    ['git diff main...feature', 'What the feature branch changed since it forked.'],
    ['git switch -c name', 'Create and switch to a new branch.'],
    ['git restore file', 'Discard local changes to a file.'],
    ['git restore --staged file', 'Unstage a file, keep the changes.'],
    ['git commit --amend', 'Rewrite the last commit (not after pushing).'],
    ['git stash / git stash pop', 'Park changes and bring them back.'],
    ['git rebase -i HEAD~3', 'Squash, reword or reorder the last 3 commits.'],
    ['git cherry-pick <hash>', 'Copy one commit onto the current branch.'],
    ['git revert <hash>', 'New commit that undoes an old one (safe when pushed).'],
    ['git reset --hard HEAD', 'Throw away all local changes.'],
    ['git clean -fd', 'Delete untracked files and folders.'],
    ['git fetch --prune', 'Update remote refs and drop deleted branches.'],
    ['git branch -d name', 'Delete a merged branch (-D forces).'],
    ['git tag -a v1.0 -m "msg"', 'Annotated tag; push with git push origin v1.0.'],
    ['git blame file', 'Who changed each line and when.'],
    ['git show <hash>', 'The diff and message of one commit.'],
    ['git bisect start', 'Binary-search history for the commit that broke something.'],
    ['git worktree add ../x branch', 'A second checkout of the same repo in another folder.'],
    ['git remote -v', 'List remotes and their URLs.'],
    ['git config --global user.name "X"', 'Set the author name for new commits.'],
    ['git reflog', 'History of HEAD moves; recover lost commits.']
  ];
  var DOCKER_CHEATS = [
    ['docker run -d --name x -p 8080:80 nginx', 'Start nginx detached, map host 8080 to container 80.'],
    ['docker ps / docker ps -a', 'Running containers / all containers.'],
    ['docker logs -f x', 'Follow container logs.'],
    ['docker exec -it x sh', 'Shell inside a running container.'],
    ['docker stop x / docker start x', 'Stop / start a container.'],
    ['docker rm x', 'Delete a stopped container (-f forces).'],
    ['docker images', 'List downloaded images.'],
    ['docker pull image:tag', 'Download an image.'],
    ['docker build -t name .', 'Build an image from the Dockerfile here.'],
    ['docker tag src dst', 'Retag an image.'],
    ['docker push user/name', 'Push to a registry.'],
    ['docker system prune', 'Remove stopped containers, unused networks, dangling images.'],
    ['docker system df', 'Disk used by images, containers and volumes.'],
    ['docker volume ls / docker volume rm v', 'List / delete volumes.'],
    ['docker network ls', 'List networks.'],
    ['docker inspect x', 'Full JSON details of a container or image.'],
    ['docker stats', 'Live CPU/memory of running containers.'],
    ['docker cp x:/path ./local', 'Copy files between container and host.'],
    ['docker compose up -d', 'Start the compose file services.'],
    ['docker compose logs -f', 'Follow compose logs.'],
    ['docker compose down', 'Stop and remove compose services.'],
    ['docker save -o img.tar name', 'Export an image to a tar file.'],
    ['docker load -i img.tar', 'Import an image tar.'],
    ['docker run --rm -it img sh', 'Throwaway container: removed on exit.']
  ];
  var LINUX_CHEATS = [
    ['ls -lah', 'List files with details and sizes.'],
    ['cd -', 'Back to the previous directory.'],
    ['pwd', 'Where am I.'],
    ['cp -r src dst', 'Copy a folder recursively.'],
    ['mv a b', 'Move or rename.'],
    ['rm -rf dir', 'Delete a folder and everything in it (no undo).'],
    ['mkdir -p a/b/c', 'Create nested folders.'],
    ['find . -name "*.log"', 'Find files by name.'],
    ['grep -rn "text" .', 'Search text in files.'],
    ['cat / less file', 'Show a file (less pages it).'],
    ['tail -f app.log', 'Follow a growing log.'],
    ['head -n 20 file', 'First 20 lines.'],
    ['chmod 755 file / chmod +x file', 'Change permissions / make executable.'],
    ['chown user:group file', 'Change owner.'],
    ['ln -s target link', 'Symlink.'],
    ['df -h', 'Free disk space.'],
    ['du -sh *', 'Size of each item here.'],
    ['free -h', 'Memory use.'],
    ['top / htop', 'Processes by CPU and memory.'],
    ['ps aux | grep node', 'Find a process.'],
    ['kill -9 PID', 'Force-kill a process.'],
    ['tar -xzf a.tgz / tar -czf a.tgz dir', 'Extract / create a tar.gz.'],
    ['curl -I url', 'Headers only. curl -L follows redirects.'],
    ['ssh user@host', 'Remote shell.'],
    ['scp file user@host:/path', 'Copy over SSH.'],
    ['systemctl status name', 'Service state; restart with systemctl restart name.'],
    ['journalctl -u name -f', 'Follow a service log (systemd).'],
    ['export VAR=value', 'Environment variable for this shell.'],
    ['history | grep cmd', 'Find a past command; Ctrl+R searches too.']
  ];
  var KUBECTL_CHEATS = [
    ['kubectl get pods -A', 'All pods in every namespace.'],
    ['kubectl get pods -o wide', 'Pods with node and IP columns.'],
    ['kubectl describe pod name', 'Events and state for one pod.'],
    ['kubectl logs -f pod -c container', 'Follow logs of one container.'],
    ['kubectl logs pod --previous', 'Logs of the crashed container before restart.'],
    ['kubectl exec -it pod -- sh', 'Shell inside a running container.'],
    ['kubectl get deploy,svc,ingress', 'Several resource kinds at once.'],
    ['kubectl rollout status deploy/name', 'Watch a rollout until it settles.'],
    ['kubectl rollout undo deploy/name', 'Roll back to the previous revision.'],
    ['kubectl rollout history deploy/name', 'Revisions of a deployment.'],
    ['kubectl scale deploy/name --replicas=3', 'Scale a deployment.'],
    ['kubectl set image deploy/name app=img:tag', 'Update the container image.'],
    ['kubectl apply -f file.yaml', 'Create or update resources from a manifest.'],
    ['kubectl diff -f file.yaml', 'Preview what apply would change.'],
    ['kubectl delete -f file.yaml', 'Delete what a manifest defines.'],
    ['kubectl get events --sort-by=.lastTimestamp', 'Recent cluster events, oldest first.'],
    ['kubectl top pods -A', 'CPU and memory per pod (needs metrics-server).'],
    ['kubectl port-forward svc/name 8080:80', 'Reach a service on localhost:8080.'],
    ['kubectl config get-contexts', 'List clusters your kubeconfig knows.'],
    ['kubectl config use-context name', 'Switch the active cluster.'],
    ['kubectl get node -o wide', 'Nodes with versions and IPs.'],
    ['kubectl drain node --ignore-daemonsets', 'Evict pods before maintenance.'],
    ['kubectl uncordon node', 'Let the node schedule pods again.'],
    ['kubectl create secret generic x --from-literal=k=v', 'A secret from the command line.'],
    ['kubectl get all -n namespace', 'Everything in one namespace.'],
    ['kubectl api-resources', 'Every resource kind the cluster serves.'],
    ['kubectl explain pod.spec.containers', 'Field docs for a resource path.'],
    ['kubectl debug -it pod --image=busybox', 'Attach an ephemeral debug container.']
  ];

  /* Passphrase wordlist: 1152 common English words (entropy shown on the card). */
  var PPG_WORDS = ('acid acorn acre adapt admit adore agent agree ahead alarm album alert alias alien alley allow alpha altar amber ample angel anger angle ankle apple april apron area arena argue arise armor army arrow aspen asset atlas attic audio audit autumn avoid awake award aware bacon badge bagel baker ballet bamboo banana banner basic basil beach beard beast beauty beaver beetle begin berry birch bird blade blame blanket blast blend bless blind bliss block bloom blush board bonus boost booth border bottle bounty brain branch brave bread brick bridge brief brisk brook bronze brush bucket buddy budget builder bunch bunker butter button cabin cable cactus camel camera canal candle candy canoe canvas carbon career carpet carrot castle cedar celery cement chalk chance change charge charm chase cheese cherry chess chest chief child chili choice cider cinema circle citrus civic claim class clause clean clerk cliff climb clock cloth cloud clover coach coast cobra cocoa coffee coin color comet common cookie copper coral corner cotton couch county couple course cousin cover craft crane crash cream creek cricket crisp crop crown cruise crystal cubic curry curve custom cycle daily dairy dance dawn deal dear debate debut decade deep deer delay delta denim desert detail device dialog diary diner dinner direct disco ditch diver dock doctor dollar domain donor donut door dozen draft dragon dream dress drift drill drive drum dusty eagle early earth east echo edge elder elite ember emerald empty engine enjoy entry equal error essay estate ethics evening event exact exam exile exist extra fable face fact fair faith falcon fancy farm fast fault favor feast fence fern fever fiber field fierce final finch fire firm first flame flash fleet flight flint float flood floor flour flow fluid flute foam focus foggy foil folk fond force forge formal forum fossil foster found frame frank fresh friend frost fruit fudge fund funny future gadget galaxy gallon game gamma garden garlic gather gauge gentle giant ginger glacier glad glance glass glide globe glory glove glow goal goat gold goose grace grade grain grand grape graph grass gravel gravity gray great green greet grid grill groom ground group grove guard guest guide guild habit half hammer happy harbor harsh harvest hatch haven hazel heart heavy hedge hello herbal hero hidden hike hinge hint hobby honest honey honor hope horizon horse hotel house hover human humid humor hunter hurry ideal idle igloo image index indie inner input iris iron island issue ivory jacket jaguar jewel joint joker jolly jones judge juice jumbo jump jungle junior karma kayak keel keep kernel kettle khaki kidney kind king kiosk kitten kitty knife knight koala label labor ladder lagoon lake lamb lamp large laser laugh launch lava layer lazy leaf learn lease leather legal lemon lens level liberty light lilac limit linen lion liquid list little lively lizard lobby local lodge logic login lonely long loop lotus loud loyal lucky lunar lunch lyric machine magic magnet major maker mango manor maple marble march margin marine market mason match math mayor meadow medal media melon melody member memory mental menu mercy merge merit metal meter metro middle mighty mild milk mimic mind miner minor mint minus mirror mist mixed model modern modest module moist money monkey month moral morning mosaic moss motion motor mount mouse mouth movie much muddy music myth naive name nanny native nature navy near neat needle nerve never news night noble noise north notable novel number nurse nylon oasis ocean offer often olive omega onion open opera optic orbit order organ origin other otter ounce outer oval owner oxide oyster pace pack paddle page paint palm panel panic paper parcel park party pasta patch path patio pause peace peach pearl pencil penny people pepper period permit person petty phone photo piano picnic piece pilot pinch pine pink pioneer pirate pitch pixel pizza place plain plane planet plant plate play plaza plenty pliers plum poem point polar polite pond pool poplar porch port poster potato pottery pound power praise press price pride prime print prior prize probe profit prompt proof proud pulse pumpkin punch pupil purple puzzle quail quaint quality quartz queen query quest quick quiet quilt quit quite quota quote rabbit radar radio rain raise rally ranch random range rapid rare ratio raven reach ready realm rebel record reed reef refine region relay relief remote renew reply report rescue reset resort retro reward rhino rhythm ribbon ridge rifle rigid ring ripe rise river roast robin robot rocky rogue roll roof room root rope rose rough round route royal rugby ruler rumble rural rustic sacred saddle safari sage salad salmon salt sample sand scale scarf scene school scout screen script seal search season secret sector seed seek select senior sense series serve seven shade shadow shake shallow shape share sharp sheep sheet shell sheriff shield shift shine ship shirt shock shore short shout shown side siege sight sign silk silver simple sing sister site sketch skill skirt slate sleep slice slide slim slope small smart smell smile smoke snack snake snow sober soccer social soda soft soil solar solid solve sonar song soon sorry sort sound south space spare spark speak spear speed spell spice spider spiral spirit splash split sport spot spring squad square stable stage stair stamp stand star start state static steady steam steel steep stick stone stop store storm story stove straw stream street stress stride strike string stripe strong studio study stuff style sugar suit summer summit sunny super surf survey swift swing switch symbol syrup table tackle tailor talent talk tall tame tank target task taste taxi teach team temple tender tennis tent terra thanks theater theory thick thing third thorn thought three thrive throw thumb ticket tiger timber time tiny title toast today token tomato topic torch total touch tough tower town trace track trade trail train travel treat tree trend trial tribe trick trip trophy truck true trust truth tulip tumor tunnel turbo turn tutor tweet twice twist ultra uncle under union unit unity urban usage usual valid valley value vapor vault vector velvet vendor venue verb verse very vessel video view villa vinyl violet viper visit vital vivid vocal voice volt voter voyage wagon waist walk wall walnut wander warm wash watch water wave wealth wear weather weave wedge week weird whale wheat wheel where which while white whole wide wild willow wind window winner winter wire wisdom wish wolf wonder wood wool word work world worry worth wrap wrist write yard year yellow yoga young youth zebra zero zest zesty zinc zone zoom'
  ).split(' ');

  /* ---- 2026-12-11 wave 4: passphrase generator, cron describer, JSON↔INI/env,
     robots.txt tester, Open Graph builder, SVG optimizer ---- */

  /* Diceware-style passphrase from the embedded wordlist, crypto random */
  function passPhrase(words, sep) {
    var n = (words === undefined ? 6 : Math.floor(Number(words)));
    if (!isFinite(n) || n < 3 || n > 12) return { ok: false, err: 'words must be 3-12' };
    var rnd = new Uint32Array(n);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(rnd);
    else return { ok: false, err: 'crypto unavailable' };
    var out = [];
    for (var i = 0; i < n; i++) out.push(PPG_WORDS[rnd[i] % PPG_WORDS.length]);
    return { ok: true, out: out.join(sep === undefined ? '-' : sep),
             bits: Math.round(n * Math.log2(PPG_WORDS.length) * 10) / 10, listSize: PPG_WORDS.length };
  }

  /* Human description of a 5-field cron expression (reuses the cron field rules) */
  var CRON_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var CRON_MONS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function cronFieldParts(field, min, max, names, base) {
    /* returns list of {type:'every'|'step'|'range'|'list'|'single', ...} or null on bad */
    field = String(field).trim().toUpperCase();
    if (names) field = field.replace(/[A-Z]{3}/g, function (m) { return String(names.indexOf(m) + (base || 0)); });
    if (field === '*') return { type: 'every' };
    var sm = /^\*\/(\d+)$/.exec(field);
    if (sm) return { type: 'step', n: +sm[1] };
    if (/^\d+-\d+\/\d+$/.test(field)) { var p = field.split(/[-/]/); return { type: 'rangestep', a: +p[0], b: +p[1], n: +p[2] }; }
    if (/^\d+-\d+$/.test(field)) { var r = field.split('-'); return { type: 'range', a: +r[0], b: +r[1] }; }
    if (/^(\d+,)*\d+$/.test(field)) {
      var list = field.split(',').map(Number);
      if (list.some(function (x) { return x < min || x > max; })) return null;
      return list.length === 1 ? { type: 'single', v: list[0] } : { type: 'list', vals: list };
    }
    return null;
  }
  function pad2(n) { return ('0' + n).slice(-2); }
  function cronDescribe(expr) {
    var f = String(expr).trim().split(/\s+/);
    if (f.length !== 5) return { ok: false, err: 'expected 5 fields: minute hour day-of-month month day-of-week' };
    var mi = cronFieldParts(f[0], 0, 59), hr = cronFieldParts(f[1], 0, 23),
        dm = cronFieldParts(f[2], 1, 31), mo = cronFieldParts(f[3], 1, 12, ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'], 1),
        dw = cronFieldParts(f[4], 0, 7, ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']);
    if (!mi || !hr || !dm || !mo || !dw) return { ok: false, err: 'unrecognised field (supports *, lists, ranges, steps, month/day names)' };
    var time = '';
    if (mi.type === 'single' && hr.type === 'single') time = 'At ' + pad2(hr.v) + ':' + pad2(mi.v);
    else if (mi.type === 'single' && hr.type === 'range') time = 'At minute ' + mi.v + ' past every hour from ' + pad2(hr.a) + ':00 to ' + pad2(hr.b) + ':59';
    else if (mi.type === 'step' && hr.type === 'every') time = 'Every ' + mi.n + ' minutes';
    else if (mi.type === 'step' && hr.type === 'range') time = 'Every ' + mi.n + ' minutes between ' + pad2(hr.a) + ':00 and ' + pad2(hr.b) + ':59';
    else if (mi.type === 'step' && hr.type === 'single') time = 'Every ' + mi.n + ' minutes during hour ' + pad2(hr.v) + ':00';
    else if (mi.type === 'every' && hr.type === 'single') time = 'Every minute of hour ' + pad2(hr.v) + ':00';
    else if (mi.type === 'every' && hr.type === 'range') time = 'Every minute from ' + pad2(hr.a) + ':00 to ' + pad2(hr.b) + ':59';
    else if (mi.type === 'every' && hr.type === 'every') time = 'Every minute';
    else if (mi.type === 'single' && hr.type === 'every') time = 'At minute ' + mi.v + ' of every hour';
    else if (mi.type === 'list' && hr.type === 'single') time = 'At ' + mi.vals.map(function (m) { return pad2(hr.v) + ':' + pad2(m); }).join(', ');
    else if (mi.type === 'list') time = 'At minutes ' + mi.vals.join(', ') + ' past' + (hr.type === 'range' ? ' hours ' + hr.a + '-' + hr.b : ' every hour');
    else if (hr.type === 'list' && mi.type === 'single') time = 'At ' + hr.vals.map(function (h) { return pad2(h) + ':' + pad2(mi.v); }).join(', ');
    else if (hr.type === 'list') time = 'During hours ' + hr.vals.join(', ') + (mi.type === 'every' ? ', every minute' : '');
    else if (hr.type === 'step') time = (mi.type === 'single' ? 'At minute ' + mi.v + ' of' : 'Every minute of') + ' every ' + hr.n + ' hours';
    else time = 'At the given minute/hour pattern';
    var parts = [time];
    if (dm.type === 'single') parts.push('on day ' + dm.v + ' of the month');
    else if (dm.type === 'list') parts.push('on days ' + dm.vals.join(', ') + ' of the month');
    else if (dm.type === 'range') parts.push('from day ' + dm.a + ' to ' + dm.b + ' of the month');
    else if (dm.type === 'step') parts.push('every ' + dm.n + ' days of the month');
    if (mo.type === 'single') parts.push('in ' + CRON_MONS[mo.v]);
    else if (mo.type === 'list') parts.push('in ' + mo.vals.map(function (m) { return CRON_MONS[m]; }).join(', '));
    else if (mo.type === 'range') parts.push('from ' + CRON_MONS[mo.a] + ' to ' + CRON_MONS[mo.b]);
    if (dw.type === 'single') parts.push('on ' + CRON_DAYS[dw.v % 7]);
    else if (dw.type === 'list') parts.push('on ' + dw.vals.map(function (d) { return CRON_DAYS[d % 7]; }).join(', '));
    else if (dw.type === 'range') parts.push(dw.b - dw.a === 4 && dw.a % 7 === 1 ? 'on weekdays' : 'from ' + CRON_DAYS[dw.a % 7] + ' to ' + CRON_DAYS[dw.b % 7]);
    else if (dw.type === 'step') parts.push('every ' + dw.n + ' days of the week');
    if (dm.type !== 'every' && dw.type !== 'every') parts.push('(standard cron: day-of-month OR day-of-week)');
    return { ok: true, out: parts.join(', ') + '.' };
  }

  /* JSON ↔ INI (and flat .env / .properties) */
  function iniParse(text) {
    var root = {}, cur = root, section = null, flat = true;
    try {
    String(text).replace(/\r\n?/g, '\n').split('\n').forEach(function (ln, i) {
      var s = ln.trim();
      if (!s || s[0] === ';' || s[0] === '#') return;
      var sm = /^\[([^\]]+)\]$/.exec(s);
      if (sm) { section = sm[1].trim(); root[section] = root[section] || {}; cur = root[section]; flat = false; return; }
      var eq = s.indexOf('='), kv;
      if (eq < 0) { var co = s.indexOf(':'); if (co > 0) eq = co; }
      if (eq < 0) throw new Error('line ' + (i + 1) + ': expected key=value');
      kv = [s.slice(0, eq).trim(), s.slice(eq + 1).trim()];
      if (!kv[0]) throw new Error('line ' + (i + 1) + ': empty key');
      if (section === null && !flat) cur = root;
      cur[kv[0]] = kv[1];
    });
    return { ok: true, obj: root };
    } catch (e) { return { ok: false, err: String((e && e.message) || e) }; }
  }
  function jsonToINI(obj) {
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return { ok: false, err: 'expected a JSON object' };
    var lines = [], secs = [];
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
        secs.push('', '[' + k + ']');
        Object.keys(v).forEach(function (k2) { secs.push(k2 + '=' + (v[k2] === null ? '' : String(v[k2]))); });
      } else if (Array.isArray(v)) lines.push(k + '=' + v.join(','));
      else lines.push(k + '=' + (v === null ? '' : String(v)));
    });
    return { ok: true, out: lines.concat(secs).join('\n') + '\n' };
  }

  /* robots.txt grouping and path check */
  function robotsParse(text) {
    var groups = [], cur = null, sitemaps = [];
    String(text).replace(/\r\n?/g, '\n').split('\n').forEach(function (ln, i) {
      var s = ln.replace(/#.*$/, '').trim();
      if (!s) return;
      var m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(s);
      if (!m) return;
      var key = m[1].toLowerCase(), val = m[2].trim();
      if (key === 'user-agent') {
        if (!cur || cur.rules.length || cur.agents.length === 0) { cur = { agents: [], rules: [] }; groups.push(cur); }
        cur.agents.push(val.toLowerCase());
      } else if (key === 'allow' || key === 'disallow') {
        if (!cur) return;
        cur.rules.push({ allow: key === 'allow', path: val, line: i + 1 });
      } else if (key === 'sitemap') sitemaps.push(val);
      else if (key === 'crawl-delay' && cur) cur.crawlDelay = val;
    });
    return { groups: groups, sitemaps: sitemaps };
  }
  function robotsCheck(parsed, ua, path) {
    ua = String(ua || '*').toLowerCase();
    path = String(path || '/');
    if (path[0] !== '/') path = '/' + path;
    var groups = parsed.groups.filter(function (g) {
      return g.agents.some(function (a) { return a === '*' || a === ua || (a && ua.indexOf(a) === 0); });
    });
    if (!groups.length) return { ok: true, allowed: true, rule: null, note: 'no matching group' };
    var best = null;
    groups.forEach(function (g) {
      g.rules.forEach(function (r) {
        if (r.path === '' ) { if (!r.allow && (!best || best.len < 0)) best = { len: 0, rule: r, allow: true }; return; }
        if (path.indexOf(r.path.replace(/\$$/, '')) === 0) {
          if (/\$$/.test(r.path) && path !== r.path.replace(/\$$/, '')) return;
          if (!best || r.path.length > best.len || (r.path.length === best.len && r.allow)) best = { len: r.path.length, rule: r, allow: r.allow };
        }
      });
    });
    if (!best) return { ok: true, allowed: true, rule: null, note: 'no matching rule' };
    return { ok: true, allowed: best.allow, rule: best.rule, note: null };
  }

  /* Open Graph / Twitter card meta tag builder */
  function ogTags(o) {
    var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
    var lines = [];
    function prop(p, v) { if (v) lines.push('<meta property="' + p + '" content="' + esc(v) + '">'); }
    function named(n, v) { if (v) lines.push('<meta name="' + n + '" content="' + esc(v) + '">'); }
    prop('og:title', o.title); prop('og:description', o.desc); prop('og:url', o.url);
    prop('og:image', o.image); prop('og:type', o.type || 'website'); prop('og:site_name', o.site);
    named('twitter:card', o.card || 'summary_large_image');
    named('twitter:title', o.title); named('twitter:description', o.desc); named('twitter:image', o.image);
    if (o.twitter) named('twitter:site', o.twitter);
    return lines.join('\n') + (lines.length ? '\n' : '');
  }

  /* SVG optimizer (conservative: comments, XML decl, DOCTYPE, metadata, editor attrs, whitespace) */
  function svgOptimize(svg) {
    var s = String(svg);
    if (!/<svg[\s>]/i.test(s)) return { ok: false, err: 'no <svg> element found' };
    var before = s.length;
    s = s.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[\s\S]*?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    s = s.replace(/<metadata[\s\S]*?<\/metadata>/gi, '');
    s = s.replace(/<sodipodi:[\s\S]*?<\/sodipodi:[a-z-]+>/gi, '').replace(/<sodipodi:[a-z-]+[\s\S]*?\/>/gi, '');
    s = s.replace(/\s+(inkscape|sodipodi|serif):[a-zA-Z-]+="[^"]*"/g, '');
    s = s.replace(/\s+xmlns:(inkscape|sodipodi|serif)="[^"]*"/g, '');
    s = s.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
    return { ok: true, out: s, saved: before - s.length, pct: before ? Math.round((1 - s.length / before) * 100) : 0 };
  }

  /* ---- 2026-12-11 wave 5: IPv6 tools, IDN/punycode, Markdown tables, file hash,
     email header analyzer, morse, keyboard events, image palette ---- */

  /* IPv6 expand / compress / IPv4-mapped conversion */
  function ipv6Expand(addr) {
    var s = String(addr).trim().toLowerCase();
    var v4 = null, m = /^(.*):(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
    if (m) {
      var o = [+m[2], +m[3], +m[4], +m[5]];
      if (o.some(function (x) { return x > 255; })) return { ok: false, err: 'IPv4 octet above 255' };
      v4 = [(o[0] << 8) | o[1], (o[2] << 8) | o[3]];
      s = m[1] === '' || m[1] === ':' ? ':' : m[1];
    }
    var halves = s.split('::');
    if (halves.length > 2) return { ok: false, err: 'more than one ::' };
    var left = halves[0] ? halves[0].split(':') : [];
    var right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
    if (halves.length === 1) right = [];
    var total = left.length + right.length + (v4 ? 2 : 0);
    if (halves.length === 1 && total !== 8) return { ok: false, err: 'expected 8 groups (or a ::)' };
    if (total > 8) return { ok: false, err: 'too many groups' };
    var groups = [];
    function grp(g) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      return parseInt(g, 16);
    }
    for (var i = 0; i < left.length; i++) { var a = grp(left[i]); if (a === null) return { ok: false, err: 'bad group "' + left[i] + '"' }; groups.push(a); }
    if (halves.length === 2) { while (groups.length + right.length + (v4 ? 2 : 0) < 8) groups.push(0); }
    for (var j = 0; j < right.length; j++) { var b = grp(right[j]); if (b === null) return { ok: false, err: 'bad group "' + right[j] + '"' }; groups.push(b); }
    if (v4) { groups.push(v4[0]); groups.push(v4[1]); }
    if (groups.length !== 8) return { ok: false, err: 'expected 8 groups' };
    return { ok: true, groups: groups };
  }
  function ipv6Compress(groups) {
    var hex = groups.map(function (g) { return g.toString(16); });
    var bestStart = -1, bestLen = 0, i = 0;
    while (i < 8) {
      if (groups[i] !== 0) { i++; continue; }
      var j = i;
      while (j < 8 && groups[j] === 0) j++;
      if (j - i > bestLen) { bestLen = j - i; bestStart = i; }
      i = j;
    }
    if (bestLen >= 2) {
      var l = hex.slice(0, bestStart).join(':'), r = hex.slice(bestStart + bestLen).join(':');
      return l + '::' + r;
    }
    return hex.join(':');
  }
  function ipv6Full(groups) { return groups.map(function (g) { return ('000' + g.toString(16)).slice(-4); }).join(':'); }
  function ipv6Info(addr) {
    var r = ipv6Expand(addr);
    if (!r.ok) return r;
    var g = r.groups;
    var out = { ok: true, compressed: ipv6Compress(g), full: ipv6Full(g) };
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0xffff) {
      out.mapped = (g[6] >> 8) + '.' + (g[6] & 255) + '.' + (g[7] >> 8) + '.' + (g[7] & 255);
    }
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0 && !(g[6] === 0 && g[7] === 1)) {
      out.compat = (g[6] >> 8) + '.' + (g[6] & 255) + '.' + (g[7] >> 8) + '.' + (g[7] & 255);
    }
    return out;
  }
  function ipv4ToMapped(addr) {
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(addr).trim());
    if (!m) return { ok: false, err: 'expected IPv4 like 192.168.1.10' };
    var o = [+m[1], +m[2], +m[3], +m[4]];
    if (o.some(function (x) { return x > 255; })) return { ok: false, err: 'octet above 255' };
    var g = [0, 0, 0, 0, 0, 0xffff, (o[0] << 8) | o[1], (o[2] << 8) | o[3]];
    return { ok: true, mapped: ipv6Compress(g), full: ipv6Full(g) };
  }

  /* IDN ↔ punycode (RFC 3492) */
  function punyEncode(str) {
    var input = Array.from(String(str)), out = [], basic = 0, i;
    for (i = 0; i < input.length; i++) { if (input[i].codePointAt(0) < 0x80) { out.push(input[i]); basic++; } }
    var h = basic, n = 0x80, delta = 0, bias = 72;
    function adapt(d, num, first) { var k = 0, base = 36, tmin = 1, tmax = 26, skew = 38, damp = 700; d = first ? Math.floor(d / damp) : d >> 1; d += Math.floor(d / num); for (; d > ((base - tmin) * tmax) >> 1; k += base) d = Math.floor(d / (base - tmin)); return Math.floor(k + (base - tmin + 1) * d / (d + skew)); }
    function codeFor(d) { return d < 26 ? String.fromCharCode(97 + d) : String.fromCharCode(48 + d - 26); }
    if (basic > 0 && h < input.length) out.push('-');
    while (h < input.length) {
      var m = Infinity;
      for (i = 0; i < input.length; i++) { var c = input[i].codePointAt(0); if (c >= n && c < m) m = c; }
      if (m - n > Math.floor((0x7fffffff - delta) / (h + 1))) return null;
      delta += (m - n) * (h + 1); n = m;
      for (i = 0; i < input.length; i++) {
        var cp = input[i].codePointAt(0);
        if (cp < n) { if (++delta === 0) return null; }
        else if (cp === n) {
          var q = delta;
          for (var k = 36; ; k += 36) {
            var t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
            if (q < t) { out.push(codeFor(q)); break; }
            out.push(codeFor(t + ((q - t) % (36 - t))));
            q = Math.floor((q - t) / (36 - t));
          }
          bias = adapt(delta, h + 1, h === basic);
          delta = 0; h++;
        }
      }
      delta++; n++;
    }
    return out.join('');
  }
  function punyDigit(c) { return c >= '0' && c <= '9' ? c.charCodeAt(0) - 22 : c.charCodeAt(0) - 97; }
  function punyDecode(str) {
    var out = [], i;
    var b = str.lastIndexOf('-');
    if (b >= 0) { for (i = 0; i < b; i++) { var cc = str.charCodeAt(i); if (cc >= 0x80) return null; out.push(String.fromCharCode(cc)); } str = str.slice(b + 1); }
    var n = 0x80, idx = 0, bias = 72;
    function adapt(d, num, first) { var k = 0, base = 36, tmin = 1, tmax = 26, skew = 38, damp = 700; d = first ? Math.floor(d / damp) : d >> 1; d += Math.floor(d / num); for (; d > ((base - tmin) * tmax) >> 1; k += base) d = Math.floor(d / (base - tmin)); return Math.floor(k + (base - tmin + 1) * d / (d + skew)); }
    var pos = 0;
    while (pos < str.length) {
      var oldi = idx, w = 1;
      for (var k = 36; ; k += 36) {
        if (pos >= str.length) return null;
        var digit = punyDigit(str[pos++].toLowerCase());
        if (digit < 0) return null;
        idx += digit * w;
        var t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
        if (digit < t) break;
        w *= 36 - t;
      }
      bias = adapt(idx - oldi, out.length + 1, oldi === 0);
      n += Math.floor(idx / (out.length + 1));
      idx = idx % (out.length + 1);
      out.splice(idx, 0, String.fromCodePoint(n));
      idx++;
    }
    return out.join('');
  }
  function idnToPunycode(domain) {
    var labels = String(domain).trim().replace(/^\./, '').split('.');
    var out = labels.map(function (l) {
      if (!l) return null;
      if (/^[\x00-\x7f]+$/.test(l)) return l;
      var p = punyEncode(l);
      return p === null ? null : 'xn--' + p;
    });
    if (out.some(function (x) { return x === null; })) return { ok: false, err: 'could not encode a label' };
    return { ok: true, out: out.join('.') };
  }
  function punycodeToIdn(domain) {
    var labels = String(domain).trim().split('.');
    var out = labels.map(function (l) {
      if (/^xn--/i.test(l)) { var d = punyDecode(l.slice(4)); return d === null ? null : d; }
      return l;
    });
    if (out.some(function (x) { return x === null; })) return { ok: false, err: 'could not decode a label' };
    return { ok: true, out: out.join('.'), homograph: labels.some(function (l) { return /^xn--/i.test(l); }) };
  }

  /* Markdown table ↔ CSV/JSON */
  function mdTableParse(text) {
    var rows = String(text).replace(/\r\n?/g, '\n').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    function splitRow(l) {
      return l.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(function (c) { return c.trim().replace(/\\\|/g, '|'); });
    }
    if (rows.length < 2) return { ok: false, err: 'expected a header and at least one row' };
    var header = splitRow(rows[0]);
    if (!/^\|?[\s:|-]+\|?$/.test(rows[1]) || !/-/.test(rows[1])) return { ok: false, err: 'row 2 is not a --- separator' };
    var data = [];
    for (var i = 2; i < rows.length; i++) data.push(splitRow(rows[i]));
    var cols = Math.max.apply(null, [header.length].concat(data.map(function (r) { return r.length; })));
    while (header.length < cols) header.push('');
    data = data.map(function (r) { while (r.length < cols) r.push(''); return r; });
    return { ok: true, header: header, rows: data };
  }
  function mdTableToJSON(text) {
    var t = mdTableParse(text);
    if (!t.ok) return t;
    var objs = t.rows.map(function (r) {
      var o = {};
      t.header.forEach(function (h, i) { o[h || 'col' + (i + 1)] = r[i]; });
      return o;
    });
    return { ok: true, out: JSON.stringify(objs, null, 2) };
  }
  function mdTableToCSV(text) {
    var t = mdTableParse(text);
    if (!t.ok) return t;
    var esc = function (v) { return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return { ok: true, out: [t.header.map(esc).join(',')].concat(t.rows.map(function (r) { return r.map(esc).join(','); })).join('\n') + '\n' };
  }
  function jsonToMdTable(json) {
    var arr;
    try { arr = JSON.parse(String(json)); } catch (e) { return { ok: false, err: String(e.message || e) }; }
    if (!Array.isArray(arr) || !arr.length) return { ok: false, err: 'expected a JSON array of objects' };
    var cols = [];
    arr.forEach(function (o) { if (typeof o === 'object' && o !== null) Object.keys(o).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
    if (!cols.length) return { ok: false, err: 'no object keys found' };
    var esc = function (v) { return String(v === null || v === undefined ? '' : v).replace(/\|/g, '\\|'); };
    var lines = ['| ' + cols.join(' | ') + ' |', '| ' + cols.map(function () { return '---'; }).join(' | ') + ' |'];
    arr.forEach(function (o) { lines.push('| ' + cols.map(function (c) { return esc(o && o[c]); }).join(' | ') + ' |'); });
    return { ok: true, out: lines.join('\n') + '\n' };
  }

  /* Email header analyzer */
  function emailHeadersParse(text) {
    var s = String(text).replace(/\r\n?/g, '\n').split('\n\n')[0];
    var lines = s.split('\n'), headers = [], cur = null;
    lines.forEach(function (l) {
      if (/^[ \t]/.test(l) && cur) cur.value += ' ' + l.trim();
      else {
        var m = /^([A-Za-z-]+):\s*(.*)$/.exec(l);
        if (m) { cur = { name: m[1], lower: m[1].toLowerCase(), value: m[2] }; headers.push(cur); }
        else if (l.trim()) { if (cur) cur.value += ' ' + l.trim(); }
      }
    });
    return headers;
  }
  function emailHeadersAnalyze(text) {
    var hs = emailHeadersParse(text);
    if (!hs.length) return { ok: false, err: 'no headers found' };
    var out = { ok: true, hops: [], auth: {}, key: {}, count: hs.length };
    hs.forEach(function (h) {
      if (h.lower === 'received') {
        var m = /from\s+(\S+)[\s\S]*?by\s+(\S+)/i.exec(h.value);
        var dm = /;\s*(.+)$/.exec(h.value);
        var date = dm ? Date.parse(dm[1].trim()) : NaN;
        out.hops.push({ from: m ? m[1].replace(/;$/, '') : '?', by: m ? m[2].replace(/;$/, '') : '?', date: isNaN(date) ? null : new Date(date).toISOString(), raw: h.value.slice(0, 200) });
      } else if (h.lower === 'authentication-results' || h.lower === 'arc-authentication-results') {
        ['spf', 'dkim', 'dmarc'].forEach(function (k) {
          var r = new RegExp(k + '=(pass|fail|softfail|neutral|none|temperror|permerror)', 'i').exec(h.value);
          if (r && !out.auth[k]) out.auth[k] = r[1].toLowerCase();
        });
      } else if (h.lower === 'dkim-signature') {
        var d = /(?:^|\s)d=([^;\s]+)/.exec(h.value);
        if (d) out.auth.dkimDomain = d[1];
      } else if (['from', 'to', 'subject', 'date', 'message-id', 'return-path', 'reply-to'].indexOf(h.lower) >= 0) {
        if (!out.key[h.lower]) out.key[h.lower] = h.value;
      }
    });
    out.hops.reverse(); // earliest first
    var prev = null, total = 0;
    out.hops.forEach(function (hp) {
      if (hp.date && prev) { hp.delayS = Math.max(0, Math.round((Date.parse(hp.date) - prev) / 1000)); total += hp.delayS; }
      else hp.delayS = null;
      if (hp.date) prev = Date.parse(hp.date);
    });
    out.totalDelayS = total;
    return out;
  }

  /* Morse code (ITU letters, digits, common punctuation) */
  var MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.', "'": '.----.' };
  function morseEncode(text) {
    return String(text).toUpperCase().split('').map(function (c) {
      if (c === ' ') return '/';
      if (c === '\n') return '/';
      return MORSE[c] || null;
    }).filter(function (x, i, arr) { return true; }).map(function (x) { return x === null ? '?' : x; }).join(' ').replace(/ ?\/ ?/g, ' / ').trim();
  }
  function morseDecode(code) {
    var rev = {};
    Object.keys(MORSE).forEach(function (k) { rev[MORSE[k]] = k; });
    return String(code).trim().split(/\s*\/\s*|\n/).map(function (word) {
      return word.trim().split(/\s+/).map(function (sym) {
        if (rev[sym]) return rev[sym];
        return { ok: false, err: 'unknown symbol "' + sym + '"' };
      }).reduce(function (acc, x) {
        if (!acc.ok) return acc;
        if (typeof x === 'object') return x;
        return { ok: true, out: acc.out + x };
      }, { ok: true, out: '' });
    }).reduce(function (acc, w) {
      if (!acc.ok) return acc;
      if (!w.ok) return w;
      return { ok: true, out: acc.out + (acc.out ? ' ' : '') + w.out };
    }, { ok: true, out: '' });
  }

  /* ---- Wave 6: colour shade scale, cubic-bezier easing, IEEE-754 float explorer,
     bitwise calculator, hash identifier, SSH key fingerprint, gzip text, SVG placeholder ---- */

  /* Colour shade scale: mix a base colour towards white/black, Tailwind-style 50..950 */
  var SHADE_STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  var SHADE_MIX = [[92, 'w'], [78, 'w'], [62, 'w'], [44, 'w'], [24, 'w'], [0, 'w'], [12, 'b'], [26, 'b'], [42, 'b'], [58, 'b'], [72, 'b']];
  function mixChannel(c, t, p) { return Math.round(c + (t - c) * p / 100); }
  function colorScale(input) {
    var c = parseColor(input);
    if (!c.ok) return { ok: false, err: c.err };
    var r = parseInt(c.hex.slice(1, 3), 16), g = parseInt(c.hex.slice(3, 5), 16), b = parseInt(c.hex.slice(5, 7), 16);
    var stops = SHADE_STOPS.map(function (n, i) {
      var m = SHADE_MIX[i], t = m[1] === 'w' ? 255 : 0;
      return { name: n, hex: rgbToHex(mixChannel(r, t, m[0]), mixChannel(g, t, m[0]), mixChannel(b, t, m[0])) };
    });
    var css = ':root {\n' + stops.map(function (s) { return '  --color-' + s.name + ': ' + s.hex + ';'; }).join('\n') + '\n}';
    var tw = '// tailwind.config.js\ntheme: {\n  extend: {\n    colors: {\n      brand: {\n' + stops.map(function (s) { return "        '" + s.name + "': '" + s.hex + "',"; }).join('\n') + '\n      }\n    }\n  }\n}';
    return { ok: true, stops: stops, css: css, tailwind: tw };
  }

  /* Cubic-bezier easing: evaluate and validate CSS timing functions */
  var EASINGS = {
    linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1],
    'ease-in-back': [0.36, 0, 0.66, -0.56], 'ease-out-back': [0.34, 1.56, 0.64, 1], snap: [0.16, 1, 0.3, 1]
  };
  function bezierCoord(p1, p2, t) {
    var u = 1 - t;
    return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
  }
  function bezierYatX(x1, y1, x2, y2, x) {
    var lo = 0, hi = 1, t = x, i;
    for (i = 0; i < 40; i++) {
      var xt = bezierCoord(x1, x2, t);
      if (Math.abs(xt - x) < 1e-7) break;
      if (xt < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return bezierCoord(y1, y2, t);
  }
  function bezierCss(x1, y1, x2, y2) {
    var v = [x1, y1, x2, y2].map(Number);
    if (v.some(function (n) { return !isFinite(n); })) return { ok: false, err: 'four numbers required' };
    if (v[0] < 0 || v[0] > 1 || v[2] < 0 || v[2] > 1) return { ok: false, err: 'x1 and x2 must be between 0 and 1' };
    return { ok: true, css: 'cubic-bezier(' + v.join(', ') + ')', vals: v };
  }

  /* IEEE-754 binary floating point explorer (32- and 64-bit) */
  function floatExplore(input, bits) {
    bits = bits === 32 ? 32 : 64;
    var s = String(input).trim().toLowerCase(), v;
    if (s === '') return { ok: false, err: 'empty input' };
    if (s === 'inf' || s === '+inf' || s === 'infinity' || s === '+infinity') v = Infinity;
    else if (s === '-inf' || s === '-infinity') v = -Infinity;
    else if (s === 'nan') v = NaN;
    else {
      v = Number(s);
      if (Number.isNaN(v)) return { ok: false, err: 'not a valid number' };
    }
    var buf = new ArrayBuffer(8), dv = new DataView(buf);
    var expW, manW;
    if (bits === 64) { dv.setFloat64(0, v); expW = 11; manW = 52; }
    else { dv.setFloat32(0, v); expW = 8; manW = 23; }
    var bias = (1 << (expW - 1)) - 1;
    var bytes = [], i;
    for (i = 0; i < bits / 8; i++) bytes.push(dv.getUint8(i));
    var full = 0n;
    for (i = 0; i < bytes.length; i++) full = (full << 8n) | BigInt(bytes[i]);
    var bitStr = '';
    for (i = bits - 1; i >= 0; i--) bitStr += ((full >> BigInt(i)) & 1n).toString();
    var expRaw = parseInt(bitStr.slice(1, 1 + expW), 2);
    var manBits = bitStr.slice(1 + expW);
    var manVal = BigInt('0b' + manBits);
    var cls;
    if (expRaw === (1 << expW) - 1) cls = manVal === 0n ? 'infinity' : 'nan';
    else if (expRaw === 0) cls = manVal === 0n ? 'zero' : 'subnormal';
    else cls = 'normal';
    var shown = bits === 64 ? dv.getFloat64(0) : dv.getFloat32(0);
    return { ok: true, bits: bits, hex: '0x' + bytes.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''),
      bitString: bitStr, sign: bitStr[0] === '1' ? 1 : 0,
      exponentRaw: expRaw, exponentUnbiased: cls === 'normal' ? expRaw - bias : (cls === 'subnormal' ? 1 - bias : null),
      mantissa: manBits, cls: cls, value: String(shown) };
  }

  /* Bitwise integer calculator at a chosen width */
  function bwParse(s) {
    s = String(s).trim().toLowerCase().replace(/_/g, '');
    if (s === '') return null;
    var neg = false;
    if (s[0] === '-') { neg = true; s = s.slice(1); }
    if (!/^(0x[0-9a-f]+|0b[01]+|0o[0-7]+|[0-9]+)$/.test(s)) return null;
    try { var v = BigInt(s); return neg ? -v : v; } catch (e) { return null; }
  }
  function bwGroupBits(binStr) {
    var out = '', i;
    for (i = 0; i < binStr.length; i++) out += (i > 0 && (binStr.length - i) % 4 === 0 ? ' ' : '') + binStr[i];
    return out;
  }
  function bitwise(op, aStr, bStr, width) {
    width = [8, 16, 32, 64].indexOf(+width) >= 0 ? +width : 32;
    var a = bwParse(aStr);
    if (a === null) return { ok: false, err: 'first operand is not a number (dec, 0x.., 0b.., 0o..)' };
    var mask = (1n << BigInt(width)) - 1n;
    a &= mask;
    var needsB = ['and', 'or', 'xor', 'nand', 'nor', 'xnor', 'shl', 'shr', 'rol', 'ror'];
    var b = null;
    if (needsB.indexOf(op) >= 0) {
      b = bwParse(bStr);
      if (b === null) return { ok: false, err: 'second operand is not a number' };
      b &= mask;
    }
    var r;
    if (op === 'and') r = a & b;
    else if (op === 'or') r = a | b;
    else if (op === 'xor') r = a ^ b;
    else if (op === 'nand') r = ~(a & b);
    else if (op === 'nor') r = ~(a | b);
    else if (op === 'xnor') r = ~(a ^ b);
    else if (op === 'not') r = ~a;
    else if (op === 'shl') r = a << (b % BigInt(width));
    else if (op === 'shr') r = a >> (b % BigInt(width));
    else if (op === 'rol' || op === 'ror') {
      var k = Number(b % BigInt(width));
      if (op === 'ror') k = (width - k) % width;
      r = k === 0 ? a : ((a << BigInt(k)) | (a >> BigInt(width - k)));
    } else return { ok: false, err: 'unknown op' };
    r &= mask;
    var hexPad = width / 4;
    var hex = r.toString(16);
    while (hex.length < hexPad) hex = '0' + hex;
    return { ok: true, value: r.toString(10), hex: '0x' + hex, bin: bwGroupBits((function () { var s = r.toString(2); while (s.length < width) s = '0' + s; return s; })()) };
  }

  /* Guess which algorithm produced a hash from shape alone */
  function identifyHash(input) {
    var s = String(input).trim();
    if (!s) return { ok: false, err: 'empty input' };
    var c = [];
    if (/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(s)) c.push('bcrypt');
    if (/^\$argon2(i|d|id)\$/.test(s)) c.push('Argon2');
    if (/^\$scrypt\$/.test(s) || /^\$7\$/.test(s)) c.push('scrypt');
    if (/^\$6\$/.test(s)) c.push('SHA-512 crypt (Unix)');
    if (/^\$5\$/.test(s)) c.push('SHA-256 crypt (Unix)');
    if (/^\$1\$/.test(s)) c.push('MD5 crypt (Unix)');
    if (/^\$y\$/.test(s)) c.push('yescrypt');
    if (/^\$[PH]\$/.test(s)) c.push('phpass (WordPress/phpBB)');
    if (/^\$pbkdf2/.test(s)) c.push('PBKDF2 (Django format)');
    if (/^[0-9a-f]{8}$/i.test(s)) c.push('CRC-32', 'Adler-32');
    if (/^[0-9a-f]{16}$/i.test(s)) c.push('MySQL 3.23 PASSWORD()', 'MD5 (truncated)');
    if (/^[0-9a-f]{32}$/i.test(s)) c.push('MD5', 'MD4', 'NTLM');
    if (/^[0-9a-f]{40}$/i.test(s)) c.push('SHA-1', 'RIPEMD-160');
    if (/^[0-9a-f]{56}$/i.test(s)) c.push('SHA-224', 'SHA3-224');
    if (/^[0-9a-f]{64}$/i.test(s)) c.push('SHA-256', 'SHA3-256', 'BLAKE2s');
    if (/^[0-9a-f]{96}$/i.test(s)) c.push('SHA-384', 'SHA3-384');
    if (/^[0-9a-f]{128}$/i.test(s)) c.push('SHA-512', 'SHA3-512', 'BLAKE2b', 'Whirlpool');
    var looksUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
    return { ok: true, candidates: c, looksUuid: looksUuid };
  }

  /* OpenSSH public key parsing and SHA-256 fingerprint (ssh-keygen -lf style) */
  function sshReadStr(u8, off) {
    if (off + 4 > u8.length) return null;
    var len = ((u8[off] << 24) | (u8[off + 1] << 16) | (u8[off + 2] << 8) | u8[off + 3]) >>> 0;
    if (off + 4 + len > u8.length) return null;
    return { bytes: u8.slice(off + 4, off + 4 + len), next: off + 4 + len };
  }
  function sshParseKey(input) {
    var s = String(input).trim();
    var m = s.match(/^(ssh-rsa|ssh-ed25519|ssh-dss|ecdsa-sha2-nistp(?:256|384|521))\s+([A-Za-z0-9+/=]+)\s*(.*)$/);
    if (!m) return { ok: false, err: 'expected "type base64 [comment]" OpenSSH public key' };
    var blob;
    try { blob = chnB64ToBytes(m[2]); } catch (e) { return { ok: false, err: 'base64 does not decode' }; }
    var p1 = sshReadStr(blob, 0);
    if (!p1) return { ok: false, err: 'blob too short' };
    var inner = new TextDecoder().decode(p1.bytes);
    var bits = null;
    if (inner === 'ssh-rsa') {
      var p2 = sshReadStr(blob, p1.next);
      var p3 = p2 && sshReadStr(blob, p2.next);
      if (!p3) return { ok: false, err: 'truncated RSA key' };
      var n = p3.bytes, top = 0;
      while (top < n.length - 1 && n[top] === 0) top++;
      bits = (n.length - top - 1) * 8 + (32 - Math.clz32(n[top]));
    } else if (inner === 'ssh-ed25519') {
      bits = 256;
    } else if (inner.indexOf('ecdsa-sha2-nistp') === 0) {
      bits = parseInt(inner.slice('ecdsa-sha2-nistp'.length), 10) || null;
    }
    return { ok: true, type: inner, declared: m[1], mismatch: inner !== m[1], comment: m[3] || '', bits: bits, blob: blob };
  }
  function sshFingerprint(blob) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    return subtle.digest('SHA-256', blob).then(function (buf) {
      return { ok: true, fp: 'SHA256:' + chnBytesToB64(new Uint8Array(buf)).replace(/=+$/, '') };
    }, function (e) { return { ok: false, err: String((e && e.message) || e) } });
  }

  /* gzip / gunzip text via the browser's built-in compression engine */
  function gzipTextEncode(text) {
    if (typeof CompressionStream === 'undefined' || typeof Response === 'undefined') return Promise.resolve({ ok: false, err: 'noapi' });
    var raw = new TextEncoder().encode(String(text));
    return chnStream('gzip', 'c', raw).then(function (b) {
      return { ok: true, b64: chnBytesToB64(b), raw: b.length, utf8: raw.length };
    }, function (e) { return { ok: false, err: String((e && e.message) || e) } });
  }
  function gzipTextDecode(b64) {
    if (typeof DecompressionStream === 'undefined' || typeof Response === 'undefined') return Promise.resolve({ ok: false, err: 'noapi' });
    var bytes;
    try { bytes = chnB64ToBytes(b64); } catch (e) { return Promise.resolve({ ok: false, err: 'base64 does not decode' }); }
    return chnStream('gzip', 'd', bytes).then(function (b) {
      return { ok: true, out: new TextDecoder().decode(b) };
    }, function (e) { return { ok: false, err: String((e && e.message) || e) } });
  }

  /* SVG placeholder image generator */
  function svgPlaceholder(opts) {
    opts = opts || {};
    var w = Math.round(+opts.w), h = Math.round(+opts.h);
    if (!isFinite(w) || !isFinite(h) || w < 1 || h < 1 || w > 10000 || h > 10000) return { ok: false, err: 'width/height must be 1-10000 px' };
    var bg = parseColor(opts.bg || '#cccccc');
    if (!bg.ok) return { ok: false, err: 'background: ' + bg.err };
    var fg = parseColor(opts.fg || '#555555');
    if (!fg.ok) return { ok: false, err: 'text colour: ' + fg.err };
    var text = String(opts.text != null && opts.text !== '' ? opts.text : w + ' × ' + h);
    var esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    var fs = Math.max(10, Math.round(Math.min(w, h) / 6));
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<rect width="' + w + '" height="' + h + '" fill="' + bg.hex + '"/>' +
      '<text x="50%" y="50%" fill="' + fg.hex + '" font-family="system-ui, sans-serif" font-size="' + fs + '" text-anchor="middle" dominant-baseline="middle">' + esc + '</text></svg>';
    return { ok: true, svg: svg, dataUrl: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
  }

  /* ---- Wave 7: PWA manifest, security.txt, line list tools, CSS text-shadow,
     CSS clip-path, HTML table from CSV/JSON, SAML decoder, aspect ratio ---- */

  /* PWA manifest.json builder */
  function buildManifest(o) {
    o = o || {};
    var name = String(o.name || '').trim();
    if (!name) return { ok: false, err: 'name is required' };
    var short = String(o.short || '').trim() || (name.length <= 12 ? name : name.slice(0, 12));
    var display = ['fullscreen', 'standalone', 'minimal-ui', 'browser'].indexOf(o.display) >= 0 ? o.display : 'standalone';
    var hex = function (v, dflt) { return /^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim() : dflt; };
    var startUrl = String(o.startUrl || '').trim() || '.';
    var m = { name: name, short_name: short, start_url: startUrl, display: display, background_color: hex(o.bg, '#ffffff'), theme_color: hex(o.theme, '#ffffff') };
    var icon = String(o.icon || '').trim().replace(/\/+$/, '');
    if (icon) m.icons = [
      { src: icon + '-192.png', sizes: '192x192', type: 'image/png' },
      { src: icon + '-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
    ];
    return { ok: true, json: JSON.stringify(m, null, 2) + '\n', link: '<link rel="manifest" href="/manifest.json">' };
  }

  /* security.txt generator (RFC 9116) */
  function buildSecurityTxt(o) {
    o = o || {};
    var contact = String(o.contact || '').trim();
    if (!contact) return { ok: false, err: 'contact is required (mailto: or https:)' };
    var exp = String(o.expires || '').trim();
    var expD = new Date(exp.length === 10 ? exp + 'T23:59:59Z' : exp);
    if (!exp || isNaN(expD.getTime())) return { ok: false, err: 'expires must be a date like 2027-12-31' };
    var lines = ['Contact: ' + contact, 'Expires: ' + expD.toISOString()];
    if (String(o.langs || '').trim()) lines.push('Preferred-Languages: ' + String(o.langs).trim());
    if (String(o.policy || '').trim()) lines.push('Policy: ' + String(o.policy).trim());
    if (String(o.ack || '').trim()) lines.push('Acknowledgments: ' + String(o.ack).trim());
    if (String(o.canonical || '').trim()) lines.push('Canonical: ' + String(o.canonical).trim());
    return { ok: true, txt: lines.join('\n') + '\n' };
  }

  /* Line list operations and two-list compare */
  function natChunks(s) {
    return String(s).split(/(\d+)/).map(function (c, i) { return i % 2 ? { n: BigInt(c) } : { t: c.toLowerCase() }; });
  }
  function natCmp(a, b) {
    var ca = natChunks(a), cb = natChunks(b);
    for (var i = 0; i < Math.min(ca.length, cb.length); i++) {
      var x = ca[i], y = cb[i];
      if (x.n !== undefined && y.n !== undefined) { if (x.n < y.n) return -1; if (x.n > y.n) return 1; }
      else {
        var xt = x.t !== undefined ? x.t : String(x.n), yt = y.t !== undefined ? y.t : String(y.n);
        if (xt < yt) return -1; if (xt > yt) return 1;
      }
    }
    return ca.length - cb.length;
  }
  function lineOp(op, text) {
    var lines = String(text).split('\n'), i;
    if (op === 'clean') lines = lines.map(function (l) { return l.trim(); }).filter(function (l) { return l !== ''; });
    else if (op === 'dedupe') { var seen = Object.create(null), out = []; lines.forEach(function (l) { if (!seen[l]) { seen[l] = 1; out.push(l); } }); lines = out; }
    else if (op === 'asc') lines = lines.slice().sort(function (a, b) { return a.localeCompare(b); });
    else if (op === 'desc') lines = lines.slice().sort(function (a, b) { return b.localeCompare(a); });
    else if (op === 'natural') lines = lines.slice().sort(natCmp);
    else if (op === 'len') lines = lines.slice().sort(function (a, b) { return a.length - b.length || a.localeCompare(b); });
    else if (op === 'rev') lines = lines.slice().reverse();
    else if (op === 'shuffle') { lines = lines.slice(); for (i = lines.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = lines[i]; lines[i] = lines[j]; lines[j] = t; } }
    else return { ok: false, err: 'unknown op' };
    return { ok: true, out: lines.join('\n'), count: lines.length };
  }
  function lineCompare(a, b) {
    var norm = function (t) { return String(t).split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l !== ''; }); };
    var A = norm(a), B = norm(b), setA = Object.create(null), setB = Object.create(null);
    A.forEach(function (l) { setA[l] = 1; }); B.forEach(function (l) { setB[l] = 1; });
    return { ok: true,
      onlyA: A.filter(function (l) { return !setB[l]; }),
      onlyB: B.filter(function (l) { return !setA[l]; }),
      both: A.filter(function (l) { return setB[l]; }) };
  }

  /* CSS text-shadow builder */
  function buildTextShadow(o) {
    o = o || {};
    var x = +o.x, y = +o.y, blur = +o.blur;
    if (!isFinite(x) || !isFinite(y) || !isFinite(blur)) return { ok: false, err: 'x, y and blur must be numbers' };
    if (blur < 0) return { ok: false, err: 'blur cannot be negative' };
    var c = parseColor(o.color || '#000000');
    if (!c.ok) return { ok: false, err: 'colour: ' + c.err };
    var css = 'text-shadow: ' + x + 'px ' + y + 'px ' + blur + 'px ' + c.hex + ';';
    return { ok: true, css: css, value: x + 'px ' + y + 'px ' + blur + 'px ' + c.hex };
  }

  /* CSS clip-path shapes */
  var CLIP_SHAPES = {
    triangle: 'polygon(50% 0%, 0% 100%, 100% 100%)',
    diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
    pentagon: 'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)',
    hexagon: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
    'arrow-right': 'polygon(0% 20%, 60% 20%, 60% 0%, 100% 50%, 60% 100%, 60% 80%, 0% 80%)',
    star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
    circle: 'circle(50% at 50% 50%)',
    ellipse: 'ellipse(45% 30% at 50% 50%)',
    inset: 'inset(10% 10% 10% 10% round 8px)'
  };
  function clipPathCss(input) {
    var s = String(input || '').trim();
    if (CLIP_SHAPES[s]) return { ok: true, css: 'clip-path: ' + CLIP_SHAPES[s] + ';', value: CLIP_SHAPES[s] };
    if (/^(polygon|circle|ellipse|inset)\([0-9%.,()\s a-z-]+\)$/i.test(s) && s.length < 300)
      return { ok: true, css: 'clip-path: ' + s + ';', value: s };
    return { ok: false, err: 'unknown shape or unsafe custom value' };
  }

  /* HTML table from CSV or JSON array of objects */
  function htmlTable(opts) {
    opts = opts || {};
    var src = String(opts.src || ''), header, rows, i;
    if (opts.fmt === 'json') {
      var parsed;
      try { parsed = JSON.parse(src); } catch (e) { return { ok: false, err: 'Invalid JSON: ' + e.message }; }
      if (!Array.isArray(parsed) || !parsed.length || typeof parsed[0] !== 'object' || parsed[0] === null || Array.isArray(parsed[0]))
        return { ok: false, err: 'JSON must be an array of objects' };
      header = Object.keys(parsed[0]);
      rows = parsed.map(function (r) { return header.map(function (c) { var v = r[c]; return v == null ? '' : String(v); }); });
    } else {
      var csv = parseCSV(src);
      if (!csv.ok) return { ok: false, err: csv.err };
      var all = csv.rows.filter(function (r) { return r.length > 1 || r[0] !== ''; });
      if (!all.length) return { ok: false, err: 'no rows found' };
      header = all[0]; rows = all.slice(1);
    }
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var cls = String(opts.cls || '').trim().replace(/[^a-zA-Z0-9_ -]/g, '');
    var open = '<table' + (cls ? ' class="' + esc(cls) + '"' : '') + '>';
    var thead = '  <thead>\n    <tr>' + header.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>\n  </thead>';
    var body = rows.map(function (r) {
      return '    <tr>' + header.map(function (_, ci) { return '<td>' + esc(r[ci] !== undefined ? r[ci] : '') + '</td>'; }).join('') + '</tr>';
    }).join('\n');
    return { ok: true, html: open + '\n' + thead + '\n  <tbody>\n' + body + '\n  </tbody>\n</table>', rows: rows.length, cols: header.length };
  }

  /* SAML response decoder: base64 (POST binding) or deflated base64 (redirect binding) to pretty XML */
  function xmlPretty(xml) {
    xml = String(xml).replace(/>\s+</g, '><').trim();
    var tokens = xml.split(/(<[^>]+>)/), out = [], pad = 0, i;
    for (i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (!t) continue;
      var ind = '  '.repeat(pad);
      if (t[0] === '<') {
        if (t[1] === '/') { pad = Math.max(0, pad - 1); out.push('  '.repeat(pad) + t); }
        else if (/\/>$/.test(t) || t[1] === '!' || t[1] === '?') out.push(ind + t);
        else { out.push(ind + t); pad++; }
      } else {
        var txt = t.trim();
        if (txt) out.push(ind + txt);
      }
    }
    return out.join('\n');
  }
  function samlInflateBounded(bytes, max) {
    var cs = new DecompressionStream('deflate-raw');
    var reader = cs.readable.getReader(), writer = cs.writable.getWriter();
    writer.write(bytes).then(function () { return writer.close(); }).catch(function () {});
    var chunks = [], total = 0;
    function pump() {
      return reader.read().then(function (r) {
        if (r.done) return { ok: true };
        total += r.value.length;
        if (total > max) {
          reader.cancel().catch(function () {});
          return { ok: false, err: 'decompressed XML over ' + Math.round(max / 1048576) + ' MB' };
        }
        chunks.push(r.value);
        return pump();
      }, function (e) { return { ok: false, err: String((e && e.message) || e) }; });
    }
    return pump().then(function (r) {
      if (!r.ok) return r;
      var u = new Uint8Array(total), off = 0;
      chunks.forEach(function (c) { u.set(c, off); off += c.length; });
      return { ok: true, bytes: u };
    });
  }
  function samlDecode(input) {
    var s = String(input || '').trim();
    if (!s) return Promise.resolve({ ok: false, err: 'empty input' });
    if (s.length > 400000) return Promise.resolve({ ok: false, err: 'input over 400 KB' });
    var m = s.match(/SAMLResponse=([^&\s]+)/);
    if (m) s = m[1];
    try { s = decodeURIComponent(s); } catch (e) { /* not encoded */ }
    s = s.replace(/\s+/g, '');
    var bytes;
    try { bytes = chnB64ToBytes(s); } catch (e) { return Promise.resolve({ ok: false, err: 'base64 does not decode' }); }
    var finish = function (xml) {
      if (!/^\s*</.test(xml)) return { ok: false, err: 'decoded bytes are not XML' };
      var grab = function (re) { var mm = xml.match(re); return mm ? mm[1] : null; };
      return { ok: true, xml: xmlPretty(xml),
        issuer: grab(/<(?:\w+:)?Issuer[^>]*>([^<]+)</),
        nameId: grab(/<(?:\w+:)?NameID[^>]*>([^<]+)</),
        notBefore: grab(/NotBefore="([^"]+)"/), notOnOrAfter: grab(/NotOnOrAfter="([^"]+)"/) };
    };
    var text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { text = null; }
    if (text !== null && /^\s*</.test(text)) return Promise.resolve(finish(text));
    if (typeof DecompressionStream === 'undefined') return Promise.resolve({ ok: false, err: 'noapi' });
    return samlInflateBounded(bytes, 4 * 1048576).then(function (r) {
      if (!r.ok) return { ok: false, err: 'neither plain nor deflated base64 XML (' + r.err + ')' };
      var xml = new TextDecoder().decode(r.bytes);
      return finish(xml);
    }, function (e) { return { ok: false, err: 'neither plain nor deflated base64 XML (' + String((e && e.message) || e) + ')' }; });
  }

  /* Aspect ratio calculator */
  function aspectRatio(w, h) {
    w = +w; h = +h;
    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) return { ok: false, err: 'width and height must be positive numbers' };
    var scale = 10000, a = Math.round(w * scale), b = Math.round(h * scale);
    var gcd = function (x, y) { while (y) { var t = x % y; x = y; y = t; } return x; };
    var g = gcd(a, b);
    var rw = a / g, rh = b / g;
    if (rw > 1000 || rh > 1000) { rw = Math.round(w / h * 100) / 100; rh = 1; }
    var dec = w / h;
    return { ok: true, ratio: rw + ':' + rh, decimal: Math.round(dec * 1000) / 1000,
      css: 'aspect-ratio: ' + rw + ' / ' + rh + ';', padding: (Math.round(h / w * 10000) / 100) + '%' };
  }

  /* ---- Wave 8: license texts, px/rem converter, border-radius blob,
     email syntax validator, HTML to Markdown, JSON to query string ---- */

  /* License texts with [year] [fullname] placeholders (MIT/ISC/BSD/Unlicense) */
  var LICENSES = {
    mit: 'MIT License\n\nCopyright (c) [year] [fullname]\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n',
    isc: 'ISC License\n\nCopyright (c) [year] [fullname]\n\nPermission to use, copy, modify, and/or distribute this software for any\npurpose with or without fee is hereby granted, provided that the above\ncopyright notice and this permission notice appear in all copies.\n\nTHE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES\nWITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF\nMERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR\nANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES\nWHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN\nACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF\nOR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.\n',
    bsd2: 'BSD 2-Clause License\n\nCopyright (c) [year] [fullname]\nAll rights reserved.\n\nRedistribution and use in source and binary forms, with or without\nmodification, are permitted provided that the following conditions are met:\n\n1. Redistributions of source code must retain the above copyright notice,\n   this list of conditions and the following disclaimer.\n\n2. Redistributions in binary form must reproduce the above copyright notice,\n   this list of conditions and the following disclaimer in the documentation\n   and/or other materials provided with the distribution.\n\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"\nAND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE\nIMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE\nARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE\nLIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR\nCONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF\nSUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS\nINTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN\nCONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)\nARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE\nPOSSIBILITY OF SUCH DAMAGE.\n',
    unlicense: 'This is free and unencumbered software released into the public domain.\n\nAnyone is free to copy, modify, publish, use, compile, sell, or\ndistribute this software, either in source code form or as a compiled\nbinary, for any purpose, commercial or non-commercial, and by any\nmeans.\n\nIn jurisdictions that recognize copyright laws, the author or authors\nof this software dedicate any and all copyright interest in the\nsoftware to the public domain. We make this dedication for the benefit\nof the public at large and to the detriment of our heirs and\nsuccessors. We intend this dedication to be an overt act of\nrelinquishment in perpetuity of all present and future rights to this\nsoftware under copyright law.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.\nIN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR\nOTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,\nARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR\nOTHER DEALINGS IN THE SOFTWARE.\n\nFor more information, please refer to <https://unlicense.org>\n'
  };
  function licenseText(kind, name, year) {
    var tpl = LICENSES[kind];
    if (!tpl) return { ok: false, err: 'unknown license' };
    name = String(name || '').trim();
    year = String(year || '').trim() || String(new Date().getFullYear());
    if (!/^\d{4}(?:-\d{4})?$/.test(year)) return { ok: false, err: 'year must be YYYY or YYYY-YYYY' };
    if (!name && kind !== 'unlicense') return { ok: false, err: 'copyright holder name is required' };
    return { ok: true, out: tpl.replace(/\[year\]/g, year).replace(/\[fullname\]/g, name || 'the authors') };
  }

  /* px / rem converter */
  function pxRem(value, base, dir) {
    var v = +value, b = (base === undefined || base === null || base === '') ? 16 : +base;
    if (!isFinite(v) || !isFinite(b) || b <= 0) return { ok: false, err: 'value and base must be numbers, base above 0' };
    if (dir === 'toPx') return { ok: true, out: String(Math.round(v * b * 100) / 100) + 'px' };
    return { ok: true, out: String(Math.round(v / b * 10000) / 10000) + 'rem' };
  }

  /* Border-radius blob: 8-value syntax from four corner pairs */
  function blobRadius(tl, tr, br, bl, tl2, tr2, br2, bl2) {
    var v = [tl, tr, br, bl, tl2, tr2, br2, bl2].map(Number);
    if (v.some(function (n) { return !isFinite(n) || n < 0 || n > 100; })) return { ok: false, err: 'all eight values must be 0-100' };
    var first = v.slice(0, 4).join('% ') + '%', second = v.slice(4).join('% ') + '%';
    var css = 'border-radius: ' + first + ' / ' + second + ';';
    return { ok: true, css: css, value: first + ' / ' + second };
  }

  /* Email address syntax validator (pragmatic RFC 5322 subset, with reasons) */
  function emailValidate(addr) {
    var s = String(addr || '').trim();
    if (!s) return { ok: false, err: 'empty input' };
    var at = s.lastIndexOf('@');
    if (at <= 0) return { ok: false, err: 'missing local part or @' };
    var local = s.slice(0, at), domain = s.slice(at + 1);
    if (s.indexOf('@') !== at) return { ok: false, err: 'more than one @ outside quotes' };
    if (local.length > 64) return { ok: false, err: 'local part over 64 chars' };
    if (domain.length > 253) return { ok: false, err: 'domain over 253 chars' };
    if (local[0] === '.' || local[local.length - 1] === '.' || local.indexOf('..') >= 0)
      return { ok: false, err: 'local part starts/ends with a dot or has consecutive dots' };
    if (!/^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~.]+$/.test(local) && !/^"(?:[^"\\\r\n]|\\.)*"$/.test(local))
      return { ok: false, err: 'local part has invalid characters' };
    if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*$/.test(domain)) return { ok: false, err: 'domain must be labels joined by dots' };
    if (domain.indexOf('.') < 0) return { ok: false, err: 'domain needs at least one dot (public addressing)' };
    var labels = domain.split('.');
    for (var i = 0; i < labels.length; i++) {
      if (!labels[i].length || labels[i].length > 63) return { ok: false, err: 'domain label empty or over 63 chars' };
      if (labels[i][0] === '-' || labels[i][labels[i].length - 1] === '-') return { ok: false, err: 'domain label starts or ends with a hyphen' };
    }
    return { ok: true, local: local, domain: domain };
  }

  /* HTML to Markdown (regex-based, bounded input, common tags) */
  function htmlToMd(html) {
    var s = String(html || '');
    if (!s.trim()) return { ok: false, err: 'empty input' };
    if (s.length > 500000) return { ok: false, err: 'input over 500 KB' };
    if (s.indexOf('<') < 0) return { ok: false, err: 'no HTML tags found' };
    var esc = function (t) {
      return t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
    };
    s = s.replace(/<!--[\s\S]*?-->/g, '');
    s = s.replace(/<(script|style|head)[^>]*>[\s\S]*?<\/\1>/gi, '');
    s = s.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, function (m, c) { return '\n\n```\n' + esc(c).replace(/^\n+|\n+$/g, '') + '\n```\n\n'; });
    s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, function (m, c) { return '\n\n```\n' + esc(c).replace(/^\n+|\n+$/g, '') + '\n```\n\n'; });
    s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, function (m, c) { return '`' + esc(c) + '`'; });
    s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, function (m, n, c) { return '\n\n' + '######'.slice(0, +n) + ' ' + c.trim() + '\n\n'; });
    s = s.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
    s = s.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
    s = s.replace(/<(del|s|strike)[^>]*>([\s\S]*?)<\/\1>/gi, '~~$2~~');
    s = s.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, function (m, h, c) { return '[' + c + '](' + h + ')'; });
    s = s.replace(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*\/?>/gi, '![$2]($1)');
    s = s.replace(/<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*\/?>/gi, '![$1]($2)');
    s = s.replace(/<img[^>]*src="([^"]*)"[^>]*\/?>/gi, '![]($1)');
    s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, function (m, c) {
      return '\n\n' + c.trim().split('\n').map(function (l) { return '> ' + l.trim(); }).join('\n') + '\n\n';
    });
    s = s.replace(/<hr[^>]*\/?>/gi, '\n\n---\n\n');
    s = s.replace(/<br[^>]*\/?>/gi, '  \n');
    s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, function (m, c) { return '\n- ' + c.trim(); });
    s = s.replace(/<\/?(ul|ol|p|div|section|article|header|footer|main|figure|figcaption|table|tr|tbody|thead)[^>]*>/gi, '\n\n');
    s = s.replace(/<t[dh][^>]*>/gi, ' | ');
    s = s.replace(/<[^>]+>/g, '');
    s = esc(s);
    s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
    if (!s) return { ok: false, err: 'nothing left after conversion' };
    return { ok: true, out: s };
  }

  /* JSON <-> URL query string (flat objects, arrays as repeated keys) */
  function jsonToQuery(input) {
    var v;
    try { v = JSON.parse(String(input)); } catch (e) { return { ok: false, err: 'Invalid JSON: ' + e.message }; }
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, err: 'JSON must be a flat object' };
    var parts = [], nested = false;
    Object.keys(v).forEach(function (k) {
      var val = v[k];
      if (val === null || val === undefined) return;
      if (Array.isArray(val)) {
        val.forEach(function (item) {
          if (typeof item === 'object' && item !== null) { nested = true; return; }
          parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(item)));
        });
      } else if (typeof val === 'object') {
        nested = true;
      } else {
        parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(val)));
      }
    });
    if (nested) return { ok: false, err: 'nested objects are not supported (flatten first)' };
    return { ok: true, out: parts.join('&') };
  }
  function queryToJson(input) {
    var s = String(input || '').trim().replace(/^\?/, '');
    if (!s) return { ok: false, err: 'empty input' };
    var obj = {};
    s.split('&').forEach(function (pair) {
      if (!pair) return;
      var eq = pair.indexOf('=');
      var k = eq < 0 ? pair : pair.slice(0, eq);
      var val = eq < 0 ? '' : pair.slice(eq + 1);
      var dec = function (t) { try { return decodeURIComponent(t.replace(/\+/g, ' ')); } catch (e) { return t; } };
      k = dec(k); val = dec(val);
      if (k in obj) { if (!Array.isArray(obj[k])) obj[k] = [obj[k]]; obj[k].push(val); }
      else obj[k] = val;
    });
    return { ok: true, out: JSON.stringify(obj, null, 2) };
  }

  /* ---- Wave 9: local EXIF viewer, code-to-image renderer ---- */

  /* EXIF reader: JPEG APP1 TIFF IFD parsing, no upload, subset of common tags */
  var EXIF_TAGS = {
    0x010e: 'ImageDescription', 0x010f: 'Make', 0x0110: 'Model', 0x0111: 'StripOffsets',
    0x0112: 'Orientation', 0x011a: 'XResolution', 0x011b: 'YResolution', 0x0128: 'ResolutionUnit',
    0x0131: 'Software', 0x0132: 'DateTime', 0x013b: 'Artist', 0x8298: 'Copyright',
    0x829a: 'ExposureTime', 0x829d: 'FNumber', 0x8769: 'ExifIFD', 0x8825: 'GPSIFD', 0x8827: 'ISO',
    0x9000: 'ExifVersion', 0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized',
    0x9201: 'ShutterSpeed', 0x9202: 'Aperture', 0x9204: 'ExposureBias', 0x9207: 'MeteringMode',
    0x9209: 'Flash', 0x920a: 'FocalLength', 0x927c: 'MakerNote', 0x9286: 'UserComment',
    0xa002: 'PixelXDimension', 0xa003: 'PixelYDimension', 0xa405: 'FocalLength35mm'
  };
  var GPS_TAGS = { 0: 'GPSVersionID', 1: 'GPSLatitudeRef', 2: 'GPSLatitude', 3: 'GPSLongitudeRef', 4: 'GPSLongitude', 5: 'GPSAltitudeRef', 6: 'GPSAltitude', 7: 'GPSTimeStamp', 29: 'GPSDateStamp' };
  function exifRead(dv, off, type, le) {
    switch (type) {
      case 1: case 7: return dv.getUint8(off);
      case 3: return dv.getUint16(off, le);
      case 4: return dv.getUint32(off, le);
      case 9: return dv.getInt32(off, le);
      case 5: { var n = dv.getUint32(off, le), d = dv.getUint32(off + 4, le); return d ? n / d : 0; }
      case 10: { var ns = dv.getInt32(off, le), ds = dv.getInt32(off + 4, le); return ds ? ns / ds : 0; }
      default: return null;
    }
  }
  function exifTypeSize(t) { return { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }[t] || 0; }
  function exifReadValue(dv, tiff, entry, le) {
    var type = dv.getUint16(entry + 2, le), count = dv.getUint32(entry + 4, le);
    var size = exifTypeSize(type) * count;
    if (size > 4 * 1024 * 1024 || count > 100000) return null;
    var off = size <= 4 ? entry + 8 : tiff + dv.getUint32(entry + 8, le);
    if (off < 0 || off + size > dv.byteLength) return null;
    if (type === 2) {
      var s = '';
      for (var i = 0; i < count && dv.getUint8(off + i) !== 0; i++) s += String.fromCharCode(dv.getUint8(off + i));
      return s;
    }
    if (count === 1) return exifRead(dv, off, type, le);
    var arr = [];
    for (var j = 0; j < count; j++) arr.push(exifRead(dv, off + j * exifTypeSize(type), type, le));
    return arr;
  }
  function exifScanIFD(dv, tiff, ifdOff, le, tags, out, depth) {
    if (depth > 3 || ifdOff <= 0 || tiff + ifdOff + 2 > dv.byteLength) return;
    var n = dv.getUint16(tiff + ifdOff, le);
    if (n > 500) return;
    for (var i = 0; i < n; i++) {
      var entry = tiff + ifdOff + 2 + i * 12;
      if (entry + 12 > dv.byteLength) return;
      var tag = dv.getUint16(entry, le);
      var name = tags[tag];
      if (tag === 0x8769 || tag === 0x8825) name = null;
      if (name && !out[name]) {
        var v = exifReadValue(dv, tiff, entry, le);
        if (v !== null && v !== '' && !(Array.isArray(v) && !v.length)) out[name] = v;
      }
      if (tag === 0x8769 || tag === 0x8825) {
        var sub = dv.getUint32(entry + 8, le);
        exifScanIFD(dv, tiff, sub, le, tag === 0x8825 ? GPS_TAGS : EXIF_TAGS, out, depth + 1);
      }
    }
  }
  function exifParse(buf) {
    var dv = new DataView(buf);
    if (dv.byteLength < 4 || dv.getUint16(0) !== 0xffd8) return { ok: false, err: 'not a JPEG (EXIF lives in JPEG files)' };
    var off = 2, app1 = -1, len = 0;
    while (off + 4 <= dv.byteLength) {
      var marker = dv.getUint16(off, false);
      if ((marker & 0xff00) !== 0xff00) break;
      len = dv.getUint16(off + 2, false);
      if (len < 2 || off + 2 + len > dv.byteLength + 2) return { ok: false, err: 'corrupt JPEG segments' };
      if (marker === 0xffe1) {
        var sig = '';
        for (var i = 0; i < 6 && off + 4 + i < dv.byteLength; i++) sig += String.fromCharCode(dv.getUint8(off + 4 + i));
        if (sig === 'Exif\0\0') { app1 = off + 4 + 6; break; }
      }
      if (marker === 0xffda) break;
      off += 2 + len;
    }
    if (app1 < 0) return { ok: false, err: 'no EXIF segment in this JPEG' };
    var tiff = app1;
    var endian = dv.getUint16(tiff, false);
    var le = endian === 0x4949 ? true : endian === 0x4d4d ? false : null;
    if (le === null) return { ok: false, err: 'bad TIFF byte order' };
    if (dv.getUint16(tiff + 2, le) !== 42) return { ok: false, err: 'bad TIFF magic' };
    var out = {};
    exifScanIFD(dv, tiff, dv.getUint32(tiff + 4, le), le, EXIF_TAGS, out, 0);
    var lat = out.GPSLatitude, latRef = out.GPSLatitudeRef, lon = out.GPSLongitude, lonRef = out.GPSLongitudeRef;
    if (Array.isArray(lat) && lat.length === 3 && Array.isArray(lon) && lon.length === 3) {
      var la = lat[0] + lat[1] / 60 + lat[2] / 3600, lo = lon[0] + lon[1] / 60 + lon[2] / 3600;
      out.GPSDecimal = (latRef === 'S' ? -la : la).toFixed(6) + ', ' + (lonRef === 'W' ? -lo : lo).toFixed(6);
      delete out.GPSLatitude; delete out.GPSLongitude; delete out.GPSLatitudeRef; delete out.GPSLongitudeRef;
    }
    if (!Object.keys(out).length) return { ok: false, err: 'EXIF segment has no readable tags' };
    return { ok: true, fields: out };
  }

  /* Code-to-image: regex tokenizer (pure) + canvas renderer (browser) */
  var C2I_KEYWORDS = {
    js: 'const let var function return if else for while do switch case default break continue new class extends super this typeof instanceof in of try catch finally throw async await import export from null undefined true false yield delete void static get set',
    py: 'def return if elif else for while break continue class import from as try except finally raise with lambda None True False and or not in is pass yield global nonlocal assert del print',
    css: 'import media supports keyframes font-face important',
    sql: 'SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE DROP ALTER JOIN LEFT RIGHT INNER OUTER ON GROUP BY ORDER BY HAVING LIMIT OFFSET AS AND OR NOT NULL PRIMARY KEY REFERENCES'
  };
  var C2I_THEMES = {
    dark: { bg: '#1e1e2e', frame: '#2a2a3d', text: '#cdd6f4', keyword: '#cba6f7', string: '#a6e3a1', comment: '#6c7086', number: '#fab387', title: '#7f849c' },
    light: { bg: '#fafafa', frame: '#e8e8e8', text: '#24292f', keyword: '#cf222e', string: '#0a3069', comment: '#6e7781', number: '#0550ae', title: '#57606a' }
  };
  function codeImageTokens(code, lang) {
    var kw = C2I_KEYWORDS[lang] || C2I_KEYWORDS.js;
    var kwSet = Object.create(null);
    kw.split(' ').forEach(function (k) { kwSet[k] = 1; });
    var tokens = [], re = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|(\b\d(?:[\d_]*(?:\.[\d_]+)?(?:e[+-]?\d+)?)\b|0x[0-9a-fA-F]+|0b[01]+)|([A-Za-z_$][\w$]*)|(\s+|.)/g, m;
    while ((m = re.exec(code)) !== null) {
      if (m[1] !== undefined) tokens.push({ t: 'comment', v: m[1] });
      else if (m[2] !== undefined) tokens.push({ t: 'string', v: m[2] });
      else if (m[3] !== undefined) tokens.push({ t: 'number', v: m[3] });
      else if (m[4] !== undefined) tokens.push({ t: kwSet[m[4]] ? 'keyword' : 'text', v: m[4] });
      else tokens.push({ t: 'text', v: m[5] });
    }
    return tokens;
  }
  function codeImageOpts(o) {
    o = o || {};
    var theme = C2I_THEMES[o.theme] ? o.theme : 'dark';
    var fontSize = Math.min(28, Math.max(10, Math.round(+o.fontSize) || 14));
    var lines = String(o.code || '').split('\n');
    if (!String(o.code || '').trim()) return { ok: false, err: 'empty code' };
    if (lines.length > 400) return { ok: false, err: 'over 400 lines' };
    if (String(o.code).length > 100000) return { ok: false, err: 'code over 100 KB' };
    return { ok: true, theme: theme, fontSize: fontSize, lines: lines, title: String(o.title || '').slice(0, 80), lang: C2I_KEYWORDS[o.lang] ? o.lang : 'js' };
  }
  function codeImageRender(canvas, o) {
    var opts = codeImageOpts(o);
    if (!opts.ok) return opts;
    var th = C2I_THEMES[opts.theme];
    var ctx = canvas.getContext('2d');
    var pad = 20, lineH = Math.round(opts.fontSize * 1.55), frameH = 34;
    ctx.font = opts.fontSize + 'px ui-monospace, Menlo, Consolas, monospace';
    var maxW = 0, li, tokens = opts.lines.map(function (l) { return codeImageTokens(l, opts.lang); });
    for (li = 0; li < opts.lines.length; li++) {
      var w = 0;
      for (var ti = 0; ti < tokens[li].length; ti++) w += ctx.measureText(tokens[li][ti].v).width;
      if (w > maxW) maxW = w;
    }
    var W = Math.ceil(Math.min(1800, Math.max(360, maxW + pad * 2)));
    var H = Math.ceil(frameH + opts.lines.length * lineH + pad);
    canvas.width = W; canvas.height = H;
    var rr = function (x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };
    ctx.fillStyle = th.bg; rr(0, 0, W, H, 12); ctx.fill();
    ctx.fillStyle = th.frame; rr(0, 0, W, frameH + 6, 12); ctx.fill();
    ctx.fillStyle = th.bg; ctx.fillRect(0, frameH, W, 8);
    ['#ff5f57', '#febc2e', '#28c840'].forEach(function (c, i) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(20 + i * 20, frameH / 2 + 2, 6, 0, 7); ctx.fill();
    });
    if (opts.title) {
      ctx.fillStyle = th.title; ctx.textAlign = 'center';
      ctx.fillText(opts.title, W / 2, frameH / 2 + opts.fontSize / 2 - 2);
      ctx.textAlign = 'left';
    }
    ctx.font = opts.fontSize + 'px ui-monospace, Menlo, Consolas, monospace';
    for (li = 0; li < opts.lines.length; li++) {
      var x = pad, y = frameH + pad / 2 + li * lineH + opts.fontSize;
      for (var tk = 0; tk < tokens[li].length; tk++) {
        var tok = tokens[li][tk];
        ctx.fillStyle = th[tok.t] || th.text;
        ctx.fillText(tok.v, x, y);
        x += ctx.measureText(tok.v).width;
      }
    }
    return { ok: true, width: W, height: H, theme: opts.theme };
  }

  /* ---- Wave 10: CODE128 barcode generator ---- */

  /* CODE128 bar-width patterns, verified against the published standard table */
  var CODE128_PATTERNS = ['212222','222122','222221','121223','121322','131222','122213','122312','132212','221213','221312','231212','112232','122132','122231','113222','123122','123221','223211','221132','221231','213212','223112','312131','311222','321122','321221','312212','322112','322211','212123','212321','232121','111323','131123','131321','112313','132113','132311','211313','231113','231311','112133','112331','132131','113123','113321','133121','313121','211331','231131','213113','213311','213131','311123','311321','331121','312113','312311','332111','314111','221411','431111','111224','111422','121124','121421','141122','141221','112214','112412','122114','122411','142112','142211','241211','221114','413111','241112','134111','111242','121142','121241','114212','124112','124211','411212','421112','421211','212141','214121','412121','111143','111341','131141','114113','114311','411113','411311','113141','114131','311141','411131','211412','211214','211232','2331112'];
  function code128B(text) {
    var s = String(text || '');
    if (!s) return { ok: false, err: 'empty input' };
    if (s.length > 80) return { ok: false, err: 'over 80 characters' };
    var codes = [], i;
    for (i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 32 || c > 126) return { ok: false, err: 'only printable ASCII fits code set B (char ' + (i + 1) + ')' };
      codes.push(c - 32);
    }
    var sum = 104;
    for (i = 0; i < codes.length; i++) sum += codes[i] * (i + 1);
    var check = sum % 103;
    var modules = CODE128_PATTERNS[104] + codes.map(function (c) { return CODE128_PATTERNS[c]; }).join('') + CODE128_PATTERNS[check] + CODE128_PATTERNS[106];
    var bits = '', bi;
    for (i = 0; i < modules.length; i++) bits += (i % 2 === 0 ? '1' : '0').repeat(+modules[i]);
    return { ok: true, bits: bits, check: check };
  }
  function code128Svg(text, opts) {
    var r = code128B(text);
    if (!r.ok) return r;
    opts = opts || {};
    var mw = 2, height = Math.min(200, Math.max(30, Math.round(+opts.height) || 80)), quiet = 10, showText = opts.showText !== false;
    var textH = showText ? 18 : 0;
    var W = (r.bits.length + quiet * 2) * mw, H = height + textH;
    var rects = [], x = quiet * mw, i = 0;
    while (i < r.bits.length) {
      if (r.bits[i] === '1') {
        var j = i;
        while (j < r.bits.length && r.bits[j] === '1') j++;
        rects.push('<rect x="' + x + '" y="0" width="' + (j - i) * mw + '" height="' + height + '"/>');
        x += (j - i) * mw; i = j;
      } else { x += mw; i++; }
    }
    var esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<rect width="' + W + '" height="' + H + '" fill="#ffffff"/><g fill="#000000">' + rects.join('') + '</g>' +
      (showText ? '<text x="' + (W / 2) + '" y="' + (height + 14) + '" font-family="monospace" font-size="14" text-anchor="middle">' + esc + '</text>' : '') + '</svg>';
    return { ok: true, svg: svg, width: W, height: H, bits: r.bits };
  }

  /* ---- Wave 11: X.509 certificate inspector, SVG to JSX, DNS record reference ---- */

  /* X.509: bounded DER/ASN.1 reader for common certificate fields (display only) */
  var X509_OIDS = {
    '1.2.840.113549.1.1.1': 'RSA', '1.2.840.113549.1.1.5': 'SHA-1 with RSA', '1.2.840.113549.1.1.11': 'SHA-256 with RSA',
    '1.2.840.113549.1.1.12': 'SHA-384 with RSA', '1.2.840.113549.1.1.13': 'SHA-512 with RSA',
    '1.2.840.10045.2.1': 'EC public key', '1.2.840.10045.4.3.2': 'ECDSA with SHA-256', '1.2.840.10045.4.3.3': 'ECDSA with SHA-384', '1.2.840.10045.4.3.4': 'ECDSA with SHA-512',
    '1.3.101.112': 'Ed25519', '1.3.101.113': 'Ed448',
    '1.2.840.10045.3.1.7': 'P-256', '1.3.132.0.34': 'P-384', '1.3.132.0.35': 'P-521',
    '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.10': 'O', '2.5.4.11': 'OU',
    '2.5.29.15': 'KeyUsage', '2.5.29.17': 'SubjectAltName', '2.5.29.19': 'BasicConstraints'
  };
  var X509_KU = ['digitalSignature', 'nonRepudiation', 'keyEncipherment', 'dataEncipherment', 'keyAgreement', 'keyCertSign', 'cRLSign', 'encipherOnly', 'decipherOnly'];
  function derTLV(b, off, end) {
    if (off + 2 > end) return null;
    var tag = b[off], len = b[off + 1], hlen = 2;
    if (len & 0x80) {
      var n = len & 0x7f;
      if (n < 1 || n > 4 || off + 2 + n > end) return null;
      len = 0;
      for (var i = 0; i < n; i++) len = len * 256 + b[off + 2 + i];
      hlen = 2 + n;
    }
    if (off + hlen + len > end) return null;
    return { tag: tag, len: len, hlen: hlen, voff: off + hlen, next: off + hlen + len };
  }
  function derOid(b, off, len) {
    if (len < 1) return '';
    var parts = [Math.floor(b[off] / 40), b[off] % 40], val = 0;
    for (var i = 1; i < len; i++) {
      val = val * 128 + (b[off + i] & 0x7f);
      if (!(b[off + i] & 0x80)) { parts.push(val); val = 0; }
    }
    return parts.join('.');
  }
  function derStr(b, off, len) {
    var s = '';
    for (var i = 0; i < len; i++) s += String.fromCharCode(b[off + i]);
    try { return decodeURIComponent(escape(s)); } catch (e) { return s; }
  }
  function derName(b, off, end) {
    var seq = derTLV(b, off, end);
    if (!seq || seq.tag !== 0x30) return '';
    var p = seq.voff, last = seq.voff + seq.len, out = [], guard = 0;
    while (p < last && guard++ < 100) {
      var set = derTLV(b, p, last);
      if (!set || set.tag !== 0x31) break;
      var atv = derTLV(b, set.voff, set.voff + set.len);
      if (atv && atv.tag === 0x30) {
        var oidT = derTLV(b, atv.voff, atv.voff + atv.len);
        var valT = oidT && derTLV(b, oidT.next, atv.voff + atv.len);
        if (oidT && valT) {
          var oid = derOid(b, oidT.voff, oidT.len);
          out.push((X509_OIDS[oid] || oid) + '=' + derStr(b, valT.voff, valT.len));
        }
      }
      p = set.next;
    }
    return out.join(', ');
  }
  function derTime(b, off, len) {
    var s = derStr(b, off, len), m;
    if ((m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z?$/))) {
      var yy = +m[1] < 50 ? '20' + m[1] : '19' + m[1];
      return yy + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + 'Z';
    }
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z?$/)))
      return m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + 'Z';
    return s;
  }
  function x509ParsePem(text) {
    var s = String(text || '');
    var m = s.match(/-----BEGIN CERTIFICATE-----([A-Za-z0-9+/=\s]+?)-----END CERTIFICATE-----/);
    if (!m) return { ok: false, err: 'no PEM certificate block found' };
    if (m[1].length > 65536) return { ok: false, err: 'certificate over 48 KB' };
    var b;
    try { b = chnB64ToBytes(m[1]); } catch (e) { return { ok: false, err: 'base64 does not decode' }; }
    var cert = derTLV(b, 0, b.length);
    if (!cert || cert.tag !== 0x30) return { ok: false, err: 'not a DER sequence' };
    var tbs = derTLV(b, cert.voff, cert.voff + cert.len);
    if (!tbs || tbs.tag !== 0x30) return { ok: false, err: 'no TBSCertificate' };
    var p = tbs.voff, end = tbs.voff + tbs.len, f = {}, t, i;
    t = derTLV(b, p, end);
    if (t && t.tag === 0xa0) { f.version = 3; p = t.next; } else { f.version = 1; }
    t = derTLV(b, p, end);
    if (!t || t.tag !== 0x02) return { ok: false, err: 'no serial number' };
    var serial = '';
    for (i = 0; i < t.len; i++) serial += ('0' + b[t.voff + i].toString(16)).slice(-2);
    f.serial = serial.replace(/^00(?=.)/, '');
    p = t.next;
    t = derTLV(b, p, end);
    var sigOidT = t && derTLV(b, t.voff, t.voff + t.len);
    f.sigAlg = sigOidT ? (X509_OIDS[derOid(b, sigOidT.voff, sigOidT.len)] || derOid(b, sigOidT.voff, sigOidT.len)) : '?';
    p = t ? t.next : end;
    t = derTLV(b, p, end);
    if (t) { f.issuer = derName(b, p, end); p = t.next; }
    t = derTLV(b, p, end);
    if (t && t.tag === 0x30) {
      var nb = derTLV(b, t.voff, t.voff + t.len);
      var na = nb && derTLV(b, nb.next, t.voff + t.len);
      if (nb) f.notBefore = derTime(b, nb.voff, nb.len);
      if (na) f.notAfter = derTime(b, na.voff, na.len);
      p = t.next;
    }
    t = derTLV(b, p, end);
    if (t) { f.subject = derName(b, p, end); p = t.next; }
    t = derTLV(b, p, end);
    if (t && t.tag === 0x30) {
      var alg = derTLV(b, t.voff, t.voff + t.len);
      var keyBits = alg && derTLV(b, alg.next, t.voff + t.len);
      if (alg) {
        var aoid = derTLV(b, alg.voff, alg.voff + alg.len);
        var aname = aoid ? (X509_OIDS[derOid(b, aoid.voff, aoid.len)] || derOid(b, aoid.voff, aoid.len)) : '?';
        var param = aoid && derTLV(b, aoid.next, alg.voff + alg.len);
        if (aname === 'EC public key' && param && param.tag === 0x06) aname = 'EC ' + (X509_OIDS[derOid(b, param.voff, param.len)] || derOid(b, param.voff, param.len));
        f.keyInfo = aname;
        if (aname === 'RSA' && keyBits && keyBits.tag === 0x03 && keyBits.len > 1) {
          var modSeq = derTLV(b, keyBits.voff + 1, keyBits.voff + keyBits.len);
          if (modSeq && modSeq.tag === 0x30) {
            var mod = derTLV(b, modSeq.voff, modSeq.voff + modSeq.len);
            if (mod) {
              var moff = mod.voff;
              while (moff < mod.voff + mod.len - 1 && b[moff] === 0) moff++;
              f.keyInfo = 'RSA ' + ((mod.voff + mod.len - moff) * 8) + '-bit';
            }
          }
        }
      }
      p = t.next;
    }
    var guard = 0;
    while (p < end && guard++ < 10) {
      t = derTLV(b, p, end);
      if (!t) break;
      if (t.tag === 0xa3) {
        var exts = derTLV(b, t.voff, t.voff + t.len);
        if (exts && exts.tag === 0x30) {
          var ep = exts.voff, eend = exts.voff + exts.len, eguard = 0;
          while (ep < eend && eguard++ < 60) {
            var ext = derTLV(b, ep, eend);
            if (!ext || ext.tag !== 0x30) break;
            var eo = derTLV(b, ext.voff, ext.voff + ext.len);
            if (!eo || eo.tag !== 0x06) break;
            var eoid = derOid(b, eo.voff, eo.len);
            var valT2 = derTLV(b, eo.next, ext.voff + ext.len);
            if (valT2 && valT2.tag === 0x01) valT2 = derTLV(b, valT2.next, ext.voff + ext.len);
            if (valT2 && valT2.tag === 0x04) {
              if (eoid === '2.5.29.17') {
                var sanSeq = derTLV(b, valT2.voff, valT2.voff + valT2.len);
                f.san = [];
                if (sanSeq && sanSeq.tag === 0x30) {
                  var sp = sanSeq.voff, send = sanSeq.voff + sanSeq.len, sguard = 0;
                  while (sp < send && sguard++ < 100) {
                    var gn = derTLV(b, sp, send);
                    if (!gn) break;
                    if (gn.tag === 0x82) f.san.push(derStr(b, gn.voff, gn.len));
                    sp = gn.next;
                  }
                }
              } else if (eoid === '2.5.29.19') {
                var bc = derTLV(b, valT2.voff, valT2.voff + valT2.len);
                if (bc && bc.tag === 0x30) {
                  var ca = derTLV(b, bc.voff, bc.voff + bc.len);
                  f.isCA = !!(ca && ca.tag === 0x01 && ca.len === 1 && b[ca.voff] !== 0);
                }
              } else if (eoid === '2.5.29.15') {
                var ku = derTLV(b, valT2.voff, valT2.voff + valT2.len);
                if (ku && ku.tag === 0x03 && ku.len >= 2) {
                  f.keyUsage = [];
                  var kbits = (b[ku.voff + 1] << 8) | (ku.len > 2 ? b[ku.voff + 2] : 0);
                  for (var kb = 0; kb < 9; kb++) if (kbits & (0x8000 >> kb)) f.keyUsage.push(X509_KU[kb]);
                }
              }
            }
            ep = ext.next;
          }
        }
      }
      p = t.next;
    }
    return { ok: true, fields: f, der: b };
  }
  function x509Fingerprint(der, algo) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    return subtle.digest(algo, der).then(function (buf) {
      var b = new Uint8Array(buf), out = '';
      for (var i = 0; i < b.length; i++) out += ('0' + b[i].toString(16)).slice(-2) + (i < b.length - 1 ? ':' : '');
      return { ok: true, fp: out.toUpperCase() };
    }, function (e) { return { ok: false, err: String((e && e.message) || e) } });
  }

  
  var SVG_ATTR_MAP = {
    'class': 'className', 'for': 'htmlFor', 'clip-rule': 'clipRule', 'fill-rule': 'fillRule', 'stroke-width': 'strokeWidth',
    'stroke-linecap': 'strokeLinecap', 'stroke-linejoin': 'strokeLinejoin', 'stroke-dasharray': 'strokeDasharray',
    'stroke-dashoffset': 'strokeDashoffset', 'stroke-miterlimit': 'strokeMiterlimit', 'stroke-opacity': 'strokeOpacity',
    'fill-opacity': 'fillOpacity', 'stop-color': 'stopColor', 'stop-opacity': 'stopOpacity', 'font-family': 'fontFamily',
    'font-size': 'fontSize', 'font-weight': 'fontWeight', 'text-anchor': 'textAnchor', 'dominant-baseline': 'dominantBaseline',
    'gradient-transform': 'gradientTransform', 'gradient-units': 'gradientUnits', 'pattern-units': 'patternUnits',
    'view-box': 'viewBox', 'preserve-aspect-ratio': 'preserveAspectRatio', 'xlink:href': 'href', 'xmlns:xlink': null,
    'clip-path': 'clipPath', 'flood-color': 'floodColor', 'flood-opacity': 'floodOpacity', 'color-interpolation-filters': 'colorInterpolationFilters'
  };

  /* Strict allowlists: attributes and style properties that carry no active, loading or layout-affecting behaviour */
  var SVG_SAFE_ATTRS = ('id role tabindex focusable x y x1 y1 x2 y2 cx cy r rx ry fx fy fr width height d points transform ' +
    'viewBox preserveAspectRatio fill fill-opacity fill-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray ' +
    'stroke-dashoffset stroke-miterlimit stroke-opacity opacity visibility display color color-interpolation clip-path clip-rule ' +
    'mask filter marker marker-start marker-mid marker-end markerWidth markerHeight markerUnits orient refX refY ' +
    'offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod patternUnits patternContentUnits patternTransform ' +
    'href xlink:href type attributeName attributeType from to by values dur begin end min max keyTimes keySplines keyPoints ' +
    'calcMode repeatCount repeatDur additive accumulate rotate path text-anchor dominant-baseline font-family font-size font-weight ' +
    'font-style textLength lengthAdjust dx dy lang xml:space in in2 result mode operator radius stdDeviation kernelMatrix order ' +
    'divisor bias k1 k2 k3 k4 surfaceScale specularConstant specularExponent lighting-color numOctaves seed baseFrequency ' +
    'stitchTiles scale xChannelSelector yChannelSelector elevation azimuth limitingConeAngle pointsAtX pointsAtY pointsAtZ').split(' ')
    .reduce(function (o, a) { o[a] = 1; return o; }, {});
  var SVG_SAFE_STYLE_PROPS = ('fill fill-opacity fill-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray ' +
    'stroke-dashoffset stroke-miterlimit stroke-opacity opacity color display visibility font-family font-size font-weight ' +
    'font-style text-anchor dominant-baseline stop-color stop-opacity clip-rule letter-spacing word-spacing text-decoration ' +
    'white-space flood-color flood-opacity lighting-color').split(' ')
    .reduce(function (o, p) { o[p] = 1; return o; }, {});
  var SVG_ALLOWED_TAGS = ('svg g path rect circle ellipse line polyline polygon text tspan defs use symbol marker pattern mask ' +
    'clipPath linearGradient radialGradient stop title desc filter feGaussianBlur feColorMatrix feMerge feMergeNode feOffset ' +
    'feFlood feComposite feBlend feMorphology feDropShadow feTile feTurbulence feDisplacementMap feConvolveMatrix feDiffuseLighting ' +
    'feSpecularLighting fePointLight feDistantLight feSpotLight animate animateTransform animateMotion mpath set view').split(' ')
    .reduce(function (o, t) { o[t.toLowerCase()] = t; return o; }, {});
  function svgToJsx(svg, name) {
    var s = String(svg || '').trim();
    if (!s) return { ok: false, err: 'empty input' };
    if (s.length > 300000) return { ok: false, err: 'SVG over 300 KB' };
    s = s.replace(/^\s*<\?xml[^?]*\?>\s*/, '').replace(/<!DOCTYPE[^>]*>\s*/i, '');
    if (!/^\s*<svg[\s>]/i.test(s)) return { ok: false, err: 'no <svg> root found' };
    if (/\{|\}/.test(s)) return { ok: false, err: 'braces { } would become live JSX expressions; remove them first' };
    if (/<script/i.test(s)) return { ok: false, err: 'script elements are refused' };
    if (/<\s*foreignObject/i.test(s)) return { ok: false, err: 'foreignObject embeds HTML and is refused' };
    if (/<\s*(image|iframe|video|audio|canvas|object|embed|link|style|handler|listener)\b/i.test(s))
      return { ok: false, err: 'elements that load or style external/active content are refused' };
    var tagRe = /<\/?([a-zA-Z][\w:-]*)\b/g, tm;
    while ((tm = tagRe.exec(s)) !== null) {
      var raw = tm[1], canon = SVG_ALLOWED_TAGS[raw.toLowerCase()];
      if (!canon) return { ok: false, err: 'element <' + raw + '> is not on the SVG allowlist' };
      if (canon !== raw) s = s.split('<' + raw).join('<' + canon).split('</' + raw).join('</' + canon);
    }
    s = s.replace(/<!--[\s\S]*?-->/g, '');
    // attribute audit: quoted only, no handlers, no external references
    var attrRe = /\s([^\s=<>"]+)\s*=\s*("[^"]*"|'[^']*')/g, am;
    while ((am = attrRe.exec(s)) !== null) {
      var aName = am[1], aVal = am[2].slice(1, -1);
      if (/^on/i.test(aName)) return { ok: false, err: 'event handler attribute "' + aName + '" is refused' };
      if (/^(src|href|xlink:href)$/i.test(aName) && aVal.trim()[0] !== '#')
        return { ok: false, err: aName + ' must be an internal #fragment, not "' + aVal.slice(0, 40) + '"' };
      if (/(javascript|vbscript)\s*:/i.test(aVal)) return { ok: false, err: 'script URLs are refused' };
      if (/url/i.test(aVal)) {
        var uv = aVal.trim();
        if (!/^url\(\s*['"]?#[\w-]+['"]?\s*\)$/.test(uv))
          return { ok: false, err: 'url() references must be internal url(#id) only' };
      }
      if (/@import|expression\s*\(/i.test(aVal)) return { ok: false, err: 'style imports and expressions are refused' };
      if (am[2][0] === "'" && aVal.indexOf('"') >= 0) return { ok: false, err: 'single-quoted values containing double quotes cannot be converted safely' };
      var aLow = aName.toLowerCase();
      var known = SVG_ATTR_MAP.hasOwnProperty(aName) || SVG_SAFE_ATTRS[aName] || aLow === 'style' || aLow === 'xmlns' || /^xmlns:\w+$/.test(aLow) || /^aria-[\w-]+$/.test(aLow) || /^data-[\w-]+$/.test(aLow);
      if (!known) return { ok: false, err: 'attribute "' + aName + '" is not on the SVG allowlist' };
    }
    var unquoted = /<\w[^>]*\s[^\s=<>"]+\s*=\s*(?![""'])[^\s>]/.exec(s);
    if (unquoted) return { ok: false, err: 'unquoted attribute values are not valid JSX: ' + unquoted[0].slice(0, 50) };
    // transform
    s = s.replace(/<svg([^>]*)>/i, function (m, attrs) {
      return '<svg' + attrs.replace(/\sxmlns(:\w+)?="[^"]*"/g, '') + '>';
    });
    try {
    s = s.replace(/\s([a-zA-Z_:][-\w:.]*)="([^"]*)"/g, function (m, attr, val) {
      if (attr === 'style') {
        var pairs = val.split(';').map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) {
          var i = p.indexOf(':');
          if (i < 0) return null;
          var rawProp = p.slice(0, i).trim();
          if (!SVG_SAFE_STYLE_PROPS[rawProp]) throw new Error('style property "' + rawProp + '" is not on the allowlist');
          var prop = rawProp.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); });
          var v = p.slice(i + 1).trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          return prop + ": '" + v + "'";
        }).filter(Boolean);
        return ' style={{' + pairs.join(', ') + '}}';
      }
      var mapped = SVG_ATTR_MAP.hasOwnProperty(attr) ? SVG_ATTR_MAP[attr] : attr;
      if (mapped === null) return '';
      if (mapped !== attr) return ' ' + mapped + '="' + val + '"';
      return m;
    });
    } catch (e) { return { ok: false, err: String(e.message || e) }; }
    s = s.replace(/='([^']*)'/g, '="$1"');
    var comp = /^[A-Za-z_$][\w$]*$/.test(name || '') ? name : 'SvgIcon';
    return { ok: true, out: 'export function ' + comp + '(props) {\n  return (\n    ' + s.split('\n').join('\n    ') + '\n  );\n}\n', name: comp };
  }

  /* DNS record types reference (static, no lookup) */
  var DNS_RECORDS = [
    ['A', 'Maps a name to an IPv4 address.'],
    ['AAAA', 'Maps a name to an IPv6 address.'],
    ['CNAME', 'Aliases one name to another; no other records may sit at the same name.'],
    ['MX', 'Mail exchangers for the domain, with priority numbers.'],
    ['TXT', 'Free text: SPF, DKIM selectors, domain verification tokens.'],
    ['NS', 'Which nameservers are authoritative for the zone.'],
    ['SOA', 'Start of authority: primary server, contact, serial, timers.'],
    ['PTR', 'Reverse lookup: address back to a name (in-addr.arpa / ip6.arpa).'],
    ['SRV', 'Host and port for a named service, with priority and weight.'],
    ['CAA', 'Which certificate authorities may issue for the domain.'],
    ['CNAME flattening / ALIAS', 'Provider-specific way to alias at the zone apex; not standard.'],
    ['DS', 'Delegation signer: hash of the child zone DNSKEY, for DNSSEC.'],
    ['DNSKEY', 'Public keys used to verify DNSSEC signatures.'],
    ['RRSIG', 'A DNSSEC signature over a record set.'],
    ['NSEC / NSEC3', 'DNSSEC proof that a name does not exist.'],
    ['TLSA', 'DANE: pins a certificate or key for a service.'],
    ['SVCB / HTTPS', 'Modern service binding: endpoints, ports, ECH and hints for HTTPS.'],
    ['CAA; issue vs issuewild', 'issue covers the plain name, issuewild covers wildcards.']
  ];

  var STR = {
    en: {
      wbJs: "JavaScript scratchpad",
      wbJsDesc: "Run a snippet in a fresh, isolated QuickJS engine. Shows console output and the last value. Synchronous JavaScript only: no network, browser APIs, filesystem, shell, npm or Node.js. Up to 32,768 characters. Ctrl/⌘ + Enter to run.",
      wbJsInput: "JavaScript source",
      wbRunJs: "Run JavaScript",
      wbStop: "Stop",
      wbRunning: "Running…",
      wbLog: "Console",
      wbResult: "Result",
      wbError: "Error",
      wbJsEmpty: "Enter a JavaScript snippet first.",
      wbJsSize: "The snippet exceeds 32,768 characters.",
      wbJsTimeout: "The run timed out and was stopped.",
      wbEngine: "Could not start the engine. Connect once to load it, then try again.",
      wbFormat: "Could not display this value.",
      wbNoOutput: "Done. No console output or final value.",
      wbStopped: "Run stopped.",
      wbSql: "SQLite workbench",
      wbSqlDesc: "Open a SQLite snapshot, create a blank database or start with sample data. SQL runs on a copy in browser memory, never on the original. Export the copy to keep your edits. No server connection. Ctrl/⌘ + Enter to run.",
      wbOpen: "Open SQLite file (up to 32 MiB)",
      wbSqlInput: "SQLite query or script",
      wbNew: "New empty database",
      wbSample: "Load sample database",
      wbRunSql: "Run SQL",
      wbPlan: "Query plan",
      wbDb: "Download database copy",
      wbTables: "Tables and views:",
      wbNoTables: "None",
      wbFileSize: "Choose a SQLite file between 100 bytes and 32 MiB.",
      wbFileFormat: "This is not a standard SQLite database file.",
      wbFileMode: "This is a WAL-mode database. Create a standalone SQLite backup in its original application first.",
      wbNoDb: "Open or create a database first.",
      wbEmptySql: "Enter SQL first.",
      wbSqlSize: "The script exceeds 65,536 characters.",
      wbPlanSelect: "Start with SELECT or WITH. The plan shows the first statement without running it.",
      wbSqlEngine: "Could not start SQLite. Open it once while connected, then try again.",
      wbSqlTimeout: "SQLite timed out. The in-memory copy was discarded; reopen the file or sample.",
      wbSqlStopped: "SQLite stopped. The in-memory copy was discarded.",
      wbFileRead: "Could not read the file.",
      wbOpened: "Database ready.",
      wbSaved: "Database copy prepared for download.",
      wbPartial: "Earlier statements may already have changed the in-memory copy.",
      wbStatements: "Statements run: {n}.",
      wbOmitted: "Result sets not shown: {n}.",
      wbSet: "Statement {n}",
      wbRows: "Showing {n} of {total} rows.",
      wbCellsCut: "Some columns or values were shortened.",
      wbCsv: "Download preview CSV (spreadsheet-safe)",
      wbReplace: "Replace this in-memory database? Export a copy first if you want to keep your edits.",
      srShow: "Show original (local)",
      srTitle: "Coding session redactor",
      srIntro: "Open a UTF-8 JSONL session, such as a Claude Code log, or paste it below. Scanning and export happen on your device. Nothing is uploaded.",
      srWarn: "Detection is best-effort. It checks common keys, tokens, sensitive string fields, emails, IPs, internal hosts and home paths. It can miss private text, encoded data and values split across fields. Review the entire export before you share it.",
      srFile: "Open session file",
      srInput: "Paste session JSONL here",
      srGo: "Scan for sensitive data",
      srClear: "Clear session",
      srReading: "Reading file…",
      srReadError: "Could not read this file as UTF-8 text.",
      srLarge: "Session exceeds the 2 MB limit.",
      srBad: "Line {n} is not a JSON object. Nothing was exported.",
      srMany: "More than 3,000 matches. Split the session into smaller files.",
      srEmpty: "Provide at least one session record.",
      srSummary: "{r} records · {n} matches",
      srMatch: "#{i} · {t} · line {l} · {n} chars",
      srReview: "Review suggested redactions",
      srHelp: "All matches start selected. Uncheck only if you want the original value to stay in the export.",
      srPreview: "Export preview",
      srDownload: "Download reviewed JSONL",
      title: 'Developer tools', intro: 'Small utilities for everyday programming. Everything runs on your device; nothing is sent anywhere.',
      json: 'JSON formatter and validator', jsonD: 'Paste JSON, then format it with two-space indentation, minify it, or check it is valid.',
      b64: 'Base64 encode / decode', b64D: 'UTF-8 safe: Arabic and emoji encode and decode correctly.',
      url: 'URL encode / decode', urlD: 'Percent-encode text for a URL query, or decode it back.',
      uuid: 'UUID v4 generator', uuidD: 'Random RFC 4122 version 4 identifiers, from the browser crypto source.',
      uuidNil: 'Nil UUID', uuidMax: 'Max UUID',
      unix: 'Unix timestamp converter', unixD: 'Seconds (or milliseconds) to a date, or a date back to a timestamp.',
      fmt: 'Format', min: 'Minify', validate: 'Validate', enc: 'Encode', dec: 'Decode', gen: 'Generate',
      toDate: 'To date', toTs: 'To timestamp', phText: 'Type or paste here', phTs: 'e.g. 1700000000', phDate: 'e.g. 2023-11-14T22:13:20Z',
      errJSON: 'Invalid JSON: ', errB64: 'Not valid Base64: ', errURL: 'Could not decode: ', errTs: 'Not a timestamp: ', errDate: 'Not a date: ',
      msNote: 'read as milliseconds', secNote: 'read as seconds',
      re: 'Regex tester', reD: 'Test a JavaScript regular expression against text. Up to 100 matches shown.', rePh: 'pattern, e.g. (\\d+)-(\\d+)', reFlags: 'flags (gim)', test: 'Test', reErr: 'Bad pattern: ', reNone: 'No matches.', reMore: 'first 100 shown',
      col: 'Colour converter', colD: 'Accepts #rgb, #rrggbb, rgb(r,g,b) or hsl(h,s%,l%); shows hex, RGB and HSL.', colPh: 'e.g. #0b5c7a or rgb(11,92,122)', conv: 'Convert', colErr: 'Unrecognised colour: ',
      dif: 'Text diff', difD: 'Compare two texts or files. Side by side or unified, changed words highlighted, optional ignore whitespace or case. Runs on your device.', difA: 'First text', difB: 'Second text', compare: 'Compare', difErr: 'Diff failed: ',
      search: 'Search tools', noMatch: 'No matching tools.', copy: 'Copy', copied: 'Copied', fav: 'Pin', unfav: 'Unpin',
      added: 'added', removed: 'removed', difIgS: 'Ignore whitespace', difIgC: 'Ignore case', difSbs: 'Side by side', difUni: 'Unified', difFileA: 'Load first file', difFileB: 'Load second file', difSame: 'The texts are identical.', difChg: 'changed lines', difSw: 'Swap',
      jwt: 'JWT decoder', jwtD: 'Decodes the header and payload of a JSON Web Token and shows the time claims as dates. The signature is NOT verified: decoded does not mean trusted.', jwtPh: 'paste a JWT', dec2: 'Decode', jwtErr: 'Not a JWT: ', jwtSigned: 'signature present (not verified)', jwtUnsigned: 'no signature segment', jwtHeader: 'Header', jwtPayload: 'Payload',
      hash: 'Hash generator', hashD: 'SHA-1, SHA-256, SHA-384 and SHA-512 of any text, from the browser crypto module.', hashPh: 'text to hash', hashBtn: 'Hash', hashErr: 'Hash failed: ',
      base: 'Number base converter', baseD: 'Decimal, hex (0x..), binary (0b..) and octal (0o..), arbitrary size via BigInt.', basePh: 'e.g. 255 or 0xff or 0b1111', baseBtn: 'Convert', baseErr: 'Not a number: ',
      cron: 'Cron expression helper', cronD: 'Five fields (minute hour day-of-month month day-of-week). Supports *, lists, ranges, steps and month/day names; shows the next runs in your local time. When both day fields are restricted, standard cron OR applies.', cronPh: 'e.g. */15 9-17 * * MON-FRI', cronBtn: 'Show next runs', cronErr: 'Bad cron: ', cronNext: 'Next runs (local time):',
      csv: 'CSV \u2194 JSON converter', csvD: 'RFC 4180 parsing with delimiter auto-detection (comma, semicolon, tab). First row is the header.', csvPh: 'CSV here, or a JSON array of objects', toJSON: 'CSV to JSON', toCSV: 'JSON to CSV', csvErr: 'Convert failed: ',
      hent: 'HTML entities', hentD: 'Escape text for HTML (named entities), escape everything non-ASCII as numeric entities, or decode entities back.', hentPh: 'text to escape or decode', henc: 'Escape', hencAll: 'Escape all', hdec: 'Decode', hentErr: 'Failed: ',
      pw: 'Password generator', pwD: 'Cryptographically random passwords, unbiased, with at least one character from every selected set.', pwLen: 'Length (4-256)', pwLower: 'a-z', pwUpper: 'A-Z', pwDigits: '0-9', pwSymbols: 'symbols', pwBtn: 'Generate', pwErr: 'Could not generate: ',
      lorem: 'Lorem ipsum generator', loremD: 'Placeholder paragraphs for layouts and mockups.', loremN: 'Paragraphs (1-20)', loremBtn: 'Generate', loremErr: 'Could not generate: ',
      tstat: 'Word counter and text statistics', tstatD: 'Characters, characters without spaces, words, lines, sentences and UTF-8 bytes, counted live.', tstatPh: 'paste or type text', tstatErr: '',
      jesc: 'JSON string escape / unescape', jescD: 'Escape a string for embedding in JSON, or unescape a JSON string body (without the surrounding quotes).', jescPh: 'string body', jescBtn: 'Escape', junesBtn: 'Unescape', jescErr: 'Bad escape: ',
      slug: 'Slug generator', slugD: 'URL-friendly slugs: Latin diacritics stripped, Arabic letters kept, everything else becomes dashes.', slugPh: 'e.g. Hello World! 2026', slugBtn: 'Generate', slugErr: 'Could not slugify: ',
      ai: 'AI regex explainer (experimental)', aiD: 'Explains a regular expression in plain language with a small open model (Llama 3.2, 1B) running entirely in your browser over WebGPU. The model downloads once (about 880 MB) and is cached on your device; nothing is sent anywhere.', aiPh: 'pattern, e.g. ^(\\w+)@(\\w+)$', aiFlags: 'flags (gim)', aiBtn: 'Explain',
      aiNoGpu: 'This tool needs a browser with WebGPU (current Chrome, Edge, Firefox or Safari on a device with GPU access). Everything else on this page works without it.', aiLoading: 'Preparing the model: ', aiFirst: 'First use downloads about 880 MB and can take several minutes.', aiNote: 'AI output can be wrong; treat it as a hint, not documentation.', aiErr: 'AI explanation failed: ',
      md: 'Markdown preview', mdD: 'Live preview of a safe Markdown subset: headings, bold, italic, strikethrough, code, fenced blocks, links, lists, quotes and horizontal rules. Raw HTML is always escaped, so nothing here can inject markup.', mdPh: '# type Markdown here',
      yml: 'YAML \u2194 JSON converter', ymlD: 'Converts a YAML subset (maps and lists by indentation, scalars, quoted strings, comments) to JSON, and any JSON to YAML. No flow style, anchors or multi-document files.', ymlPh: 'YAML here, or a JSON value', ymlToJSON: 'YAML to JSON', ymlToYAML: 'JSON to YAML', ymlErr: 'Convert failed: ',
      hmac: 'HMAC generator', hmacD: 'Keyed hash (HMAC) with SHA-256, SHA-384 or SHA-512, from the browser crypto module. Keys never leave your device.', hmacKey: 'secret key', hmacPh: 'message', hmacBtn: 'Compute HMAC', hmacErr: 'HMAC failed: ',
      ids: 'ULID and nanoid generator', idsD: 'ULID: 26 characters, time-sortable, Crockford base32. nanoid: URL-safe random ID, 21 characters by default.', idsULID: 'New ULID', idsNano: 'New nanoid', idsLen: 'length (1-256)', idsErr: 'Could not generate: ',
      cidr: 'CIDR / subnet calculator', cidrD: 'IPv4 address with a prefix (192.168.1.10/24): network, mask, wildcard, broadcast, host range and counts.', cidrPh: 'e.g. 10.0.0.37/20', cidrBtn: 'Calculate', cidrErr: 'Bad input: ',
      jp: 'JSONPath tester', jpD: 'Query JSON with a JSONPath subset: $ . [] [n] [-n] [*] .. and slices [a:b]. No filters or scripts.', jpDoc: 'JSON document', jpPh: 'e.g. $.store.book[*].title', jpBtn: 'Query', jpErr: 'Query failed: ',
      dd: 'Date difference', ddD: 'Calendar-aware difference between two dates: years, months, days, total days, weeks and weekdays.', ddA: 'From (YYYY-MM-DD)', ddB: 'To (YYYY-MM-DD)', ddBtn: 'Compare', ddErr: 'Bad dates: ',
      chm: 'chmod calculator', chmD: 'Octal (755, 4755) to symbolic (rwxr-xr-x) and back, including setuid, setgid and sticky.', chmPh: 'e.g. 755 or rwxr-xr-x', chmBtn: 'Convert', chmErr: 'Bad permissions: ',
      asc: 'ASCII table', ascD: 'Codes 0-127 in decimal, hex and binary. Type to filter by code, hex or character name.', ascPh: 'filter, e.g. LF or 0x41 or a', ascBtn: 'Show', ascErr: 'Nothing found: ',
      sql: 'SQL formatter', sqlD: 'Uppercases keywords, breaks lines at clauses, indents subqueries. Strings and comments are kept as written. Dialect-neutral.', sqlPh: 'paste SQL here', sqlBtn: 'Format', sqlErr: 'Could not format: ',
      tz: 'Time zone compare', tzD: 'Convert one local time to several zones, with daylight saving applied. Zones are IANA names such as Europe/London, one per line.', tzTime: 'Local time (YYYY-MM-DD HH:MM)', tzFrom: 'From zone, e.g. Europe/London', tzTo: 'To zones, one per line', tzBtn: 'Convert', tzErr: 'Could not convert: ',
      ts: 'JSON to code models', tsD: 'Generates typed models from a JSON sample: TypeScript interfaces, Go structs, Python dataclasses, Pydantic models, Zod schemas or C# classes. Arrays of objects are merged; missing keys become optional.', tsPh: 'paste a JSON sample', tsRoot: 'Root type name', tsBtn: 'Generate', tsErr: 'Could not generate: ',
      qr: 'QR code generator', qrD: 'Made in your browser. Download as SVG. Nothing is sent anywhere.', qrPh: 'text or link to encode', qrBtn: 'Make QR code', qrErr: 'Could not make QR code: ', qrDl: 'Download SVG', qrInfo: 'Version {v}, {n}x{n} modules, mask {m}',
      sq3: 'SQLite viewer', sq3D: 'Open a .sqlite or .db file, browse tables and run SQL. The file never leaves your device. The engine (sql.js, MIT) loads on first use, then works offline.', sq3File: 'Open database file', sq3New: 'New empty database', sq3Run: 'Run', sq3Csv: 'Download CSV', sq3Db: 'Download database', sq3Loading: 'Loading engine...', sq3Err: 'Error: ', sq3Tables: 'Tables: ', sq3None: '(none)', sq3Rows: ' rows', sq3Cut: ' (showing first 1000)', sq3Done: 'Done. Changes: ',
      db: 'DBML to ER diagram', dbD: 'Write your schema in DBML: Table, Ref, Enum. Get an ER diagram you can download as SVG, plus PostgreSQL CREATE statements. Runs on your device.', dbBtn: 'Draw diagram', dbSqlBtn: 'Make SQL', dbDl: 'Download SVG', dbErr: 'DBML error: ',
      jg: 'JSON graph viewer', jgD: 'Draws JSON as linked boxes. Click a box title to fold or unfold it, click a row to see its path. Runs on your device.', jgBtn: 'Draw graph', jgFold: 'Fold all', jgUnfold: 'Unfold all', jgDl: 'Download SVG', jgSearch: 'Find key or value', jgErr: 'Invalid JSON: ', jgPathLbl: 'Path: ',
      mm: 'Mermaid editor', mmD: 'Write Mermaid text, see the diagram. Flowchart, sequence, ER, Gantt, state and class diagrams. Download as SVG. The engine (Mermaid, MIT) loads on first use, then works offline. Nothing is sent anywhere.', mmBtn: 'Render', mmDl: 'Download SVG', mmErr: 'Mermaid error: ', mmLoad: 'Loading engine...', mmSample: 'Sample',
      oa: 'OpenAPI validator', oaD: 'Paste an OpenAPI 3.x or Swagger 2.0 spec (JSON or YAML). Checks structure, path parameters, responses, duplicate IDs, $ref links and security names, then lists the endpoints. Runs on your device.', oaBtn: 'Validate', oaErr: 'Cannot read spec: ', oaValid: 'Valid. ', oaInvalid: 'Not valid. ', oaCount: ' errors, ', oaWarn: ' warnings', oaEps: 'Endpoints', oaNoIssues: 'No problems found.',
      dlD: 'Or paste SQL (CREATE TABLE, ALTER TABLE ... FOREIGN KEY, CREATE TYPE ... ENUM; PostgreSQL, MySQL or SQLite) and convert it to DBML. Other statements are ignored.', dlBtn: 'Convert SQL to DBML', dlErr: 'SQL import error: ', dlOk: ' tables, ', dlRefs: ' relationships.',
      cs: 'Connection string parser', csD: 'Paste a MySQL, MariaDB or PostgreSQL connection string (URL, JDBC, libpq keywords or key=value;) to split it into fields, or fill the fields to build every format. Nothing leaves your device.', csIn: 'Connection string', csParse: 'Parse', csEngine: 'Database', csHost: 'Host (comma-separate several)', csPort: 'Port (one per host, comma-separated)', csUser: 'User', csPass: 'Password', csDb: 'Database name', csParams: 'Options, one key=value per line', csMask: 'Hide password in the output', csErr: 'Cannot read the string: ', csFmt: 'Detected format: ',
      dsm: 'Disassembler and ELF/PE viewer', dsmD: 'Paste machine code as hex, or open an ELF or PE file. Shows the headers, then disassembles with Capstone (compiled to WebAssembly, runs offline). Raw hex needs the right architecture selected; a file sets it for you.', dsmHex: 'Hex bytes', dsmFile: 'ELF or PE file', dsmArch: 'Architecture', dsmSyn: 'Syntax', dsmBase: 'Base address (hex)', dsmFrom: 'Disassemble from', dsmRaw: 'Start of file / pasted bytes', dsmEntry: 'Entry point', dsmGo: 'Disassemble', dsmNeed: 'Paste hex bytes or open a file first.', dsmBadHex: 'Hex problem: ', dsmNone: 'Nothing decoded. Check the architecture and the start offset.', dsmErr: 'Could not load the engine: ', dsmLoading: 'Loading the engine...', dsmCount: ' instructions (stops at 5000; file input reads 4096 bytes at most).', dsmNoArch: 'This machine type is not supported by the disassembler. Headers are shown only.',
      vb: 'Vector search benchmark', vbDesc: 'Enter your embedding size and how many vectors you will store. A real benchmark runs here in a Web Worker: an exact flat scan against a small HNSW index, both in plain JavaScript. It reports query latency, an estimated memory use, where HNSW starts to win, and whether to use a flat scan (sqlite-vec, or pgvector without an index) or an ANN index (pgvector HNSW).', vbWarn: 'These numbers describe this browser and this device, not a server. Use them to compare the two methods and to see the shape of the curves, not as latency promises for production.', vbD1: 'Dimensions', vbN: 'Vector count (target)', vbBud: 'Latency budget per query (ms, on your server)', vbTime: 'Max benchmark time (seconds)', vbGo: 'Run benchmark', vbStop: 'Stop', vbAt: 'At ', vbVec: ' vectors, ', vbDim: 'dimensions', vbFlat: 'flat scan', vbExtra: 'extrapolated', vbMem: 'Memory: ', vbMemV: 'vectors', vbMemG: 'HNSW graph', vbMemNote: 'computed for float32 and M=16, not measured', vbCross: 'Crossover (HNSW faster than flat): about ', vbVecs: 'vectors', vbMeasured: 'measured', vbNoCross: 'not reached in the tested range', vbRecall: 'HNSW recall@10: ', vbRecallAt: 'at n=', vbRecallNote: ' (ef=100, M=16, random data, which is harder for HNSW than real embeddings)', vbPickFlat: 'A flat (exact) scan is estimated to fit your %b ms budget at this size. sqlite-vec (brute force only, it has no ANN index yet) or pgvector without an index is enough, with exact results.', vbPickAnn: 'A flat scan is estimated to be over your %b ms budget at this size. Use an ANN index: pgvector with HNSW. sqlite-vec has no ANN index yet, so it would stay a full scan.', vbBuild: 'HNSW build', vbHonest: 'Method: synthetic random unit vectors, cosine similarity, 30 queries per size (median), top-10. Sizes double until the time limit; larger sizes are extrapolated (flat: linear in n, HNSW: logarithmic). A server with SIMD, parallel scans or quantisation will be faster; the shape of the comparison is what carries over. sqlite-vec is brute-force only and pgvector is exact by default with optional HNSW and IVFFlat indexes, per their own documentation.', vbBad: 'Check the inputs: dimensions 2 to 4096, count at least 1000, positive budget, time at least 5 seconds.', vbNoWorker: 'This browser has no Web Worker support.', vbRunning: 'Running...', vbFew: 'Too little time for two sizes. Raise the time limit or lower the dimensions.', vbCutMsg: 'Done. Stopped doubling at the time limit; the rest is extrapolated.', vbDone: 'Done.', vbStopped: 'Stopped.', vbErr: 'Benchmark error: ',
      rd: 'Safe to paste into AI?', rdD: 'Paste text with logs, configs or code. Secrets are replaced with stable placeholders such as [KEY_1] or [HOST_2]. Paste the AI reply into the second box and the real values go back in. Everything runs in this page, offline. The same value always gets the same placeholder.', rdWarn: 'Detection is regex plus an entropy check, so it can miss things (names, plain passwords in prose, hostnames without an internal suffix) and can flag harmless strings. Read the result before you paste it anywhere.', rdIn: 'Text to clean', rdPh: 'Paste logs, config or code here', rdEnt: 'Also flag random-looking strings (entropy check)', rdDom: 'Extra internal domains, one per line (hosts under them become HOST_n)', rdGo: 'Redact', rdCopy: 'Copy', rdClear: 'Forget mapping', rdOut: 'Cleaned text', rdFound: 'Replaced ', rdCheck: 'Check the text, then copy it.', rdNone: 'Nothing sensitive found. Still read it before you paste.', rdChars: 'chars', rdSave: 'Save mapping (JSON)', rdLoad: 'Load mapping', rdLoaded: 'Mapping loaded, entries: ', rdBadMap: 'That file is not a mapping saved by this tool.', rdCleared: 'Mapping cleared.', rdMapNote: 'The mapping holds the real secrets. It lives only in this page until you save it; a saved file is plain text, so keep it private. Never paste it to an AI.', rdReplyH: 'AI reply', rdReply: 'AI reply', rdReplyPh: 'Paste the AI reply here', rdRestoreGo: 'Restore real values', rdBack: 'Restored reply', rdRestored: 'Placeholders restored: ', rdUnknown: 'Unknown placeholders left as they are: ', rdNoMap: 'There is no mapping yet, so run Redact first',
      ac: 'Agent cost simulator', acD: 'Math only, no AI. Each turn the agent re-sends the whole conversation, so the bill grows faster than the turn count. Set the shape of a run, pick a model and a cache mode, and add events to see where one cache break, one idle gap or one huge tool output can double a turn or the whole bill.', acDate: 'Prices as of', acAdd: 'Add model row', acPriceNote: 'USD per million tokens, standard short-context rates copied from the vendor pricing pages on the date shown (Anthropic: platform.claude.com/docs/en/about-claude/pricing; OpenAI: developers.openai.com/api/docs/pricing). Edit any value. Prices change and long-context or batch tiers differ, so check your own contract.', acModel: 'Model', acMode: 'Cache', acModeShort: 'cache, short TTL', acModeLong: 'cache, long TTL', acModeNone: 'no cache', acEv: 'Events', acEvH: 'Events, one per line: "break 20" (cache prefix changes at turn 20), "gap 8 15" (15 idle minutes before turn 8), "log 12 60000" (a 60000-token tool output arrives at turn 12). Lines starting with # are ignored.', acEvBad: 'Cannot read these event lines: ', acBad: 'Check the numbers: turns 1 to 2000, everything else zero or more.', acTurns: 'turns', acNoEv: 'without events ', acFinal: 'Context at the end: ', acTok: 'tokens', acBigCtx: 'That is past 200k tokens, where many models charge higher long-context rates not modelled here', acTurn: 'Turn ', acPrev: 'the turn before', acThat: 'on that turn', acRun: 'over the whole run', acNoSpike: 'No turn costs double the turn before it.', acHonest: 'Model: each turn pays input for the whole prefix plus the new tool output, plus the output tokens. With a cache, the old prefix is a cache read and only new tokens are cache writes. A cache break or an idle gap longer than the cache lifetime rewrites the whole prefix at the cache-write price. A big log is paid once as new input and then sits in every later prefix. The numbers are estimates from your inputs, not a bill; tokenisers, thinking tokens and tool-call overhead differ.', acGo: 'Simulate', acTurnsL: 'Turns', acSysL: 'System + tools tokens', acUserL: 'First message tokens', acToolL: 'Tokens per tool output', acOutL: 'Output tokens per turn', acGapL: 'Normal pause between turns (min)',
      ar: 'Routing savings calculator', arD: 'Send easy requests to a cheap model and hard ones to a strong model. This compares the blended cost with using the strong model for everything. It uses the price table above. No proxy is involved; it only does the arithmetic.', arStrong: 'Strong model', arCheap: 'Cheap model', arReq: 'Requests', arIn: 'Input tokens each', arOutT: 'Output tokens each', arEasy: 'Easy share %', arEsc: 'Easy requests that fail and rerun on strong %', arRt: 'Router cost, USD per 1000 requests', arGo: 'Calculate', arBad: 'Check the numbers: shares between 0 and 100, everything else zero or more.', arSingle: 'Strong model only ', arRouted: 'Routed ', arSaved: 'Saved ', arBreak: 'Savings reach zero if this share of easy requests escalate: ', arLoss: 'At these settings routing costs more than using the strong model alone.', arHonest: 'Uses plain input and output prices, no caching or batch discounts. Quality is not modelled: the savings only hold if the cheap model answers the easy requests well enough.',
      mcl: 'MCP tool lockfile', mclD: 'Paste the result of an MCP tools/list. Each tool (name, description, input schema) is canonicalised and hashed with SHA-256, and you get a lockfile to commit. Later, paste a new tools/list and the old lockfile to see what changed, as a diff you can drop into a pull request. Descriptions and schemas are also scanned for hidden Unicode, instruction-like phrasing and URLs.', mclLimit: 'This page cannot connect to MCP servers, so it cannot reach local stdio servers. Get the tools/list output yourself and paste it here. The flags are heuristics: a clean result is not proof that a server is safe, and a flag is not proof that it is malicious. Nothing is uploaded.', mclIn: 'tools/list JSON', mclSrv: 'Server label (optional)', mclFull: 'Store full descriptions and schemas in the lockfile (readable pull request diffs; the hashes are always stored)', mclMake: 'Make lockfile', mclDl: 'Download', mclLockOut: 'Lockfile', mclCheckH: 'Check against a lockfile', mclLockIn: 'Lockfile JSON', mclLockPh: 'Paste the committed mcp-tools.lock.json here', mclCheck: 'Compare', mclBadLock: 'The lockfile is not valid JSON.', mclTools: 'tools', mclFlagsN: 'flags', mclHeur: 'Flags are heuristics and are not complete. Hash changes are exact.', agf: 'Architecture graph', agfD: 'Drop a code folder or a zip. The page reads import statements, builds a module dependency graph, finds circular dependencies, and writes a short, fixed-size summary (modules, links, most-depended-on files, cycles, outside packages) that you can paste into an AI coding tool. Files are read in this page and never uploaded.', agfLimit: 'Limits: imports are found with regex parsers, not a full syntax parser, so dynamic imports, generated code and some path aliases are missed. Languages: JavaScript/TypeScript, Python, Go, Rust, Java/Kotlin, C/C++, Ruby, PHP (all with local resolution) and C# (imports listed only, no links between files). A full code-intelligence server with a graph database and per-commit updates needs a long-running server, so it cannot run in a static page.', agfFolder: 'Code folder', agfZip: 'Or a .zip file', agfDepth: 'Folder depth', agfView: 'View', agfMod: 'Folders', agfFile: 'Files', agfBud: 'Summary size (tokens, approximate)', agfSum: 'Summary to paste', agfTooMany: 'Too many files for the file view, showing folders.', agfLines: 'lines', agfImports: 'Imports', agfImportedBy: 'Imported by', agfExt: 'Outside packages', agfFiles: 'files', agfEdges: 'links', agfCycles: 'cycles', agfExtN: 'outside packages', agfSkipped: 'Skipped (too large): ', agfNone: 'No supported source files found.', agfReading: 'Reading files...', agfZipErr: 'Could not read the zip: ', agfHonest: 'Click a circle to show what it imports (red) and what imports it (blue). Scroll to zoom and drag to pan. The token count is an estimate.', cpc: 'Cost per accepted change', cpcD: 'Drop Claude Code session logs (JSONL) and the output of git log. Every model call in the log is priced from its logged tokens (input, output, cache reads, cache writes) using a dated price table you can edit, then assigned to the commit made after it, so you see what each commit cost and the average per commit. Everything stays in this page.', cpcLimit: 'This is an estimate, not a bill: it is logged token counts times the prices below. Calls are assigned to the next commit by time, so work done in parallel or on another branch is mixed in. Only Claude Code logs are supported, in the format observed by the community (the vendor does not document it) and checked here only against sample logs built from that description. Codex logs are not supported. Logs are at ~/.claude/projects/.', cpcLog: 'Claude Code session log (JSONL)', cpcLogFile: 'Session log files (.jsonl)', cpcGit: 'git log output', cpcGitFile: 'git log output file', cpcGitHow: 'Run this in the repository (add a branch name such as main to count only commits that reached it, which is what accepted means here) and paste the output:', cpcDate: 'Prices dated', cpcMapH: 'Price row used for each model in the log (pick one if it says no price):', cpcNoPrice: '(no price)', cpcCalls: 'calls', cpcGo: 'Calculate', cpcNoCalls: 'No priced-looking assistant calls found in the log.', cpcNoGit: 'No commits found. Expected lines of hash, tab, ISO date, tab, subject.', cpcTotal: 'in total', cpcPer: 'per commit with activity', cpcCommits: 'commits', cpcAfter: 'After the last commit (never committed or still in progress): ', cpcBad: 'unreadable lines', cpcUnpriced: 'Not priced (counted as zero): ', clxTitle: 'Calculators', clxAll: 'All calculators', clxBack: 'All tools',
      fcm: 'Folder compare', fcmD: 'Pick two folders and see which files differ, exist on one side only, or match. Click a different file to see a text diff or the first differing bytes. Files are read on your device and never uploaded.', fcmNote: 'Chromium browsers (Chrome, Edge, Brave) use the File System Access folder picker. Other browsers fall back to a folder upload picker, which also stays on your device.', fcmPickA: 'Choose folder A', fcmPickB: 'Choose folder B', fcmIgn: 'Ignore .git, node_modules and .DS_Store', fcmGo: 'Compare', fcmFilter: 'Show', fcmAll: 'All', fcmDiff: 'Different', fcmOnlyA: 'Only in A', fcmOnlyB: 'Only in B', fcmSame: 'Identical', fcmPath: 'Path', fcmStatus: 'Status', fcmNeed: 'Choose both folders first.', fcmBusy: 'Comparing ', fcmFiles: ' files: ', fcmCap: 'Showing ', fcmFirst: 'First difference at byte ', fcmErr: 'Folder compare error: ', fcmTooMany: 'More than 20000 files in a folder. Pick a smaller one.',
      mk: 'Mock data generator', mkD: 'One field per line as name:type. Types: id, uuid, first, last, name, email, int(min,max), float(min,max,decimals), bool, date(from,to), city, country, company, word, phone, ip, pick(a,b,c). Same seed gives the same data.', mkRows: 'Rows', mkSeed: 'Seed', mkTable: 'SQL table name', mkBtn: 'Generate', mkErr: 'Could not generate: ', mkDl: 'Download',
      caseC: 'Case converter', caseD: 'One name in every convention: camelCase, PascalCase, snake_case, kebab-case, UPPER_SNAKE, Title and lower case.', casePh: 'e.g. user first name', caseBtn: 'Convert', caseErr: 'Could not convert: ',
      hcModel: "model", hcInput: "input", hcCacheRead: "cache read", hcWShort: "write (short)", hcWLong: "write (long)", hcOutput: "output", hcTtlShort: "short TTL min", hcTtlLong: "long TTL min", hcW5: "write (5 min)", hcW1h: "write (1 h)", hcRemove: "remove", hcCommit: "commit", hcSubject: "subject", hcCalls: "calls", hcCost: "est. cost", hcMatch1: " match", hcMatchN: " matches",
      chn: "Chain", chnD: "Link tools in a row. Paste text once, add steps, and the output of each step feeds the next one. Example: decode Base64, format the JSON, then hash it. Share the whole chain as a link. Nothing leaves this page, and the single tools are unchanged.", chnIn: "Input text", chnInPh: "Paste or type the text to start with", chnFile: "Load input from a file", chnAdd: "Add step", chnAddPick: "Choose a step...", chnPreset: "Start from an example", chnPresetPick: "Examples...", chnP1: "Base64 to JSON to SHA-256", chnP2: "Read a JWT", chnP3: "URL-encoded JSON to YAML", chnP4: "Clean a list of lines", chnStep: "Step", chnUp: "Move up", chnDown: "Move down", chnDel: "Remove step", chnSkipped: "Skipped because an earlier step failed.", chnChars: "characters", chnShown: "First {n} characters shown. Copy gets everything.", chnFinal: "Final output", chnShare: "Copy link to this chain", chnShareIn: "Include the input text in the link", chnShareBig: "The link is {n} characters long. Some apps cut long links, so use Save chain instead if it does not open.", chnShareDone: "Link copied", chnSave: "Save chain (file)", chnLoad: "Load chain (file)", chnBad: "That chain could not be read.", chnClear: "Clear all", chnEmpty: "No steps yet. Add one below or start from an example.", chnMs: "ms", chnCEnc: "Encoding", chnCData: "Data formats", chnCHash: "Hash and tokens", chnCText: "Text", chnCNum: "Numbers and time", chnOPath: "JSONPath", chnORoot: "Root type name", chnOAlgo: "Algorithm", chnOKey: "Secret key", chnOStyle: "Style", chnOFind: "Find", chnOWith: "Replace with", chnORegex: "Regular expression", chnODesc: "Descending", chnONum: "Numeric", chnOPat: "Pattern (regular expression)", chnOInv: "Keep the lines that do not match", chnOTo: "Convert to", chnTb64e: "Base64 encode", chnTb64d: "Base64 decode", chnTb64ue: "Base64URL encode", chnTb64ud: "Base64URL decode", chnTurle: "URL encode", chnTurld: "URL decode", chnThexe: "Text to hex", chnThexd: "Hex to text", chnThtmle: "HTML escape", chnThtmld: "HTML unescape", chnTjsone: "JSON string escape", chnTjsonu: "JSON string unescape", chnTgzip: "Gzip to Base64", chnTgunzip: "Base64 to Gzip-decoded text", chnTjsonf: "JSON format", chnTjsonm: "JSON minify", chnTjsons: "JSON sort keys", chnTjsonp: "JSONPath query", chnTy2j: "YAML to JSON", chnTj2y: "JSON to YAML", chnTc2j: "CSV to JSON", chnTj2c: "JSON to CSV", chnTj2ts: "JSON to TypeScript", chnTl2j: "Lines to JSON array", chnTj2l: "JSON array to lines", chnThash: "Hash", chnThmac: "HMAC", chnTjwt: "Decode JWT", chnTtrim: "Trim spaces", chnTlower: "Lowercase", chnTupper: "Uppercase", chnTcaseof: "Change naming style", chnTslug: "Make a slug", chnTsortl: "Sort lines", chnTuniq: "Remove duplicate lines", chnTrevl: "Reverse line order", chnTrepl: "Find and replace", chnTgrep: "Filter lines", chnTxtr: "Extract matches", chnTsqlf: "SQL format", chnTu2d: "Unix time to date", chnTd2u: "Date to Unix time", chnTbasec: "Number base",
      dpCsv: "Download CSV", dpQuantH: "Memory by vector format", dpQuantNote: "Computed from the sizes, not measured. Smaller formats lower recall and usually need a re-rank step with the full vectors, so check recall on your own data first. The graph size is kept the same.", dpAllModels: "Same run on every price row, cheapest first", dpMedian: "Median per commit", dpP90: "90th percentile", dpMax: "Highest", dpByModel: "By model:",
      jd: 'JSON diff (structured)', jdD: 'Compare two JSON documents field by field: added, removed, changed and retyped fields, telling a missing field apart from one that is now empty. Exports a standard JSON Patch (RFC 6902) file. Arrays compare by index.',
      jdA: 'JSON A (before)', jdB: 'JSON B (after)', jdGo: 'Compare', jdSame: 'No differences.', jdSummary: '{n} changes',
      jdAdded: 'added', jdRemoved: 'removed', jdChanged: 'changed', jdType: 'type changed', jdWasEmpty: '(was empty)', jdNowEmpty: '(now empty)',
      jdPatch: 'JSON Patch (RFC 6902, turns A into B)', jdDl: 'Download patch file', jdErr: 'Invalid JSON in ',
      jsv: 'JSON Schema validator', jsvD: 'Check JSON data against a JSON Schema: types, required fields, value ranges, string patterns, array and object sizes, enum/const, allOf/anyOf/oneOf/not and local $ref. Unsupported keywords are listed, not silently trusted. The current syntax-only check stays in the JSON formatter above.',
      jsvSchema: 'JSON Schema', jsvData: 'JSON data', jsvGo: 'Validate', jsvValid: 'Valid. No errors.', jsvInvalid: 'Not valid.', jsvUnsup: 'Not checked: unsupported schema keywords: ', jsvMore: '...and {n} more errors', jsvErr: 'Invalid JSON in ',
      envx: '.env template comparison', envxD: 'Compare a project .env against its committed template (.env.example): keys missing from your file, extra keys, empty values, duplicate lines, and secret-looking keys still holding the template value. Values are never displayed or exported, only key names and line numbers. Everything runs on your device.',
      envxTpl: '.env.example (template)', envxAct: '.env (your file)', envxGo: 'Compare', envxOk: 'No differences to report.',
      envxMissing: 'Missing from your file', envxExtra: 'Not in the template', envxEmpty: 'Empty value in your file', envxUnchanged: 'Secret-looking key still has the template value', envxDupesT: 'Duplicate keys in the template', envxDupesA: 'Duplicate keys in your file', envxLine: 'line {n}',
      curlx: 'cURL to code', curlxD: 'Turn a copied curl command into ready-to-paste code (JavaScript fetch, Python requests, or a raw HTTP request). The command is parsed locally and never executed; nothing is sent anywhere.',
      curlxIn: 'Paste a curl command', curlxGo: 'Convert', curlxParsed: 'Parsed: {m} {u}', curlxErr: 'Cannot parse the command: ',
      harxWarning: 'Suggested masks can miss secrets in paths, custom fields, or other text. Review the full export before sharing.', harxReviewed: 'I reviewed the full export', harx: 'HAR analyzer', harxD: 'Open a .har export from browser devtools: per-request timing, status errors, redirects, slow responses and likely CORS problems. Finds sensitive headers, cookies, URL parameters and request bodies before export; you review each suggested redaction. Analysis and export happen on your device.',
      harxFile: 'Open .har file', harxIn: '...or paste HAR JSON here', harxGo: 'Analyze', harxSummary: '{n} requests, {e} errors, sum of request times {t} ms, {b} bytes',
      harxErr: 'Cannot read this HAR: ', harxLarge: 'File exceeds the 20 MB limit.', harxReading: 'Reading file...', harxReadError: 'Could not read this file as UTF-8 text.',
      harxSens: 'Suggested redactions ({n})', harxNone: 'No sensitive headers, cookies, URL parameters or bodies found.', harxDl: 'Download redacted HAR', harxFlags: 'Flags', harxTop: 'Slowest first.',
      tj: 'TOML \u2194 JSON converter', tjD: 'Reads a TOML subset: sections, dotted keys, strings, numbers, booleans, arrays and inline tables. Date and time values are kept as strings because JSON has no date type. Writes JSON objects back to TOML; null is skipped because TOML has no null.',
      tjPh: 'TOML here, or a JSON object', tjToJSON: 'TOML to JSON', tjToTOML: 'JSON to TOML', tjErr: 'Convert failed: ',
      tjDates: '{n} date/time value(s) kept as strings.', tjSkipped: '{n} null value(s) skipped: TOML has no null.',
      xj: 'XML \u2194 JSON converter', xjD: 'Parses XML elements, attributes, text, comments and CDATA on your device. Attributes become "@name" and text becomes "#text"; repeated elements become arrays. JSON converts back with escaped values; names that are not valid XML tags are sanitised.',
      xjPh: 'XML here, or a JSON value', xjToJSON: 'XML to JSON', xjToXML: 'JSON to XML', xjErr: 'Convert failed: ',
      b32: 'Base32 and Base58 encode / decode', b32D: 'Base32 (RFC 4648 alphabet, padding optional) and Base58 (the Bitcoin alphabet, without 0, O, I and l). Both UTF-8 safe.',
      b32Ph: 'text to encode, or code to decode', b32Enc: 'Base32 encode', b32Dec: 'Base32 decode', b58Enc: 'Base58 encode', b58Dec: 'Base58 decode', b32Err: 'Could not decode: ',
      urlp: 'URL parser', urlpD: 'Splits a link into scheme, host, port, path, query parameters and fragment. Runs live as you type.',
      urlpPh: 'e.g. https://example.com:8080/a/b?x=1&y=2#top', urlpErr: 'Not a URL: ', urlpAssumed: 'no scheme given; https assumed', urlpParams: 'Query parameters', urlpNone: '(none)',
      bke: 'Backslash escape / unescape', bkeD: 'Escapes line breaks, tabs, quotes and backslashes so text can sit inside a code string literal (\\n, \\t, \\", \\\\), and unescapes them back.',
      bkePh: 'text to escape or unescape', bkeEnc: 'Escape', bkeDec: 'Unescape', bkeErr: 'Bad escape: ',
      totp: 'TOTP / HOTP codes', totpD: 'Computes the 6-digit codes an authenticator app shows, from a Base32 secret (spaces are ignored). TOTP refreshes every 30 seconds live; HOTP uses a counter you set (RFC 4226/6238, SHA-1). Everything is computed on your device.',
      totpSecret: 'Base32 secret', totpGo: 'Compute HOTP', totpCounter: 'Counter (HOTP)', totpErr: 'Bad secret: ',
      totpNow: 'Current TOTP code', totpLeft: 'seconds left',
      totpNote: 'Anyone holding the same secret makes the same codes. Paste only secrets for your own accounts, and prefer a test secret.',
      pws: 'Password strength estimator', pwsD: 'Estimates entropy from length and character sets, then applies penalties for repeats, sequences, common words and years. Shows rough crack times for a throttled online attack, an offline attack on a fast hash (GPU rig) and one on a slow bcrypt-class hash. Nothing is stored or sent.',
      pwsPh: 'type a password to test', pwsBits: 'estimated entropy: {n} bits',
      pwsOnline: 'Online, throttled', pwsFast: 'Offline, fast hash (GPU)', pwsSlow: 'Offline, bcrypt-class hash',
      pwsWarn: 'Estimates only: anything an attacker already knows about you (names, teams, years) cuts real strength far more than any meter shows.',
      pwsS0: 'very weak', pwsS1: 'weak', pwsS2: 'fair', pwsS3: 'strong', pwsS4: 'very strong',
      pwsTInst: 'instant', pwsTSec: 'seconds', pwsTMin: 'minutes', pwsTHour: 'hours', pwsTDay: 'days', pwsTMon: 'months', pwsTYear: 'years', pwsTCent: 'years',
      bcr: 'Bcrypt hash and verify', bcrD: 'Hashes a password with bcrypt (cost 4-15 here) or checks a password against an existing bcrypt hash. Uses the bcryptjs library (Apache licence), computed on your device.',
      bcrPw: 'password', bcrCost: 'Cost', bcrGo: 'Hash', bcrHashPh: 'bcrypt hash to check against', bcrCheck: 'Verify',
      bcrMatch: 'Match: the password fits this hash.', bcrNoMatch: 'Does not match this hash.',
      bcrErr: 'Bcrypt failed: ', bcrLoad: 'Loading the bcrypt library...',
      rsa: 'RSA key pair generator', rsaD: 'Generates an RSA-OAEP key pair in your browser (WebCrypto) and shows it as PEM. The private key never leaves your device.',
      rsaBits: 'Key size', rsaGo: 'Generate pair', rsaPub: 'Public key (PEM)', rsaPriv: 'Private key (PEM)',
      rsaWarn: 'Anyone who gets the private key can decrypt or sign as you. Store it somewhere safe; this page keeps no copy.',
      rsaErr: 'Could not generate: ', rsaBusy: 'Generating... 4096-bit can take a few seconds.',
      http: 'HTTP status codes', httpD: 'Standard 1xx-5xx response codes with a one-line meaning each. Type to filter by code or name.',
      httpPh: 'filter, e.g. 404 or redirect', httpNone: 'Nothing found.',
      con: 'Colour contrast checker (WCAG)', conD: 'Contrast ratio between text and background colours, with WCAG 2.1 pass or fail for AA and AAA at normal and large text. Large text means at least 18pt or 14pt bold.',
      conFg: 'Text colour', conBg: 'Background', conRatio: 'Ratio',
      conPass: 'pass', conFail: 'fail', conErr: 'Unrecognised colour: ',
      conAAN: 'AA normal text (needs 4.5)', conAAL: 'AA large text (needs 3)', conAAAN: 'AAA normal text (needs 7)', conAAAL: 'AAA large text (needs 4.5)',
      conPreview: 'Sample text at this combination',
      jwtSecret: 'Optional: check an HS256 signature with a secret', jwtSecretPh: 'HS256 secret', jwtVerify: 'Verify signature',
      jwtSigOk: 'HS256 signature is VALID for this secret', jwtSigBad: 'HS256 signature does NOT match this secret',
      jwtSigSkip: 'Algorithm {a}: only HS256 can be checked here', jwtVErr: 'Check failed: ',
      idsV7: 'New UUID v7', idsDec: 'Decode', idsDecPh: 'paste a UUID or ULID to inspect',
      idsKind: 'Type', idsVer: 'Version', idsVar: 'Variant', idsTime: 'Embedded time', idsNoTime: 'no embedded time', idsBad: 'Not a UUID or ULID: ',
      tsTarget: 'Target',
      aes: 'AES-GCM encrypt / decrypt', aesD: 'Encrypts text with AES-256-GCM. The key comes from your password via PBKDF2 (250,000 rounds, SHA-256) with a random salt and IV; the output is one Base64 line (AESGCM1...). Decryption needs the same password. Everything runs on your device; there is no recovery if the password is lost.',
      aesText: 'text to encrypt, or an AESGCM1... payload', aesPw: 'password', aesEnc: 'Encrypt', aesDec: 'Decrypt', aesErr: 'AES failed: ',
      aesWarn: 'A short password is the weak point here, not AES. Prefer a passphrase.',
      uni: 'Unicode inspector', uniD: 'Shows each character (up to 50) with its codepoint, UTF-8 and UTF-16 bytes, Unicode block, and a name for common characters; full official names live only in the Unicode database. Reveals invisible characters such as zero-width spaces.',
      uniPh: 'paste text, live as you type',
      mdh: 'Markdown to HTML', mdhD: 'Renders Markdown to HTML with the same safe subset as the Markdown preview above: headings, bold, italic, strikethrough, code, fenced blocks, links, lists, quotes and horizontal rules. Raw HTML is escaped, never executed.',
      mdhPh: '# type Markdown here', mdhGo: 'Convert to HTML', mdhDl: 'Download .html',
      httph: 'HTTP headers reference', httphD: 'Common request, response and security headers with a one-line meaning each. Type to filter.',
      httphPh: 'filter, e.g. cors or cache', httphNone: 'Nothing found.',
      mime: 'MIME types reference', mimeD: 'Common Content-Type values with file extensions and a one-line meaning. Type to filter.',
      mimePh: 'filter, e.g. video or .json', mimeNone: 'Nothing found.',
      sv: 'Semver compare', svD: 'Compares two semantic versions (semver.org 2.0.0): major, minor, patch and prerelease. Build metadata (+...) is ignored, as the spec requires.',
      svA: 'first version', svB: 'second version',
      svNewer: 'is newer than', svOlder: 'is older than', svEqual: 'equals', svErr: 'Bad version: ',
      dcp: 'docker run to docker-compose', dcpD: 'Converts a docker run command into a compose service: ports, environment, volumes, name, restart, workdir, user, network, hostname, privileged, env-file, entrypoint and the trailing command. Flags it does not know are listed in a comment, never dropped silently.',
      dcpPh: 'docker run -d --name web -p 8080:80 nginx', dcpGo: 'Convert', dcpErr: 'Convert failed: ',
      cssf: 'CSS formatter and minifier', cssfD: 'Pretty-prints CSS with two-space indentation, or minifies it (comments removed, whitespace collapsed). Rule-based: strings, url(...) and comments are preserved; rules are never reordered or merged.',
      cssfPh: 'paste CSS here', cssfFmt: 'Format', cssfMin: 'Minify', cssfErr: 'CSS problem: ',
      img: 'Image tools: resize, convert, Base64', imgD: 'Resizes and converts images (PNG, JPEG, WebP) on a canvas on your device, or turns an image into a Base64 data URL and back. Files never leave your device.',
      imgFile: 'Choose image', imgW: 'Width', imgH: 'Height', imgKeep: 'Keep aspect ratio', imgFmt: 'Format', imgQ: 'JPEG/WebP quality', imgGo: 'Convert and download',
      imgOrig: 'Original', imgOut2: 'Output', imgErr: 'Image failed: ', imgBig: 'That image is too large.', imgNoImg: 'Choose an image first.',
      imgB64H: 'Base64 data URL', imgB64To: 'Image to Base64', imgB64From: 'Preview and download',
      hfmt: 'HTML formatter and minifier', hfmtD: 'Pretty-prints HTML with two-space indentation, or minifies it (comments removed, whitespace collapsed). Understands void elements like <br> and <img> and leaves pre, script, style and textarea content untouched.',
      hfmtPh: 'paste HTML here', hfmtErr: 'HTML problem: ',
      php: 'JSON \u2194 PHP array converter', phpD: 'Writes a JSON value as a PHP short array, and reads PHP arrays back (short [...] and array(...) syntax, quoted strings, numbers, booleans, null). A leading "$var =" and "<?php" are tolerated.',
      phpPh: 'JSON here, or a PHP array', phpToPHP: 'JSON to PHP', phpToJSON: 'PHP to JSON', phpErr: 'Convert failed: ',
      grad: 'CSS gradient generator', gradD: 'Linear or radial two-colour gradient with a live preview. Copy the ready CSS line.',
      gradType: 'Type', gradAngle: 'Angle', gradFrom: 'From colour', gradTo: 'To colour',
      shad: 'Box shadow generator', shadD: 'Builds a box-shadow value with a live preview: offsets, blur, spread, colour, opacity and inset.',
      shadBlur: 'blur', shadSpread: 'spread', shadColor: 'colour', shadAlpha: 'opacity', shadInset: 'inset',
      emo: 'Emoji picker', emoD: 'Almost a thousand common emoji with name search. Click one to copy it. Runs entirely on this page.',
      emoPh: 'search, e.g. heart or rocket', emoNone: 'Nothing found.',
      cs2: 'Command cheatsheets', cs2D: 'The Git, Docker, Linux and kubectl commands you actually reach for, each with a one-line meaning. Pick a topic and type to filter.',
      cs2Ph: 'filter commands, e.g. log or delete', cs2None: 'Nothing found.',
      fk: 'Favicon pack generator', fkD: 'From one image it cuts a centred square crop and exports favicon-16, 32, 48, 180 (Apple touch icon), 192 and 512 PNGs plus the link tags, as a zip. Everything happens on your device.',
      fkFile: 'Choose image', fkGo: 'Make pack (.zip)', fkErr: 'Image failed: ',
      fkDone: 'Saved favicon-pack.zip: {n} files inside.', fkNeed: 'Choose an image first; a square one of at least 512x512 works best.',
      ppg: 'Passphrase generator', ppgD: 'Random words from a built-in list make a passphrase that is long but easy to type and remember. The card shows the entropy; six words is a good default. Generated on your device with crypto randomness.',
      ppgWords: 'Words', ppgSep: 'Separator', ppgGo: 'Generate', ppgErr: 'Could not generate: ',
      ppgBits: 'about {n} bits ({w} words in the list)',
      crd: 'Cron expression in words', crdD: 'Reads a 5-field cron expression and says in plain words when it runs. Live as you type.',
      crdErr: 'Cannot read it: ',
      ini: 'JSON \u2194 INI / .env converter', iniD: 'Reads INI sections and flat .env / .properties key=value files into JSON, and writes JSON objects back as INI (nested objects become sections, arrays become comma lists).',
      iniPh: 'INI or .env here, or a JSON object', iniToJSON: 'INI to JSON', iniToINI: 'JSON to INI', iniErr: 'Convert failed: ',
      rbt: 'robots.txt tester', rbtD: 'Paste a robots.txt, a user-agent and a path. Shows whether the path is allowed, and the exact rule line that decides it (longest match wins; Allow wins a tie). Local check only.',
      rbtRules: 'robots.txt content', rbtUA: 'User-agent', rbtPath: 'Path',
      rbtAllowed: 'ALLOWED', rbtBlocked: 'BLOCKED', rbtLine: 'line',
      og: 'Social card meta tags', ogD: 'Builds the Open Graph and Twitter card meta tags for a page. Fill the fields and copy the tags into your <head>.',
      ogTitle: 'Title', ogDesc: 'Description', ogUrl: 'Page URL', ogImage: 'Image URL', ogSite: 'Site name', ogTwitter: 'Twitter handle',
      svgo: 'SVG optimizer', svgoD: 'Shrinks SVG files: removes comments, the XML declaration, DOCTYPE, editor metadata (Inkscape/Sodipodi) and collapses whitespace. Conservative by design; it is not SVGO and does not rewrite paths or numbers.',
      svgoPh: 'paste SVG markup here', svgoGo: 'Optimize', svgoErr: 'SVG problem: ',
      svgoSaved: 'Saved {b} bytes ({p}%).',
      ip6: 'IPv6 address tools', ip6D: 'Expands and compresses IPv6 addresses, shows the full 8-group form, and converts IPv4 to its IPv4-mapped IPv6 form. Live as you type.',
      ip6Err: 'Bad address: ',
      idn: 'IDN / punycode converter', idnD: 'Converts internationalized domain names (Arabic, German, Chinese and more) to their xn-- punycode form for DNS, and back. A name that looks Latin but comes from punycode may be a homograph; the decode direction makes that visible.',
      idnErr: 'Convert failed: ', idnIsPuny: 'This was punycode; it decodes to:',
      mdt: 'Markdown table converter', mdtD: 'Turns a Markdown table into JSON objects or CSV, and a JSON array of objects back into a Markdown table. Escaped pipes (\\|) are understood.',
      mdtPh: 'Markdown table here, or a JSON array of objects', mdtToJSON: 'Table to JSON', mdtToCSV: 'Table to CSV', mdtFromJSON: 'JSON to table', mdtErr: 'Convert failed: ',
      fh: 'File hash and checksum', fhD: 'Hashes a file with SHA-256, SHA-1, SHA-384 or SHA-512 and, if you paste the expected hash, says whether it matches. The file is read on your device and never uploaded.',
      fhFile: 'Choose file', fhExpectPh: 'expected hash (optional)', fhMatch: 'MATCH: the hashes are identical.', fhNoMatch: 'DOES NOT MATCH the expected hash.', fhErr: 'Hash failed: ',
      eh: 'Email header analyzer', ehD: 'Paste the raw headers of an email (in most clients: show original / view source). Shows the key fields, the SPF/DKIM/DMARC results, and the Received hops in order with delays between servers.',
      ehGo: 'Analyze', ehErr: 'Cannot analyze: ', ehAuth: 'Authentication', ehHops: 'Received hops (earliest first)', ehTotal: 'total transit',
      mor: 'Morse code translator', morD: 'Text to Morse and back (ITU letters, digits and common punctuation; / separates words). Unknown symbols are marked ?',
      morEnc: 'Text to Morse', morDec: 'Morse to text', morErr: 'Bad Morse: ',
      kb: 'Keyboard event inspector', kbD: 'Press any key combination while the field is focused to see its JavaScript event values: key, code, legacy keyCode, modifiers and codepoint.',
      kbPh: 'focus here and press keys',
      pal: 'Colour palette from an image', palD: 'Reads an image on a canvas on your device and lists its dominant colours as hex values with shares. The image is never uploaded.',
      palFile: 'Choose image', palNone: 'No visible pixels found.',
      jsf: 'JavaScript formatter (Prettier)', jsfD: 'Formats JavaScript with Prettier 3.4.2 (MIT), vendored on this site and loaded from its own files the first time you use it. No code leaves your device. Offline use after the first load depends on the service worker cache in your browser.',
      jsfGo: 'Format', jsfLoad: 'Loading the formatter…', jsfErr: 'Format failed: ',
      pge: 'OpenPGP encrypt', pgeD: 'Encrypts a message to a recipient\'s public key with OpenPGP.js 6.3.3, vendored on this site and loaded from its own files the first time you use it. Everything happens on your device; the tool never asks for, uses or stores private keys. Offline use after the first load depends on the service worker cache in your browser.',
      pgeKey: 'Recipient public key (ASCII-armored)', pgeMsg: 'Message to encrypt', pgeGo: 'Encrypt', pgeLoad: 'Loading OpenPGP.js…', pgeErr: 'OpenPGP: ',
      pgeLic: 'Uses OpenPGP.js 6.3.3 under LGPL-3.0; license text and source ship in vendor/openpgp/ in this site\'s repository.',
      pgv: 'OpenPGP detached signature verify', pgvD: 'Checks a detached signature against the exact signed data and the signer\'s public key, with the same local OpenPGP.js. A match only proves the signature fits this data and key; it is not an identity or trust judgment.',
      pgvKey: 'Signer public key (ASCII-armored)', pgvData: 'Signed data (exact text)', pgvSig: 'Detached signature (ASCII-armored)', pgvGo: 'Verify', pgvLoad: 'Loading OpenPGP.js…', pgvOk: 'Signature valid', pgvBad: 'Signature INVALID', pgvErr: 'OpenPGP: ',
      xc: 'X.509 certificate inspector', xcD: 'Parses a PEM certificate on your device: subject, issuer, serial, validity window, public key, SANs, key usage and SHA-256 fingerprint. Display only: parsing shows contents, it does not verify the signature, the chain or revocation.',
      xcErr: 'Certificate: ',
      s2c: 'SVG to JSX component', s2cD: 'Rewrites SVG markup as a React component using strict tag, attribute and style allowlists: anything active, external or unknown is rejected with a named reason. Output is text for you to review.',
      s2cErr: 'SVG to JSX: ', s2cName: 'Component name',
      dnsR: 'DNS record types reference', dnsRD: 'What each common DNS record type is for. Static reference content: it never performs a lookup.',
      bc: 'CODE128 barcode generator', bcD: 'Encodes printable ASCII as a CODE128 barcode (code set B) with the standard checksum, drawn as SVG on your device. The bar patterns are checked against the published CODE128 table.',
      bcErr: 'Barcode: ', bcShow: 'Show text under bars',
      exif: 'EXIF metadata viewer', exifD: 'Reads camera and photo details (make, model, date, exposure, ISO, focal length, GPS) from a JPEG on your device. GPS coordinates appear only when the file itself stores them; they are read, never looked up. The image is never uploaded; editing or removing metadata is not supported.',
      exifFile: 'Choose JPEG', exifErr: 'EXIF: ',
      c2i: 'Code to image', c2iD: 'Renders a code snippet as a PNG with a window frame, theme and simple syntax colouring, drawn on a canvas on your device. Nothing is uploaded.',
      c2iTitle: 'Title (optional)', c2iTheme: 'Theme', c2iLang: 'Language', c2iDl: 'Download PNG',
      lic: 'License text generator', licD: 'MIT, ISC, BSD 2-Clause and Unlicense texts with your copyright holder and year filled in, ready to save as LICENSE.',
      licName: 'Copyright holder', licYear: 'Year (YYYY or YYYY-YYYY)',
      pxr: 'px and rem converter', pxrD: 'Converts between px and rem at any root font size (default 16px).',
      pxrBase: 'Root size (px)', pxrPx: 'px value', pxrRem: 'rem value',
      blob: 'Border-radius blob generator', blobD: 'Organic shapes with the 8-value border-radius syntax: four horizontal radii and four vertical ones, with a live preview.',
      emv: 'Email address validator', emvD: 'Checks address syntax with the exact reason it fails: local part rules, domain labels, lengths. Format only, it cannot tell whether a mailbox exists.',
      emvOk: 'Syntax looks valid',
      htm: 'HTML to Markdown', htmD: 'Converts common HTML (headings, links, lists, code, quotes, tables of text) into Markdown on your device. Handles everyday markup, not full fidelity.',
      htmErr: 'HTML to Markdown: ',
      qs: 'JSON to query string', qsD: 'Flat JSON objects to URL query strings and back. Arrays become repeated keys; nested objects are rejected with a hint to flatten first.',
      qsErr: 'Query string: ',
      mani: 'PWA manifest builder', maniD: 'Builds a manifest.json for an installable web app: names, start URL, display mode, colours and icon paths. Copy the file and the link tag.',
      maniName: 'App name', maniShort: 'Short name (optional)', maniStart: 'Start URL', maniDisp: 'Display', maniTheme: 'Theme colour', maniBg: 'Background colour', maniIcon: 'Icon path prefix (optional, /icons/icon)',
      st: 'security.txt generator', stD: 'Writes an RFC 9116 security.txt: where researchers report vulnerabilities. Contact and an expiry date are required; publish it at /.well-known/security.txt.',
      stContact: 'Contact (mailto: or https:)', stExpires: 'Expires (YYYY-MM-DD)', stPolicy: 'Policy URL (optional)', stAck: 'Acknowledgments URL (optional)', stLangs: 'Preferred languages (optional, en, ar)', stErr: 'security.txt: ',
      ln: 'Line sorter and list compare', lnD: 'Sort, dedupe, clean and shuffle lines, then compare two lists for items only in A, only in B or in both.',
      lnAsc: 'A to Z', lnDesc: 'Z to A', lnNat: 'Natural sort', lnLen: 'By length', lnRev: 'Reverse', lnShuffle: 'Shuffle', lnDedupe: 'Dedupe', lnClean: 'Trim and drop empty',
      lnCmp: 'Compare with list B', lnB: 'List B', lnOnlyA: 'Only in A', lnOnlyB: 'Only in B', lnBoth: 'In both',
      tsh: 'Text shadow generator', tshD: 'Offsets, blur and colour for a CSS text-shadow with a live preview.',
      tshX: 'X offset', tshY: 'Y offset', tshBlur: 'Blur', tshColor: 'Colour',
      cp: 'Clip-path generator', cpD: 'Clip an element to a shape with CSS clip-path: pick a preset or paste a custom polygon(), circle(), ellipse() or inset(). Live preview included.',
      cpCustom: 'Custom value (optional)',
      ht: 'HTML table from CSV or JSON', htD: 'Turns CSV text or a JSON array of objects into an HTML table with thead and tbody. Cells are escaped; add a class name for your stylesheet.',
      htCls: 'Class name (optional)', htJson: 'JSON input', htErr: 'Table: ',
      saml: 'SAML response decoder', samlD: 'Decodes a SAMLResponse parameter or raw base64 (plain or deflated) into readable XML and shows issuer, NameID and validity window. Assertions stay on your device. Decoding shows contents only; it does not verify the signature or authenticity.',
      samlErr: 'SAML: ',
      asr: 'Aspect ratio calculator', asrD: 'Width and height to a simplified ratio, decimal, aspect-ratio CSS and the padding-top percentage trick.',
      asrW: 'Width', asrH: 'Height', asrErr: 'Ratio: ',
      shd: 'Colour shade scale generator', shdD: 'Turns one colour into an 11-stop scale (50-950, like Tailwind) by mixing towards white and black. Copy the result as CSS variables or a Tailwind config snippet.',
      shdCss: 'CSS variables', shdTw: 'Tailwind snippet',
      cb: 'Cubic-bezier easing editor', cbD: 'Tune a CSS cubic-bezier timing function with presets and a live preview. x1 and x2 stay within 0-1; y may overshoot for bounce effects.',
      cbPresets: 'Presets', cbPlay: 'Play preview',
      fx: 'IEEE-754 float explorer', fxD: 'Shows how a decimal number is stored as 32- or 64-bit binary floating point: sign, exponent, mantissa, hex and the exact stored value.',
      fx64: '64-bit (double)', fx32: '32-bit (float)', fxSign: 'sign', fxExp: 'exponent', fxMan: 'mantissa', fxVal: 'stored value', fxCls: 'class',
      fxNormal: 'normal', fxSub: 'subnormal (denormalised)', fxZero: 'zero', fxInf: 'infinity', fxNan: 'NaN (not a number)', fxErr: 'Not a number: ',
      bw: 'Bitwise calculator', bwD: 'AND, OR, XOR, NOT, shifts and rotates on integers at a chosen bit width. Accepts decimal, 0x.. hex, 0b.. binary and 0o.. octal.',
      bwErr: 'Bitwise: ',
      hsId: 'Hash identifier', hsIdD: 'Guesses which algorithm produced a hash from its length, alphabet and prefix (MD5, SHA family, bcrypt, Argon2, Unix crypt and more). A guess, not a proof: many formats share lengths.',
      hsIdNone: 'No known hash format matches.',
      sk: 'SSH key fingerprint', skD: 'Reads an OpenSSH public key (ssh-ed25519, ssh-rsa, ecdsa) and shows its type, comment, key size and SHA-256 fingerprint, like ssh-keygen -lf. The key never leaves your device.',
      skErr: 'Cannot read key: ', skFp: 'Fingerprint (SHA-256)',
      gz: 'Gzip text compressor', gzD: 'Compresses text with gzip and shows it as base64 (and back), using the compression engine built into the browser. Nothing is uploaded.',
      gzEnc: 'Compress', gzDec: 'Decompress', gzErr: 'Gzip: ',
      gzNoApi: 'This browser lacks the CompressionStream API (needs a recent Chrome, Edge, Firefox or Safari).',
      ph: 'SVG placeholder image', phD: 'Generates a placeholder image as SVG markup and a data URL: pick size, colours and label. Handy for mockups without an external placeholder service.',
      phW: 'Width (px)', phH: 'Height (px)', phBg: 'Background', phFg: 'Text colour', phTxt: 'Label (blank = w x h)',
      phSvg: 'SVG markup', phUrl: 'Data URL', phErr: 'Placeholder: ',
      wsl: 'Whitespace and line endings', wslD: 'See the invisible whitespace a text uses: line endings (LF, CRLF or CR), tabs and lines with trailing spaces. Show them as visible marks, or convert all line endings to LF or CRLF.', wslBtn: 'Inspect', wslShow: 'Show visible marks', wslLf: 'Convert to LF', wslCrlf: 'Convert to CRLF', wslRes: '{lines} lines · endings: {kind} · CRLF {crlf} · LF {lf} · CR {cr} · tabs {tabs} · lines with trailing space {trailing}',
      rrp: 'Regex find and replace', rrpD: 'Replace matches of a JavaScript regular expression. In the replacement, $1, $2 ... are capture groups, $& is the whole match and $$ is a dollar sign.', rrpPat: 'pattern, e.g. (\\d+)-(\\d+)', rrpFlags: 'flags (gimsuy)', rrpRep: 'replacement, e.g. $2/$1', rrpBtn: 'Replace all', rrpCount: '{n} replacements made', rrpErr: 'Bad pattern: ',
      l2c: 'Lines to comma-separated and back', l2cD: 'Turn a list of lines into a delimited list, optionally quoted and wrapped in parentheses for a SQL IN clause, or split a comma list back into lines.', l2cTo: 'Lines to list', l2cFrom: 'List to lines', l2cDelim: 'Delimiter', l2cQuote: 'Quote each item', l2cNo: 'No quotes', l2cSq: 'Single quotes', l2cDq: 'Double quotes', l2cSql: 'Wrap in ( ) for SQL IN', l2cErr: 'Failed: ',
      pfx: 'Prefix, suffix and number lines', pfxD: 'Add the same text before or after every line, or number the lines. Empty lines can be left untouched.', pfxPre: 'Prefix', pfxPost: 'Suffix', pfxNum: 'Number the lines', pfxStart: 'Start at', pfxSep: 'Separator after number', pfxSkip: 'Leave empty lines untouched', pfxBtn: 'Apply', pfxErr: 'Failed: ',
      wfq: 'Word frequency counter', wfqD: 'Count how often each word appears. Unicode-aware: Arabic and other scripts count as words too. Shows the 200 most common.', wfqBtn: 'Count', wfqMin: 'Minimum word length', wfqCase: 'Case sensitive', wfqHead: '{total} words · {unique} unique · top {shown}',
      dia: 'Remove diacritics', diaD: 'Turn accented Latin letters into plain ones: é -> e, ñ -> n, ø -> o, ß -> ss. Arabic and other non-Latin scripts are kept as they are.', diaBtn: 'Strip diacritics',
      smq: 'Smart quotes and dashes', smqD: 'Convert curly quotes, en and em dashes and ellipses to plain ASCII, or turn straight quotes and dashes back into typographic ones.', smqTo: 'To straight ASCII', smqFrom: 'To typographic',
      inv: 'Invisible character finder', invD: 'Find zero-width spaces, joiners, bidi controls, byte order marks and other invisible Unicode, and strip them out. Bidi control characters can hide what source code really does (Trojan Source attacks), so scanning pasted code is a safety check.', invBtn: 'Scan', invStrip: 'Strip them out', invNone: 'No invisible characters found.', invFound: '{n} invisible characters found:',
      fw: 'Full-width and half-width converter', fwD: 'Convert between the full-width forms used in CJK text (ＡＢＣ, １２３) and plain half-width ASCII (ABC, 123), including the ideographic space.', fwTo: 'Full-width to half-width', fwFrom: 'Half-width to full-width',
      dgx: 'Digit system converter', dgxD: 'Convert numbers between Western digits (0-9), Arabic-Indic digits (٠-٩) and Extended Arabic-Indic / Persian digits (۰-۹), wherever they appear in the text.', dgxLat: 'To Western 0-9', dgxArb: 'To Arabic-Indic ٠-٩', dgxPer: 'To Persian ۰-۹',
      thx: 'Text to hex and back', thxD: 'The UTF-8 bytes of a text as hexadecimal, or hex bytes back to text.', thxTo: 'Text to hex', thxFrom: 'Hex to text', thxUp: 'Uppercase', thxErr: 'Not valid hex: ',
      tbn: 'Text to binary and back', tbnD: 'The UTF-8 bytes of a text as 8-bit binary groups, or binary back to text.', tbnTo: 'Text to binary', tbnFrom: 'Binary to text', tbnErr: 'Not valid binary: ',
      rot: 'ROT13 / Caesar cipher', rotD: 'Shift letters by N positions in the alphabet. ROT13 (shift 13) is its own inverse. Digits and symbols are untouched. This is obfuscation, not encryption.', rotShift: 'Shift (1-25)', rotBtn: 'Apply shift', rot13: 'ROT13',
      qp: 'Quoted-printable encode / decode', qpD: 'The email encoding: UTF-8 text to quoted-printable with =XX escapes and 76-column soft line breaks, or back to text.', qpEnc: 'Encode', qpDec: 'Decode', qpErr: 'Could not decode: ',
      unt: 'Unit converter', untD: 'Data (SI and binary), length, mass, temperature, speed, angle and time.', untDim: 'Quantity', untVal: 'Value', untFrom: 'From', untTo: 'To', untBtn: 'Convert', untErr: 'Not a number. ',
      xfer: 'File transfer time calculator', xferD: 'How long a download or upload takes: file size and line speed, in decimal (MB) or binary (MiB) units.', xferSize: 'File size', xferSpeed: 'Speed', xferBtn: 'Calculate', xferErr: 'Check the numbers: ',
      pct: 'Percentage calculator', pctD: 'Three kinds: what is X% of Y, X is what percent of Y, and the percentage change from X to Y.', pctOf: 'X% of Y', pctWhat: 'X is what % of Y', pctChange: 'Change from X to Y', pctBtn: 'Calculate', pctErr: 'Enter two numbers. ',
      numth: 'Number theory', numthD: 'Primality, prime factorisation (up to 2^53), and GCD / LCM of two integers of any size.', numthPrime: 'Is it prime?', numthFact: 'Factorise', numthGl: 'GCD and LCM', numthIsP: ' is prime', numthNotP: ' is not prime', numthErr: 'Not an integer in range. ',
      roman: 'Roman numerals', romanD: 'Integers 1 to 3999 to Roman numerals and back, with strict validation (no IIII or IC).', romanTo: 'Number to Roman', romanFrom: 'Roman to number', romanErr: 'Not convertible: ',
      nwords: 'Number to words (English)', nwordsD: 'Spells out an integer in English words, up to trillions.', nwordsBtn: 'Spell out', nwordsErr: 'Not an integer in range. ',
      isodur: 'ISO-8601 duration parser', isodurD: 'Reads durations like P1Y2M3DT4H5M6S or PT15M and shows the parts and the normalised form.', isodurBtn: 'Parse', isodurErr: 'Not a duration: ',
      wkday: 'Week number and day of year', wkdayD: 'For a date: ISO week number, day of year, quarter, weekday and whether the year is a leap year.', wkdayBtn: 'Calculate', wkdayErr: 'Not a date: ', wkdayRes: 'Day {doy} of {days} · ISO week {week} ({year}) · quarter {q} · {leap}', wkdayLeap: 'leap year', wkdayNoLeap: 'not a leap year',
      dfmt: 'Date format translator', dfmtD: 'Format a date with strftime-style tokens: %Y %y %m %d %e %H %I %M %S %p %B %b %A %a %j %%. Uses your local time zone.', dfmtFmt: 'Format', dfmtBtn: 'Format', dfmtErr: 'Could not format: ',
      a85: 'Ascii85 / Z85 encode / decode', a85D: 'Base-85 encodings: Ascii85 (with the z shortcut for zero blocks) and Z85 for ZeroMQ. Text is treated as UTF-8; Z85 input must be a whole number of 4-byte groups.', a85Var: 'Variant', a85Enc: 'Encode', a85Dec: 'Decode', a85Err: 'Failed: ',
      crc: 'CRC-32 / Adler-32 checksums', crcD: 'Checksums of a text (UTF-8), in hex. For integrity checks, not security: use the hash generator for that.', crcBtn: 'Checksum',
      md5: 'MD5 hash', md5D: 'The MD5 digest of a text (UTF-8), in hex. MD5 is broken: use it only for legacy checksums and cache keys, never for passwords, signatures or integrity against an attacker.', md5Btn: 'Hash',
      sha3: 'SHA-3 / Keccak hash', sha3D: 'SHA3-256, SHA3-512 and the original Keccak-256 (used by Ethereum). Same construction, different padding; pick the variant you need.', sha3Alg: 'Variant', sha3Btn: 'Hash',
      xxh: 'xxHash32 / xxHash64', xxhD: 'Very fast non-cryptographic hashes, in hex. For checksums, hash tables and deduplication, not security.', xxhBtn: 'Hash',
      jwts: 'JWT HS256 sign and verify', jwtsD: 'Sign a JWT with a shared secret, or verify one. For local development and testing only: HS256 tokens are only as strong as the secret, and this page never sends it anywhere.', jwtsHead: 'Header JSON', jwtsPay: 'Payload JSON', jwtsSec: 'Shared secret', jwtsSign: 'Sign', jwtsVerify: 'Verify token', jwtsValid: 'Signature VALID for this secret', jwtsInvalid: 'Signature INVALID', jwtsSkip: 'Not an HS256 token (alg: ', jwtsErr: 'JWT: ',
      pkc: 'PKCE generator', pkcD: 'OAuth 2.0 Proof Key for Code Exchange (RFC 7636): a random 64-character code verifier and its S256 challenge, for authorisation-code flows.', pkcBtn: 'Generate pair', pkcErr: 'PKCE failed: ',
      whs: 'Webhook signature checker', whsD: 'Verify an HMAC webhook signature locally: GitHub format (sha256=hex or legacy sha1=hex), a bare hex digest, or a Stripe header (t=timestamp,v1=hex). Paste the exact raw request body; nothing leaves this page. This checks a signature you already received; it does not contact or target any service.', whsSec: 'Webhook secret', whsBtn: 'Check signature', whsMatch: 'MATCH: the signature is correct for this secret and payload.', whsNoMatch: 'NO MATCH: the signature does not fit this secret and payload.', whsComputed: 'Computed:', whsErr: 'Check failed: ',
      sri: 'Subresource Integrity hash', sriD: 'The integrity= attribute for a script or stylesheet tag, from the exact text of the file. Whitespace and line endings change the hash, so use the file as served.', sriAlg: 'Algorithm', sriBtn: 'Make integrity hash', sriErr: 'SRI failed: ',
      htp: '.htpasswd generator', htpD: 'A bcrypt line for Apache or nginx basic auth, hashed on your device with the vendored bcryptjs library. The password never leaves this page.', htpUser: 'Username', htpPass: 'Password', htpCost: 'Cost', htpBtn: 'Generate line', htpBusy: 'Hashing (bcrypt is deliberately slow)...', htpNeed: 'Enter a username and a password.', htpErr: 'htpasswd failed: ',
      pemd: 'PEM and DER converter', pemdD: 'Unwrap a PEM block to its label and DER bytes as hex, or wrap DER hex back into a 64-column PEM block.', pemdLbl: 'PEM label', pemdUnwrap: 'PEM to DER hex', pemdWrap: 'DER hex to PEM', pemdLabel: 'Label:', pemdErr: 'Conversion failed: ',
      sech: 'Security headers checker', sechD: 'Paste HTTP response headers (one per line) and get a checklist: CSP, HSTS, X-Content-Type-Options, framing protection, Referrer-Policy, Permissions-Policy, and headers that reveal your server.', sechBtn: 'Check headers', sechScore: '{g} of {t} checks passed',
      cspb: 'Content-Security-Policy builder', cspbD: 'Fill in the directives you want (sources separated by spaces) and get a ready header. Leave a directive empty to omit it.', cspbUp: 'upgrade-insecure-requests', cspbMix: 'block-all-mixed-content', cspbBtn: 'Build header', cspbEmpty: '(no directives set)',
      uap: 'User-agent parser', uapD: 'Breaks a user-agent string into browser, version, operating system, device type and engine. Heuristic, like every UA parser.', uapBtn: 'Parse', uapErr: 'Could not parse: ', uapBrowser: 'Browser:', uapOs: 'OS:', uapDevice: 'Device:', uapEngine: 'Engine:',
      prt: 'Well-known port numbers', prtD: 'Common TCP/UDP ports: web, mail, databases, dev servers and more. Filter by number or name.', prtPh: 'filter, e.g. 5432 or postgres', prtBtn: 'Search', prtNone: 'Nothing found.',
      spfb: 'SPF record builder and checker', spfbD: 'Build a v=spf1 TXT record, or check one: lookup budget (limit 10), deprecated ptr, missing or overly permissive all mechanism.', spfbInc: 'Include domains', spfbIp4: 'IPv4 addresses', spfbAll: 'Final all policy', spfbBuild: 'Build record', spfbCheck: 'Check a record', spfbOk: 'No problems found.', spfbLookups: 'DNS-lookup mechanisms:', spfbErr: 'Failed: ',
      dmc: 'DMARC record builder', dmcD: 'Build a v=DMARC1 TXT record for your domain: policy, aggregate report address, and optional strict alignment.', dmcPol: 'Policy', dmcRua: 'Aggregate reports (mailto:)', dmcBtn: 'Build record', dmcErr: 'Failed: ',
      corsb: 'CORS headers builder', corsbD: 'Build Access-Control-* response headers for an API. Warns when credentials meet a wildcard origin, which browsers reject.', corsbM: 'Allowed methods', corsbH: 'Allowed headers', corsbC: 'Allow credentials', corsbBtn: 'Build headers',
      cch: 'Cache-Control helper', cchD: 'Build a Cache-Control header from the common directives, or parse one and flag contradictions (like no-store with public).', cchBuild: 'Build header', cchParse: 'Parse header', cchErr: 'Failed: ',
      bauth: 'HTTP auth header builder', bauthD: 'Build an Authorization header: Basic (username and password, base64) or Bearer (token). Generated on your device and never sent anywhere. Basic auth is only safe over HTTPS.', bauthUser: 'Username', bauthPass: 'Password', bauthTok: 'Token', bauthBasic: 'Basic header', bauthBearer: 'Bearer header', bauthNeed: 'Enter a token.', bauthErr: 'Failed: ',
      ck: 'Set-Cookie parser and builder', ckD: 'Parse a Set-Cookie header into its attributes, or build one from fields. Secure, HttpOnly and SameSite matter: check them before shipping a cookie.', ckParse: 'Parse', ckBuild: 'Build', ckName: 'Name', ckVal: 'Value', ckErr: 'Failed: ',
      smp: 'Sitemap.xml tools', smpD: 'Build a sitemap.xml from a list of URLs (one per line), or check an existing sitemap: counts URLs and flags non-absolute or oversized files.', smpBuild: 'Build sitemap', smpCheck: 'Check sitemap', smpNeed: 'Paste at least one URL.', smpFound: '{n} URLs found', smpErr: 'Failed: ',
      obid: 'MongoDB ObjectId analyzer', obidD: 'Extracts the creation timestamp, random part and counter from a 24-hex-character ObjectId.', obidBtn: 'Analyze', obidErr: 'Not an ObjectId: ', obidCreated: 'Created (UTC):', obidRand: 'Random part:', obidCtr: 'Counter:',
      snowf: 'Snowflake ID decoder', snowfD: 'Decodes Discord and Twitter/X snowflake IDs into their UTC creation time, worker, process and increment.', snowfEpoch: 'Platform', snowfBtn: 'Decode', snowfErr: 'Not a snowflake: ', snowfCreated: 'Created (UTC):',
      alog: 'Access log analyzer', alogD: 'Paste Apache/nginx access log lines (common or combined format). Counts requests by IP, path, status and method, all on your device.', alogBtn: 'Analyze', alogTotal: '{n} requests parsed · {b} unreadable lines', alogIps: 'Top IPs', alogPaths: 'Top paths', alogStatus: 'Status codes', alogMethods: 'Methods',
      jlw: 'JSONL / NDJSON workbench', jlwD: 'One JSON value per line: validate every line with exact error positions, or pretty-print each valid line.', jlwBtn: 'Validate', jlwPretty: 'Pretty-print', jlwRes: '{v} valid lines · {e} errors', jlwLine: 'line', jlwNone: '(no valid lines)',
    },
    ar: {
      wbJs: "مختبر JavaScript",
      wbJsDesc: "شغّل مقطع شيفرة في محرّك QuickJS معزول يبدأ من جديد كل مرة. يعرض سجل المخرجات وآخر قيمة. يدعم JavaScript المتزامنة فقط، بدون شبكة أو واجهات المتصفح أو ملفات الجهاز أو أوامر النظام أو npm أو Node.js. الحد ٣٢٬٧٦٨ حرفًا. للتشغيل اضغط Ctrl/⌘ + Enter.",
      wbJsInput: "شيفرة JavaScript",
      wbRunJs: "شغّل JavaScript",
      wbStop: "إيقاف",
      wbRunning: "جارٍ التشغيل…",
      wbLog: "سجل المخرجات",
      wbResult: "النتيجة",
      wbError: "خطأ",
      wbJsEmpty: "أدخل شيفرة JavaScript أولًا.",
      wbJsSize: "المقطع يتجاوز ٣٢٬٧٦٨ حرفًا.",
      wbJsTimeout: "انتهت مهلة التشغيل فتوقّف التنفيذ.",
      wbEngine: "تعذّر تشغيل المحرّك. افتح الأداة مرة واحدة بالإنترنت ثم حاول مجددًا.",
      wbFormat: "تعذّر عرض هذه القيمة.",
      wbNoOutput: "تم. لا يوجد سجل مخرجات أو قيمة نهائية.",
      wbStopped: "توقّف التشغيل.",
      wbSql: "ورشة SQLite",
      wbSqlDesc: "افتح نسخة من قاعدة SQLite، أو أنشئ قاعدة فارغة، أو جرّب البيانات التجريبية. تُنفّذ الاستعلامات على نسخة في ذاكرة المتصفح ولا تغيّر الأصل. نزّل النسخة للاحتفاظ بالتعديلات. لا يوجد اتصال بخادم. للتشغيل اضغط Ctrl/⌘ + Enter.",
      wbOpen: "افتح ملف SQLite (حتى ٣٢ ميبيبايت)",
      wbSqlInput: "استعلام أو مقطع SQLite",
      wbNew: "قاعدة بيانات فارغة",
      wbSample: "حمّل قاعدة تجريبية",
      wbRunSql: "شغّل SQL",
      wbPlan: "خطة الاستعلام",
      wbDb: "نزّل نسخة قاعدة البيانات",
      wbTables: "الجداول وواجهات العرض:",
      wbNoTables: "لا يوجد",
      wbFileSize: "اختر ملف SQLite حجمه بين ١٠٠ بايت و٣٢ ميبيبايت.",
      wbFileFormat: "هذا ليس ملف قاعدة SQLite قياسيًا.",
      wbFileMode: "هذه قاعدة بصيغة WAL. أنشئ نسخة SQLite مستقلة من البرنامج الأصلي أولًا.",
      wbNoDb: "افتح قاعدة بيانات أو أنشئها أولًا.",
      wbEmptySql: "أدخل شيفرة SQL أولًا.",
      wbSqlSize: "المقطع يتجاوز ٦٥٬٥٣٦ حرفًا.",
      wbPlanSelect: "ابدأ بـ SELECT أو WITH. تعرض الخطة التعليمة الأولى بدون تنفيذها.",
      wbSqlEngine: "تعذّر تشغيل SQLite. افتح الأداة مرة على الإنترنت ثم حاول مجددًا.",
      wbSqlTimeout: "انتهت مهلة SQLite ومسحنا النسخة الموجودة في الذاكرة. افتح الملف أو النموذج مرة أخرى.",
      wbSqlStopped: "توقّف SQLite ومسحنا النسخة الموجودة في الذاكرة.",
      wbFileRead: "تعذّرت قراءة الملف.",
      wbOpened: "قاعدة البيانات جاهزة.",
      wbSaved: "نسخة قاعدة البيانات جاهزة للتنزيل.",
      wbPartial: "ربما غيّرت التعليمات السابقة النسخة الموجودة في الذاكرة.",
      wbStatements: "عدد التعليمات التي نُفّذت: {n}.",
      wbOmitted: "مجموعات النتائج غير المعروضة: {n}.",
      wbSet: "التعليمة {n}",
      wbRows: "نعرض {n} من {total} صفًا.",
      wbCellsCut: "اختُصرت بعض الأعمدة أو القيم.",
      wbCsv: "نزّل المعاينة CSV (مع منع صيغ الجداول النصية)",
      wbReplace: "هل تريد استبدال قاعدة البيانات في الذاكرة؟ نزّل نسخة أولًا للاحتفاظ بتعديلاتك.",
      srShow: "اعرض القيمة الأصلية (محلياً)",
      srTitle: "تنظيف سجل جلسة البرمجة",
      srIntro: "افتح ملف جلسة JSONL بترميز UTF-8، مثل سجل Claude Code، أو الصقه بالأسفل. يتم الفحص والتصدير على جهازك، ولا يُرفع شيء.",
      srWarn: "الكشف تقريبي. يفحص المفاتيح والرموز الشائعة، والحقول النصية الحساسة، والبريد الإلكتروني، وعناوين IP، والمضيفين الداخليين، ومسارات المجلدات الشخصية. قد تفوته النصوص الخاصة والبيانات المرمّزة والقيم الموزّعة على عدة حقول. راجع الملف كاملاً قبل مشاركته.",
      srFile: "افتح ملف الجلسة",
      srInput: "الصق سجل JSONL هنا",
      srGo: "افحص البيانات الحساسة",
      srClear: "امسح الجلسة",
      srReading: "جارٍ قراءة الملف…",
      srReadError: "تعذّرت قراءة هذا الملف كنص بترميز UTF-8.",
      srLarge: "حجم الجلسة يتجاوز الحد (٢ ميغابايت).",
      srBad: "السطر {n} ليس كائن JSON. لم يُصدَّر شيء.",
      srMany: "أكثر من ٣٠٠٠ تطابق. قسّم الجلسة إلى ملفات أصغر.",
      srEmpty: "أدخل سجلاً واحداً على الأقل من الجلسة.",
      srSummary: "{r} سجلات · {n} تطابقات",
      srMatch: "#{i} · {t} · السطر {l} · {n} أحرف",
      srReview: "راجع البيانات المقترح إخفاؤها",
      srHelp: "كل التطابقات محددة مبدئياً. ألغِ التحديد فقط إذا أردت إبقاء القيمة الأصلية في الملف المصدَّر.",
      srPreview: "معاينة الملف قبل التصدير",
      srDownload: "نزّل ملف JSONL بعد المراجعة",
      title: 'أدوات المطوّر', intro: 'أدوات صغيرة للبرمجة اليومية. كل شيء يعمل على جهازك ولا يُرسل أي شيء.',
      json: 'منسّق JSON ومتحقّق منه', jsonD: 'ألصق JSON ثم نسّقه بمسافتين، أو اضغطه، أو تحقق من صلاحيته.',
      b64: 'ترميز بيس64 وفكّه', b64D: 'آمن مع UTF-8: العربية والرموز تُرمَّز وتُفكّ بشكل صحيح.',
      url: 'ترميز الروابط وفكّه', urlD: 'رمّز النص بنسب مئوية لاستعلام رابط، أو فكّه.',
      uuid: 'مولّد UUID v4', uuidD: 'معرّفات عشوائية وفق RFC 4122 الإصدار الرابع، من مولّد التشفير في المتصفح.',
      uuidNil: 'UUID الصفري', uuidMax: 'UUID الأقصى',
      unix: 'محوّل الطابع الزمني Unix', unixD: 'من ثوانٍ (أو مللي ثانية) إلى تاريخ، أو من تاريخ إلى طابع زمني.',
      fmt: 'تنسيق', min: 'ضغط', validate: 'تحقق', enc: 'ترميز', dec: 'فكّ الترميز', gen: 'توليد',
      toDate: 'إلى تاريخ', toTs: 'إلى طابع زمني', phText: 'اكتب أو ألصق هنا', phTs: 'مثال: 1700000000', phDate: 'مثال: 2023-11-14T22:13:20Z',
      errJSON: 'JSON غير صالح: ', errB64: 'ليس بيس64 صالحًا: ', errURL: 'تعذّر الفك: ', errTs: 'ليس طابعًا زمنيًا: ', errDate: 'ليس تاريخًا: ',
      msNote: 'قُرئ كمللي ثانية', secNote: 'قُرئ كثوانٍ',
      re: 'مختبر التعابير النمطية', reD: 'جرّب تعبيرًا نمطيًا بجافاسكربت على نص. تُعرض حتى 100 مطابقة.', rePh: 'النمط، مثل (\\d+)-(\\d+)', reFlags: 'الأعلام (gim)', test: 'اختبر', reErr: 'نمط غير صالح: ', reNone: 'لا مطابقات.', reMore: 'تُعرض أول 100',
      col: 'محوّل الألوان', colD: 'يقبل #rgb أو #rrggbb أو rgb(r,g,b) أو hsl(h,s%,l%) ويعرض hex وRGB وHSL.', colPh: 'مثال: #0b5c7a أو rgb(11,92,122)', conv: 'حوّل', colErr: 'لون غير معروف: ',
      dif: 'مقارنة النصوص', difD: 'قارن نصّين أو ملفّين. جنبًا إلى جنب أو موحّدًا، مع تظليل الكلمات المعدّلة، وخيار تجاهل المسافات أو حالة الأحرف. يعمل على جهازك.', difA: 'النص الأول', difB: 'النص الثاني', compare: 'قارن', difErr: 'فشلت المقارنة: ',
      search: 'ابحث في الأدوات', noMatch: 'لا أدوات مطابقة.', copy: 'نسخ', copied: 'تم النسخ', fav: 'تثبيت', unfav: 'إلغاء التثبيت',
      added: 'مضافة', removed: 'محذوفة', difIgS: 'تجاهل المسافات', difIgC: 'تجاهل حالة الأحرف', difSbs: 'جنبًا إلى جنب', difUni: 'موحّد', difFileA: 'حمّل الملف الأول', difFileB: 'حمّل الملف الثاني', difSame: 'النصّان متطابقان.', difChg: 'أسطر معدّلة', difSw: 'تبديل',
      jwt: 'فاكّ رموز JWT', jwtD: 'يفكّ ترويسة الرمز وحمولته ويعرض حقول الوقت كتواريخ. التوقيع لا يُتحقق منه: الفكّ لا يعني الثقة.', jwtPh: 'ألصق رمز JWT', dec2: 'فكّ', jwtErr: 'ليس رمز JWT: ', jwtSigned: 'التوقيع موجود (غير متحقق منه)', jwtUnsigned: 'لا مقطع توقيع', jwtHeader: 'الترويسة', jwtPayload: 'الحمولة',
      hash: 'مولّد البصمات', hashD: 'SHA-1 وSHA-256 وSHA-384 وSHA-512 لأي نص، من وحدة التشفير في المتصفح.', hashPh: 'النص المراد بصمته', hashBtn: 'ابصم', hashErr: 'فشلت البصمة: ',
      base: 'محوّل الأسس العددية', baseD: 'عشري وست عشري (0x..) وثنائي (0b..) وثماني (0o..)، بأي حجم عبر BigInt.', basePh: 'مثال: 255 أو 0xff أو 0b1111', baseBtn: 'حوّل', baseErr: 'ليس عددًا: ',
      cron: 'مساعد تعابير كرون', cronD: 'خمسة حقول (دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع). يدعم * والقوائم والمجالات والخطوات وأسماء الأشهر والأيام؛ يعرض المواعيد التالية بتوقيتك المحلي. عند تقييد حقلي اليوم معًا تطبق قاعدة كرون: أو.', cronPh: 'مثال: */15 9-17 * * MON-FRI', cronBtn: 'أظهر المواعيد التالية', cronErr: 'تعبير غير صالح: ', cronNext: 'المواعيد التالية (التوقيت المحلي):',
      csv: 'محوّل CSV \u2194 JSON', csvD: 'تحليل وفق RFC 4180 مع كشف الفاصل تلقائيًا (فاصلة أو فاصلة منقوطة أو جدولة). الصف الأول هو الترويسة.', csvPh: 'CSV هنا، أو مصفوفة JSON من كائنات', toJSON: 'CSV إلى JSON', toCSV: 'JSON إلى CSV', csvErr: 'فشل التحويل: ',
      hent: 'كيانات HTML', hentD: 'هرّب النص لـ HTML (كيانات مسماة)، أو هرّب كل ما ليس ASCII ككيانات رقمية، أو فكّ الكيانات.', hentPh: 'نص للتهريب أو الفك', henc: 'تهريب', hencAll: 'تهريب الكل', hdec: 'فك', hentErr: 'فشل: ',
      pw: 'مولّد كلمات المرور', pwD: 'كلمات مرور عشوائية تشفيريًا دون انحياز، مع حرف واحد على الأقل من كل مجموعة مختارة.', pwLen: 'الطول (4-256)', pwLower: 'a-z', pwUpper: 'A-Z', pwDigits: '0-9', pwSymbols: 'رموز', pwBtn: 'ولّد', pwErr: 'تعذّر التوليد: ',
      lorem: 'مولّد نص لوريم', loremD: 'فقرات نائبة للتصاميم والنماذج.', loremN: 'الفقرات (1-20)', loremBtn: 'ولّد', loremErr: 'تعذّر التوليد: ',
      tstat: 'عداد الكلمات وإحصائيات النص', tstatD: 'أحرف، أحرف بلا فراغات، كلمات، أسطر، جمل، وبايتات UTF-8، تُحسب مباشرة.', tstatPh: 'ألصق أو اكتب نصًا', tstatErr: '',
      jesc: 'تهريب سلاسل JSON وفكّه', jescD: 'هرّب سلسلة لتضمينها في JSON، أو فكّ جسم سلسلة JSON (دون علامتي الاقتباس).', jescPh: 'جسم السلسلة', jescBtn: 'تهريب', junesBtn: 'فك', jescErr: 'تهريب غير صالح: ',
      slug: 'مولّد السلاج', slugD: 'روابط صديقة: تُزال علامات الحروف اللاتينية وتُبقى الحروف العربية، والباقي يصير شرطات.', slugPh: 'مثال: Hello World! 2026', slugBtn: 'ولّد', slugErr: 'تعذّر التوليد: ',
      ai: 'شارح الريجكس بالذكاء الاصطناعي (تجريبي)', aiD: 'يشرح التعبير النمطي بلغة بسيطة عبر نموذج مفتوح صغير (Llama 3.2، 1B) يعمل بالكامل داخل متصفحك بتقنية WebGPU. يُنزَّل النموذج مرة واحدة (نحو 880 ميغابايت) ويُخزَّن على جهازك، ولا يُرسَل أي شيء إلى أي مكان.', aiPh: 'النمط، مثل ^(\\w+)@(\\w+)$', aiFlags: 'الأعلام (gim)', aiBtn: 'اشرح',
      aiNoGpu: 'تحتاج هذه الأداة إلى متصفح يدعم WebGPU (كروم أو إيدج أو فايرفوكس أو سفاري حديث على جهاز فيه معالج رسومات). كل ما عداه في هذه الصفحة يعمل دونها.', aiLoading: 'جارٍ تجهيز النموذج: ', aiFirst: 'أول استخدام ينزّل نحو 880 ميغابايت وقد يستغرق دقائق.', aiNote: 'قد يخطئ الذكاء الاصطناعي؛ اعتبر الناتج تلميحًا لا مرجعًا.', aiErr: 'فشل الشرح: ',
      md: 'معاينة ماركداون', mdD: 'معاينة مباشرة لمجموعة آمنة من ماركداون: عناوين، غامق، مائل، يتوسطه خط، شيفرة، كتل شيفرة، روابط، قوائم، اقتباسات وخطوط فاصلة. أي HTML خام يُهرَّب دائمًا فلا يمكن حقن أي وسوم.', mdPh: '# اكتب ماركداون هنا',
      yml: 'محوّل YAML \u2194 JSON', ymlD: 'يحوّل مجموعة من YAML (خرائط وقوائم بالمسافات البادئة، قيم مفردة، سلاسل مقتبسة، تعليقات) إلى JSON، وأي JSON إلى YAML. لا يدعم النمط الانسيابي أو المرتكزات أو الملفات متعددة المستندات.', ymlPh: 'YAML هنا، أو قيمة JSON', ymlToJSON: 'YAML إلى JSON', ymlToYAML: 'JSON إلى YAML', ymlErr: 'فشل التحويل: ',
      hmac: 'مولّد HMAC', hmacD: 'بصمة بمفتاح (HMAC) بخوارزمية SHA-256 أو SHA-384 أو SHA-512، من وحدة التشفير في المتصفح. المفاتيح لا تغادر جهازك أبدًا.', hmacKey: 'المفتاح السري', hmacPh: 'الرسالة', hmacBtn: 'احسب HMAC', hmacErr: 'فشل HMAC: ',
      ids: 'مولّد ULID ونانوآيدي', idsD: 'ULID: ٢٦ حرفًا، قابل للترتيب زمنيًا، بترميز Crockford base32. نانوآيدي: معرّف عشوائي صالح للروابط، ٢١ حرفًا افتراضيًا.', idsULID: 'ULID جديد', idsNano: 'نانوآيدي جديد', idsLen: 'الطول (1-256)', idsErr: 'تعذّر التوليد: ',
      cidr: 'حاسبة CIDR والشبكات', cidrD: 'عنوان IPv4 مع بادئة (192.168.1.10/24): الشبكة، القناع، عكس القناع، البث، نطاق الأجهزة والأعداد.', cidrPh: 'مثال: 10.0.0.37/20', cidrBtn: 'احسب', cidrErr: 'مدخل غير صالح: ',
      jp: 'اختبار JSONPath', jpD: 'استعلم عن JSON بمجموعة من JSONPath: ‎$ . [] [n] [-n] [*] .. والشرائح [a:b]. بلا مرشحات أو سكربتات.', jpDoc: 'مستند JSON', jpPh: 'مثال: $.store.book[*].title', jpBtn: 'استعلم', jpErr: 'فشل الاستعلام: ',
      dd: 'فرق التواريخ', ddD: 'الفرق بين تاريخين بحسب التقويم: سنوات، أشهر، أيام، إجمالي الأيام، أسابيع وأيام العمل.', ddA: 'من (YYYY-MM-DD)', ddB: 'إلى (YYYY-MM-DD)', ddBtn: 'قارن', ddErr: 'تواريخ غير صالحة: ',
      chm: 'حاسبة chmod', chmD: 'من النظام الثماني (755، 4755) إلى الرمزي (rwxr-xr-x) والعكس، مع setuid وsetgid وsticky.', chmPh: 'مثال: 755 أو rwxr-xr-x', chmBtn: 'حوّل', chmErr: 'صلاحيات غير صالحة: ',
      asc: 'جدول ASCII', ascD: 'الرموز 0-127 بالعشري والست عشري والثنائي. اكتب للتصفية بالرقم أو الست عشري أو اسم الرمز.', ascPh: 'تصفية، مثل LF أو 0x41 أو a', ascBtn: 'اعرض', ascErr: 'لا نتائج: ',
      sql: 'منسّق SQL', sqlD: 'يكبّر الكلمات المفتاحية، ويكسر الأسطر عند العبارات، ويزيح الاستعلامات الفرعية. النصوص والتعليقات تبقى كما كُتبت. لا يرتبط بلهجة معينة.', sqlPh: 'الصق SQL هنا', sqlBtn: 'نسّق', sqlErr: 'تعذّر التنسيق: ',
      tz: 'مقارنة المناطق الزمنية', tzD: 'حوّل وقتًا محليًا إلى عدة مناطق مع احتساب التوقيت الصيفي. المناطق بأسماء IANA مثل Europe/London، واحدة في كل سطر.', tzTime: 'الوقت المحلي (YYYY-MM-DD HH:MM)', tzFrom: 'من منطقة، مثل Europe/London', tzTo: 'إلى مناطق، واحدة في كل سطر', tzBtn: 'حوّل', tzErr: 'تعذّر التحويل: ',
      ts: 'JSON إلى نماذج كود', tsD: 'يولّد نماذج معرّفة الأنواع من عيّنة JSON: واجهات TypeScript أو هياكل Go أو dataclasses بايثون أو نماذج Pydantic أو مخططات Zod أو أصناف C#. مصفوفات الكائنات تُدمج والمفاتيح الناقصة تصير اختيارية.', tsPh: 'الصق عينة JSON', tsRoot: 'اسم النوع الجذري', tsBtn: 'ولّد', tsErr: 'تعذّر التوليد: ',
      qr: 'مولّد رمز QR', qrD: 'يُنشأ داخل متصفحك. نزّله بصيغة SVG. لا يُرسل شيء لأي جهة.', qrPh: 'النص أو الرابط المراد ترميزه', qrBtn: 'أنشئ الرمز', qrErr: 'تعذّر إنشاء الرمز: ', qrDl: 'تنزيل SVG', qrInfo: 'الإصدار {v}، {n}×{n} وحدة، القناع {m}',
      sq3: 'عارض SQLite', sq3D: 'افتح ملف .sqlite أو .db، تصفّح الجداول ونفّذ استعلامات SQL. الملف لا يغادر جهازك. المحرّك (sql.js بترخيص MIT) يُحمَّل عند أول استخدام ثم يعمل دون اتصال.', sq3File: 'افتح ملف قاعدة بيانات', sq3New: 'قاعدة بيانات فارغة جديدة', sq3Run: 'نفّذ', sq3Csv: 'تنزيل CSV', sq3Db: 'تنزيل القاعدة', sq3Loading: 'جارٍ تحميل المحرّك...', sq3Err: 'خطأ: ', sq3Tables: 'الجداول: ', sq3None: '(لا شيء)', sq3Rows: ' صف', sq3Cut: ' (يعرض أول 1000)', sq3Done: 'تم. عدد التغييرات: ',
      db: 'DBML إلى مخطط علاقات', dbD: 'اكتب مخطط قاعدة بياناتك بلغة DBML: Table وRef وEnum. تحصل على مخطط علاقات تنزّله بصيغة SVG، مع أوامر CREATE لـ PostgreSQL. يعمل على جهازك.', dbBtn: 'ارسم المخطط', dbSqlBtn: 'ولّد SQL', dbDl: 'تنزيل SVG', dbErr: 'خطأ في DBML: ',
      jg: 'عارض JSON كرسم', jgD: 'يرسم JSON كصناديق مترابطة. اضغط عنوان الصندوق لطيّه أو فتحه، واضغط أي صف لرؤية مساره. يعمل على جهازك.', jgBtn: 'ارسم', jgFold: 'اطوِ الكل', jgUnfold: 'افتح الكل', jgDl: 'تنزيل SVG', jgSearch: 'ابحث عن مفتاح أو قيمة', jgErr: 'JSON غير صالح: ', jgPathLbl: 'المسار: ',
      mm: 'محرر Mermaid', mmD: 'اكتب نص Mermaid وشاهد المخطط. مخططات انسيابية وتسلسلية وعلاقات وغانت وحالات وأصناف. نزّله بصيغة SVG. المحرّك (Mermaid بترخيص MIT) يُحمَّل عند أول استخدام ثم يعمل دون اتصال. لا يُرسل شيء لأي جهة.', mmBtn: 'ارسم', mmDl: 'تنزيل SVG', mmErr: 'خطأ في Mermaid: ', mmLoad: 'جارٍ تحميل المحرّك...', mmSample: 'مثال',
      oa: 'مدقّق OpenAPI', oaD: 'الصق مواصفات OpenAPI 3.x أو Swagger 2.0 (بصيغة JSON أو YAML). يفحص البنية ومعاملات المسار والاستجابات والمعرّفات المكررة وروابط $ref وأسماء الأمان، ثم يعرض نقاط النهاية. يعمل على جهازك.', oaBtn: 'تحقّق', oaErr: 'تعذّرت قراءة المواصفات: ', oaValid: 'صالحة. ', oaInvalid: 'غير صالحة. ', oaCount: ' أخطاء، ', oaWarn: ' تحذيرات', oaEps: 'نقاط النهاية', oaNoIssues: 'لا مشاكل.',
      dlD: 'أو الصق SQL (‏CREATE TABLE وALTER TABLE ... FOREIGN KEY وCREATE TYPE ... ENUM، بصيغة PostgreSQL أو MySQL أو SQLite) لتحويله إلى DBML. تُتجاهل بقية الأوامر.', dlBtn: 'حوّل SQL إلى DBML', dlErr: 'خطأ في استيراد SQL: ', dlOk: ' جداول، ', dlRefs: ' علاقات.',
      cs: 'محلّل سلسلة الاتصال', csD: 'الصق سلسلة اتصال MySQL أو MariaDB أو PostgreSQL (رابط أو JDBC أو كلمات libpq أو مفتاح=قيمة;) لتفكيكها إلى حقول، أو املأ الحقول لتوليد كل الصيغ. لا يغادر شيء جهازك.', csIn: 'سلسلة الاتصال', csParse: 'حلّل', csEngine: 'قاعدة البيانات', csHost: 'المضيف (افصل بفواصل إن تعدد)', csPort: 'المنفذ (واحد لكل مضيف، بفواصل)', csUser: 'المستخدم', csPass: 'كلمة المرور', csDb: 'اسم قاعدة البيانات', csParams: 'خيارات، مفتاح=قيمة في كل سطر', csMask: 'أخفِ كلمة المرور في الناتج', csErr: 'تعذّرت قراءة السلسلة: ', csFmt: 'الصيغة المكتشفة: ',
      dsm: 'مفكّك الشيفرة وعارض ترويسة ELF/PE', dsmD: 'الصق شيفرة الآلة بصيغة هيكس أو افتح ملف ELF أو PE. يعرض الترويسات ثم يفككها بمكتبة Capstone (مترجمة إلى WebAssembly وتعمل دون اتصال). للهيكس الخام اختر المعمارية الصحيحة، أما الملف فيضبطها تلقائياً.', dsmHex: 'بايتات هيكس', dsmFile: 'ملف ELF أو PE', dsmArch: 'المعمارية', dsmSyn: 'الصيغة', dsmBase: 'العنوان الأساسي (هيكس)', dsmFrom: 'فكّك من', dsmRaw: 'بداية الملف أو البايتات الملصقة', dsmEntry: 'نقطة الدخول', dsmGo: 'فكّك', dsmNeed: 'الصق بايتات هيكس أو افتح ملفاً أولاً.', dsmBadHex: 'مشكلة في الهيكس: ', dsmNone: 'لم يُفكّ شيء. تحقق من المعمارية ومن موضع البداية.', dsmErr: 'تعذّر تحميل المحرك: ', dsmLoading: 'جارٍ تحميل المحرك...', dsmCount: ' تعليمة (يتوقف عند 5000، والملف يُقرأ منه 4096 بايت كحد أقصى).', dsmNoArch: 'نوع الجهاز هذا غير مدعوم في المفكك. تُعرض الترويسات فقط.',
      vb: 'اختبار أداء البحث بالمتجهات', vbDesc: 'أدخل حجم التضمين وعدد المتجهات التي ستخزنها. يجري هنا اختبار حقيقي داخل Web Worker: مسح كامل دقيق مقابل فهرس HNSW صغير، وكلاهما بجافاسكربت صرفة. يعرض زمن الاستعلام وتقدير الذاكرة ونقطة التقاطع التي يبدأ عندها HNSW بالتفوق، وهل تناسبك المقارنة الكاملة (sqlite-vec أو pgvector بلا فهرس) أم فهرس تقريبي (pgvector مع HNSW).', vbWarn: 'هذه الأرقام تخص هذا المتصفح وهذا الجهاز، لا الخادم. استخدمها للمقارنة بين الطريقتين ولرؤية شكل المنحنيات، وليس كوعود بزمن الاستجابة في الإنتاج.', vbD1: 'الأبعاد', vbN: 'عدد المتجهات (الهدف)', vbBud: 'الحد الأقصى لزمن الاستعلام (مللي ثانية، على خادمك)', vbTime: 'أقصى مدة للاختبار (ثوانٍ)', vbGo: 'شغّل الاختبار', vbStop: 'إيقاف', vbAt: 'عند ', vbVec: ' متجه، ', vbDim: 'بُعد', vbFlat: 'المسح الكامل', vbExtra: 'تقدير بالاستقراء', vbMem: 'الذاكرة: ', vbMemV: 'متجهات', vbMemG: 'رسم HNSW', vbMemNote: 'محسوبة لـ float32 وM=16 وليست مقيسة', vbCross: 'نقطة التقاطع (HNSW أسرع من المسح الكامل): نحو ', vbVecs: 'متجه', vbMeasured: 'مقيسة', vbNoCross: 'لم تُبلغ ضمن النطاق المختبر', vbRecall: 'استرجاع HNSW@10: ', vbRecallAt: 'عند n=', vbRecallNote: ' (ef=100، M=16، بيانات عشوائية وهي أصعب على HNSW من التضمينات الحقيقية)', vbPickFlat: 'يُقدَّر أن المسح الكامل (الدقيق) يناسب حدّك البالغ %b مللي ثانية عند هذا الحجم. يكفي sqlite-vec (مسح كامل فقط، ولا يملك فهرساً تقريبياً بعد) أو pgvector بلا فهرس، بنتائج دقيقة.', vbPickAnn: 'يُقدَّر أن المسح الكامل يتجاوز حدّك البالغ %b مللي ثانية عند هذا الحجم. استخدم فهرساً تقريبياً: pgvector مع HNSW. لا يملك sqlite-vec فهرساً تقريبياً بعد، فيبقى مسحاً كاملاً.', vbBuild: 'بناء HNSW', vbHonest: 'الطريقة: متجهات وحدة عشوائية اصطناعية، تشابه جيب التمام، 30 استعلاماً لكل حجم (الوسيط)، أفضل 10. تتضاعف الأحجام حتى حد الوقت، وما فوق ذلك يُستقرأ (المسح الكامل خطي في n، وHNSW لوغاريتمي). الخادم الذي يستخدم SIMD أو مسحاً متوازياً أو ضغطاً سيكون أسرع، والذي ينتقل هو شكل المقارنة. وفق توثيقهما: sqlite-vec مسح كامل فقط، وpgvector دقيق افتراضياً مع فهرسي HNSW وIVFFlat اختيارياً.', vbBad: 'تحقق من المدخلات: الأبعاد من 2 إلى 4096، العدد 1000 على الأقل، حد زمن موجب، ومدة 5 ثوانٍ على الأقل.', vbNoWorker: 'هذا المتصفح لا يدعم Web Worker.', vbRunning: 'جارٍ التشغيل...', vbFew: 'الوقت لا يكفي لحجمين. ارفع حد الوقت أو قلّل الأبعاد.', vbCutMsg: 'انتهى. توقفت المضاعفة عند حد الوقت والباقي مستقرأ.', vbDone: 'انتهى.', vbStopped: 'أُوقف.', vbErr: 'خطأ في الاختبار: ',
      rd: 'هل هو آمن للصق في الذكاء الاصطناعي؟', rdD: 'الصق نصاً فيه سجلات أو إعدادات أو شيفرة. تُستبدل الأسرار بعناصر نائبة ثابتة مثل [KEY_1] أو [HOST_2]. الصق رد الذكاء الاصطناعي في الصندوق الثاني لتعود القيم الحقيقية. كل شيء يعمل داخل هذه الصفحة دون اتصال، والقيمة نفسها تأخذ دائماً العنصر النائب نفسه.', rdWarn: 'الكشف يعتمد على أنماط نصية وفحص عشوائية، فقد يفوته أشياء (أسماء، كلمات مرور عادية داخل جمل، أسماء مضيفين بلا لاحقة داخلية) وقد ينبّه على نصوص بريئة. اقرأ الناتج قبل لصقه في أي مكان.', rdIn: 'النص المراد تنظيفه', rdPh: 'الصق السجلات أو الإعدادات أو الشيفرة هنا', rdEnt: 'نبّه أيضاً على النصوص التي تبدو عشوائية (فحص العشوائية)', rdDom: 'نطاقات داخلية إضافية، واحد في كل سطر (المضيفون تحتها يصبحون HOST_n)', rdGo: 'أخفِ', rdCopy: 'انسخ', rdClear: 'انسَ الجدول', rdOut: 'النص بعد التنظيف', rdFound: 'تم استبدال ', rdCheck: 'راجع النص ثم انسخه.', rdNone: 'لم يُعثر على شيء حساس. اقرأه قبل اللصق مع ذلك.', rdChars: 'حرفاً', rdSave: 'احفظ الجدول (JSON)', rdLoad: 'حمّل جدولاً', rdLoaded: 'تم تحميل الجدول، عدد المدخلات: ', rdBadMap: 'هذا الملف ليس جدولاً محفوظاً من هذه الأداة.', rdCleared: 'تم مسح الجدول.', rdMapNote: 'الجدول يحمل الأسرار الحقيقية. يبقى في هذه الصفحة فقط حتى تحفظه، والملف المحفوظ نص عادي فأبقِه خاصاً. لا تلصقه أبداً في ذكاء اصطناعي.', rdReplyH: 'رد الذكاء الاصطناعي', rdReply: 'رد الذكاء الاصطناعي', rdReplyPh: 'الصق رد الذكاء الاصطناعي هنا', rdRestoreGo: 'أعد القيم الحقيقية', rdBack: 'الرد بعد الاستعادة', rdRestored: 'العناصر النائبة المستعادة: ', rdUnknown: 'عناصر نائبة غير معروفة تُركت كما هي: ', rdNoMap: 'لا يوجد جدول بعد، شغّل «أخفِ» أولاً',
      ac: 'محاكي تكلفة الوكيل', acD: 'حساب فقط دون ذكاء اصطناعي. في كل جولة يعيد الوكيل إرسال المحادثة كلها، فتنمو الفاتورة أسرع من عدد الجولات. حدّد شكل الجلسة واختر نموذجاً ونمط كاش وأضف أحداثاً لترى أين يضاعف كسر كاش واحد أو توقف واحد أو مخرجات أداة ضخمة تكلفة جولة أو الفاتورة كلها.', acDate: 'الأسعار بتاريخ', acAdd: 'أضف صف نموذج', acPriceNote: 'بالدولار لكل مليون رمز، وهي الأسعار القياسية للسياق القصير منقولة من صفحات أسعار المزودين في التاريخ الظاهر (Anthropic: platform.claude.com/docs/en/about-claude/pricing؛ OpenAI: developers.openai.com/api/docs/pricing). عدّل أي قيمة. الأسعار تتغير وشرائح السياق الطويل والدفعات تختلف، فراجع عقدك.', acModel: 'النموذج', acMode: 'الكاش', acModeShort: 'كاش، مدة قصيرة', acModeLong: 'كاش، مدة طويلة', acModeNone: 'دون كاش', acEv: 'الأحداث', acEvH: 'الأحداث، واحد في كل سطر: "break 20" (تتغير بادئة الكاش عند الجولة 20)، "gap 8 15" (15 دقيقة توقف قبل الجولة 8)، "log 12 60000" (تصل مخرجات أداة من 60000 رمز عند الجولة 12). الأسطر التي تبدأ بـ # تُتجاهل.', acEvBad: 'تعذّرت قراءة أسطر الأحداث هذه: ', acBad: 'تحقق من الأرقام: الجولات من 1 إلى 2000 وبقية القيم صفر أو أكثر.', acTurns: 'جولة', acNoEv: 'دون أحداث ', acFinal: 'حجم السياق في النهاية: ', acTok: 'رمز', acBigCtx: 'وهذا يتجاوز 200 ألف رمز حيث تفرض نماذج كثيرة أسعار سياق طويل غير محسوبة هنا', acTurn: 'الجولة ', acPrev: 'الجولة التي قبلها', acThat: 'في تلك الجولة', acRun: 'على مدى الجلسة كلها', acNoSpike: 'لا توجد جولة تكلّف ضعف التي قبلها.', acHonest: 'النموذج: كل جولة تدفع مدخلات للبادئة كلها مع مخرجات الأداة الجديدة ثم رموز المخرجات. مع الكاش تُقرأ البادئة القديمة من الكاش وتُكتب الرموز الجديدة فقط. كسر الكاش أو توقف أطول من عمر الكاش يعيد كتابة البادئة كلها بسعر كتابة الكاش. السجل الكبير يُدفع مرة كمدخل جديد ثم يبقى في كل بادئة لاحقة. الأرقام تقديرات من مدخلاتك وليست فاتورة؛ المقسّمات ورموز التفكير وكلفة استدعاء الأدوات تختلف.', acGo: 'حاكِ', acTurnsL: 'الجولات', acSysL: 'رموز النظام والأدوات', acUserL: 'رموز الرسالة الأولى', acToolL: 'رموز كل مخرجات أداة', acOutL: 'رموز المخرجات لكل جولة', acGapL: 'التوقف المعتاد بين الجولات (دقيقة)',
      ar: 'حاسبة توفير التوجيه بين النماذج', arD: 'أرسل الطلبات السهلة إلى نموذج رخيص والصعبة إلى نموذج قوي. تقارن هذه الحاسبة التكلفة المجمعة بتكلفة استخدام النموذج القوي لكل شيء. تستخدم جدول الأسعار أعلاه. لا يوجد وسيط، فهي تحسب فقط.', arStrong: 'النموذج القوي', arCheap: 'النموذج الرخيص', arReq: 'عدد الطلبات', arIn: 'رموز المدخلات لكل طلب', arOutT: 'رموز المخرجات لكل طلب', arEasy: 'نسبة السهل %', arEsc: 'نسبة السهل الذي يفشل ويُعاد على القوي %', arRt: 'كلفة الموجّه، دولار لكل 1000 طلب', arGo: 'احسب', arBad: 'تحقق من الأرقام: النسب بين 0 و100 وبقية القيم صفر أو أكثر.', arSingle: 'النموذج القوي فقط ', arRouted: 'مع التوجيه ', arSaved: 'الوفر ', arBreak: 'يصل الوفر إلى الصفر إذا صُعّدت هذه النسبة من الطلبات السهلة: ', arLoss: 'بهذه الإعدادات يكلّف التوجيه أكثر من استخدام النموذج القوي وحده.', arHonest: 'يستخدم أسعار المدخلات والمخرجات العادية دون كاش أو خصم دفعات. الجودة غير محسوبة: لا يتحقق الوفر إلا إذا أجاب النموذج الرخيص عن الطلبات السهلة جيداً بما يكفي.',
      mcl: 'ملف قفل أدوات MCP', mclD: 'الصق ناتج tools/list من MCP. تُحوَّل كل أداة (الاسم والوصف ومخطط الإدخال) إلى صيغة قياسية وتُجزَّأ بـ SHA-256، فتحصل على ملف قفل تضعه في المستودع. لاحقاً الصق tools/list جديداً مع ملف القفل القديم لترى ما تغيّر على هيئة فروق يمكن وضعها في طلب سحب. كما تُفحص الأوصاف والمخططات بحثاً عن محارف يونيكود مخفية وعبارات تشبه التعليمات وروابط.', mclLimit: 'لا تستطيع هذه الصفحة الاتصال بخوادم MCP، ولا الوصول إلى خوادم stdio المحلية. احصل أنت على ناتج tools/list والصقه هنا. التنبيهات اجتهادية: النتيجة النظيفة ليست دليلاً على أمان الخادم، والتنبيه ليس دليلاً على خبثه. لا يُرفع شيء.', mclIn: 'JSON ناتج tools/list', mclSrv: 'اسم الخادم (اختياري)', mclFull: 'احفظ الأوصاف والمخططات كاملة في ملف القفل (فروق مقروءة في طلبات السحب، والتجزئات تُحفظ دائماً)', mclMake: 'أنشئ ملف القفل', mclDl: 'تنزيل', mclLockOut: 'ملف القفل', mclCheckH: 'قارن بملف قفل', mclLockIn: 'JSON ملف القفل', mclLockPh: 'الصق ملف mcp-tools.lock.json المحفوظ في المستودع هنا', mclCheck: 'قارن', mclBadLock: 'ملف القفل ليس JSON صالحاً.', mclTools: 'أداة', mclFlagsN: 'تنبيه', mclHeur: 'التنبيهات اجتهادية وغير كاملة. أما تغيّر التجزئة فدقيق.', agf: 'مخطط بنية الشيفرة', agfD: 'اسحب مجلد شيفرة أو ملف zip. تقرأ الصفحة عبارات الاستيراد وتبني مخطط اعتماديات بين الوحدات وتكشف الاعتماديات الدائرية وتكتب ملخصاً قصيراً بحجم ثابت (الوحدات والروابط وأكثر الملفات اعتماداً عليها والدورات والحزم الخارجية) يمكنك لصقه في أداة برمجة بالذكاء الاصطناعي. تُقرأ الملفات داخل هذه الصفحة ولا تُرفع.', agfLimit: 'الحدود: تُستخرج عبارات الاستيراد بأنماط نصية لا بمحلل لغوي كامل، فتفوت الاستيرادات الديناميكية والشيفرة المولّدة وبعض اختصارات المسارات. اللغات: JavaScript/TypeScript وPython وGo وRust وJava/Kotlin وC/C++ وRuby وPHP (مع ربط محلي) وC# (قائمة الاستيراد فقط دون روابط بين الملفات). خادم فهم الشيفرة الكامل مع قاعدة بيانات رسومية وتحديث لكل إيداع يحتاج خادماً يعمل باستمرار، لذلك لا يمكن تشغيله في صفحة ثابتة.', agfFolder: 'مجلد الشيفرة', agfZip: 'أو ملف zip', agfDepth: 'عمق المجلدات', agfView: 'العرض', agfMod: 'المجلدات', agfFile: 'الملفات', agfBud: 'حجم الملخص (رموز، تقريبي)', agfSum: 'الملخص للصق', agfTooMany: 'عدد الملفات أكبر من أن يُعرض كملفات، يُعرض المجلدات.', agfLines: 'سطراً', agfImports: 'يستورد', agfImportedBy: 'يستورده', agfExt: 'حزم خارجية', agfFiles: 'ملفاً', agfEdges: 'رابطاً', agfCycles: 'دورة', agfExtN: 'حزمة خارجية', agfSkipped: 'تم تخطي (كبير جداً): ', agfNone: 'لم يُعثر على ملفات شيفرة مدعومة.', agfReading: 'جارٍ قراءة الملفات...', agfZipErr: 'تعذرت قراءة ملف zip: ', agfHonest: 'انقر دائرة لترى ما تستورده (أحمر) وما يستورده (أزرق). مرّر للتكبير واسحب للتحريك. عدد الرموز تقديري.', cpc: 'تكلفة كل تعديل مقبول', cpcD: 'أسقط سجلات جلسات Claude Code (JSONL) وناتج git log. تُسعَّر كل مكالمة نموذج في السجل من أعداد الرموز المسجلة (الإدخال والإخراج وقراءات الذاكرة المؤقتة وكتاباتها) بجدول أسعار مؤرخ يمكنك تعديله، ثم تُنسب إلى أول إيداع بعدها، فترى تكلفة كل إيداع والمتوسط لكل إيداع. كل شيء يبقى داخل هذه الصفحة.', cpcLimit: 'هذا تقدير وليس فاتورة: هو أعداد الرموز المسجلة مضروبة في الأسعار أدناه. تُنسب المكالمات إلى الإيداع التالي حسب الوقت، فيختلط العمل المتوازي أو على فرع آخر. المدعوم سجلات Claude Code فقط، بالصيغة التي رصدها المجتمع (الجهة المصنِّعة لا توثقها)، وقد جُرّبت هنا على عينات مبنية من هذا الوصف فقط. سجلات Codex غير مدعومة. توجد السجلات في ~/.claude/projects/.', cpcLog: 'سجل جلسة Claude Code (JSONL)', cpcLogFile: 'ملفات سجل الجلسات (.jsonl)', cpcGit: 'ناتج git log', cpcGitFile: 'ملف ناتج git log', cpcGitHow: 'شغّل هذا الأمر داخل المستودع (أضف اسم فرع مثل main لتُحسب الإيداعات التي وصلت إليه فقط، وهذا ما يعنيه «المقبول» هنا) والصق الناتج:', cpcDate: 'تاريخ الأسعار', cpcMapH: 'صف السعر المستخدم لكل نموذج في السجل (اختر واحداً إن ظهر «بلا سعر»):', cpcNoPrice: '(بلا سعر)', cpcCalls: 'مكالمة', cpcGo: 'احسب', cpcNoCalls: 'لم يُعثر في السجل على مكالمات مساعد تحمل بيانات استخدام.', cpcNoGit: 'لم يُعثر على إيداعات. المتوقع أسطر من: المعرّف ثم علامة جدولة ثم التاريخ ثم علامة جدولة ثم العنوان.', cpcTotal: 'إجمالاً', cpcPer: 'لكل إيداع فيه نشاط', cpcCommits: 'إيداعاً', cpcAfter: 'بعد آخر إيداع (لم يُودَع أو ما زال قيد العمل): ', cpcBad: 'سطراً غير مقروء', cpcUnpriced: 'بلا سعر (تُحسب صفراً): ', clxTitle: 'الحاسبات', clxAll: 'كل الحاسبات', clxBack: 'كل الأدوات',
      fcm: 'مقارنة المجلدات', fcmD: 'اختر مجلدين لترى أي الملفات تختلف أو تنفرد بها جهة أو تتطابق. اضغط على ملف مختلف لترى فرق النص أو أول بايتات مختلفة. تُقرأ الملفات على جهازك ولا تُرفع.', fcmNote: 'متصفحات كروميوم (كروم وإيدج وبريف) تستخدم منتقي المجلدات عبر File System Access. المتصفحات الأخرى تستخدم منتقي رفع المجلد، وهو أيضاً يبقى على جهازك.', fcmPickA: 'اختر المجلد A', fcmPickB: 'اختر المجلد B', fcmIgn: 'تجاهل .git وnode_modules و.DS_Store', fcmGo: 'قارن', fcmFilter: 'عرض', fcmAll: 'الكل', fcmDiff: 'مختلف', fcmOnlyA: 'في A فقط', fcmOnlyB: 'في B فقط', fcmSame: 'متطابق', fcmPath: 'المسار', fcmStatus: 'الحالة', fcmNeed: 'اختر المجلدين أولاً.', fcmBusy: 'جارٍ المقارنة ', fcmFiles: ' ملفاً: ', fcmCap: 'المعروض ', fcmFirst: 'أول اختلاف عند البايت ', fcmErr: 'خطأ في مقارنة المجلدات: ', fcmTooMany: 'أكثر من 20000 ملف في مجلد. اختر مجلداً أصغر.',
      mk: 'مولّد بيانات تجريبية', mkD: 'حقل في كل سطر بصيغة الاسم:النوع. الأنواع: id, uuid, first, last, name, email, int(min,max), float(min,max,decimals), bool, date(from,to), city, country, company, word, phone, ip, pick(a,b,c). نفس البذرة تعطي نفس البيانات.', mkRows: 'عدد الصفوف', mkSeed: 'البذرة', mkTable: 'اسم جدول SQL', mkBtn: 'ولّد', mkErr: 'تعذّر التوليد: ', mkDl: 'تنزيل',
      caseC: 'محوّل حالات الأسماء', caseD: 'اسم واحد بكل اصطلاح: camelCase وPascalCase وsnake_case وkebab-case وUPPER_SNAKE والعنوانية والصغرى.', casePh: 'مثال: user first name', caseBtn: 'حوّل', caseErr: 'تعذّر التحويل: ',
      hcModel: "النموذج", hcInput: "المدخلات", hcCacheRead: "قراءة الكاش", hcWShort: "كتابة (قصير)", hcWLong: "كتابة (طويل)", hcOutput: "المخرجات", hcTtlShort: "TTL القصير (د)", hcTtlLong: "TTL الطويل (د)", hcW5: "كتابة (5 د)", hcW1h: "كتابة (ساعة)", hcRemove: "إزالة", hcCommit: "الالتزام", hcSubject: "العنوان", hcCalls: "الاستدعاءات", hcCost: "التكلفة التقديرية", hcMatch1: " تطابق", hcMatchN: " تطابقات",
      chn: "سلسلة الأدوات", chnD: "اربط الأدوات ببعضها. الصق النص مرة واحدة وأضف الخطوات، ويصبح ناتج كل خطوة مدخلاً للتي بعدها. مثال: فك ترميز Base64 ثم تنسيق JSON ثم حساب التجزئة. شارك السلسلة كاملة برابط. لا يغادر شيء هذه الصفحة، والأدوات المنفردة كما هي.", chnIn: "نص الإدخال", chnInPh: "الصق أو اكتب النص الذي تبدأ به", chnFile: "حمّل الإدخال من ملف", chnAdd: "أضف خطوة", chnAddPick: "اختر خطوة...", chnPreset: "ابدأ من مثال", chnPresetPick: "أمثلة...", chnP1: "من Base64 إلى JSON إلى SHA-256", chnP2: "قراءة JWT", chnP3: "JSON مرمّز في الرابط إلى YAML", chnP4: "تنظيف قائمة أسطر", chnStep: "الخطوة", chnUp: "انقل لأعلى", chnDown: "انقل لأسفل", chnDel: "احذف الخطوة", chnSkipped: "تم التخطي لأن خطوة سابقة فشلت.", chnChars: "محرفاً", chnShown: "تُعرض أول {n} محرفاً. النسخ يشمل كل شيء.", chnFinal: "الناتج النهائي", chnShare: "انسخ رابط هذه السلسلة", chnShareIn: "أدرج نص الإدخال في الرابط", chnShareBig: "طول الرابط {n} محرفاً. بعض التطبيقات تقطع الروابط الطويلة، فاستخدم «احفظ السلسلة» إن لم يُفتح.", chnShareDone: "تم نسخ الرابط", chnSave: "احفظ السلسلة (ملف)", chnLoad: "حمّل سلسلة (ملف)", chnBad: "تعذرت قراءة هذه السلسلة.", chnClear: "امسح الكل", chnEmpty: "لا توجد خطوات بعد. أضف واحدة أدناه أو ابدأ من مثال.", chnMs: "مللي ثانية", chnCEnc: "الترميز", chnCData: "صيغ البيانات", chnCHash: "التجزئة والرموز", chnCText: "النص", chnCNum: "الأرقام والوقت", chnOPath: "JSONPath", chnORoot: "اسم النوع الجذر", chnOAlgo: "الخوارزمية", chnOKey: "المفتاح السري", chnOStyle: "النمط", chnOFind: "ابحث عن", chnOWith: "استبدل بـ", chnORegex: "تعبير نمطي", chnODesc: "تنازلي", chnONum: "رقمي", chnOPat: "النمط (تعبير نمطي)", chnOInv: "أبقِ الأسطر غير المطابقة", chnOTo: "حوّل إلى", chnTb64e: "ترميز Base64", chnTb64d: "فك ترميز Base64", chnTb64ue: "ترميز Base64URL", chnTb64ud: "فك ترميز Base64URL", chnTurle: "ترميز الرابط", chnTurld: "فك ترميز الرابط", chnThexe: "نص إلى hex", chnThexd: "hex إلى نص", chnThtmle: "تهريب HTML", chnThtmld: "إلغاء تهريب HTML", chnTjsone: "تهريب سلسلة JSON", chnTjsonu: "إلغاء تهريب سلسلة JSON", chnTgzip: "ضغط Gzip إلى Base64", chnTgunzip: "من Base64 إلى نص بعد فك Gzip", chnTjsonf: "تنسيق JSON", chnTjsonm: "ضغط JSON", chnTjsons: "ترتيب مفاتيح JSON", chnTjsonp: "استعلام JSONPath", chnTy2j: "من YAML إلى JSON", chnTj2y: "من JSON إلى YAML", chnTc2j: "من CSV إلى JSON", chnTj2c: "من JSON إلى CSV", chnTj2ts: "من JSON إلى TypeScript", chnTl2j: "أسطر إلى مصفوفة JSON", chnTj2l: "مصفوفة JSON إلى أسطر", chnThash: "تجزئة", chnThmac: "HMAC", chnTjwt: "فك JWT", chnTtrim: "إزالة المسافات الطرفية", chnTlower: "أحرف صغيرة", chnTupper: "أحرف كبيرة", chnTcaseof: "تغيير نمط التسمية", chnTslug: "إنشاء slug", chnTsortl: "ترتيب الأسطر", chnTuniq: "إزالة الأسطر المكررة", chnTrevl: "عكس ترتيب الأسطر", chnTrepl: "بحث واستبدال", chnTgrep: "تصفية الأسطر", chnTxtr: "استخراج المطابقات", chnTsqlf: "تنسيق SQL", chnTu2d: "وقت يونكس إلى تاريخ", chnTd2u: "تاريخ إلى وقت يونكس", chnTbasec: "نظام العد",
      dpCsv: "نزّل CSV", dpQuantH: "الذاكرة حسب صيغة المتجه", dpQuantNote: "محسوبة من الأحجام وليست مقيسة. الصيغ الأصغر تخفض الدقة وتحتاج غالباً إلى إعادة ترتيب بالمتجهات الكاملة، فاختبر الدقة على بياناتك أولاً. حجم الرسم ثابت.", dpAllModels: "التشغيل نفسه على كل صف أسعار، الأرخص أولاً", dpMedian: "الوسيط لكل التزام", dpP90: "المئين 90", dpMax: "الأعلى", dpByModel: "حسب النموذج:",
      jd: 'مقارنة JSON منظّمة', jdD: 'قارن مستندي JSON حقلًا بحقل: الحقول المضافة والمحذوفة والمتغيّرة والمتبدّلة النوع، مع التفريق بين حقل ناقص وحقل أصبحت قيمته فاضية. يصدّر ملف تغييرات قياسي (JSON Patch وفق RFC 6902). المصفوفات تُقارن حسب الترتيب.',
      jdA: 'JSON أ (قبل)', jdB: 'JSON ب (بعد)', jdGo: 'قارن', jdSame: 'لا اختلافات.', jdSummary: '{n} تغييرًا',
      jdAdded: 'أُضيف', jdRemoved: 'حُذف', jdChanged: 'تغيّر', jdType: 'تبدّل النوع', jdWasEmpty: '(كان فارغًا)', jdNowEmpty: '(أصبح فارغًا)',
      jdPatch: 'ملف التغييرات JSON Patch (RFC 6902، يحوّل أ إلى ب)', jdDl: 'تنزيل ملف التغييرات', jdErr: 'JSON غير صالح في ',
      jsv: 'مدقّق JSON Schema', jsvD: 'تحقّق من بيانات JSON مقابل مخطط JSON Schema: الأنواع والحقول المطلوبة ومجالات القيم وأنماط النصوص وأحجام المصفوفات والكائنات وenum/const وallOf/anyOf/oneOf/not والمرجع المحلي $ref. الكلمات غير المدعومة تُعرَض بوضوح ولا يُوثق بها بصمت. الفحص الحالي لصيغة الكتابة فقط موجود في منسّق JSON أعلاه.',
      jsvSchema: 'مخطط JSON Schema', jsvData: 'بيانات JSON', jsvGo: 'تحقّق', jsvValid: 'صالحة. لا أخطاء.', jsvInvalid: 'غير صالحة.', jsvUnsup: 'لم يتم التحقق: كلمات غير مدعومة في المخطط: ', jsvMore: '...و{n} أخطاء أخرى', jsvErr: 'JSON غير صالح في ',
      envx: 'مقارنة ملف .env بالنموذج', envxD: 'قارن ملف .env في مشروعك بالملف النموذجي المرفوع (.env.example): المفاتيح الناقصة من ملفك والزائدة عن النموذج والقيم الفاضية والأسطر المكررة، والمفاتيح الشبيهة بالأسرار التي ما زالت تحمل قيمة النموذج. القيم لا تُعرَض ولا تُصدَّر أبدًا، فقط أسماء المفاتيح وأرقام الأسطر. كل شيء يعمل على جهازك.',
      envxTpl: '‎.env.example (النموذج)', envxAct: '‎.env (ملفك)', envxGo: 'قارن', envxOk: 'لا فروق تُذكر.',
      envxMissing: 'ناقصة من ملفك', envxExtra: 'ليست في النموذج', envxEmpty: 'قيمة فارغة في ملفك', envxUnchanged: 'مفتاح يشبه الأسرار ما زال يحمل قيمة النموذج', envxDupesT: 'مفاتيح مكررة في النموذج', envxDupesA: 'مفاتيح مكررة في ملفك', envxLine: 'سطر {n}',
      curlx: 'تحويل cURL إلى كود', curlxD: 'حوّل أمر curl منسوخًا إلى كود جاهز للّصق (fetch في جافاسكريبت أو requests في بايثون أو طلب HTTP خام). الأمر يُحلَّل على جهازك ولا يُنفَّذ أبدًا، ولا يُرسَل شيء لأي جهة.',
      curlxIn: 'الصق أمر curl', curlxGo: 'حوّل', curlxParsed: 'تم التحليل: {m} {u}', curlxErr: 'تعذّر تحليل الأمر: ',
      harxWarning: 'قد تفوت بعض الأسرار داخل المسارات والحقول المخصصة والنصوص. راجع الملف الناتج بالكامل قبل مشاركته.', harxReviewed: 'راجعت الملف الناتج بالكامل', harx: 'محلّل ملفات HAR', harxD: 'افتح ملف ‎.har من أدوات المطوّر في المتصفح: زمن كل طلب وأخطاء الحالة والتحويلات والاستجابات البطيئة ومشاكل CORS المرجّحة. يكتشف الترويسات والكوكيز ومعاملات الرابط ومحتوى الطلبات الحساسة قبل التصدير، وتراجع أنت كل إخفاء مقترح. التحليل والتصدير يتمان على جهازك.',
      harxFile: 'افتح ملف ‎.har', harxIn: '...أو الصق محتوى HAR هنا', harxGo: 'حلّل', harxSummary: '{n} طلبًا، {e} أخطاء، الإجمالي {t} مللي ثانية، {b} بايت',
      harxErr: 'تعذّرت قراءة ملف HAR: ', harxLarge: 'الملف أكبر من حد 20 ميجابايت.', harxReading: 'جارٍ قراءة الملف...', harxReadError: 'تعذّرت قراءة هذا الملف كنص UTF-8.',
      harxSens: 'إخفاءات مقترحة ({n})', harxNone: 'لم يُعثر على ترويسات أو كوكيز أو معاملات رابط أو محتوى حساس.', harxDl: 'تنزيل HAR بعد الإخفاء', harxFlags: 'ملاحظات', harxTop: 'الأبطأ أولًا.',
      tj: 'محوّل TOML \u2194 JSON', tjD: 'يقرأ مجموعة من TOML: أقسام، مفاتيح منقّطة، نصوص، أرقام، قيم منطقية، مصفوفات وجداول مضمّنة. قيم التاريخ والوقت تبقى نصوصًا لأن JSON لا يعرف نوع تاريخ. ويكتب كائنات JSON كـ TOML؛ قيم null تُتخطّى لأن TOML لا يعرفها.',
      tjPh: 'TOML هنا، أو كائن JSON', tjToJSON: 'TOML إلى JSON', tjToTOML: 'JSON إلى TOML', tjErr: 'فشل التحويل: ',
      tjDates: '{n} قيمة تاريخ/وقت أُبقيت كنصوص.', tjSkipped: '{n} قيمة null تُخطّيت: TOML لا يعرف null.',
      xj: 'محوّل XML \u2194 JSON', xjD: 'يحلّل عناصر XML وخصائصها ونصوصها وتعليقاتها وCDATA على جهازك. الخصائص تصير "@name" والنص "#text" والعناصر المكررة مصفوفات. ويحوّل JSON بالعكس مع تهريب القيم؛ الأسماء غير الصالحة كوسوم XML تُعدَّل.',
      xjPh: 'XML هنا، أو قيمة JSON', xjToJSON: 'XML إلى JSON', xjToXML: 'JSON إلى XML', xjErr: 'فشل التحويل: ',
      b32: 'ترميز وفك Base32 وBase58', b32D: 'Base32 (أبجدية RFC 4648 والحشو اختياري) وBase58 (أبجدية بيتكوين بدون 0 وO وI وl). كلاهما آمن مع UTF-8.',
      b32Ph: 'نص للترميز أو رمز للفك', b32Enc: 'ترميز Base32', b32Dec: 'فك Base32', b58Enc: 'ترميز Base58', b58Dec: 'فك Base58', b32Err: 'تعذّر الفك: ',
      urlp: 'محلّل الروابط', urlpD: 'يقسّم الرابط إلى بروتوكول ومضيف ومنفذ ومسار ومعاملات استعلام ومقطع. يعمل مباشرة أثناء الكتابة.',
      urlpPh: 'مثال: https://example.com:8080/a/b?x=1&y=2#top', urlpErr: 'ليس رابطًا: ', urlpAssumed: 'لا بروتوكول؛ افترضنا https', urlpParams: 'معاملات الاستعلام', urlpNone: '(لا يوجد)',
      bke: 'تهريب وفك الشرطة المائلة', bkeD: 'يهرب فواصل الأسطر والتاب والعلامات والشرطة المائلة ليصلح النص داخل سلسلة في الشيفرة (\\n و\\t و\\" و\\\\)، ويفكها بالعكس.',
      bkePh: 'نص للتهريب أو الفك', bkeEnc: 'تهريب', bkeDec: 'فك', bkeErr: 'تهريب غير صالح: ',
      totp: 'رموز TOTP / HOTP', totpD: 'يحسب رموز التحقق المكوّنة من ٦ أرقام كما في تطبيقات المصادقة، من سر Base32 (المسافات تُتجاهل). TOTP يتحدّث كل ٣٠ ثانية مباشرة؛ HOTP يستخدم عدّادًا تحدّده (RFC 4226/6238 بخوارزمية SHA-1). كل الحساب على جهازك.',
      totpSecret: 'سر Base32', totpGo: 'احسب HOTP', totpCounter: 'العدّاد (HOTP)', totpErr: 'سر غير صالح: ',
      totpNow: 'رمز TOTP الحالي', totpLeft: 'ثانية متبقية',
      totpNote: 'كل من يملك السر نفسه يولّد الرموز نفسها. الصق أسرار حساباتك فقط، والأفضل سر تجريبي.',
      pws: 'مقياس قوة كلمة المرور', pwsD: 'يقدّر الإنتروبيا من الطول وأنواع الأحرف، ثم يخصم للتكرار والتسلسل والكلمات الشائعة والسنوات. يعرض زمن كسر تقريبي لهجوم إلكتروني مقيّد، وهجوم دون اتصال على بصمة سريعة (كروت GPU)، وآخر على بصمة بطيئة من صنف bcrypt. لا يُحفظ أو يُرسل شيء.',
      pwsPh: 'اكتب كلمة مرور لاختبارها', pwsBits: 'الإنتروبيا التقديرية: {n} بت',
      pwsOnline: 'هجوم إلكتروني مقيّد', pwsFast: 'دون اتصال، بصمة سريعة (GPU)', pwsSlow: 'دون اتصال، بصمة صنف bcrypt',
      pwsWarn: 'تقديرات فقط: ما يعرفه المهاجم عنك (أسماء، فرق، سنوات) يخفض القوة الفعلية أكثر بكثير مما يظهره أي مقياس.',
      pwsS0: 'ضعيفة جدًا', pwsS1: 'ضعيفة', pwsS2: 'مقبولة', pwsS3: 'قوية', pwsS4: 'قوية جدًا',
      pwsTInst: 'فوري', pwsTSec: 'ثانية', pwsTMin: 'دقيقة', pwsTHour: 'ساعة', pwsTDay: 'يوم', pwsTMon: 'شهر', pwsTYear: 'سنة', pwsTCent: 'سنة',
      bcr: 'بصمة bcrypt والتحقق', bcrD: 'يحسب بصمة bcrypt لكلمة مرور (كلفة ٤-١٥ هنا) أو يتحقق من كلمة مرور مقابل بصمة bcrypt موجودة. يستخدم مكتبة bcryptjs (رخصة أباتشي)، والحساب على جهازك.',
      bcrPw: 'كلمة المرور', bcrCost: 'الكلفة', bcrGo: 'احسب البصمة', bcrHashPh: 'بصمة bcrypt للتحقق منها', bcrCheck: 'تحقّق',
      bcrMatch: 'متطابقة: كلمة المرور توافق هذه البصمة.', bcrNoMatch: 'لا توافق هذه البصمة.',
      bcrErr: 'فشل bcrypt: ', bcrLoad: 'جارٍ تحميل مكتبة bcrypt...',
      rsa: 'مولّد زوج مفاتيح RSA', rsaD: 'يولّد زوج مفاتيح RSA-OAEP في متصفحك (WebCrypto) ويعرضه بصيغة PEM. المفتاح الخاص لا يغادر جهازك.',
      rsaBits: 'حجم المفتاح', rsaGo: 'ولّد الزوج', rsaPub: 'المفتاح العام (PEM)', rsaPriv: 'المفتاح الخاص (PEM)',
      rsaWarn: 'من يحصل على المفتاح الخاص يمكنه فك التشفير أو التوقيع باسمك. احفظه في مكان آمن؛ هذه الصفحة لا تحتفظ بنسخة.',
      rsaErr: 'تعذّر التوليد: ', rsaBusy: 'جارٍ التوليد... ٤٠٩٦ بت قد يستغرق ثوانٍ.',
      http: 'أكواد حالة HTTP', httpD: 'أكواد الاستجابة القياسية 1xx-5xx مع سطر شرح لكل منها. اكتب للترشيح بالكود أو الاسم.',
      httpPh: 'رشّح، مثل 404 أو redirect', httpNone: 'لا نتائج.',
      con: 'فاحص تباين الألوان (WCAG)', conD: 'نسبة التباين بين لون النص ولون الخلفية، مع نجاح أو رسوب WCAG 2.1 لمستويي AA وAAA للنص العادي والكبير. النص الكبير يعني 18pt على الأقل أو 14pt عريض.',
      conFg: 'لون النص', conBg: 'الخلفية', conRatio: 'النسبة',
      conPass: 'ناجح', conFail: 'راسب', conErr: 'لون غير معروف: ',
      conAAN: 'AA نص عادي (يلزم ٤٫٥)', conAAL: 'AA نص كبير (يلزم ٣)', conAAAN: 'AAA نص عادي (يلزم ٧)', conAAAL: 'AAA نص كبير (يلزم ٤٫٥)',
      conPreview: 'نص تجريبي بهذا الاقتران',
      jwtSecret: 'اختياري: تحقّق من توقيع HS256 بسر', jwtSecretPh: 'سر HS256', jwtVerify: 'تحقّق من التوقيع',
      jwtSigOk: 'توقيع HS256 صالح لهذا السر', jwtSigBad: 'توقيع HS256 لا يطابق هذا السر',
      jwtSigSkip: 'الخوارزمية {a}: هنا يمكن التحقق من HS256 فقط', jwtVErr: 'فشل التحقق: ',
      idsV7: 'UUID v7 جديد', idsDec: 'افحص', idsDecPh: 'الصق UUID أو ULID لفحصه',
      idsKind: 'النوع', idsVer: 'الإصدار', idsVar: 'المتغير', idsTime: 'الوقت المضمّن', idsNoTime: 'لا وقت مضمّن', idsBad: 'ليس UUID أو ULID: ',
      tsTarget: 'الهدف',
      aes: 'تشفير وفك AES-GCM', aesD: 'يشفّر النص بـ AES-256-GCM. المفتاح مشتق من كلمة المرور عبر PBKDF2 (٢٥٠٬٠٠٠ دورة، SHA-256) مع ملح ومتجه عشوائيين؛ الناتج سطر Base64 واحد (AESGCM1...). الفك يحتاج كلمة المرور نفسها. كل العمل على جهازك؛ لا استرداد إن فقدت كلمة المرور.',
      aesText: 'نص للتشفير، أو حمولة AESGCM1...', aesPw: 'كلمة المرور', aesEnc: 'تشفير', aesDec: 'فك التشفير', aesErr: 'فشل AES: ',
      aesWarn: 'كلمة المرور القصيرة هي نقطة الضعف هنا، وليست AES. استخدم عبارة مرور.',
      uni: 'مفتّش يونيكود', uniD: 'يعرض كل حرف (حتى ٥٠) مع رقمه الكودي وبايتات UTF-8 وUTF-16 وكتلته في يونيكود واسمًا للحروف الشائعة؛ الأسماء الرسمية الكاملة موجودة فقط في قاعدة بيانات يونيكود. يكشف الحروف غير المرئية مثل المسافات الصفرية.',
      uniPh: 'الصق نصًا، يعمل مباشرة أثناء الكتابة',
      mdh: 'Markdown إلى HTML', mdhD: 'يحوّل Markdown إلى HTML بنفس المجموعة الآمنة المستخدمة في معاينة ماركداون أعلاه: عناوين، غامق، مائل، يتوسطه خط، شيفرة، كتل مسوّرة، روابط، قوائم، اقتباسات وخطوط فاصلة. HTML الخام يُهرَّب ولا يُنفَّذ أبدًا.',
      mdhPh: '# اكتب ماركداون هنا', mdhGo: 'حوّل إلى HTML', mdhDl: 'تنزيل .html',
      httph: 'مرجع ترويسات HTTP', httphD: 'ترويسات الطلب والاستجابة والأمان الشائعة مع سطر شرح لكل منها. اكتب للترشيح.',
      httphPh: 'رشّح، مثل cors أو cache', httphNone: 'لا نتائج.',
      mime: 'مرجع أنواع MIME', mimeD: 'قيم Content-Type الشائعة مع امتدادات الملفات وسطر شرح. اكتب للترشيح.',
      mimePh: 'رشّح، مثل video أو .json', mimeNone: 'لا نتائج.',
      sv: 'مقارن الإصدارات الدلالية', svD: 'يقارن إصدارين دلاليين (semver.org 2.0.0): رئيسي وفرعي وتصحيحي وما قبل الإصدار. بيانات البناء (+...) تُتجاهل كما تنص المواصفة.',
      svA: 'الإصدار الأول', svB: 'الإصدار الثاني',
      svNewer: 'أحدث من', svOlder: 'أقدم من', svEqual: 'يساوي', svErr: 'إصدار غير صالح: ',
      dcp: 'تحويل docker run إلى docker-compose', dcpD: 'يحوّل أمر docker run إلى خدمة compose: المنافذ، متغيرات البيئة، الأقراص، الاسم، إعادة التشغيل، مجلد العمل، المستخدم، الشبكة، اسم المضيف، privileged، ملف البيئة، نقطة الدخول والأمر اللاحق. الأعلام غير المعروفة تُذكر في تعليق ولا تُحذف بصمت.',
      dcpPh: 'docker run -d --name web -p 8080:80 nginx', dcpGo: 'حوّل', dcpErr: 'فشل التحويل: ',
      cssf: 'منسّق وضاغط CSS', cssfD: 'ينسّق CSS بمسافة بادئة من مسافتين، أو يضغطه (إزالة التعليقات وطي المسافات). قائم على القواعد: السلاسل وurl(...) والتعليقات تُحفظ؛ لا يعيد ترتيب القواعد أو يدمجها.',
      cssfPh: 'الصق CSS هنا', cssfFmt: 'نسّق', cssfMin: 'اضغط', cssfErr: 'مشكلة في CSS: ',
      img: 'أدوات الصور: حجم وتحويل وBase64', imgD: 'يغيّر حجم الصور ويحوّلها (PNG وJPEG وWebP) على لوحة رسم في جهازك، أو يحوّل صورة إلى رابط بيانات Base64 وبالعكس. الملفات لا تغادر جهازك أبدًا.',
      imgFile: 'اختر صورة', imgW: 'العرض', imgH: 'الارتفاع', imgKeep: 'حافظ على النسبة', imgFmt: 'الصيغة', imgQ: 'جودة JPEG/WebP', imgGo: 'حوّل ونزّل',
      imgOrig: 'الأصل', imgOut2: 'الناتج', imgErr: 'فشلت الصورة: ', imgBig: 'هذه الصورة كبيرة جدًا.', imgNoImg: 'اختر صورة أولًا.',
      imgB64H: 'رابط بيانات Base64', imgB64To: 'صورة إلى Base64', imgB64From: 'عاين ونزّل',
      hfmt: 'منسّق وضاغط HTML', hfmtD: 'ينسّق HTML بمسافة بادئة من مسافتين، أو يضغطه (إزالة التعليقات وطي المسافات). يفهم العناصر الفارغة مثل <br> و<img> ويترك محتوى pre وscript وstyle وtextarea كما هو.',
      hfmtPh: 'الصق HTML هنا', hfmtErr: 'مشكلة في HTML: ',
      php: 'محوّل JSON \u2194 مصفوفات PHP', phpD: 'يكتب قيمة JSON كمصفوفة PHP قصيرة، ويقرأ مصفوفات PHP بالعكس (الصيغة القصيرة [...] وarray(...)، نصوص مقتبسة، أرقام، قيم منطقية، null). يتغاضى عن "$var =" و"<?php" في البداية.',
      phpPh: 'JSON هنا، أو مصفوفة PHP', phpToPHP: 'JSON إلى PHP', phpToJSON: 'PHP إلى JSON', phpErr: 'فشل التحويل: ',
      grad: 'مولّد تدرجات CSS', gradD: 'تدرج خطي أو قطري بلونين مع معاينة حية. انسخ سطر CSS الجاهز.',
      gradType: 'النوع', gradAngle: 'الزاوية', gradFrom: 'من لون', gradTo: 'إلى لون',
      shad: 'مولّد ظل الصناديق', shadD: 'يبني قيمة box-shadow مع معاينة حية: الإزاحات، التمويه، الانتشار، اللون، الشفافية والداخلي.',
      shadBlur: 'تمويه', shadSpread: 'انتشار', shadColor: 'اللون', shadAlpha: 'الشفافية', shadInset: 'داخلي',
      emo: 'منتقي الإيموجي', emoD: 'نحو ألف إيموجي شائع مع بحث بالاسم. انقر أي واحد لنسخه. يعمل كليًا على هذه الصفحة.',
      emoPh: 'ابحث، مثل heart أو rocket', emoNone: 'لا نتائج.',
      cs2: 'قوائم أوامر مرجعية', cs2D: 'أوامر Git وDocker وLinux وkubectl التي تحتاجها فعلًا، مع سطر شرح لكل منها. اختر الموضوع واكتب للترشيح.',
      cs2Ph: 'رشّح الأوامر، مثل log أو delete', cs2None: 'لا نتائج.',
      fk: 'مولّد حزمة أيقونة الموقع', fkD: 'من صورة واحدة يقصّ مربعًا ممركزًا ويصدّر PNG بمقاسات ١٦ و٣٢ و٤٨ و١٨٠ (أيقونة آبل) و١٩٢ و٥١٢ مع وسوم الربط، في ملف مضغوط. كل شيء يتم على جهازك.',
      fkFile: 'اختر صورة', fkGo: 'اصنع الحزمة (.zip)', fkErr: 'فشلت الصورة: ',
      fkDone: 'حُفظ favicon-pack.zip: {n} ملفات بداخله.', fkNeed: 'اختر صورة أولًا؛ مربعة لا تقل عن ٥١٢×٥١٢ أفضل.',
      ppg: 'مولّد عبارات المرور', ppgD: 'كلمات عشوائية من قائمة مدمجة تصنع عبارة طويلة لكن يسهل كتابتها وتذكّرها. البطاقة تعرض الإنتروبيا؛ ست كلمات خيار جيد. تُولّد على جهازك بعشوائية تشفيرية.',
      ppgWords: 'الكلمات', ppgSep: 'الفاصل', ppgGo: 'ولّد', ppgErr: 'تعذّر التوليد: ',
      ppgBits: 'نحو {n} بت ({w} كلمة في القائمة)',
      crd: 'تعبير كرون بالكلمات', crdD: 'يقرأ تعبير كرون من خمسة حقول ويقول بكلمات بسيطة متى يعمل. مباشرة أثناء الكتابة.',
      crdErr: 'تعذّرت القراءة: ',
      ini: 'محوّل JSON \u2194 INI / .env', iniD: 'يقرأ أقسام INI وملفات .env و.properties المسطّحة key=value إلى JSON، ويكتب كائنات JSON كـ INI (الكائنات المتداخلة تصير أقسامًا والمصفوفات قوائم بفواصل).',
      iniPh: 'INI أو .env هنا، أو كائن JSON', iniToJSON: 'INI إلى JSON', iniToINI: 'JSON إلى INI', iniErr: 'فشل التحويل: ',
      rbt: 'فاحص robots.txt', rbtD: 'الصق robots.txt واسم العميل والمسار. يبيّن هل المسار مسموح، وسطر القاعدة الذي قرّر ذلك (أطول تطابق يفوز، وAllow يفوز عند التعادل). فحص محلي فقط.',
      rbtRules: 'محتوى robots.txt', rbtUA: 'اسم العميل', rbtPath: 'المسار',
      rbtAllowed: 'مسموح', rbtBlocked: 'محظور', rbtLine: 'سطر',
      og: 'وسوم بطاقات المشاركة', ogD: 'يبني وسوم Open Graph وبطاقة تويتر لصفحة. املأ الحقول وانسخ الوسوم إلى <head>.',
      ogTitle: 'العنوان', ogDesc: 'الوصف', ogUrl: 'رابط الصفحة', ogImage: 'رابط الصورة', ogSite: 'اسم الموقع', ogTwitter: 'حساب تويتر',
      svgo: 'محسّن SVG', svgoD: 'يصغّر ملفات SVG: يزيل التعليقات وتعريف XML وDOCTYPE وبيانات المحررين (Inkscape/Sodipodi) ويطوي المسافات. محافظ عمدًا؛ ليس SVGO ولا يعيد كتابة المسارات أو الأرقام.',
      svgoPh: 'الصق شيفرة SVG هنا', svgoGo: 'حسّن', svgoErr: 'مشكلة في SVG: ',
      svgoSaved: 'وفّر {b} بايت ({p}%).',
      ip6: 'أدوات عناوين IPv6', ip6D: 'يفرد ويضغط عناوين IPv6، ويعرض الشكل الكامل بثماني مجموعات، ويحوّل IPv4 إلى صيغته المعيّنة في IPv6. مباشرة أثناء الكتابة.',
      ip6Err: 'عنوان غير صالح: ',
      idn: 'محوّل النطاقات الدولية / punycode', idnD: 'يحوّل النطاقات الدولية (عربية، ألمانية، صينية وغيرها) إلى صيغة xn-- punycode الخاصة بـ DNS وبالعكس. الاسم الذي يبدو لاتينيًا لكنه أصلًا punycode قد يكون مشابهًا خادعًا؛ اتجاه الفك يكشف ذلك.',
      idnErr: 'فشل التحويل: ', idnIsPuny: 'هذا كان punycode؛ وفكه يساوي:',
      mdt: 'محوّل جداول Markdown', mdtD: 'يحوّل جدول Markdown إلى كائنات JSON أو CSV، ومصفوفة JSON من الكائنات إلى جدول Markdown. الأنابيب المهربة (\\|) مفهومة.',
      mdtPh: 'جدول Markdown هنا، أو مصفوفة JSON من الكائنات', mdtToJSON: 'الجدول إلى JSON', mdtToCSV: 'الجدول إلى CSV', mdtFromJSON: 'JSON إلى جدول', mdtErr: 'فشل التحويل: ',
      fh: 'بصمة الملفات والتحقق', fhD: 'يحسب بصمة ملف بـ SHA-256 أو SHA-1 أو SHA-384 أو SHA-512، ولو لصقت البصمة المتوقعة يقول هل تطابق. الملف يُقرأ على جهازك ولا يُرفع أبدًا.',
      fhFile: 'اختر ملفًا', fhExpectPh: 'البصمة المتوقعة (اختياري)', fhMatch: 'متطابقة: البصمتان متماثلتان.', fhNoMatch: 'لا تطابق البصمة المتوقعة.', fhErr: 'فشل الحساب: ',
      eh: 'محلّل ترويسات البريد', ehD: 'الصق الترويسات الخام لرسالة بريد (في أغلب البرامج: عرض الأصل / إظهار المصدر). يعرض الحقول الأساسية ونتائج SPF/DKIM/DMARC وقفزات Received بالترتيب مع التأخير بين الخوادم.',
      ehGo: 'حلّل', ehErr: 'تعذّر التحليل: ', ehAuth: 'المصادقة', ehHops: 'قفزات Received (الأقدم أولًا)', ehTotal: 'إجمالي العبور',
      mor: 'مترجم شفرة مورس', morD: 'نص إلى مورس وبالعكس (حروف ITU والأرقام وعلامات الترقيم الشائعة؛ / تفصل الكلمات). الرموز المجهولة تُعلَّم بـ ?',
      morEnc: 'النص إلى مورس', morDec: 'مورس إلى نص', morErr: 'مورس غير صالح: ',
      kb: 'مفتّش أحداث لوحة المفاتيح', kbD: 'اضغط أي مفتاح أو تركيبة والحقل مركّز لترى قيم حدث JavaScript: key وcode وkeyCode القديم والمعدِّلات ورقم الحرف.',
      kbPh: 'ركّز هنا واضغط المفاتيح',
      pal: 'لوحة ألوان من صورة', palD: 'يقرأ صورة على لوحة رسم في جهازك ويسرد ألوانها الغالبة بصيغة hex مع النسب. الصورة لا تُرفع أبدًا.',
      palFile: 'اختر صورة', palNone: 'لا توجد بكسلات مرئية.',
      jsf: 'منسّق JavaScript (Prettier)', jsfD: 'ينسّق JavaScript بـ Prettier 3.4.2 (MIT)، مضمّنًا في هذا الموقع ويُحمَّل من ملفاته عند أول استخدام. لا تغادر الشيفرة جهازك. العمل دون اتصال بعد التحميل الأول يعتمد على ذاكرة service worker في متصفّحك.',
      jsfGo: 'نسّق', jsfLoad: 'يحمّل المنسّق…', jsfErr: 'فشل التنسيق: ',
      pge: 'تشفير OpenPGP', pgeD: 'يشفّر رسالة بمفتاح المستلم العام عبر OpenPGP.js 6.3.3، المضمّنة في هذا الموقع وتُحمَّل من ملفاته عند أول استخدام. كل شيء يحدث على جهازك؛ الأداة لا تطلب أو تستخدم أو تخزّن مفاتيح خاصة أبدًا. العمل دون اتصال بعد التحميل الأول يعتمد على ذاكرة service worker في متصفّحك.',
      pgeKey: 'المفتاح العام للمستلم (ASCII-armored)', pgeMsg: 'الرسالة المراد تشفيرها', pgeGo: 'شفّر', pgeLoad: 'يحمّل OpenPGP.js…', pgeErr: 'OpenPGP: ',
      pgeLic: 'يستخدم OpenPGP.js 6.3.3 بموجب LGPL-3.0؛ نص الترخيص والكود المصدري في vendor/openpgp/ داخل مستودع هذا الموقع.',
      wsl: 'المسافات البيضاء ونهايات الأسطر', wslD: 'اعرض المسافات غير المرئية في النص: نهايات الأسطر (LF أو CRLF أو CR) والتابات والأسطر التي تنتهي بمسافات. أظهرها كعلامات مرئية، أو حوّل كل نهايات الأسطر إلى LF أو CRLF.', wslBtn: 'افحص', wslShow: 'أظهر العلامات المرئية', wslLf: 'حوّل إلى LF', wslCrlf: 'حوّل إلى CRLF', wslRes: '{lines} سطرًا · النهايات: {kind} · CRLF {crlf} · LF {lf} · CR {cr} · تابات {tabs} · أسطر بمسافة زائدة {trailing}',
      rrp: 'بحث واستبدال بالتعابير النمطية', rrpD: 'استبدل تطابقات تعبير نمطي بصيغة JavaScript. في الاستبدال، $1 و$2 هي مجموعات الالتقاط، و$& هو التطابق الكامل، و$$ هو علامة الدولار.', rrpPat: 'النمط، مثال (\\d+)-(\\d+)', rrpFlags: 'الأعلام (gimsuy)', rrpRep: 'الاستبدال، مثال $2/$1', rrpBtn: 'استبدل الكل', rrpCount: 'تم {n} استبدالًا', rrpErr: 'نمط غير صالح: ',
      l2c: 'أسطر إلى قائمة مفصولة بفواصل والعكس', l2cD: 'حوّل قائمة أسطر إلى قائمة مفصولة، مع اختيار علامات الاقتباس ولفّها بأقواس لجملة SQL IN، أو قسّم قائمة مفصولة بفواصل إلى أسطر.', l2cTo: 'أسطر إلى قائمة', l2cFrom: 'قائمة إلى أسطر', l2cDelim: 'الفاصل', l2cQuote: 'اقتباس كل عنصر', l2cNo: 'بدون اقتباس', l2cSq: 'علامتا اقتباس مفردة', l2cDq: 'علامتا اقتباس مزدوجة', l2cSql: 'لفّ بـ ( ) لجملة SQL IN', l2cErr: 'فشل: ',
      pfx: 'بادئة ولاحقة وترقيم الأسطر', pfxD: 'أضف النص نفسه قبل كل سطر أو بعده، أو رقّم الأسطر. يمكن ترك الأسطر الفارغة كما هي.', pfxPre: 'البادئة', pfxPost: 'اللاحقة', pfxNum: 'رقّم الأسطر', pfxStart: 'ابدأ من', pfxSep: 'الفاصل بعد الرقم', pfxSkip: 'اترك الأسطر الفارغة كما هي', pfxBtn: 'طبّق', pfxErr: 'فشل: ',
      wfq: 'عداد تكرار الكلمات', wfqD: 'احسب كم مرة تظهر كل كلمة. يدعم يونيكود: العربية وغيرها تُحسب كلمات أيضًا. يعرض أكثر ٢٠٠ كلمة شيوعًا.', wfqBtn: 'احسب', wfqMin: 'أقل طول للكلمة', wfqCase: 'حساس لحالة الأحرف', wfqHead: '{total} كلمة · {unique} فريدة · أول {shown}',
      dia: 'إزالة علامات التشكيل اللاتينية', diaD: 'حوّل الأحرف اللاتينية المشكّلة إلى أحرف عادية: é إلى e وñ إلى n وø إلى o وß إلى ss. العربية وغيرها من الأبجديات تبقى كما هي.', diaBtn: 'أزل العلامات',
      smq: 'علامات الاقتباس والشرطات المطبعية', smqD: 'حوّل علامات الاقتباس المنحنية والشرطات القصيرة والطويلة وعلامة الحذف إلى ASCII عادي، أو أعد علامات الاقتباس المستقيمة إلى صورتها المطبعية.', smqTo: 'إلى ASCII عادي', smqFrom: 'إلى الصورة المطبعية',
      inv: 'كاشف الأحرف غير المرئية', invD: 'اعثر على المسافات صفرية العرض وواصلات الأحرف وأحرف التحكم بالاتجاه وعلامة ترتيب البايت وغيرها من يونيكود غير مرئي، وأزلها. أحرف التحكم بالاتجاه قد تخفي ما تفعله الشيفرة فعلًا (هجمات Trojan Source)، لذلك فحص الشيفرة الملصوقة إجراء أمان.', invBtn: 'افحص', invStrip: 'أزلها', invNone: 'لا أحرف غير مرئية.', invFound: 'وُجد {n} حرفًا غير مرئي:',
      fw: 'محوّل العرض الكامل والنصفي', fwD: 'حوّل بين الأشكال كاملة العرض المستخدمة في نصوص CJK (ＡＢＣ، １２３) وASCII نصفي العرض (ABC، 123)، بما فيها المسافة الأيديوغرافية.', fwTo: 'كامل إلى نصفي', fwFrom: 'نصفي إلى كامل',
      dgx: 'محوّل أنظمة الأرقام', dgxD: 'حوّل الأرقام بين الأرقام الغربية (0-9) والأرقام العربية المشرقية (٠-٩) والأرقام الفارسية (۰-۹) أينما ظهرت في النص.', dgxLat: 'إلى الغربية 0-9', dgxArb: 'إلى العربية ٠-٩', dgxPer: 'إلى الفارسية ۰-۹',
      thx: 'نص إلى ست عشري والعكس', thxD: 'بايتات UTF-8 للنص كأرقام ست عشرية، أو البايتات الست عشرية إلى نص.', thxTo: 'نص إلى hex', thxFrom: 'hex إلى نص', thxUp: 'أحرف كبيرة', thxErr: 'hex غير صالح: ',
      tbn: 'نص إلى ثنائي والعكس', tbnD: 'بايتات UTF-8 للنص كمجموعات ثنائية من ٨ بتات، أو الثنائي إلى نص.', tbnTo: 'نص إلى ثنائي', tbnFrom: 'ثنائي إلى نص', tbnErr: 'ثنائي غير صالح: ',
      rot: 'ROT13 / شيفرة قيصر', rotD: 'إزاحة الأحرف N مواضع في الأبجدية. ROT13 (إزاحة ١٣) عكس نفسه. الأرقام والرموز لا تتغير. هذه تعمية وليست تشفيرًا.', rotShift: 'الإزاحة (1-25)', rotBtn: 'طبّق الإزاحة', rot13: 'ROT13',
      qp: 'ترميز Quoted-printable وفكه', qpD: 'ترميز البريد الإلكتروني: نص UTF-8 إلى quoted-printable بمحارف =XX وفواصل أسطر مرنة عند ٧٦ عمودًا، أو العودة إلى نص.', qpEnc: 'رمّز', qpDec: 'فك', qpErr: 'تعذّر الفك: ',
      unt: 'محوّل الوحدات', untD: 'بيانات (عشرية وثنائية) وطول وكتلة ودرجة حرارة وسرعة وزاوية وزمن.', untDim: 'الكمية', untVal: 'القيمة', untFrom: 'من', untTo: 'إلى', untBtn: 'حوّل', untErr: 'ليس رقمًا. ',
      xfer: 'حاسبة مدة نقل الملفات', xferD: 'كم يستغرق تنزيل أو رفع ملف: حجم الملف وسرعة الخط، بالوحدات العشرية (MB) أو الثنائية (MiB).', xferSize: 'حجم الملف', xferSpeed: 'السرعة', xferBtn: 'احسب', xferErr: 'تحقق من الأرقام: ',
      pct: 'حاسبة النسبة المئوية', pctD: 'ثلاثة أنواع: كم يساوي X% من Y، وX كم بالمئة من Y، ونسبة التغيّر من X إلى Y.', pctOf: 'X% من Y', pctWhat: 'X كم % من Y', pctChange: 'التغيّر من X إلى Y', pctBtn: 'احسب', pctErr: 'أدخل رقمين. ',
      numth: 'نظرية الأعداد', numthD: 'اختبار أولية وتحليل إلى عوامل أولية (حتى 2^53)، والقاسم المشترك الأكبر والمضاعف المشترك الأصغر لعددين صحيحين أيًّا كان حجمهما.', numthPrime: 'هل هو أولي؟', numthFact: 'حلّل', numthGl: 'ق.م.أ وم.م.أ', numthIsP: ' عدد أولي', numthNotP: ' ليس أوليًا', numthErr: 'ليس عددًا صحيحًا في النطاق. ',
      roman: 'الأرقام الرومانية', romanD: 'الأعداد الصحيحة من 1 إلى 3999 إلى أرقام رومانية والعكس، مع تحقق صارم (لا IIII ولا IC).', romanTo: 'عدد إلى روماني', romanFrom: 'روماني إلى عدد', romanErr: 'لا يمكن التحويل: ',
      nwords: 'العدد إلى كلمات (إنجليزية)', nwordsD: 'يكتب العدد الصحيح بالكلمات الإنجليزية، حتى التريليونات.', nwordsBtn: 'اكتب بالكلمات', nwordsErr: 'ليس عددًا صحيحًا في النطاق. ',
      isodur: 'قارئ مدد ISO-8601', isodurD: 'يقرأ مددًا مثل P1Y2M3DT4H5M6S أو PT15M ويعرض الأجزاء والصيغة المطبّعة.', isodurBtn: 'اقرأ', isodurErr: 'ليست مدة: ',
      wkday: 'رقم الأسبوع واليوم من السنة', wkdayD: 'لأي تاريخ: رقم أسبوع ISO واليوم من السنة والربع ويوم الأسبوع وما إذا كانت السنة كبيسة.', wkdayBtn: 'احسب', wkdayErr: 'ليس تاريخًا: ', wkdayRes: 'اليوم {doy} من {days} · أسبوع ISO رقم {week} ({year}) · الربع {q} · {leap}', wkdayLeap: 'سنة كبيسة', wkdayNoLeap: 'ليست كبيسة',
      dfmt: 'مترجم تنسيق التواريخ', dfmtD: 'نسّق تاريخًا برموز بأسلوب strftime: %Y %y %m %d %e %H %I %M %S %p %B %b %A %a %j %%. يستخدم منطقتك الزمنية المحلية.', dfmtFmt: 'التنسيق', dfmtBtn: 'نسّق', dfmtErr: 'تعذّر التنسيق: ',
      a85: 'ترميز Ascii85 / Z85 وفكه', a85D: 'ترميزات بأساس ٨٥: Ascii85 (مع اختصار z للكتل الصفرية) وZ85 لـ ZeroMQ. يُعامل النص كـ UTF-8؛ ومدخل Z85 يجب أن يكون مجموعات كاملة من ٤ بايتات.', a85Var: 'النوع', a85Enc: 'رمّز', a85Dec: 'فك', a85Err: 'فشل: ',
      crc: 'بصمتا CRC-32 / Adler-32', crcD: 'بصمات نص (UTF-8) بالصيغة الست عشرية. لفحوص السلامة، وليس للأمان: استخدم مولّد البصمات لذلك.', crcBtn: 'احسب البصمة',
      md5: 'بصمة MD5', md5D: 'بصمة MD5 لنص (UTF-8) بالصيغة الست عشرية. MD5 مكسور: استخدمه فقط لبصمات قديمة ومفاتيح التخزين المؤقت، ولا تستخدمه أبدًا لكلمات المرور أو التوقيعات أو السلامة ضد مهاجم.', md5Btn: 'احسب',
      sha3: 'بصمة SHA-3 / Keccak', sha3D: 'SHA3-256 وSHA3-512 وKeccak-256 الأصلي (المستخدم في Ethereum). البنية نفسها والحشو مختلف؛ اختر النوع الذي تحتاجه.', sha3Alg: 'النوع', sha3Btn: 'احسب',
      xxh: 'xxHash32 / xxHash64', xxhD: 'بصمات غير تشفيرية سريعة جدًا بالصيغة الست عشرية. لبصمات وجداول التجزئة وإزالة التكرار، وليس للأمان.', xxhBtn: 'احسب',
      jwts: 'توقيع JWT HS256 والتحقق منه', jwtsD: 'وقّع رمز JWT بسر مشترك أو تحقق من واحد. للتطوير والاختبار المحلي فقط: قوة رموز HS256 بقوة السر، وهذه الصفحة لا ترسله لأي جهة.', jwtsHead: 'ترويسة JSON', jwtsPay: 'حمولة JSON', jwtsSec: 'السر المشترك', jwtsSign: 'وقّع', jwtsVerify: 'تحقق من الرمز', jwtsValid: 'التوقيع صحيح لهذا السر', jwtsInvalid: 'التوقيع غير صحيح', jwtsSkip: 'ليس رمز HS256 (الخوارزمية: ', jwtsErr: 'JWT: ',
      pkc: 'مولّد PKCE', pkcD: 'إثبات مفتاح تبادل الشيفرة في OAuth 2.0 (RFC 7636): مُتحقق عشوائي من ٦٤ حرفًا وتحدّيه بطريقة S256، لتدفقات رمز التفويض.', pkcBtn: 'ولّد الزوج', pkcErr: 'فشل PKCE: ',
      whs: 'مدقّق توقيعات Webhook', whsD: 'تحقق من توقيع HMAC لخطاف ويب محليًا: صيغة GitHub (sha256=hex أو sha1=hex القديمة)، أو بصمة hex مجردة، أو ترويسة Stripe (t=timestamp,v1=hex). الصق جسم الطلب الخام كما هو؛ لا شيء يغادر هذه الصفحة. هذا يتحقق من توقيع استلمته أنت؛ لا يتصل بأي خدمة ولا يستهدفها.', whsSec: 'سر الخطاف', whsBtn: 'تحقق من التوقيع', whsMatch: 'تطابق: التوقيع صحيح لهذا السر وهذه الحمولة.', whsNoMatch: 'لا تطابق: التوقيع لا يناسب هذا السر وهذه الحمولة.', whsComputed: 'المحسوب:', whsErr: 'فشل التحقق: ',
      sri: 'بصمة سلامة المورد الفرعي', sriD: 'قيمة السمة integrity= لوسم script أو stylesheet، من نص الملف كما هو بالضبط. المسافات ونهايات الأسطر تغيّر البصمة، لذلك استخدم الملف كما يُقدَّم.', sriAlg: 'الخوارزمية', sriBtn: 'اصنع البصمة', sriErr: 'فشل SRI: ',
      htp: 'مولّد .htpasswd', htpD: 'سطر bcrypt لمصادقة Apache أو nginx الأساسية، يُحسب على جهازك بمكتبة bcryptjs المضمّنة. كلمة المرور لا تغادر هذه الصفحة.', htpUser: 'اسم المستخدم', htpPass: 'كلمة المرور', htpCost: 'التكلفة', htpBtn: 'ولّد السطر', htpBusy: 'جارٍ الحساب (bcrypt بطيء عمدًا)...', htpNeed: 'أدخل اسم مستخدم وكلمة مرور.', htpErr: 'فشل htpasswd: ',
      pemd: 'محوّل PEM وDER', pemdD: 'فكّ كتلة PEM إلى تسميتها وبايتات DER كهيكس، أو لفّ هيكس DER إلى كتلة PEM بأعمدة ٦٤.', pemdLbl: 'تسمية PEM', pemdUnwrap: 'PEM إلى هيكس DER', pemdWrap: 'هيكس DER إلى PEM', pemdLabel: 'التسمية:', pemdErr: 'فشل التحويل: ',
      sech: 'مدقّق ترويسات الأمان', sechD: 'الصق ترويسات استجابة HTTP (واحدة في كل سطر) واحصل على قائمة تحقق: CSP وHSTS وX-Content-Type-Options وحماية التأطير وReferrer-Policy وPermissions-Policy، والترويسات التي تكشف خادمك.', sechBtn: 'افحص الترويسات', sechScore: '{g} من {t} فحوص ناجحة',
      cspb: 'منشئ Content-Security-Policy', cspbD: 'املأ التوجيهات التي تريدها (المصادر مفصولة بمسافات) واحصل على ترويسة جاهزة. اترك التوجيه فارغًا لحذفه.', cspbUp: 'upgrade-insecure-requests', cspbMix: 'block-all-mixed-content', cspbBtn: 'ابنِ الترويسة', cspbEmpty: '(لا توجيهات مضبوطة)',
      uap: 'محلّل User-Agent', uapD: 'يفكك سلسلة user-agent إلى متصفح وإصدار ونظام تشغيل ونوع جهاز ومحرك. تقريبي مثل كل محللات UA.', uapBtn: 'حلّل', uapErr: 'تعذّر التحليل: ', uapBrowser: 'المتصفح:', uapOs: 'النظام:', uapDevice: 'الجهاز:', uapEngine: 'المحرك:',
      prt: 'أرقام المنافذ المعروفة', prtD: 'منافذ TCP/UDP شائعة: ويب وبريد وقواعد بيانات وخوادم تطوير وغيرها. صفِّ بالرقم أو الاسم.', prtPh: 'صفِّ، مثل 5432 أو postgres', prtBtn: 'ابحث', prtNone: 'لا نتائج.',
      spfb: 'منشئ ومدقّق سجل SPF', spfbD: 'ابنِ سجل v=spf1 TXT، أو افحص واحدًا: موازنة الاستعلامات (الحد 10)، وptr المهمل، وآلية all المفقودة أو المتساهلة.', spfbInc: 'نطاقات include', spfbIp4: 'عناوين IPv4', spfbAll: 'سياسة all النهائية', spfbBuild: 'ابنِ السجل', spfbCheck: 'افحص سجلًا', spfbOk: 'لا مشاكل.', spfbLookups: 'آليات تستدعي استعلام DNS:', spfbErr: 'فشل: ',
      dmc: 'منشئ سجل DMARC', dmcD: 'ابنِ سجل v=DMARC1 TXT لنطاقك: السياسة وعنوان التقارير المجمعة والمحاذاة الصارمة الاختيارية.', dmcPol: 'السياسة', dmcRua: 'التقارير المجمعة (mailto:)', dmcBtn: 'ابنِ السجل', dmcErr: 'فشل: ',
      corsb: 'منشئ ترويسات CORS', corsbD: 'ابنِ ترويسات Access-Control-* لواجهة برمجية. يحذّر عند اجتماع بيانات الاعتماد مع أصل wildcard، وهو ما ترفضه المتصفحات.', corsbM: 'الأساليب المسموحة', corsbH: 'الترويسات المسموحة', corsbC: 'السماح ببيانات الاعتماد', corsbBtn: 'ابنِ الترويسات',
      cch: 'مساعد Cache-Control', cchD: 'ابنِ ترويسة Cache-Control من التوجيهات الشائعة، أو حلّل واحدة واكشف التناقضات (مثل no-store مع public).', cchBuild: 'ابنِ الترويسة', cchParse: 'حلّل ترويسة', cchErr: 'فشل: ',
      bauth: 'منشئ ترويسة المصادقة HTTP', bauthD: 'ابنِ ترويسة Authorization: أساسية (اسم مستخدم وكلمة مرور، base64) أو Bearer (رمز). تُولَّد على جهازك ولا تُرسل لأي جهة. المصادقة الأساسية آمنة فقط عبر HTTPS.', bauthUser: 'اسم المستخدم', bauthPass: 'كلمة المرور', bauthTok: 'الرمز', bauthBasic: 'ترويسة Basic', bauthBearer: 'ترويسة Bearer', bauthNeed: 'أدخل رمزًا.', bauthErr: 'فشل: ',
      ck: 'محلّل ومنشئ Set-Cookie', ckD: 'حلّل ترويسة Set-Cookie إلى سماتها، أو ابنِ واحدة من الحقول. سمات Secure وHttpOnly وSameSite مهمة: راجعها قبل نشر كعكة.', ckParse: 'حلّل', ckBuild: 'ابنِ', ckName: 'الاسم', ckVal: 'القيمة', ckErr: 'فشل: ',
      smp: 'أدوات Sitemap.xml', smpD: 'ابنِ sitemap.xml من قائمة روابط (واحد في كل سطر)، أو افحص خريطة موجودة: يعدّ الروابط ويكشف غير المطلقة أو المتجاوزة للحد.', smpBuild: 'ابنِ الخريطة', smpCheck: 'افحص خريطة', smpNeed: 'الصق رابطًا واحدًا على الأقل.', smpFound: 'وُجد {n} رابطًا', smpErr: 'فشل: ',
      obid: 'محلّل MongoDB ObjectId', obidD: 'يستخرج طابع الإنشاء والجزء العشوائي والعدّاد من ObjectId مكوّن من ٢٤ حرفًا ست عشريًا.', obidBtn: 'حلّل', obidErr: 'ليس ObjectId: ', obidCreated: 'أُنشئ (UTC):', obidRand: 'الجزء العشوائي:', obidCtr: 'العدّاد:',
      snowf: 'مفكّك معرّفات Snowflake', snowfD: 'يفكك معرّفات snowflake من Discord وTwitter/X إلى وقت الإنشاء UTC والعامل والعملية والترقيم.', snowfEpoch: 'المنصة', snowfBtn: 'فكّك', snowfErr: 'ليس snowflake: ', snowfCreated: 'أُنشئ (UTC):',
      alog: 'محلّل سجلات الوصول', alogD: 'الصق أسطر سجل وصول Apache/nginx (بالصيغة العادية أو المدمجة). يعدّ الطلبات حسب IP والمسار والحالة والأسلوب، كل ذلك على جهازك.', alogBtn: 'حلّل', alogTotal: '{n} طلبًا مفككًا · {b} أسطر غير مقروءة', alogIps: 'أكثر عناوين IP', alogPaths: 'أكثر المسارات', alogStatus: 'رموز الحالة', alogMethods: 'الأساليب',
      jlw: 'ورشة JSONL / NDJSON', jlwD: 'قيمة JSON واحدة في كل سطر: تحقق من كل سطر بمواضع الأخطاء الدقيقة، أو نسّق كل سطر صالح.', jlwBtn: 'تحقق', jlwPretty: 'نسّق', jlwRes: '{v} أسطر صالحة · {e} أخطاء', jlwLine: 'سطر', jlwNone: '(لا أسطر صالحة)',
      pgv: 'التحقق من توقيع OpenPGP منفصل', pgvD: 'يفحص توقيعًا منفصلًا مقابل البيانات الموقَّعة حرفيًا والمفتاح العام للموقّع، بنفس مكتبة OpenPGP.js المحلية. المطابقة تثبت فقط أن التوقيع يناسب هذه البيانات وهذا المفتاح؛ وليست حكمًا على الهوية أو الثقة.',
      pgvKey: 'المفتاح العام للموقّع (ASCII-armored)', pgvData: 'البيانات الموقَّعة (النص حرفيًا)', pgvSig: 'التوقيع المنفصل (ASCII-armored)', pgvGo: 'تحقّق', pgvLoad: 'يحمّل OpenPGP.js…', pgvOk: 'التوقيع صالح', pgvBad: 'التوقيع غير صالح', pgvErr: 'OpenPGP: ',
      xc: 'مفتّش شهادات X.509', xcD: 'يفكّك شهادة PEM على جهازك: الموضوع والمُصدر والتسلسلي ونافذة الصلاحية والمفتاح العام وSANs واستخدام المفتاح وبصمة SHA-256. عرض فقط: التفكيك يُظهر المحتوى ولا يتحقّق من التوقيع أو السلسلة أو الإلغاء.',
      xcErr: 'شهادة: ',
      s2c: 'SVG إلى مكوّن JSX', s2cD: 'يعيد كتابة ترميز SVG كمكوّن React بقوائم سماح صارمة للوسوم والخصائص والأنماط: أي شيء نشط أو خارجي أو مجهول يُرفض بسبب مسمّى. الناتج نصّ لتراجعه.',
      s2cErr: 'SVG إلى JSX: ', s2cName: 'اسم المكوّن',
      dnsR: 'مرجع أنواع سجلّات DNS', dnsRD: 'وظيفة كل نوع شائع من سجلّات DNS. محتوى مرجعي ثابت: لا يجري أي بحث عن النطاقات.',
      bc: 'مولّد باركود CODE128', bcD: 'يرمز ASCII المطبوع كباركود CODE128 (مجموعة B) مع المجموع الاختباري القياسي، مرسومًا كـ SVG على جهازك. أنماط الأشرطة مُتحقق منها مقابل جدول CODE128 المنشور.',
      bcErr: 'باركود: ', bcShow: 'أظهر النص تحت الأشرطة',
      exif: 'عارض بيانات EXIF', exifD: 'يقرأ تفاصيل الكاميرا والصورة (الصانع والطراز والتاريخ والتعريض وISO والبعد البؤري وGPS) من ملف JPEG على جهازك. تظهر إحداثيات GPS فقط إذا خزّنها الملف نفسه؛ تُقرأ ولا تُبحث عنها أبدًا. الصورة لا تُرفع أبدًا؛ تحرير البيانات أو إزالتها غير مدعوم.',
      exifFile: 'اختر JPEG', exifErr: 'EXIF: ',
      c2i: 'شيفرة إلى صورة', c2iD: 'يرسم مقتطف شيفرة كصورة PNG بإطار نافذة وسمة وتلوين نحوي بسيط على لوحة رسم في جهازك. لا يُرفع أي شيء.',
      c2iTitle: 'العنوان (اختياري)', c2iTheme: 'السمة', c2iLang: 'اللغة', c2iDl: 'نزّل PNG',
      lic: 'مولّد نصوص الرخص', licD: 'نصوص MIT وISC وBSD ثنائية البند وUnlicense مع اسم صاحب الحق والسنة، جاهزة للحفظ كملف LICENSE.',
      licName: 'صاحب حق النشر', licYear: 'السنة (YYYY أو YYYY-YYYY)',
      pxr: 'محوّل px وrem', pxrD: 'يحوّل بين px وrem عند أي حجم خط جذري (الافتراضي 16px).',
      pxrBase: 'حجم الجذر (px)', pxrPx: 'قيمة px', pxrRem: 'قيمة rem',
      blob: 'مولّد أشكال border-radius العضوية', blobD: 'أشكال عضوية بصيغة border-radius ذات القيم الثماني: أربعة أنصاف أقطار أفقية وأربعة رأسية، مع معاينة حيّة.',
      emv: 'مدقّق عناوين البريد', emvD: 'يفحص صياغة العنوان مع سبب الفشل بالضبط: قواعد الجزء المحلي وأسماء النطاق والأطوال. صياغة فقط؛ لا يمكنه معرفة وجود صندوق بريد فعليًّا.',
      emvOk: 'الصياغة تبدو صالحة',
      htm: 'HTML إلى Markdown', htmD: 'يحوّل HTML الشائع (العناوين والروابط والقوائم والشيفرة والاقتباسات) إلى Markdown على جهازك. يعالج الترميز اليومي، وليس بدقّة كاملة.',
      htmErr: 'HTML إلى Markdown: ',
      qs: 'JSON إلى سلسلة استعلام', qsD: 'كائنات JSON مسطّحة إلى سلاسل استعلام URL وبالعكس. المصفوفات تصير مفاتيح مكرّرة؛ الكائنات المتداخلة مرفوضة مع إشارة للتسطيح أولًا.',
      qsErr: 'سلسلة الاستعلام: ',
      mani: 'منشئ ملف manifest لتطبيقات PWA', maniD: 'يبني ملف manifest.json لتطبيق ويب قابل للتثبيت: الأسماء ورابط البدء ووضع العرض والألوان ومسارات الأيقونات. انسخ الملف ووسم الرابط.',
      maniName: 'اسم التطبيق', maniShort: 'الاسم المختصر (اختياري)', maniStart: 'رابط البدء', maniDisp: 'العرض', maniTheme: 'لون السمة', maniBg: 'لون الخلفية', maniIcon: 'سابقة مسار الأيقونات (اختياري، /icons/icon)',
      st: 'مولّد security.txt', stD: 'يكتب ملف security.txt وفق RFC 9116: أين يبلّغ الباحثون عن الثغرات. جهة الاتصال وتاريخ الانتهاء مطلوبان؛ انشره على /.well-known/security.txt.',
      stContact: 'جهة الاتصال (mailto: أو https:)', stExpires: 'ينتهي (YYYY-MM-DD)', stPolicy: 'رابط السياسة (اختياري)', stAck: 'رابط الشكر (اختياري)', stLangs: 'اللغات المفضّلة (اختياري، en, ar)', stErr: 'security.txt: ',
      ln: 'مرتّب الأسطر ومقارن القوائم', lnD: 'رتّب الأسطر وأزل التكرار ونظّفها وخلطها، ثم قارن قائمتين لمعرفة عناصر A فقط وB فقط والمشتركة.',
      lnAsc: 'أ إلى ي', lnDesc: 'ي إلى أ', lnNat: 'ترتيب طبيعي', lnLen: 'حسب الطول', lnRev: 'عكس', lnShuffle: 'خلط', lnDedupe: 'إزالة التكرار', lnClean: 'قصّ وإسقاط الفارغ',
      lnCmp: 'قارن مع القائمة B', lnB: 'القائمة B', lnOnlyA: 'في A فقط', lnOnlyB: 'في B فقط', lnBoth: 'في كلتيهما',
      tsh: 'مولّد ظل النص', tshD: 'إزاحات وتموّج ولون لظل نص CSS مع معاينة حيّة.',
      tshX: 'إزاحة X', tshY: 'إزاحة Y', tshBlur: 'التموّج', tshColor: 'اللون',
      cp: 'مولّد clip-path', cpD: 'اقصص عنصرًا إلى شكل بخاصية clip-path في CSS: اختر قالبًا أو الصق polygon() أو circle() أو ellipse() أو inset() مخصّصًا. معاينة حيّة مضمّنة.',
      cpCustom: 'قيمة مخصّصة (اختياري)',
      ht: 'جدول HTML من CSV أو JSON', htD: 'يحوّل نص CSV أو مصفوفة JSON من الكائنات إلى جدول HTML مع thead وtbody. الخلايا مهرّبة؛ أضف اسم فئة لملف الأنماط.',
      htCls: 'اسم الفئة (اختياري)', htJson: 'إدخال JSON', htErr: 'جدول: ',
      saml: 'مفكّك استجابة SAML', samlD: 'يفكّك معامل SAMLResponse أو base64 خامًا (عاديًّا أو مضغوطًا) إلى XML مقروء ويعرض المُصدر وNameID ونافذة الصلاحية. التأكيدات تبقى على جهازك. الفكّ يعرض المحتوى فقط؛ لا يتحقّق من التوقيع أو الأصالة.',
      samlErr: 'SAML: ',
      asr: 'حاسبة نسبة العرض إلى الارتفاع', asrD: 'العرض والارتفاع إلى نسبة مبسّطة وعدد عشري وخاصية aspect-ratio في CSS وخدعة نسبة padding-top.',
      asrW: 'العرض', asrH: 'الارتفاع', asrErr: 'النسبة: ',
      shd: 'مولّد مقياس درجات اللون', shdD: 'يحوّل لونًا واحدًا إلى مقياس من 11 درجة (50-950 مثل Tailwind) بمزجه نحو الأبيض والأسود. انسخ النتيجة كمتغيّرات CSS أو مقتطف إعدادات Tailwind.',
      shdCss: 'متغيّرات CSS', shdTw: 'مقتطف Tailwind',
      cb: 'محرّر منحنى cubic-bezier', cbD: 'اضبط دالة التوقيت cubic-bezier في CSS مع قوالب جاهزة ومعاينة حيّة. يبقى x1 وx2 بين 0 و1، ويمكن لـ y تجاوز الحدود لتأثير الارتداد.',
      cbPresets: 'قوالب جاهزة', cbPlay: 'شغّل المعاينة',
      fx: 'مستكشف الفاصلة العائمة IEEE-754', fxD: 'يعرض كيف يُخزَّن العدد العشري كفاصلة عائمة ثنائية 32 أو 64 بت: الإشارة والأس والمطول والقيمة الست عشرية والقيمة المخزّنة الفعلية.',
      fx64: '64 بت (مزدوج)', fx32: '32 بت (فردي)', fxSign: 'الإشارة', fxExp: 'الأس', fxMan: 'المطول', fxVal: 'القيمة المخزّنة', fxCls: 'الصنف',
      fxNormal: 'طبيعي', fxSub: 'دون الطبيعي (مُزال التطبيع)', fxZero: 'صفر', fxInf: 'لانهاية', fxNan: 'NaN (ليس عددًا)', fxErr: 'ليس عددًا: ',
      bw: 'حاسبة العمليات الثنائية', bwD: 'عمليات AND وOR وXOR وNOT والإزاحات والتدوير على الأعداد الصحيحة بعرض بتات تختاره. تقبل العشري و0x.. الست عشري و0b.. الثنائي و0o.. الثماني.',
      bwErr: 'عمليات ثنائية: ',
      hsId: 'مُعرِّف البصمات', hsIdD: 'يخمّن الخوارزمية التي أنتجت بصمة من طولها وأبجديتها وسابقتها (MD5 وعائلة SHA وbcrypt وArgon2 وcrypt يونكس وغيرها). تخمين لا إثبات: صيغ كثيرة تشترك في الأطوال.',
      hsIdNone: 'لا تطابق أي صيغة بصمة معروفة.',
      sk: 'بصمة مفتاح SSH', skD: 'يقرأ مفتاح OpenSSH عامًّا (ssh-ed25519 أو ssh-rsa أو ecdsa) ويعرض نوعه وتعليقه وحجمه وبصمته SHA-256 مثل ssh-keygen -lf. المفتاح لا يغادر جهازك.',
      skErr: 'تعذّرت قراءة المفتاح: ', skFp: 'البصمة (SHA-256)',
      gz: 'ضاغط نصوص gzip', gzD: 'يضغط النص بـ gzip ويعرضه كـ base64 (وبالعكس) باستخدام محرّك الضغط المدمج في المتصفّح. لا يُرفع أي شيء.',
      gzEnc: 'اضغط', gzDec: 'فكّ الضغط', gzErr: 'gzip: ',
      gzNoApi: 'هذا المتصفّح يفتقر إلى واجهة CompressionStream (يلزم Chrome أو Edge أو Firefox أو Safari حديث).',
      ph: 'صورة SVG مؤقتة', phD: 'يولّد صورة مؤقتة كرمز SVG ورابط بيانات: اختر المقاس والألوان والنص. مفيد للنماذج الأوّلية دون خدمة صور خارجية.',
      phW: 'العرض (بكسل)', phH: 'الارتفاع (بكسل)', phBg: 'الخلفية', phFg: 'لون النص', phTxt: 'النص (فارغ = العرض × الارتفاع)',
      phSvg: 'رمز SVG', phUrl: 'رابط البيانات', phErr: 'صورة مؤقتة: ',
    }
  };

  function el(tag, attrs, kids) {
    var n = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'onclick' || k === 'oninput') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  function dpDownload(name, text) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); }
  function show(out, r, errPrefix) {
    out.classList.toggle('err', !r.ok);
    out.textContent = r.ok ? r.out : errPrefix + r.err;
  }

  /* ---- Chain: several text tools in a row, each output feeds the next ---- */
  var CHN_ALGOS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
  var CHN_STYLES = ['camel', 'pascal', 'snake', 'kebab', 'upperSnake', 'title', 'lower'];
  function chnBytesToB64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function chnB64ToBytes(str) {
    var t = String(str).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var bin = atob(t), b = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b;
  }
  function chnStream(kind, mode, bytes) {
    var cs = mode === 'c' ? new CompressionStream(kind) : new DecompressionStream(kind);
    var w = cs.writable.getWriter(), nop = function () {}; w.write(bytes).catch(nop); w.close().catch(nop);
    return new Response(cs.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function chnParse(text) { try { return { ok: true, v: JSON.parse(text) }; } catch (e) { return { ok: false, err: 'Invalid JSON: ' + e.message }; } }
  function chnSortKeys(v) {
    if (Array.isArray(v)) return v.map(chnSortKeys);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = chnSortKeys(v[k]); }); return o; }
    return v;
  }
  function chnLines(s) { return String(s).replace(/\r\n?/g, '\n').split('\n'); }
  function chnRe(pat, flags, fallbackFlags) {
    try { return { ok: true, re: new RegExp(pat, flags === undefined || flags === '' ? fallbackFlags : flags) }; }
    catch (e) { return { ok: false, err: 'Bad pattern: ' + e.message }; }
  }
  function chnOut(r, field) { return r && r.ok ? { ok: true, out: String(field ? r[field] : r.out) } : { ok: false, err: (r && r.err) || 'failed' }; }
  var CHN_CATS = ['enc', 'data', 'hash', 'text', 'num'];
  var CHN_STEPS = [
    { id: 'b64e', cat: 'enc', run: function (s) { return { ok: true, out: b64encode(s) }; } },
    { id: 'b64d', cat: 'enc', run: function (s) { return chnOut(b64decode(s.trim())); } },
    { id: 'b64ue', cat: 'enc', run: function (s) { return { ok: true, out: b64encode(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }; } },
    { id: 'b64ud', cat: 'enc', run: function (s) { var t = s.trim().replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return chnOut(b64decode(t)); } },
    { id: 'urle', cat: 'enc', run: function (s) { return { ok: true, out: urlEncode(s) }; } },
    { id: 'urld', cat: 'enc', run: function (s) { return chnOut(urlDecode(s)); } },
    { id: 'hexe', cat: 'enc', run: function (s) { var b = new TextEncoder().encode(s), o = ''; for (var i = 0; i < b.length; i++) o += ('0' + b[i].toString(16)).slice(-2); return { ok: true, out: o }; } },
    { id: 'hexd', cat: 'enc', run: function (s) {
      var t = s.replace(/0x/gi, '').replace(/[\s:,-]+/g, '');
      if (!/^[0-9a-fA-F]*$/.test(t) || t.length % 2) return { ok: false, err: 'Not valid hex' };
      var b = new Uint8Array(t.length / 2); for (var i = 0; i < b.length; i++) b[i] = parseInt(t.substr(i * 2, 2), 16);
      try { return { ok: true, out: new TextDecoder('utf-8', { fatal: true }).decode(b) }; } catch (e) { return { ok: false, err: 'The bytes are not valid UTF-8 text' }; }
    } },
    { id: 'htmle', cat: 'enc', run: function (s) { return { ok: true, out: htmlEncode(s) }; } },
    { id: 'htmld', cat: 'enc', run: function (s) { return { ok: true, out: htmlDecode(s) }; } },
    { id: 'jsone', cat: 'enc', run: function (s) { return chnOut(jsonEscape(s)); } },
    { id: 'jsonu', cat: 'enc', run: function (s) { return chnOut(jsonUnescape(s)); } },
    { id: 'gzip', cat: 'enc', run: function (s) {
      if (typeof CompressionStream === 'undefined') return { ok: false, err: 'This browser has no CompressionStream' };
      return chnStream('gzip', 'c', new TextEncoder().encode(s)).then(function (b) { return { ok: true, out: chnBytesToB64(b) }; });
    } },
    { id: 'gunzip', cat: 'enc', run: function (s) {
      if (typeof DecompressionStream === 'undefined') return { ok: false, err: 'This browser has no DecompressionStream' };
      var b; try { b = chnB64ToBytes(s); } catch (e) { return { ok: false, err: 'Not valid Base64' }; }
      return chnStream('gzip', 'd', b).then(function (u) { try { return { ok: true, out: new TextDecoder('utf-8', { fatal: true }).decode(u) }; } catch (e) { return { ok: false, err: 'The result is not UTF-8 text' }; } }, function () { return { ok: false, err: 'Not gzip data' }; });
    } },
    { id: 'jsonf', cat: 'data', run: function (s) { return chnOut(fmtJSON(s)); } },
    { id: 'jsonm', cat: 'data', run: function (s) { return chnOut(minJSON(s)); } },
    { id: 'jsons', cat: 'data', run: function (s) { var p = chnParse(s); return p.ok ? { ok: true, out: JSON.stringify(chnSortKeys(p.v), null, 2) } : p; } },
    { id: 'jsonp', cat: 'data', opts: [{ k: 'path', t: 'text', def: '$', lbl: 'chnOPath' }], run: function (s, o) { var p = chnParse(s); if (!p.ok) return p; return chnOut(jsonPathQuery(p.v, o.path || '$')); } },
    { id: 'y2j', cat: 'data', run: function (s) { var r = yamlToJSON(s); return r.ok ? { ok: true, out: JSON.stringify(r.json, null, 2) } : r; } },
    { id: 'j2y', cat: 'data', run: function (s) { var p = chnParse(s); return p.ok ? chnOut(jsonToYAML(p.v)) : p; } },
    { id: 'c2j', cat: 'data', run: function (s) { return chnOut(csvToJSON(s)); } },
    { id: 'j2c', cat: 'data', run: function (s) { return chnOut(jsonToCSV(s)); } },
    { id: 'j2ts', cat: 'data', opts: [{ k: 'root', t: 'text', def: 'Root', lbl: 'chnORoot' }], run: function (s, o) { var p = chnParse(s); return p.ok ? chnOut(tsFromJSON(p.v, o.root || 'Root')) : p; } },
    { id: 'l2j', cat: 'data', run: function (s) { return { ok: true, out: JSON.stringify(chnLines(s).filter(function (x) { return x !== ''; }), null, 2) }; } },
    { id: 'j2l', cat: 'data', run: function (s) { var p = chnParse(s); if (!p.ok) return p; if (!Array.isArray(p.v)) return { ok: false, err: 'Expected a JSON array' }; return { ok: true, out: p.v.map(function (x) { return typeof x === 'string' ? x : JSON.stringify(x); }).join('\n') }; } },
    { id: 'hash', cat: 'hash', opts: [{ k: 'algo', t: 'sel', def: 'SHA-256', ch: CHN_ALGOS, lbl: 'chnOAlgo' }], run: function (s, o) { return hashText(CHN_ALGOS.indexOf(o.algo) >= 0 ? o.algo : 'SHA-256', s).then(function (r) { return chnOut(r, 'hex'); }); } },
    { id: 'hmac', cat: 'hash', opts: [{ k: 'algo', t: 'sel', def: 'SHA-256', ch: CHN_ALGOS.slice(1), lbl: 'chnOAlgo' }, { k: 'key', t: 'text', def: '', lbl: 'chnOKey' }], run: function (s, o) { return hmacSign(CHN_ALGOS.indexOf(o.algo) > 0 ? o.algo : 'SHA-256', o.key || '', s).then(function (r) { return chnOut(r); }); } },
    { id: 'jwt', cat: 'hash', run: function (s) { var r = jwtDecode(s.trim()); return r.ok ? { ok: true, out: JSON.stringify({ header: r.header, payload: r.payload }, null, 2) } : r; } },
    { id: 'trim', cat: 'text', run: function (s) { return { ok: true, out: s.trim() }; } },
    { id: 'lower', cat: 'text', run: function (s) { return { ok: true, out: s.toLowerCase() }; } },
    { id: 'upper', cat: 'text', run: function (s) { return { ok: true, out: s.toUpperCase() }; } },
    { id: 'caseof', cat: 'text', opts: [{ k: 'style', t: 'sel', def: 'camel', ch: CHN_STYLES, lbl: 'chnOStyle' }], run: function (s, o) { var r = caseConvert(s); if (!r.ok) return r; var k = CHN_STYLES.indexOf(o.style) >= 0 ? o.style : 'camel'; return { ok: true, out: String(r[k === 'upperSnake' ? 'upperSnake' : k]) }; } },
    { id: 'slug', cat: 'text', run: function (s) { return chnOut(slugify(s)); } },
    { id: 'sortl', cat: 'text', opts: [{ k: 'desc', t: 'bool', def: false, lbl: 'chnODesc' }, { k: 'num', t: 'bool', def: false, lbl: 'chnONum' }], run: function (s, o) {
      var a = chnLines(s), cmp = o.num ? function (x, y) { return (parseFloat(x) || 0) - (parseFloat(y) || 0); } : function (x, y) { return x < y ? -1 : x > y ? 1 : 0; };
      a.sort(cmp); if (o.desc) a.reverse(); return { ok: true, out: a.join('\n') };
    } },
    { id: 'uniq', cat: 'text', run: function (s) { var seen = {}, out = []; chnLines(s).forEach(function (l) { if (!Object.prototype.hasOwnProperty.call(seen, l)) { seen[l] = 1; out.push(l); } }); return { ok: true, out: out.join('\n') }; } },
    { id: 'revl', cat: 'text', run: function (s) { return { ok: true, out: chnLines(s).reverse().join('\n') }; } },
    { id: 'repl', cat: 'text', opts: [{ k: 'find', t: 'text', def: '', lbl: 'chnOFind' }, { k: 'with', t: 'text', def: '', lbl: 'chnOWith' }, { k: 'regex', t: 'bool', def: false, lbl: 'chnORegex' }], run: function (s, o) {
      var f = o.find === undefined ? '' : String(o.find); if (!f) return { ok: true, out: s };
      if (o.regex) { var r = chnRe(f, 'g', 'g'); return r.ok ? { ok: true, out: s.replace(r.re, String(o['with'] || '')) } : r; }
      return { ok: true, out: s.split(f).join(String(o['with'] || '')) };
    } },
    { id: 'grep', cat: 'text', opts: [{ k: 'pat', t: 'text', def: '', lbl: 'chnOPat' }, { k: 'inv', t: 'bool', def: false, lbl: 'chnOInv' }], run: function (s, o) {
      var r = chnRe(o.pat || '', '', ''); if (!r.ok) return r;
      return { ok: true, out: chnLines(s).filter(function (l) { return r.re.test(l) !== !!o.inv; }).join('\n') };
    } },
    { id: 'xtr', cat: 'text', opts: [{ k: 'pat', t: 'text', def: '', lbl: 'chnOPat' }], run: function (s, o) {
      if (!o.pat) return { ok: false, err: 'Pattern is empty' };
      var r = chnRe(o.pat, 'g', 'g'); if (!r.ok) return r;
      var out = [], m, n = 0;
      while ((m = r.re.exec(s)) !== null && n < 1000000) { out.push(m[1] !== undefined ? m[1] : m[0]); n++; if (m[0] === '') r.re.lastIndex++; }
      return { ok: true, out: out.join('\n') };
    } },
    { id: 'sqlf', cat: 'text', run: function (s) { return chnOut(sqlFormat(s)); } },
    { id: 'u2d', cat: 'num', run: function (s) { var r = tsToDate(s.trim()); return r.ok ? { ok: true, out: r.iso } : r; } },
    { id: 'd2u', cat: 'num', run: function (s) { var r = dateToTs(s.trim()); return r.ok ? { ok: true, out: String(r.s) } : r; } },
    { id: 'basec', cat: 'num', opts: [{ k: 'to', t: 'sel', def: 'hex', ch: ['dec', 'hex', 'bin', 'oct'], lbl: 'chnOTo' }], run: function (s, o) { var r = convertBase(s); if (!r.ok) return r; var k = ['dec', 'hex', 'bin', 'oct'].indexOf(o.to) >= 0 ? o.to : 'hex'; return { ok: true, out: String(r[k]) }; } }
  ];
  var CHN_BY_ID = {}; CHN_STEPS.forEach(function (s) { CHN_BY_ID[s.id] = s; });
  function chnDefaults(id) { var o = {}, d = CHN_BY_ID[id]; if (d && d.opts) d.opts.forEach(function (x) { o[x.k] = x.def; }); return o; }
  /* Make a step object out of untrusted data (a link, a file): only known ids and options, right types. */
  function chnCleanStep(x) {
    if (!x || typeof x !== 'object' || !Object.prototype.hasOwnProperty.call(CHN_BY_ID, x.t)) return null;
    var o = chnDefaults(x.t), def = CHN_BY_ID[x.t], src = x.o && typeof x.o === 'object' ? x.o : {};
    (def.opts || []).forEach(function (op) {
      var v = src[op.k]; if (v === undefined) return;
      if (op.t === 'bool') o[op.k] = !!v;
      else if (op.t === 'sel') { if (op.ch.indexOf(v) >= 0) o[op.k] = v; }
      else o[op.k] = String(v);
    });
    return { t: x.t, o: o };
  }
  function chnCleanState(st) {
    if (!st || typeof st !== 'object' || !Array.isArray(st.s)) return null;
    var steps = []; for (var i = 0; i < st.s.length; i++) { var c = chnCleanStep(st.s[i]); if (!c) return null; steps.push(c); }
    return { i: typeof st.i === 'string' ? st.i : '', s: steps };
  }
  /* Run the whole chain. Resolves to one result per step; after a failure the rest are marked skipped. */
  function chnRun(input, steps) {
    var res = [], cur = String(input);
    var p = Promise.resolve();
    steps.forEach(function (st, i) {
      p = p.then(function () {
        if (i > 0 && !res[i - 1].ok) { res.push({ ok: false, skipped: true, out: '' }); return; }
        var def = CHN_BY_ID[st.t], t0 = Date.now(), o = Object.assign(chnDefaults(st.t), st.o || {});
        var r;
        try { r = def.run(cur, o); } catch (e) { r = { ok: false, err: String((e && e.message) || e) }; }
        return Promise.resolve(r).then(function (v) { return v; }, function (e) { return { ok: false, err: String((e && e.message) || e) }; }).then(function (v) {
          var item = v && v.ok ? { ok: true, out: String(v.out), ms: Date.now() - t0 } : { ok: false, err: (v && v.err) || 'failed', out: '', ms: Date.now() - t0 };
          res.push(item); if (item.ok) cur = item.out;
        });
      });
    });
    return p.then(function () { return res; });
  }
  /* Share state: JSON, deflate-raw when the browser can, then base64url. 'z' or 'p' says which. */
  function chnEncode(state) {
    var json = JSON.stringify({ v: 1, i: state.i || '', s: state.s.map(function (x) { return { t: x.t, o: x.o }; }) });
    var bytes = new TextEncoder().encode(json);
    var urlsafe = function (b, tag) { return tag + chnBytesToB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
    if (typeof CompressionStream === 'undefined') return Promise.resolve(urlsafe(bytes, 'p'));
    return chnStream('deflate-raw', 'c', bytes).then(function (b) { return urlsafe(b, 'z'); });
  }
  function chnDecode(str) {
    var tag = String(str).charAt(0), body = String(str).slice(1);
    var bad = function () { return null; };
    try {
      var bytes = chnB64ToBytes(body);
      var toState = function (b) { var o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b)); return o && o.v === 1 ? chnCleanState(o) : null; };
      if (tag === 'p') return Promise.resolve(toState(bytes));
      if (tag === 'z' && typeof DecompressionStream !== 'undefined') return chnStream('deflate-raw', 'd', bytes).then(toState, bad);
    } catch (e) { return Promise.resolve(null); }
    return Promise.resolve(null);
  }
  var CHN_PRESETS = [
    { i: 'eyJuYW1lIjoiQWhtZWQiLCJ0YWdzIjpbImEiLCJiIl19', s: ['b64d', 'jsonf', 'hash'] },
    { i: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NSIsIm5hbWUiOiJBIiwiaWF0IjoxNzAwMDAwMDAwfQ.sig', s: ['jwt'] },
    { i: '%7B%22id%22%3A7%2C%22ok%22%3Atrue%7D', s: ['urld', 'jsonf', 'j2y'] },
    { i: 'banana\napple\ncherry\napple', s: ['uniq', 'sortl', 'l2j'] }
  ];

  function page(langCode) {
    var LX = (typeof window !== 'undefined' && window.OrthoDevLangs) || {};
    var S = langCode === 'ar' ? STR.ar : (LX[langCode] ? Object.assign({}, STR.en, LX[langCode]) : STR.en);
    function lang2() { return langCode === 'ar' ? 'ar' : (LX[langCode] ? 'x' : 'en'); }
    var wrap = el('div', {}, [el('h1', { text: S.title }), el('p', { class: 'muted', text: S.intro })]);

    var jIn = el('textarea', { class: 'dt', placeholder: S.phText, 'aria-label': S.json });
    var jOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.json }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jsonD }));
    wrap.appendChild(jIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { show(jOut, fmtJSON(jIn.value), S.errJSON); }, text: S.fmt }),
      el('button', { onclick: function () { show(jOut, minJSON(jIn.value), S.errJSON); }, text: S.min }),
      el('button', { onclick: function () { var r = fmtJSON(jIn.value); jOut.classList.toggle('err', !r.ok); jOut.textContent = r.ok ? 'OK' : S.errJSON + r.err; }, text: S.validate })
    ]));
    wrap.appendChild(jOut);

    var bIn = el('textarea', { class: 'dt', placeholder: S.phText, 'aria-label': S.b64 });
    var bOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.b64 }));
    wrap.appendChild(el('p', { class: 'muted', text: S.b64D }));
    wrap.appendChild(bIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { bOut.classList.remove('err'); bOut.textContent = b64encode(bIn.value); }, text: S.enc }),
      el('button', { onclick: function () { show(bOut, b64decode(bIn.value), S.errB64); }, text: S.dec })
    ]));
    wrap.appendChild(bOut);

    var uIn = el('textarea', { class: 'dt', placeholder: S.phText, 'aria-label': S.url });
    var uOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.url }));
    wrap.appendChild(el('p', { class: 'muted', text: S.urlD }));
    wrap.appendChild(uIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { uOut.classList.remove('err'); uOut.textContent = urlEncode(uIn.value); }, text: S.enc }),
      el('button', { onclick: function () { show(uOut, urlDecode(uIn.value), S.errURL); }, text: S.dec })
    ]));
    wrap.appendChild(uOut);

    var idOutA = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.uuid }));
    wrap.appendChild(el('p', { class: 'muted', text: S.uuidD }));
    var uuidCur = el('input', { class: 'dt', type: 'text', placeholder: S.uuid, 'aria-label': S.uuid, dir: 'ltr', spellcheck: 'false' });
    function uuidApply(style) {
      var r = style === 'nil' ? { ok: true, out: UUID_NIL } : style === 'max' ? { ok: true, out: UUID_MAX } : uuidFormat(uuidCur.value, style);
      idOutA.classList.toggle('err', !r.ok);
      if (r.ok) { uuidCur.value = r.out; idOutA.textContent = r.out; }
      else idOutA.textContent = r.err;
    }
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { idOutA.classList.remove('err'); idOutA.textContent = uuid4(); uuidCur.value = idOutA.textContent; }, text: S.gen }),
      el('button', { onclick: function () { uuidApply('nil'); }, text: S.uuidNil }),
      el('button', { onclick: function () { uuidApply('max'); }, text: S.uuidMax }),
      el('button', { onclick: function () { uuidApply('upper'); }, text: 'A-Z' }),
      el('button', { onclick: function () { uuidApply('braces'); }, text: '{…}' }),
      el('button', { onclick: function () { uuidApply('compact'); }, text: 'a-f0-9' }),
      el('button', { onclick: function () { uuidApply('urn'); }, text: 'urn:' })
    ]));
    wrap.appendChild(uuidCur);
    wrap.appendChild(idOutA);

    var tIn = el('input', { class: 'dt', type: 'text', inputmode: 'numeric', placeholder: S.phTs, 'aria-label': S.unix });
    var tOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    var dIn = el('input', { class: 'dt', type: 'text', placeholder: S.phDate, 'aria-label': S.unix });
    var dOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.unix }));
    wrap.appendChild(el('p', { class: 'muted', text: S.unixD }));
    wrap.appendChild(tIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = tsToDate(tIn.value);
        if (!r.ok) { tOut.classList.add('err'); tOut.textContent = S.errTs + r.err; return; }
        tOut.classList.remove('err');
        tOut.textContent = r.iso + '\n' + r.local + '  (' + (r.isMs ? S.msNote : S.secNote) + ')';
      }, text: S.toDate })
    ]));
    wrap.appendChild(tOut);
    wrap.appendChild(dIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = dateToTs(dIn.value);
        if (!r.ok) { dOut.classList.add('err'); dOut.textContent = S.errDate + r.err; return; }
        dOut.classList.remove('err');
        dOut.textContent = r.s + ' s  /  ' + r.ms + ' ms';
      }, text: S.toTs })
    ]));
    wrap.appendChild(dOut);

    var reIn = el('input', { class: 'dt', type: 'text', placeholder: S.rePh, 'aria-label': S.re, dir: 'ltr' });
    var reFl = el('input', { class: 'dt', type: 'text', placeholder: S.reFlags, 'aria-label': S.reFlags, dir: 'ltr' });
    var reTx = el('textarea', { class: 'dt', placeholder: S.phText, 'aria-label': S.re });
    var reOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.re }));
    wrap.appendChild(el('p', { class: 'muted', text: S.reD }));
    wrap.appendChild(reIn); wrap.appendChild(reFl); wrap.appendChild(reTx);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = regexTest(reIn.value, reFl.value, reTx.value);
        if (!r.ok) { reOut.classList.add('err'); reOut.textContent = S.reErr + r.err; return; }
        reOut.classList.remove('err');
        if (!r.count) { reOut.textContent = S.reNone; return; }
        reOut.textContent = r.count + (r.more ? '+ (' + S.reMore + ')' : '') + (r.count === 1 ? S.hcMatch1 : S.hcMatchN) + ':\n' +
          r.matches.map(function (x) { return '[' + x.i + '] ' + JSON.stringify(x.m) + (x.groups.length ? '  groups: ' + x.groups.map(function (g) { return JSON.stringify(g); }).join(', ') : ''); }).join('\n');
      }, text: S.test })
    ]));
    wrap.appendChild(reOut);

    var cIn = el('input', { class: 'dt', type: 'text', placeholder: S.colPh, 'aria-label': S.col, dir: 'ltr' });
    var cOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.col }));
    wrap.appendChild(el('p', { class: 'muted', text: S.colD }));
    wrap.appendChild(cIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = parseColor(cIn.value);
        if (!r.ok) { cOut.classList.add('err'); cOut.textContent = S.colErr + r.err; return; }
        cOut.classList.remove('err');
        cOut.textContent = 'hex ' + r.hex + '\nrgb(' + r.rgb + ')\nhsl(' + r.hsl + ')';
      }, text: S.conv })
    ]));
    wrap.appendChild(cOut);

    var dA = el('textarea', { class: 'dt', placeholder: S.difA, 'aria-label': S.difA, dir: 'ltr', style: 'min-height:110px' });
    var dB = el('textarea', { class: 'dt', placeholder: S.difB, 'aria-label': S.difB, dir: 'ltr', style: 'min-height:110px' });
    var dfOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr', style: 'overflow:auto;max-height:36em;white-space:normal' });
    var dIgS = el('input', { type: 'checkbox', id: 'dfigs' }), dIgC = el('input', { type: 'checkbox', id: 'dfigc' });
    var dView = el('select', { class: 'dt', 'aria-label': 'view', style: 'max-width:11em' }, [el('option', { value: 'sbs', text: S.difSbs }), el('option', { value: 'uni', text: S.difUni })]);
    function dfLoad(inp, ta) {
      inp.addEventListener('change', function () { var f = inp.files && inp.files[0]; if (!f) return; var fr = new FileReader(); fr.onload = function () { ta.value = String(fr.result); }; fr.readAsText(f); });
    }
    var dFA = el('input', { type: 'file', 'aria-label': S.difFileA, title: S.difFileA }), dFB = el('input', { type: 'file', 'aria-label': S.difFileB, title: S.difFileB });
    dfLoad(dFA, dA); dfLoad(dFB, dB);
    function dfCell(side, cls) {
      var td = el('td', { class: 'dfc ' + cls });
      var num = el('span', { class: 'dfn', text: side ? String(side.n) : '' });
      var code = el('span', { class: 'dfl' });
      if (side && side.segs) side.segs.forEach(function (sg) { code.appendChild(sg.c ? el('mark', { text: sg.t }) : document.createTextNode(sg.t)); });
      else if (side) code.textContent = side.text;
      td.appendChild(num); td.appendChild(code); return td;
    }
    function dfRun() {
      var r = diffRows(dA.value, dB.value, { ignoreSpace: dIgS.checked, ignoreCase: dIgC.checked });
      dfOut.classList.toggle('err', !r.ok); dfOut.innerHTML = '';
      if (!r.ok) { dfOut.textContent = S.difErr + r.err; return; }
      dfOut.appendChild(el('div', { text: r.identical ? S.difSame : '+ ' + r.adds + ' ' + S.added + '  /  - ' + r.dels + ' ' + S.removed + '  /  ' + r.changes + ' ' + S.difChg }));
      if (dView.value === 'uni') {
        var pre = el('pre', { class: 'dfu' });
        diffUnified(r.rows).split('\n').forEach(function (ln) { pre.appendChild(el('div', { class: ln[0] === '+' ? 'diffadd' : ln[0] === '-' ? 'diffdel' : '', text: ln })); });
        dfOut.appendChild(pre); return;
      }
      var tbl = el('table', { class: 'dfs' });
      r.rows.forEach(function (row) {
        var tr = el('tr');
        tr.appendChild(dfCell(row.l, row.t === 'same' ? '' : row.l ? 'dfdel' : 'dfempty'));
        tr.appendChild(dfCell(row.r, row.t === 'same' ? '' : row.r ? 'dfadd' : 'dfempty'));
        tbl.appendChild(tr);
      });
      dfOut.appendChild(tbl);
    }
    wrap.appendChild(el('h2', { text: S.dif }));
    wrap.appendChild(el('p', { class: 'muted', text: S.difD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [dFA, dFB]));
    wrap.appendChild(dA); wrap.appendChild(dB);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('label', {}, [dIgS, document.createTextNode(' ' + S.difIgS)]), el('label', {}, [dIgC, document.createTextNode(' ' + S.difIgC)]), dView,
      el('button', { type: 'button', onclick: function () { var t = dA.value; dA.value = dB.value; dB.value = t; }, text: S.difSw }),
      el('button', { onclick: dfRun, text: S.compare })
    ]));
    wrap.appendChild(dfOut);

    var jwIn = el('textarea', { class: 'dt', placeholder: S.jwtPh, 'aria-label': S.jwt, dir: 'ltr' });
    var jwOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.jwt }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jwtD }));
    wrap.appendChild(jwIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = jwtDecode(jwIn.value);
        if (!r.ok) { jwOut.classList.add('err'); jwOut.textContent = S.jwtErr + r.err; return; }
        jwOut.classList.remove('err');
        var lines = [S.jwtHeader + ': ' + JSON.stringify(r.header), S.jwtPayload + ': ' + JSON.stringify(r.payload, null, 2)];
        r.times.forEach(function (x) { lines.push(x.k + ' = ' + x.iso + (x.state ? ' (' + x.state + ')' : '')); });
        lines.push(r.signed ? S.jwtSigned : S.jwtUnsigned);
        jwOut.textContent = lines.join('\n');
      }, text: S.dec2 })
    ]));
    wrap.appendChild(jwOut);
    wrap.appendChild(el('p', { class: 'muted', text: S.jwtSecret }));
    var jwSecret = el('input', { class: 'dt', type: 'text', placeholder: S.jwtSecretPh, 'aria-label': S.jwtSecret, dir: 'ltr', spellcheck: 'false', autocomplete: 'off' });
    var jwVOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(jwSecret);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.jwtVerify, onclick: function () {
        jwtVerifyHs256(jwIn.value, jwSecret.value).then(function (r) {
          if (!r.ok) { jwVOut.classList.add('err'); jwVOut.textContent = S.jwtVErr + r.err; return; }
          jwVOut.classList.remove('err');
          jwVOut.textContent = !r.checked ? S.jwtSigSkip.replace('{a}', r.alg) : (r.match ? S.jwtSigOk : S.jwtSigBad);
        });
      } })
    ]));
    wrap.appendChild(jwVOut);

    var hIn = el('textarea', { class: 'dt', placeholder: S.hashPh, 'aria-label': S.hash });
    var hOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.hash }));
    wrap.appendChild(el('p', { class: 'muted', text: S.hashD }));
    wrap.appendChild(hIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
        Promise.all(algos.map(function (a) { return hashText(a, hIn.value); })).then(function (rs) {
          if (rs.some(function (r) { return !r.ok; })) { hOut.classList.add('err'); hOut.textContent = S.hashErr + (rs.filter(function (r) { return !r.ok; })[0] || {}).err; return; }
          hOut.classList.remove('err');
          hOut.textContent = rs.map(function (r) { return r.algo + ': ' + r.hex; }).join('\n');
        });
      }, text: S.hashBtn })
    ]));
    wrap.appendChild(hOut);

    var nIn = el('input', { class: 'dt', type: 'text', placeholder: S.basePh, 'aria-label': S.base, dir: 'ltr' });
    var nOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.base }));
    wrap.appendChild(el('p', { class: 'muted', text: S.baseD }));
    wrap.appendChild(nIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = convertBase(nIn.value);
        if (!r.ok) { nOut.classList.add('err'); nOut.textContent = S.baseErr + r.err; return; }
        nOut.classList.remove('err');
        nOut.textContent = 'dec ' + r.dec + '\nhex ' + r.hex + '\nbin ' + r.bin + '\noct ' + r.oct;
      }, text: S.baseBtn })
    ]));
    wrap.appendChild(nOut);

    var kIn = el('input', { class: 'dt', type: 'text', placeholder: S.casePh, 'aria-label': S.caseC, dir: 'ltr' });
    var kOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.caseC }));
    wrap.appendChild(el('p', { class: 'muted', text: S.caseD }));
    wrap.appendChild(kIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = caseConvert(kIn.value);
        if (!r.ok) { kOut.classList.add('err'); kOut.textContent = S.caseErr + r.err; return; }
        kOut.classList.remove('err');
        kOut.textContent = 'camelCase  ' + r.camel + '\nPascalCase ' + r.pascal + '\nsnake_case ' + r.snake + '\nkebab-case ' + r.kebab + '\nUPPER_SNAKE ' + r.upperSnake + '\nTitle Case  ' + r.title + '\nlower case  ' + r.lower;
      }, text: S.caseBtn })
    ]));
    wrap.appendChild(kOut);

    var crIn = el('input', { id: 'lp-cron-expression', class: 'dt', type: 'text', placeholder: S.cronPh, 'aria-label': S.cron, dir: 'ltr' });
    var crOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.cron }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cronD }));
    wrap.appendChild(crIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = cronNext(crIn.value, new Date(), 5);
        if (!r.ok) { crOut.classList.add('err'); crOut.textContent = S.cronErr + r.err; return; }
        crOut.classList.remove('err');
        crOut.textContent = S.cronNext + '\n' + r.runs.map(function (d) { return d.toString(); }).join('\n');
      }, text: S.cronBtn })
    ]));
    wrap.appendChild(crOut);
    window.LocalProjects.cronUI(langCode, crIn, crOut, cronNext, cronMatcher).forEach(function(n) { wrap.appendChild(n); });

    var cvIn = el('textarea', { class: 'dt', placeholder: S.csvPh, 'aria-label': S.csv, dir: 'ltr' });
    var cvOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.csv }));
    wrap.appendChild(el('p', { class: 'muted', text: S.csvD }));
    wrap.appendChild(cvIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { show(cvOut, csvToJSON(cvIn.value), S.csvErr); }, text: S.toJSON }),
      el('button', { onclick: function () { show(cvOut, jsonToCSV(cvIn.value), S.csvErr); }, text: S.toCSV })
    ]));
    wrap.appendChild(cvOut);

    var heIn = el('textarea', { class: 'dt', placeholder: S.hentPh, 'aria-label': S.hent });
    var heOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.hent }));
    wrap.appendChild(el('p', { class: 'muted', text: S.hentD }));
    wrap.appendChild(heIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { heOut.classList.remove('err'); heOut.textContent = htmlEncode(heIn.value); }, text: S.henc }),
      el('button', { onclick: function () { heOut.classList.remove('err'); heOut.textContent = htmlEncodeAll(heIn.value); }, text: S.hencAll }),
      el('button', { onclick: function () { heOut.classList.remove('err'); heOut.textContent = htmlDecode(heIn.value); }, text: S.hdec })
    ]));
    wrap.appendChild(heOut);

    var pwLen = el('input', { class: 'dt', type: 'number', value: '16', min: '4', max: '256', 'aria-label': S.pwLen });
    var pwOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    var pwCb = {};
    wrap.appendChild(el('h2', { text: S.pw }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pwD }));
    wrap.appendChild(el('div', { class: 'field' }, [el('label', { text: S.pwLen }), pwLen]));
    var pwRow = el('div', { class: 'dtrow' });
    [['lower', S.pwLower, true], ['upper', S.pwUpper, true], ['digits', S.pwDigits, true], ['symbols', S.pwSymbols, false]].forEach(function (cfg) {
      var cb = el('input', { type: 'checkbox', id: 'pw-' + cfg[0] });
      cb.checked = cfg[2]; pwCb[cfg[0]] = cb;
      pwRow.appendChild(el('label', { class: 'check', for: 'pw-' + cfg[0] }, [cb, el('span', { text: cfg[1] })]));
    });
    wrap.appendChild(pwRow);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = genPassword(Number(pwLen.value), { lower: pwCb.lower.checked, upper: pwCb.upper.checked, digits: pwCb.digits.checked, symbols: pwCb.symbols.checked });
        if (!r.ok) { pwOut.classList.add('err'); pwOut.textContent = S.pwErr + r.err; return; }
        pwOut.classList.remove('err'); pwOut.textContent = r.out;
      }, text: S.pwBtn })
    ]));
    wrap.appendChild(pwOut);

    var loN = el('input', { class: 'dt', type: 'number', value: '3', min: '1', max: '20', 'aria-label': S.loremN });
    var loOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.lorem }));
    wrap.appendChild(el('p', { class: 'muted', text: S.loremD }));
    wrap.appendChild(el('div', { class: 'field' }, [el('label', { text: S.loremN }), loN]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = loremGen(Number(loN.value));
        if (!r.ok) { loOut.classList.add('err'); loOut.textContent = S.loremErr + r.err; return; }
        loOut.classList.remove('err'); loOut.textContent = r.out;
      }, text: S.loremBtn })
    ]));
    wrap.appendChild(loOut);

    var tsInA = el('textarea', { class: 'dt', placeholder: S.tstatPh, 'aria-label': S.tstat });
    var tsOutA = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.tstat }));
    wrap.appendChild(el('p', { class: 'muted', text: S.tstatD }));
    wrap.appendChild(tsInA);
    tsInA.addEventListener('input', function () {
      var r = textStats(tsInA.value);
      tsOutA.classList.remove('err');
      tsOutA.textContent = 'chars ' + r.chars + '  |  no-spaces ' + r.charsNoSpaces + '  |  words ' + r.words + '  |  lines ' + r.lines + '  |  sentences ' + r.sentences + '  |  UTF-8 bytes ' + r.bytes;
    });
    wrap.appendChild(tsOutA);

    var jeIn = el('textarea', { class: 'dt', placeholder: S.jescPh, 'aria-label': S.jesc, dir: 'ltr' });
    var jeOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.jesc }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jescD }));
    wrap.appendChild(jeIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { show(jeOut, jsonEscape(jeIn.value), S.jescErr); }, text: S.jescBtn }),
      el('button', { onclick: function () { show(jeOut, jsonUnescape(jeIn.value), S.jescErr); }, text: S.junesBtn })
    ]));
    wrap.appendChild(jeOut);

    var slIn = el('input', { class: 'dt', type: 'text', placeholder: S.slugPh, 'aria-label': S.slug, dir: 'ltr' });
    var slOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.slug }));
    wrap.appendChild(el('p', { class: 'muted', text: S.slugD }));
    wrap.appendChild(slIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { show(slOut, slugify(slIn.value), S.slugErr); }, text: S.slugBtn })
    ]));
    wrap.appendChild(slOut);

    var aiIn = el('input', { class: 'dt', type: 'text', placeholder: S.aiPh, 'aria-label': S.ai, dir: 'ltr' });
    var aiFl = el('input', { class: 'dt', type: 'text', placeholder: S.aiFlags, 'aria-label': S.aiFlags, dir: 'ltr', style: 'max-width:8em' });
    var aiOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.ai }));
    wrap.appendChild(el('p', { class: 'muted', text: S.aiD }));
    if (!hasWebGPU()) {
      wrap.appendChild(el('p', { class: 'muted', text: S.aiNoGpu }));
    } else {
      var aiBtn = null;
      var aiBusy = false;
      var runAi = function () {
        var pattern = aiIn.value.trim();
        if (!pattern || aiBusy) return;
        aiBusy = true; if (aiBtn) aiBtn.disabled = true;
        aiOut.textContent = S.aiLoading + '0% (' + S.aiFirst + ')';
        var start = function () {
          var pr = buildRegexExplainPrompt(pattern, aiFl.value, langCode === 'ar' ? 'ar' : 'en');
          AI_EXPLAIN.ask(pr, {
          progress: function (pct) { aiOut.textContent = S.aiLoading + pct + '% (' + S.aiFirst + ')'; },
          token: function (txt) {
            if (aiOut.dataset.streaming !== '1') { aiOut.textContent = ''; aiOut.dataset.streaming = '1'; }
            aiOut.textContent += txt;
          },
          done: function () { aiBusy = false; if (aiBtn) aiBtn.disabled = false; aiOut.textContent += '\n\n' + S.aiNote; },
          error: function (msg) { aiBusy = false; if (aiBtn) aiBtn.disabled = false; aiOut.textContent = S.aiErr + msg; }
          });
        };
        // Some browsers expose navigator.gpu but have no usable adapter: say so cleanly.
        navigator.gpu.requestAdapter().then(function (a) {
          if (!a) { aiBusy = false; if (aiBtn) aiBtn.disabled = false; aiOut.textContent = S.aiNoGpu; return; }
          start();
        }, function () { start(); });
      };
      aiBtn = el('button', { onclick: runAi, text: S.aiBtn });
      wrap.appendChild(aiIn);
      wrap.appendChild(el('div', { class: 'dtrow' }, [aiFl, aiBtn]));
      wrap.appendChild(aiOut);
    }


    var mdIn = el('textarea', { class: 'dt', placeholder: S.mdPh, 'aria-label': S.md, dir: 'ltr' });
    var mdOut = el('div', { class: 'dtout mdprev', 'aria-live': 'polite', dir: 'auto' });
    mdIn.id = 'lp-md-input'; mdIn.rows = 8; mdIn.spellcheck = false; mdOut.id = 'lp-md-preview';
    wrap.appendChild(el('h2', { text: S.md }));
    wrap.appendChild(el('p', { class: 'muted', text: S.mdD }));
    window.LocalProjects.readmeUI(langCode, mdIn, mdOut).forEach(function(n) { wrap.appendChild(n); });

    var yIn = el('textarea', { class: 'dt', placeholder: S.ymlPh, 'aria-label': S.yml, dir: 'ltr' });
    var yOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.yml }));
    wrap.appendChild(el('p', { class: 'muted', text: S.ymlD }));
    wrap.appendChild(yIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = yamlToJSON(yIn.value);
        show(yOut, r.ok ? { ok: true, out: JSON.stringify(r.json, null, 2) } : r, S.ymlErr);
      }, text: S.ymlToJSON }),
      el('button', { onclick: function () {
        var j;
        try { j = JSON.parse(yIn.value); } catch (e) { show(yOut, { ok: false, err: e.message }, S.ymlErr); return; }
        show(yOut, jsonToYAML(j), S.ymlErr);
      }, text: S.ymlToYAML })
    ]));
    wrap.appendChild(yOut);

    var hmKey = el('input', { class: 'dt', type: 'text', placeholder: S.hmacKey, 'aria-label': S.hmacKey, dir: 'ltr' });
    var hmIn = el('textarea', { class: 'dt', placeholder: S.hmacPh, 'aria-label': S.hmac, dir: 'ltr' });
    var hmAlgo = el('select', { class: 'dtsel', 'aria-label': 'algorithm', dir: 'ltr' }, [
      el('option', { value: 'SHA-256', text: 'SHA-256' }),
      el('option', { value: 'SHA-384', text: 'SHA-384' }),
      el('option', { value: 'SHA-512', text: 'SHA-512' })
    ]);
    var hmOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.hmac }));
    wrap.appendChild(el('p', { class: 'muted', text: S.hmacD }));
    wrap.appendChild(hmKey);
    wrap.appendChild(hmIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [hmAlgo,
      el('button', { onclick: function () {
        hmacSign(hmAlgo.value, hmKey.value, hmIn.value).then(function (r) { show(hmOut, r, S.hmacErr); });
      }, text: S.hmacBtn })
    ]));
    wrap.appendChild(hmOut);

    var idLen = el('input', { class: 'dt', type: 'number', placeholder: S.idsLen, 'aria-label': S.idsLen, dir: 'ltr', style: 'max-width:9em', value: '21' });
    var idOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.ids }));
    wrap.appendChild(el('p', { class: 'muted', text: S.idsD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { show(idOut, ulid(), S.idsErr); }, text: S.idsULID }),
      el('button', { type: 'button', onclick: function () { show(idOut, uuid7(), S.idsErr); }, text: S.idsV7 }),
      idLen,
      el('button', { onclick: function () { show(idOut, nanoid(idLen.value), S.idsErr); }, text: S.idsNano })
    ]));
    wrap.appendChild(idOut);
    var idDecIn = el('input', { class: 'dt', type: 'text', placeholder: S.idsDecPh, 'aria-label': S.idsDec, dir: 'ltr', spellcheck: 'false' });
    var idDecOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      idDecIn,
      el('button', { type: 'button', text: S.idsDec, onclick: function () {
        var r = idInfo(idDecIn.value);
        if (!r.ok) { idDecOut.classList.add('err'); idDecOut.textContent = S.idsBad + r.err; return; }
        idDecOut.classList.remove('err');
        var lines = [S.idsKind + ': ' + r.kind];
        if (r.version) lines.push(S.idsVer + ': ' + r.version);
        if (r.variant) lines.push(S.idsVar + ': ' + r.variant);
        lines.push(S.idsTime + ': ' + (r.time || S.idsNoTime));
        idDecOut.textContent = lines.join('\n');
      } })
    ]));
    wrap.appendChild(idDecOut);


    var cdIn = el('input', { class: 'dt', type: 'text', placeholder: S.cidrPh, 'aria-label': S.cidr, dir: 'ltr' });
    var cdOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('h2', { text: S.cidr }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cidrD }));
    wrap.appendChild(cdIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { show(cdOut, cidrInfo(cdIn.value), S.cidrErr); }, text: S.cidrBtn })]));
    wrap.appendChild(cdOut);

    var jpDoc = el('textarea', { class: 'dt', placeholder: S.jpDoc, 'aria-label': S.jpDoc, dir: 'ltr' });
    var jpIn = el('input', { class: 'dt', type: 'text', placeholder: S.jpPh, 'aria-label': S.jp, dir: 'ltr' });
    var jpOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('h2', { text: S.jp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jpD }));
    wrap.appendChild(jpDoc);
    wrap.appendChild(jpIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () {
      var d; try { d = JSON.parse(jpDoc.value); } catch (e) { show(jpOut, { ok: false, err: e.message }, S.jpErr); return; }
      show(jpOut, jsonPathQuery(d, jpIn.value), S.jpErr);
    }, text: S.jpBtn })]));
    wrap.appendChild(jpOut);

    var ddA = el('input', { class: 'dt', type: 'text', placeholder: S.ddA, 'aria-label': S.ddA, dir: 'ltr' });
    var ddB = el('input', { class: 'dt', type: 'text', placeholder: S.ddB, 'aria-label': S.ddB, dir: 'ltr' });
    var ddOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('h2', { text: S.dd }));
    wrap.appendChild(el('p', { class: 'muted', text: S.ddD }));
    wrap.appendChild(ddA);
    wrap.appendChild(ddB);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { show(ddOut, dateDiff(ddA.value, ddB.value), S.ddErr); }, text: S.ddBtn })]));
    wrap.appendChild(ddOut);

    var chIn = el('input', { class: 'dt', type: 'text', placeholder: S.chmPh, 'aria-label': S.chm, dir: 'ltr' });
    var chOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('h2', { text: S.chm }));
    wrap.appendChild(el('p', { class: 'muted', text: S.chmD }));
    wrap.appendChild(chIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { show(chOut, chmodCalc(chIn.value), S.chmErr); }, text: S.chmBtn })]));
    wrap.appendChild(chOut);

    var acIn = el('input', { class: 'dt', type: 'text', placeholder: S.ascPh, 'aria-label': S.asc, dir: 'ltr' });
    var acOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr', style: 'max-height:320px;overflow:auto' });
    var acRun = function () { show(acOut, asciiTable(acIn.value), S.ascErr); };
    acIn.addEventListener('input', acRun);
    wrap.appendChild(el('h2', { text: S.asc }));
    wrap.appendChild(el('p', { class: 'muted', text: S.ascD }));
    wrap.appendChild(acIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: acRun, text: S.ascBtn })]));
    wrap.appendChild(acOut);


    var sqIn = el('textarea', { class: 'dt', placeholder: S.sqlPh, 'aria-label': S.sql, dir: 'ltr' });
    var sqOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('h2', { text: S.sql }));
    wrap.appendChild(el('p', { class: 'muted', text: S.sqlD }));
    wrap.appendChild(sqIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { show(sqOut, sqlFormat(sqIn.value), S.sqlErr); }, text: S.sqlBtn })]));
    wrap.appendChild(sqOut);

    var tzTime = el('input', { class: 'dt', type: 'text', placeholder: S.tzTime, 'aria-label': S.tzTime, dir: 'ltr' });
    var tzFrom = el('input', { class: 'dt', type: 'text', placeholder: S.tzFrom, 'aria-label': S.tzFrom, dir: 'ltr', value: 'Europe/London' });
    var tzTo = el('textarea', { class: 'dt', placeholder: S.tzTo, 'aria-label': S.tzTo, dir: 'ltr', style: 'min-height:70px' });
    tzTo.value = 'America/New_York\nAsia/Dubai\nAfrica/Cairo';
    var tzOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('h2', { text: S.tz }));
    wrap.appendChild(el('p', { class: 'muted', text: S.tzD }));
    wrap.appendChild(tzTime); wrap.appendChild(tzFrom); wrap.appendChild(tzTo);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () {
      var zs = tzTo.value.split('\n').map(function (z) { return z.trim(); }).filter(Boolean);
      show(tzOut, tzConvert(tzTime.value, tzFrom.value.trim(), zs), S.tzErr);
    }, text: S.tzBtn })]));
    wrap.appendChild(tzOut);

    var tsIn = el('textarea', { class: 'dt', placeholder: S.tsPh, 'aria-label': S.ts, dir: 'ltr' });
    var tsRoot = el('input', { class: 'dt', type: 'text', placeholder: S.tsRoot, 'aria-label': S.tsRoot, dir: 'ltr', value: 'Root', style: 'max-width:14em' });
    var tsOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('h2', { text: S.ts }));
    wrap.appendChild(el('p', { class: 'muted', text: S.tsD }));
    wrap.appendChild(tsIn);
    var tsTarget = el('select', { class: 'dt', 'aria-label': S.tsTarget }, [
      el('option', { value: 'ts', text: 'TypeScript' }),
      el('option', { value: 'go', text: 'Go' }),
      el('option', { value: 'py', text: 'Python dataclass' }),
      el('option', { value: 'pydantic', text: 'Pydantic' }),
      el('option', { value: 'zod', text: 'Zod' }),
      el('option', { value: 'csharp', text: 'C#' })
    ]);
    wrap.appendChild(el('div', { class: 'dtrow' }, [tsTarget, tsRoot, el('button', { onclick: function () {
      var j; try { j = JSON.parse(tsIn.value); } catch (e) { show(tsOut, { ok: false, err: e.message }, S.tsErr); return; }
      show(tsOut, jsonToCode(j, tsTarget.value, tsRoot.value.trim() || 'Root'), S.tsErr);
    }, text: S.tsBtn })]));
    wrap.appendChild(tsOut);

    var qrIn = el('textarea', { class: 'dt', placeholder: S.qrPh, 'aria-label': S.qr, dir: 'ltr', style: 'min-height:70px' });
    var qrLevel = el('select', { class: 'dt', 'aria-label': 'ECC', style: 'max-width:6em' }, ['L', 'M', 'Q', 'H'].map(function (l) { return el('option', { value: l, text: l }); }));
    qrLevel.value = 'M';
    var qrBox = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var qrDl = el('button', { type: 'button', text: S.qrDl, style: 'display:none' });
    qrIn.id = 'lp-qr-input';
    var qrPng = window.LocalProjects.qrSingleButton(langCode); qrPng.hidden = true;
    var qrSvgText = '';
    function qrInvalidate() { qrDl.style.display = 'none'; qrPng.hidden = true; qrPng.qrCode = null; }
    qrIn.addEventListener('input', qrInvalidate); qrLevel.addEventListener('change', qrInvalidate);
    wrap.appendChild(el('h2', { text: S.qr }));
    wrap.appendChild(el('p', { class: 'muted', text: S.qrD }));
    wrap.appendChild(qrIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [qrLevel, el('button', { onclick: function () {
      var q = qrEncode(qrIn.value, qrLevel.value);
      qrBox.classList.toggle('err', !q.ok);
      if (!q.ok) { qrBox.textContent = S.qrErr + q.err; qrInvalidate(); return; }
      qrSvgText = qrSvg(q, 4);
      qrBox.innerHTML = qrSvgText;
      var sv = qrBox.firstChild; sv.setAttribute('width', '240'); sv.setAttribute('height', '240'); sv.setAttribute('role', 'img'); sv.setAttribute('aria-label', 'QR');
      qrBox.appendChild(el('div', { class: 'muted', text: S.qrInfo.replace('{v}', q.version).replace(/\{n\}/g, q.size).replace('{m}', q.mask) }));
      qrDl.style.display = ''; qrPng.qrCode = q; qrPng.hidden = false;
    }, text: S.qrBtn }), qrDl, qrPng]));
    qrDl.addEventListener('click', function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([qrSvgText], { type: 'image/svg+xml' })); a.download = 'qr.svg'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    });
    wrap.appendChild(qrBox);
    window.LocalProjects.qrBatchUI(langCode, qrLevel, qrEncode, qrSvg).forEach(function(n) { wrap.appendChild(n); });

    var mkSchema = el('textarea', { class: 'dt', 'aria-label': S.mk, dir: 'ltr' });
    mkSchema.value = 'id:id\nname:name\nemail:email\nage:int(18,65)\ncity:city\njoined:date(2020-01-01,2025-12-31)\nactive:bool';
    var mkRows = el('input', { class: 'dt', type: 'number', value: '10', min: '1', max: '100000', 'aria-label': S.mkRows, title: S.mkRows, style: 'max-width:7em' });
    var mkSeed = el('input', { class: 'dt', type: 'number', value: '1', 'aria-label': S.mkSeed, title: S.mkSeed, style: 'max-width:7em' });
    var mkFmt = el('select', { class: 'dt', 'aria-label': 'format', style: 'max-width:7em' }, ['json', 'csv', 'sql'].map(function (l) { return el('option', { value: l, text: l.toUpperCase() }); }));
    var mkTable = el('input', { class: 'dt', type: 'text', value: 'users', 'aria-label': S.mkTable, title: S.mkTable, dir: 'ltr', style: 'max-width:9em' });
    var mkOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr', style: 'max-height:20em;overflow:auto' });
    var mkDl = el('button', { type: 'button', text: S.mkDl, style: 'display:none' });
    var mkText = '';
    wrap.appendChild(el('h2', { text: S.mk }));
    wrap.appendChild(el('p', { class: 'muted', text: S.mkD }));
    wrap.appendChild(mkSchema);
    wrap.appendChild(el('div', { class: 'dtrow' }, [mkRows, mkSeed, mkFmt, mkTable, el('button', { onclick: function () {
      var g = mockGenerate(mkSchema.value, mkRows.value, mkFmt.value, mkSeed.value, mkTable.value.trim());
      mkOut.classList.toggle('err', !g.ok);
      if (!g.ok) { mkOut.textContent = S.mkErr + g.err; mkDl.style.display = 'none'; return; }
      mkText = g.out; mkOut.textContent = g.out.length > 60000 ? g.out.slice(0, 60000) + '\n...' : g.out; mkDl.style.display = '';
    }, text: S.mkBtn }), mkDl]));
    mkDl.addEventListener('click', function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([mkText], { type: 'text/plain' })); a.download = 'mock.' + mkFmt.value; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    });
    wrap.appendChild(mkOut);

    var wb = window.DevBrowserWorkbench;
    var wbSql = wb.addSql(wrap, el, S);

    var dbIn = el('textarea', { class: 'dt', 'aria-label': S.db, dir: 'ltr', style: 'min-height:200px' });
    dbIn.value = "Enum order_status {\n  pending\n  paid\n  shipped\n}\n\nTable users {\n  id int [pk, increment]\n  email varchar(255) [unique, not null]\n  created_at timestamp [default: `now()`]\n}\n\nTable orders {\n  id int [pk, increment]\n  user_id int [not null, ref: > users.id]\n  status order_status [default: 'pending']\n  total decimal(10,2)\n}\n\nTable order_items {\n  order_id int [ref: > orders.id]\n  sku varchar(40)\n  qty int\n}";
    var dbView = el('div', { dir: 'ltr', style: 'overflow:auto;max-height:40em;border:1px solid #8884;border-radius:6px;display:none;background:#fff' });
    var dbSqlOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var dbDl = el('button', { type: 'button', text: S.dbDl, style: 'display:none' });
    var dbSvgText = '';
    function dbRun(kind) {
      var r = dbmlParse(dbIn.value);
      if (!r.ok) { dbSqlOut.classList.add('err'); dbSqlOut.textContent = S.dbErr + r.err; dbView.style.display = 'none'; dbDl.style.display = 'none'; return; }
      dbSqlOut.classList.remove('err');
      if (kind === 'svg') { dbSvgText = dbmlSvg(r.model); dbView.innerHTML = dbSvgText; dbView.style.display = ''; dbDl.style.display = ''; dbSqlOut.textContent = ''; }
      else dbSqlOut.textContent = dbmlSql(r.model);
    }
    dbDl.addEventListener('click', function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([dbSvgText], { type: 'image/svg+xml' })); a.download = 'schema.svg'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    });
    wrap.appendChild(el('h2', { text: S.db }));
    wrap.appendChild(el('p', { class: 'muted', text: S.dbD }));
    var ldIn = el('textarea', { class: 'dt', 'aria-label': S.dlD, dir: 'ltr', style: 'min-height:120px' });
    ldIn.value = "CREATE TABLE authors (\n  id serial PRIMARY KEY,\n  name varchar(100) NOT NULL\n);\nCREATE TABLE books (\n  id serial PRIMARY KEY,\n  author_id int NOT NULL REFERENCES authors(id),\n  title text NOT NULL,\n  published date\n);";
    var ldMsg = el('div', { class: 'muted', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('p', { class: 'muted', text: S.dlD }));
    wrap.appendChild(ldIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.dlBtn, onclick: function () {
      var r = ddlToDbml(ldIn.value);
      if (!r.ok) { ldMsg.classList.add('err'); ldMsg.textContent = S.dlErr + r.err; return; }
      ldMsg.classList.remove('err');
      dbIn.value = r.dbml; dbRun('svg');
      ldMsg.textContent = r.tables + S.dlOk + r.refs + S.dlRefs + (r.warnings.length ? '\n' + r.warnings.join('\n') : '');
      ldMsg.style.whiteSpace = 'pre-wrap';
    } })]));
    wrap.appendChild(ldMsg);
    wrap.appendChild(dbIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.dbBtn, onclick: function () { dbRun('svg'); } }), el('button', { type: 'button', text: S.dbSqlBtn, onclick: function () { dbRun('sql'); } }), dbDl]));
    wrap.appendChild(dbView);
    wrap.appendChild(dbSqlOut);

    var jgIn = el('textarea', { class: 'dt', 'aria-label': S.jg, dir: 'ltr', style: 'min-height:140px' });
    jgIn.value = '{"user":{"id":7,"name":"Sam","tags":["a","b"],"address":{"city":"Leeds","geo":{"lat":53.8,"lng":-1.5}}},"orders":[{"id":1,"total":9.5,"paid":true},{"id":2,"total":20,"paid":false,"note":null}]}';
    var jgSearch = el('input', { class: 'dt', type: 'search', placeholder: S.jgSearch, 'aria-label': S.jgSearch, dir: 'ltr', style: 'max-width:14em' });
    var jgView = el('div', { dir: 'ltr', style: 'overflow:auto;max-height:42em;border:1px solid #8884;border-radius:6px;display:none;background:#fff' });
    var jgStatus = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var jgDl = el('button', { type: 'button', text: S.jgDl, style: 'display:none' });
    var jgG = null, jgCol = {}, jgText = '';
    function jgDraw() {
      if (!jgG) return;
      jgText = jsonGraphSvg(jgG, jgCol, jgSearch.value.trim()); jgView.innerHTML = jgText; jgView.style.display = ''; jgDl.style.display = '';
    }
    function jgParse() {
      var v; try { v = JSON.parse(jgIn.value); } catch (e) { jgStatus.classList.add('err'); jgStatus.textContent = S.jgErr + e.message; jgView.style.display = 'none'; jgDl.style.display = 'none'; jgG = null; return false; }
      jgStatus.classList.remove('err'); jgStatus.textContent = '';
      jgG = jsonGraphBuild(v); jgCol = {};
      if (jgG.count > 300) jgG.nodes.forEach(function (n) { if (n.depth >= 3 && n.kids.length) jgCol[n.id] = true; });
      return true;
    }
    jgView.addEventListener('click', function (ev) {
      var t = ev.target, tg = t.closest ? t.closest('[data-toggle]') : null;
      if (tg) { var id = tg.getAttribute('data-toggle'); if (jgG.nodes[id].kids.length) { if (jgCol[id]) delete jgCol[id]; else jgCol[id] = true; jgDraw(); } return; }
      var row = t.closest ? t.closest('[data-path]') : null;
      if (row) { jgStatus.classList.remove('err'); jgStatus.textContent = S.jgPathLbl + row.getAttribute('data-path'); }
    });
    jgSearch.addEventListener('input', jgDraw);
    jgDl.addEventListener('click', function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([jgText], { type: 'image/svg+xml' })); a.download = 'json-graph.svg'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    });
    wrap.appendChild(el('h2', { text: S.jg }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jgD }));
    wrap.appendChild(jgIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.jgBtn, onclick: function () { if (jgParse()) jgDraw(); } }),
      el('button', { type: 'button', text: S.jgFold, onclick: function () { if (!jgG) return; jgCol = {}; jgCol[0] = true; jgDraw(); } }),
      el('button', { type: 'button', text: S.jgUnfold, onclick: function () { jgCol = {}; jgDraw(); } }), jgSearch, jgDl
    ]));
    wrap.appendChild(jgView);
    wrap.appendChild(jgStatus);

    var mmIn = el('textarea', { class: 'dt', 'aria-label': S.mm, dir: 'ltr', style: 'min-height:180px' });
    mmIn.id = 'lp-mer-input'; mmIn.value = MERMAID_SAMPLES.flowchart;
    var mmSel = el('select', { class: 'dt', 'aria-label': S.mmSample, style: 'max-width:11em' }, Object.keys(MERMAID_SAMPLES).map(function (k) { return el('option', { value: k, text: k }); }));
    mmSel.addEventListener('change', function () { mmIn.value = MERMAID_SAMPLES[mmSel.value]; mmRun(); });
    var mmView = el('div', { id: 'lp-mer-preview', dir: 'ltr', style: 'overflow:auto;max-height:42em;border:1px solid #8884;border-radius:6px;display:none;background:#fff;padding:8px' });
    var mmStatus = el('div', { id: 'lp-mer-render-status', class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var mmDl = el('button', { id: 'lp-mer-single-save', type: 'button', text: S.mmDl, style: 'display:none' });
    var mmSvg = '', mmN = 0, mmTimer = null;
    function mmRun() {
      clearTimeout(mmTimer);
      var ver = ++mmN, src = mmIn.value;
      mmStatus.classList.remove('err'); mmStatus.textContent = S.mmLoad; mmDl.style.display = 'none'; mmView.style.display = 'none';
      window.LocalProjects.diagramRender(src).then(function (svg) {
        if (ver !== mmN || src !== mmIn.value) return;
        mmSvg = svg;
        var img = el('img', { alt: S.mm, class: 'lp-svg-preview' });
        var url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        img.onload = img.onerror = function () { URL.revokeObjectURL(url); };
        img.src = url; mmView.replaceChildren(img); mmView.style.display = ''; mmDl.style.display = ''; mmStatus.textContent = '';
      }).catch(function (e) {
        if (ver !== mmN || src !== mmIn.value) return;
        mmStatus.classList.add('err'); mmStatus.textContent = S.mmErr + (e && e.message ? e.message : e);
      });
    }
    mmIn.addEventListener('input', function () { ++mmN; mmDl.style.display = 'none'; clearTimeout(mmTimer); mmTimer = setTimeout(mmRun, 600); });
    mmDl.addEventListener('click', function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([mmSvg], { type: 'image/svg+xml' })); a.download = 'diagram.svg'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    });
    wrap.appendChild(el('h2', { text: S.mm }));
    wrap.appendChild(el('p', { class: 'muted', text: S.mmD }));
    wrap.appendChild(mmIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [mmSel, el('button', { id: 'lp-mer-run', type: 'button', text: S.mmBtn, onclick: mmRun }), mmDl]));
    wrap.appendChild(mmView);
    wrap.appendChild(mmStatus);
    window.LocalProjects.diagramUI(langCode, mmIn, mmRun).forEach(function(n) { wrap.appendChild(n); });

    var oaIn = el('textarea', { class: 'dt', 'aria-label': S.oa, dir: 'ltr', style: 'min-height:220px' });
    oaIn.value = "openapi: 3.0.3\ninfo:\n  title: Pets API\n  version: \"1.0\"\npaths:\n  /pets/{id}:\n    get:\n      tags: [pets]\n      operationId: getPet\n      summary: Get one pet\n      parameters:\n        - name: id\n          in: path\n          required: true\n          schema: {type: string}\n      responses:\n        \"200\":\n          description: The pet\n          content:\n            application/json:\n              schema:\n                $ref: '#/components/schemas/Pet'\n        \"404\":\n          description: Not found\ncomponents:\n  schemas:\n    Pet:\n      type: object\n      properties:\n        id: {type: string}\n        name: {type: string}";
    var oaSum = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var oaList = el('div', { dir: 'ltr', style: 'max-height:30em;overflow:auto' });
    wrap.appendChild(el('h2', { text: S.oa }));
    wrap.appendChild(el('p', { class: 'muted', text: S.oaD }));
    wrap.appendChild(oaIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.oaBtn, onclick: function () {
      var r = openapiValidate(oaIn.value); oaList.innerHTML = '';
      oaSum.classList.toggle('err', !r.ok || !r.valid);
      if (!r.ok) { oaSum.textContent = S.oaErr + r.err; return; }
      oaSum.textContent = r.kind + (r.title ? ' - ' + r.title : '') + '\n' + (r.valid ? S.oaValid : S.oaInvalid) + r.errors + S.oaCount + r.warnings + S.oaWarn + (r.issues.length ? '' : '\n' + S.oaNoIssues);
      if (r.issues.length) {
        var ul = el('ul', { class: 'oal' });
        r.issues.forEach(function (i) { ul.appendChild(el('li', { class: 'oa' + i.level }, [el('b', { text: i.level + ' ' }), el('code', { text: i.path }), document.createTextNode(' ' + i.msg)])); });
        oaList.appendChild(ul);
      }
      if (r.endpoints.length) {
        oaList.appendChild(el('h3', { text: S.oaEps + ' (' + r.endpoints.length + ')' }));
        var groups = {}; r.endpoints.forEach(function (e) { e.tags.forEach(function (tg) { (groups[tg] = groups[tg] || []).push(e); }); });
        Object.keys(groups).forEach(function (tg) {
          oaList.appendChild(el('div', { class: 'muted', text: tg }));
          groups[tg].forEach(function (e) {
            var det = el('details', { class: 'oae' }, [el('summary', {}, [el('span', { class: 'oam oam-' + e.method.toLowerCase(), text: e.method }), el('code', { text: ' ' + e.path }), document.createTextNode(e.summary ? '  ' + e.summary : '' ), document.createTextNode(e.deprecated ? '  (deprecated)' : '')])]);
            if (e.operationId) det.appendChild(el('div', { class: 'muted', text: 'operationId: ' + e.operationId }));
            e.params.forEach(function (p) { det.appendChild(el('div', {}, [el('code', { text: p.in + ' ' + p.name + (p.required ? '*' : '') }), document.createTextNode(p.type ? ' : ' + p.type : '')])); });
            e.responses.forEach(function (rs) { det.appendChild(el('div', {}, [el('b', { text: rs.code + ' ' }), document.createTextNode(rs.description)])); });
            oaList.appendChild(det);
          });
        });
      }
    } })]));
    wrap.appendChild(oaSum);
    wrap.appendChild(oaList);

    var csIn = el('textarea', { class: 'dt', 'aria-label': S.csIn, dir: 'ltr', style: 'min-height:70px' });
    csIn.value = 'postgresql://app_user:s3cret%21@db.example.com:5432/shop?sslmode=require';
    var csEngine = el('select', { 'aria-label': S.csEngine }, [el('option', { value: 'postgres', text: 'PostgreSQL' }), el('option', { value: 'mysql', text: 'MySQL / MariaDB' })]);
    function csField(label, type) { var i = el('input', { class: 'dt', type: type || 'text', 'aria-label': label, placeholder: label, dir: 'ltr', autocomplete: 'off' }); return i; }
    var csHost = csField(S.csHost), csPort = csField(S.csPort), csUser = csField(S.csUser), csPass = csField(S.csPass), csDb = csField(S.csDb);
    var csParams = el('textarea', { class: 'dt', 'aria-label': S.csParams, placeholder: S.csParams, dir: 'ltr', style: 'min-height:50px' });
    var csMask = el('input', { type: 'checkbox', id: 'csmask' });
    var csFmt = el('div', { class: 'muted', dir: 'ltr' });
    var csErr = el('div', { class: 'err muted', style: 'display:none', dir: 'ltr' });
    var csOuts = {}, csWrap = el('div', {});
    ['url', 'jdbc', 'libpq', 'ado', 'cli', 'env'].forEach(function (k) {
      var lab = { url: 'URL', jdbc: 'JDBC', libpq: 'libpq', ado: 'ADO.NET', cli: 'CLI', env: '.env' }[k];
      var o = el('div', { class: 'dtout', dir: 'ltr' });
      csOuts[k] = { o: o, lab: el('div', { class: 'muted', text: lab }) };
    });
    function csState() {
      var hs = csHost.value.split(',').map(function (x) { return x.trim(); }), ps = csPort.value.split(',').map(function (x) { return x.trim(); });
      var hosts = hs.filter(function (x) { return x; }).map(function (h, i) { return { host: h, port: ps.length === 1 ? ps[0] : (ps[i] || '') }; });
      var params = {};
      csParams.value.split('\n').forEach(function (ln) { ln = ln.trim(); if (!ln) return; var e = ln.indexOf('='); params[(e >= 0 ? ln.slice(0, e) : ln).trim()] = e >= 0 ? ln.slice(e + 1).trim() : ''; });
      return { engine: csEngine.value, user: csUser.value, password: csPass.value, hosts: hosts, db: csDb.value, params: params };
    }
    function csRender() {
      var c = csState(), out = connBuild(c, csMask.checked), bad = null;
      c.hosts.forEach(function (h) { if (h.port !== '' && (!/^\d+$/.test(h.port) || +h.port < 1 || +h.port > 65535)) bad = h.port; });
      csErr.style.display = bad ? '' : 'none'; if (bad) csErr.textContent = 'Port "' + bad + '"?';
      ['url', 'jdbc', 'libpq', 'ado', 'cli', 'env'].forEach(function (k) {
        var x = csOuts[k], show = out[k] !== undefined && c.hosts.length > 0;
        x.o.style.display = show ? '' : 'none'; x.lab.style.display = show ? '' : 'none';
        x.o.textContent = show ? out[k] : '';
        if (x.o.nextSibling && x.o.nextSibling.className === 'dtcopy') x.o.nextSibling.style.display = show ? '' : 'none';
      });
    }
    function csParse() {
      var r = connParse(csIn.value);
      csErr.style.display = r.ok ? 'none' : ''; if (!r.ok) { csErr.textContent = S.csErr + r.err; csFmt.textContent = ''; return; }
      var c = r.conn; csEngine.value = c.engine; csHost.value = c.hosts.map(function (h) { return h.host; }).join(',');
      csPort.value = c.hosts.some(function (h) { return h.port; }) ? c.hosts.map(function (h) { return h.port; }).join(',') : '';
      csUser.value = c.user; csPass.value = c.password; csDb.value = c.db;
      csParams.value = Object.keys(c.params).map(function (k) { return k + '=' + c.params[k]; }).join('\n');
      csFmt.textContent = S.csFmt + c.format + (c.guessed ? ' (engine guessed from keys; check the Database field)' : '');
      csRender();
    }
    [csEngine, csHost, csPort, csUser, csPass, csDb, csParams, csMask].forEach(function (x) { x.addEventListener('input', csRender); x.addEventListener('change', csRender); });
    wrap.appendChild(el('h2', { text: S.cs }));
    wrap.appendChild(el('p', { class: 'muted', text: S.csD }));
    wrap.appendChild(csIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.csParse, onclick: csParse })]));
    wrap.appendChild(csFmt);
    wrap.appendChild(el('div', { class: 'dtrow' }, [csEngine, csHost, csPort]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [csUser, csPass, csDb]));
    wrap.appendChild(csParams);
    wrap.appendChild(el('label', { class: 'muted' }, [csMask, document.createTextNode(' ' + S.csMask)]));
    wrap.appendChild(csErr);
    ['url', 'jdbc', 'libpq', 'ado', 'cli', 'env'].forEach(function (k) { wrap.appendChild(csOuts[k].lab); wrap.appendChild(csOuts[k].o); });
    csParse();

    var fcmA = null, fcmB = null, fcmRes = null;
    var fcmNameA = el('span', { class: 'muted', dir: 'ltr' }), fcmNameB = el('span', { class: 'muted', dir: 'ltr' });
    var fcmIgn = el('input', { type: 'checkbox', checked: 'checked', id: 'fcmign' });
    var fcmFilter = el('select', { 'aria-label': S.fcmFilter }, [['all', S.fcmAll], ['diff', S.fcmDiff], ['onlyA', S.fcmOnlyA], ['onlyB', S.fcmOnlyB], ['same', S.fcmSame]].map(function (x) { return el('option', { value: x[0], text: x[1] }); }));
    fcmFilter.value = 'diff';
    var fcmStat = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr', style: 'display:none' });
    var fcmTable = el('div', { dir: 'ltr', style: 'max-height:24em;overflow:auto' });
    var fcmDetail = el('div', { class: 'dtout', dir: 'ltr', style: 'display:none;white-space:pre;overflow:auto;max-height:26em;font-family:monospace' });
    var fcmIgnoreList = ['.git', 'node_modules', '.DS_Store'];
    function fcmWalk(dir, prefix, out) {
      var it = dir.entries(), chain = Promise.resolve();
      function pump() {
        return it.next().then(function (r) {
          if (r.done) return;
          var name = r.value[0], h = r.value[1];
          if (fcmIgn.checked && fcmIgnoreList.indexOf(name) >= 0) return pump();
          if (out.length > 20000) throw new Error(S.fcmTooMany);
          if (h.kind === 'file') return h.getFile().then(function (f) { out.push(fcmEntry(prefix + name, f)); return pump(); });
          return fcmWalk(h, prefix + name + '/', out).then(pump);
        });
      }
      return pump();
    }
    function fcmEntry(path, f) { return { path: path, size: f.size, mtime: f.lastModified, file: f, read: function (s, e) { return f.slice(s, e).arrayBuffer().then(function (b) { return new Uint8Array(b); }); } }; }
    function fcmPick(which) {
      var setIt = function (name, files) { if (which === 'A') { fcmA = files; fcmNameA.textContent = ' ' + name + ' (' + files.length + ')'; } else { fcmB = files; fcmNameB.textContent = ' ' + name + ' (' + files.length + ')'; } fcmStat.style.display = 'none'; };
      if (window.showDirectoryPicker) {
        window.showDirectoryPicker().then(function (dir) { var out = []; return fcmWalk(dir, '', out).then(function () { setIt(dir.name, out); }); }).catch(function (e) { if (e && e.name !== 'AbortError') { fcmStat.style.display = ''; fcmStat.classList.add('err'); fcmStat.textContent = S.fcmErr + e.message; } });
      } else {
        var inp = document.createElement('input'); inp.type = 'file'; inp.setAttribute('webkitdirectory', ''); inp.setAttribute('directory', '');
        inp.addEventListener('change', function () {
          var out = [], root = '';
          Array.prototype.slice.call(inp.files).forEach(function (f) {
            var rel = f.webkitRelativePath || f.name, i = rel.indexOf('/'); root = i > 0 ? rel.slice(0, i) : root; var p = i > 0 ? rel.slice(i + 1) : rel;
            if (fcmIgn.checked && fcmIgnored(p, fcmIgnoreList)) return;
            out.push(fcmEntry(p, f));
          });
          setIt(root || '?', out);
        });
        inp.click();
      }
    }
    function fcmShowRows() {
      fcmTable.innerHTML = ''; if (!fcmRes) return;
      var want = fcmFilter.value, rows = fcmRes.rows.filter(function (r) { return want === 'all' || r.status === want; });
      var tb = el('table', { class: 'fcmt' }), shown = rows.slice(0, 2000);
      tb.appendChild(el('tr', {}, [S.fcmPath, S.fcmStatus, 'A', 'B'].map(function (h) { return el('th', { text: h }); })));
      var lab = { same: S.fcmSame, diff: S.fcmDiff, onlyA: S.fcmOnlyA, onlyB: S.fcmOnlyB };
      shown.forEach(function (r) {
        var tr = el('tr', { class: 'fcm-' + r.status, tabindex: '0' }, [el('td', { text: r.path }), el('td', { text: lab[r.status] }), el('td', { text: r.sizeA === null ? '-' : r.sizeA + ' B' }), el('td', { text: r.sizeB === null ? '-' : r.sizeB + ' B' })]);
        var go = function () { fcmOpen(r); };
        tr.addEventListener('click', go); tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
        tb.appendChild(tr);
      });
      fcmTable.appendChild(tb);
      if (rows.length > shown.length) fcmTable.appendChild(el('p', { class: 'muted', text: S.fcmCap + shown.length + ' / ' + rows.length }));
    }
    function fcmOpen(r) {
      fcmDetail.style.display = ''; fcmDetail.classList.remove('err');
      if (r.status !== 'diff') { fcmDetail.textContent = r.path + '\n' + (r.sizeA === null ? '' : 'A: ' + r.sizeA + ' B  ' + new Date(r.mtimeA).toISOString() + '\n') + (r.sizeB === null ? '' : 'B: ' + r.sizeB + ' B  ' + new Date(r.mtimeB).toISOString()); return; }
      var fa = fcmA.filter(function (f) { return f.path === r.path; })[0], fb = fcmB.filter(function (f) { return f.path === r.path; })[0];
      if (!fa || !fb) return;
      fcmDetail.textContent = '...';
      var small = fa.size <= 2097152 && fb.size <= 2097152;
      (small ? Promise.all([fa.read(0, fa.size), fb.read(0, fb.size)]) : Promise.resolve(null)).then(function (bytes) {
        if (bytes && fcIsText(bytes[0]) && fcIsText(bytes[1])) {
          var d = diffRows(new TextDecoder().decode(bytes[0]), new TextDecoder().decode(bytes[1]), {});
          if (!d.ok) { fcmDetail.classList.add('err'); fcmDetail.textContent = d.err; return; }
          var keep = {}, rows = d.rows;
          rows.forEach(function (x, i) { if (x.t !== 'same') for (var k = Math.max(0, i - 2); k <= Math.min(rows.length - 1, i + 2); k++) keep[k] = 1; });
          var out = [r.path + '  (+' + d.adds + ' -' + d.dels + ')'], last = -2;
          rows.forEach(function (x, i) {
            if (!keep[i]) return; if (i !== last + 1) out.push('@@');
            last = i;
            if (x.t === 'same') out.push('  ' + x.l.text); else { if (x.l) out.push('- ' + x.l.text); if (x.r) out.push('+ ' + x.r.text); }
          });
          fcmDetail.textContent = out.join('\n'); return;
        }
        return fcFirstDiff(fa, fb).then(function (at) {
          var from = Math.max(0, at - (at % 16) - 32), len = 96;
          return Promise.all([fa.read(from, Math.min(fa.size, from + len)), fb.read(from, Math.min(fb.size, from + len))]).then(function (b) {
            fcmDetail.textContent = r.path + '\n' + S.fcmFirst + at + ' (0x' + at.toString(16) + ')\nA:\n' + fcHexDump(b[0], from) + '\nB:\n' + fcHexDump(b[1], from);
          });
        });
      }).catch(function (e) { fcmDetail.classList.add('err'); fcmDetail.textContent = S.fcmErr + e.message; });
    }
    function fcmRun() {
      if (!fcmA || !fcmB) { fcmStat.style.display = ''; fcmStat.classList.add('err'); fcmStat.textContent = S.fcmNeed; return; }
      fcmStat.style.display = ''; fcmStat.classList.remove('err'); fcmDetail.style.display = 'none';
      fcCompare(fcmA, fcmB, { ignore: fcmIgn.checked ? fcmIgnoreList : [], onProgress: function (i, n) { if (i % 20 === 0 || i === n) fcmStat.textContent = S.fcmBusy + i + ' / ' + n; } }).then(function (res) {
        fcmRes = res; var c = res.counts;
        fcmStat.textContent = res.total + S.fcmFiles + c.diff + ' ' + S.fcmDiff + ', ' + c.onlyA + ' ' + S.fcmOnlyA + ', ' + c.onlyB + ' ' + S.fcmOnlyB + ', ' + c.same + ' ' + S.fcmSame;
        fcmShowRows();
      }).catch(function (e) { fcmStat.classList.add('err'); fcmStat.textContent = S.fcmErr + e.message; });
    }
    fcmFilter.addEventListener('change', fcmShowRows);
    wrap.appendChild(el('h2', { text: S.fcm }));
    wrap.appendChild(el('p', { class: 'muted', text: S.fcmD }));
    wrap.appendChild(el('p', { class: 'muted', text: S.fcmNote }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.fcmPickA, onclick: function () { fcmPick('A'); } }), fcmNameA]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.fcmPickB, onclick: function () { fcmPick('B'); } }), fcmNameB]));
    wrap.appendChild(el('label', { class: 'muted' }, [fcmIgn, document.createTextNode(' ' + S.fcmIgn)]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.fcmGo, onclick: fcmRun }), fcmFilter]));
    wrap.appendChild(fcmStat);
    wrap.appendChild(fcmTable);
    wrap.appendChild(fcmDetail);

    var dsmHex = el('textarea', { rows: '4', dir: 'ltr', spellcheck: 'false', placeholder: '55 48 89 e5 b8 01 00 00 00 5d c3', 'aria-label': S.dsmHex });
    var dsmFile = el('input', { type: 'file', 'aria-label': S.dsmFile });
    var dsmArch = el('select', { 'aria-label': S.dsmArch }); DSM_ARCHS.forEach(function (a) { dsmArch.appendChild(el('option', { value: String(a[1]), text: a[0] })); });
    var dsmSyn = el('select', { 'aria-label': S.dsmSyn }, [el('option', { value: '0', text: 'Intel' }), el('option', { value: '1', text: 'AT&T' })]);
    var dsmBase = el('input', { type: 'text', dir: 'ltr', value: '0x1000', size: '14', 'aria-label': S.dsmBase });
    var dsmFrom = el('select', { 'aria-label': S.dsmFrom });
    var dsmInfo = el('pre', { class: 'dtout', dir: 'ltr', style: 'display:none' }), dsmOut = el('pre', { class: 'dtout', dir: 'ltr', style: 'display:none' });
    var dsmErr = el('p', { class: 'err', style: 'display:none' }), dsmBin = null, dsmHdr = null;
    function dsmFail(m) { dsmErr.style.display = ''; dsmErr.textContent = m; }
    function hex(n) { return '0x' + n.toString(16); }
    function dsmFill() {
      dsmFrom.innerHTML = ''; dsmFrom.appendChild(el('option', { value: 'raw', text: S.dsmRaw }));
      dsmInfo.style.display = 'none';
      if (!dsmHdr || !dsmHdr.ok) { if (dsmBin && dsmHdr) { dsmInfo.style.display = ''; dsmInfo.textContent = dsmHdr.err; } return; }
      var h = dsmHdr;
      if (h.entryOff >= 0) dsmFrom.appendChild(el('option', { value: 'entry', text: S.dsmEntry + ' ' + hex(h.entry) }));
      h.sections.forEach(function (s, i) { if (s.exec && s.size && !s.nobits) dsmFrom.appendChild(el('option', { value: 's' + i, text: (s.name || '?') + ' ' + hex(s.addr) + ' (' + s.size + ' B)' })); });
      dsmFrom.value = h.entryOff >= 0 ? 'entry' : 'raw';
      if (h.arch >= 0) dsmArch.value = String(h.arch);
      dsmInfo.style.display = '';
      dsmInfo.textContent = h.format + (h.bits ? ' ' + h.bits + '-bit' : '') + ', ' + h.endian + '-endian, ' + h.machine + ', ' + h.type + '\nentry ' + hex(h.entry) + (h.entryOff >= 0 ? ' (file offset ' + hex(h.entryOff) + ')' : '') + (h.format.indexOf('PE') === 0 ? '\nimage base ' + hex(h.base) : '') + '\n\n' +
        h.sections.map(function (s) { return (s.name || '?').padEnd(14) + ' addr ' + hex(s.addr).padEnd(14) + ' off ' + hex(s.off).padEnd(10) + ' size ' + s.size + (s.exec ? '  [exec]' : ''); }).join('\n') + (h.arch < 0 ? '\n\n' + S.dsmNoArch : '');
    }
    dsmFile.addEventListener('change', function () {
      var f = dsmFile.files[0]; if (!f) return;
      f.arrayBuffer().then(function (ab) {
        dsmBin = new Uint8Array(ab); dsmHdr = binParse(dsmBin); dsmErr.style.display = 'none';
        if (!dsmHdr.ok) { dsmHex.value = ''; }
        else if (dsmHdr.format === 'ELF' || dsmHdr.format.indexOf('PE') === 0) dsmHex.value = '';
        dsmFill();
      });
    });
    function dsmGo() {
      dsmErr.style.display = 'none'; dsmOut.style.display = 'none';
      var bytes, addr = parseInt(String(dsmBase.value).trim(), 16), from = dsmFrom.value;
      if (dsmHex.value.trim()) { var hb = hexToBytes(dsmHex.value); if (!hb.ok) return dsmFail(S.dsmBadHex + hb.err); bytes = hb.bytes; from = 'raw'; }
      else if (dsmBin) {
        if (from === 'raw') bytes = dsmBin;
        else if (from === 'entry') { bytes = dsmBin.subarray(dsmHdr.entryOff, Math.min(dsmBin.length, dsmHdr.entryOff + 4096)); addr = dsmHdr.entry; }
        else { var sc = dsmHdr.sections[+from.slice(1)]; bytes = dsmBin.subarray(sc.off, Math.min(dsmBin.length, sc.off + sc.size)); addr = sc.addr; }
      } else return dsmFail(S.dsmNeed);
      if (from === 'raw' && (isNaN(addr) || addr < 0)) addr = isNaN(addr) ? 0 : addr;
      var cap = from === 'raw' && dsmBin && !dsmHex.value.trim() ? 4096 : 0; if (cap) bytes = bytes.subarray(0, cap);
      dsmOut.style.display = ''; dsmOut.textContent = S.dsmLoading;
      loadCapstone().then(function (M) {
        var r = disRun(M, +dsmArch.value, dsmSyn.value === '1', bytes, addr, 5000);
        if (!r.rows.length) { dsmOut.style.display = 'none'; return dsmFail(S.dsmNone); }
        var w = Math.max.apply(null, r.rows.map(function (x) { return x.hex.length; }));
        dsmOut.textContent = r.rows.map(function (x) { return x.addr.padStart(8, '0') + '  ' + x.hex.padEnd(Math.min(w, 24)) + '  ' + x.mn.padEnd(8) + ' ' + x.ops; }).join('\n') + '\n\n' + r.rows.length + S.dsmCount;
      }).catch(function (e) { dsmOut.style.display = 'none'; dsmFail(S.dsmErr + e.message); });
    }
    wrap.appendChild(el('h2', { text: S.dsm }));
    wrap.appendChild(el('p', { class: 'muted', text: S.dsmD }));
    wrap.appendChild(dsmHex);
    wrap.appendChild(el('div', { class: 'dtrow' }, [dsmFile]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [dsmArch, dsmSyn, el('label', { class: 'muted', text: S.dsmBase + ' ' }, [dsmBase]), dsmFrom]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.dsmGo, onclick: dsmGo })]));
    wrap.appendChild(dsmErr); wrap.appendChild(dsmInfo); wrap.appendChild(dsmOut);

    var vbD = el('input', { type: 'number', value: '768', min: '2', max: '4096', 'aria-label': S.vbD1 }), vbN = el('input', { type: 'number', value: '1000000', min: '1000', 'aria-label': S.vbN }),
      vbBud = el('input', { type: 'number', value: '50', min: '1', 'aria-label': S.vbBud }), vbTime = el('input', { type: 'number', value: '40', min: '5', max: '300', 'aria-label': S.vbTime });
    var vbStat = el('p', { class: 'muted', style: 'display:none' }), vbRes = el('div', { style: 'display:none' }), vbWorker = null, vbPts = [], vbCut = false;
    var vbGoBtn = el('button', { type: 'button', text: S.vbGo }), vbStopBtn = el('button', { type: 'button', text: S.vbStop, disabled: 'disabled' });
    function vbRender(final) {
      if (!vbPts.length) return;
      var d = +vbD.value, n = +vbN.value, model = vbModel(vbPts), last = vbPts[vbPts.length - 1], adv = vbAdvise({ n: n, d: d, model: model, budgetMs: +vbBud.value }), cx = vbCrossover(vbPts, model);
      var lines = [];
      lines.push(S.vbAt + n.toLocaleString() + S.vbVec + d + ' ' + S.vbDim + ': ' + S.vbFlat + ' ' + vbFmtMs(adv.flatMs) + (n > last.n ? ' (' + S.vbExtra + ')' : '') + ', HNSW ' + vbFmtMs(adv.hnswMs) + (n > last.n ? ' (' + S.vbExtra + ')' : '') + '.');
      lines.push(S.vbMem + vbFmtBytes(adv.mem.vectors) + ' ' + S.vbMemV + ' + ' + vbFmtBytes(adv.mem.graph) + ' ' + S.vbMemG + ' = ' + vbFmtBytes(adv.mem.total) + ' (' + S.vbMemNote + ')');
      lines.push(S.vbCross + (cx ? cx.n.toLocaleString() + ' ' + S.vbVecs + (cx.measured ? ' (' + S.vbMeasured + ')' : ' (' + S.vbExtra + ')') : S.vbNoCross));
      lines.push(S.vbRecall + (last.recall * 100).toFixed(0) + '% ' + S.vbRecallAt + last.n.toLocaleString() + S.vbRecallNote);
      var pick = adv.pick === 'ann' ? S.vbPickAnn.replace('%b', vbBud.value) : S.vbPickFlat.replace('%b', vbBud.value);
      vbRes.style.display = ''; vbRes.innerHTML = '';
      vbRes.appendChild(el('p', { text: pick, style: 'font-weight:600' }));
      lines.forEach(function (l) { vbRes.appendChild(el('p', { class: 'muted', text: l })); });
      var dpQ = el('table', { class: 'dttable', dir: 'ltr' }); dpQ.appendChild(el('tr', {}, ['', S.vbMemV, S.vbMemG, S.vbMem.replace(/[:\s]+$/, '')].map(function (h) { return el('th', { text: h }); })));
      vbQuant(n, d, 16).forEach(function (r) { dpQ.appendChild(el('tr', {}, [r.fmt, vbFmtBytes(r.vectors), vbFmtBytes(r.graph), vbFmtBytes(r.total)].map(function (x) { return el('td', { text: x }); }))); });
      vbRes.appendChild(el('p', { style: 'font-weight:600', text: S.dpQuantH })); vbRes.appendChild(dpQ); vbRes.appendChild(el('p', { class: 'muted', text: S.dpQuantNote }));
      var tb = el('table', { class: 'dttable', dir: 'ltr' }, [el('tr', {}, ['n', 'flat', 'HNSW', S.vbBuild, 'recall@10'].map(function (h) { return el('th', { text: h }); }))]);
      vbPts.forEach(function (p) { tb.appendChild(el('tr', {}, [String(p.n), vbFmtMs(p.flatMs), vbFmtMs(p.hnswMs), (p.buildMs / 1000).toFixed(1) + ' s', (p.recall * 100).toFixed(0) + '%'].map(function (t) { return el('td', { text: t }); }))); });
      vbRes.appendChild(tb);
      var ch = el('div', { dir: 'ltr' }); ch.innerHTML = vbChartSvg(vbPts, model, n); vbRes.appendChild(ch);
      vbRes.appendChild(el('p', { class: 'muted', text: S.vbHonest }));
    }
    function vbStopRun() { if (vbWorker) { vbWorker.terminate(); vbWorker = null; } vbGoBtn.disabled = false; vbStopBtn.disabled = true; }
    vbGoBtn.addEventListener('click', function () {
      var d = +vbD.value, n = +vbN.value, bud = +vbBud.value, tm = +vbTime.value;
      if (!(d >= 2 && d <= 4096) || !(n >= 1000) || !(bud > 0) || !(tm >= 5)) { vbStat.style.display = ''; vbStat.className = 'err'; vbStat.textContent = S.vbBad; return; }
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined') { vbStat.style.display = ''; vbStat.className = 'err'; vbStat.textContent = S.vbNoWorker; return; }
      vbStopRun(); vbPts = []; vbCut = false; vbRes.style.display = 'none'; vbStat.style.display = ''; vbStat.className = 'muted'; vbStat.textContent = S.vbRunning;
      /* keep each test set under about 200 MB of float32 */
      var cap = Math.max(1000, Math.floor(50e6 / d)), maxN = Math.min(n, cap);
      var url = URL.createObjectURL(new Blob([VB_WORKER], { type: 'text/javascript' }));
      vbWorker = new Worker(url); vbGoBtn.disabled = true; vbStopBtn.disabled = false;
      vbWorker.onmessage = function (e) {
        var m = e.data;
        if (m.type === 'pt') { vbPts.push(m.pt); vbStat.textContent = S.vbRunning + ' n=' + m.pt.n.toLocaleString(); if (vbPts.length >= 2) vbRender(false); }
        else if (m.type === 'cut') vbCut = true;
        else if (m.type === 'done') { vbStat.textContent = vbPts.length < 2 ? S.vbFew : (vbCut ? S.vbCutMsg : S.vbDone); URL.revokeObjectURL(url); vbStopRun(); if (vbPts.length >= 2) vbRender(true); }
      };
      vbWorker.onerror = function (e) { vbStat.className = 'err'; vbStat.textContent = S.vbErr + (e.message || ''); vbStopRun(); };
      vbWorker.postMessage({ d: d, maxN: maxN, budgetMs: tm * 1000, queries: 30 });
    });
    vbStopBtn.addEventListener('click', function () { vbStopRun(); vbStat.textContent = S.vbStopped; if (vbPts.length >= 2) vbRender(true); });
    wrap.appendChild(el('h2', { text: S.vb }));
    wrap.appendChild(el('p', { class: 'muted', text: S.vbDesc }));
    wrap.appendChild(el('p', { class: 'err', text: S.vbWarn }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.vbD1 + ' ' }, [vbD]), el('label', { class: 'muted', text: S.vbN + ' ' }, [vbN])]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.vbBud + ' ' }, [vbBud]), el('label', { class: 'muted', text: S.vbTime + ' ' }, [vbTime])]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [vbGoBtn, vbStopBtn]));
    wrap.appendChild(vbStat); wrap.appendChild(vbRes);

    var rdIn = el('textarea', { rows: '8', dir: 'auto', spellcheck: 'false', placeholder: S.rdPh, 'aria-label': S.rdIn });
    var rdEnt = el('input', { type: 'checkbox', checked: 'checked' }), rdDom = el('textarea', { rows: '2', dir: 'ltr', spellcheck: 'false', placeholder: 'mycompany.com', 'aria-label': S.rdDom });
    var rdOut = el('textarea', { rows: '8', dir: 'auto', readonly: 'readonly', 'aria-label': S.rdOut }), rdStat = el('p', { class: 'muted' }), rdMapView = el('pre', { class: 'dtout', dir: 'ltr', style: 'display:none' });
    var rdReply = el('textarea', { rows: '6', dir: 'auto', spellcheck: 'false', placeholder: S.rdReplyPh, 'aria-label': S.rdReply }), rdBack = el('textarea', { rows: '6', dir: 'auto', readonly: 'readonly', 'aria-label': S.rdBack });
    var rdBackStat = el('p', { class: 'muted' }), rdMap = {}, rdFile = el('input', { type: 'file', accept: '.json,application/json', 'aria-label': S.rdLoad });
    function rdShowMap() {
      var ks = Object.keys(rdMap); rdMapView.style.display = ks.length ? '' : 'none';
      rdMapView.textContent = ks.map(function (k) { var v = rdMap[k]; return k.padEnd(12) + ' ' + v.length + ' ' + S.rdChars + ', ' + v.slice(0, 2) + '***' + (v.length > 6 ? v.slice(-1) : ''); }).join('\n');
    }
    function rdRun() {
      var r = rdRedact(rdIn.value, { map: rdMap, entropy: rdEnt.checked, domains: rdDom.value.split('\n') });
      rdMap = r.map; rdOut.value = r.out; rdShowMap();
      var kinds = {}; Object.keys(r.counts).forEach(function (k) { var t = k.replace(/^\[|_\d+\]$/g, ''); kinds[t] = (kinds[t] || 0) + r.counts[k]; });
      rdStat.textContent = r.matches ? S.rdFound + r.matches + ' (' + Object.keys(kinds).map(function (t) { return t + ' ' + kinds[t]; }).join(', ') + '). ' + S.rdCheck : S.rdNone;
    }
    function rdRestoreRun() {
      var r = rdRestore(rdReply.value, rdMap); rdBack.value = r.out;
      rdBackStat.textContent = S.rdRestored + Object.keys(r.used).length + (r.unknown.length ? '. ' + S.rdUnknown + r.unknown.join(' ') : '') + (Object.keys(rdMap).length === 0 ? '. ' + S.rdNoMap : '');
    }
    function rdCopy(ta) { ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (e) { document.execCommand('copy'); } }
    rdFile.addEventListener('change', function () {
      var f = rdFile.files[0]; if (!f) return;
      f.text().then(function (t) { try { var j = JSON.parse(t); if (!j || typeof j !== 'object' || Array.isArray(j)) throw 0; Object.keys(j).forEach(function (k) { if (/^\[[A-Z]+_\d+\]$/.test(k) && typeof j[k] === 'string') rdMap[k] = j[k]; }); rdShowMap(); rdStat.textContent = S.rdLoaded + Object.keys(rdMap).length; } catch (e) { rdStat.textContent = S.rdBadMap; } });
    });
    wrap.appendChild(el('h2', { text: S.rd }));
    wrap.appendChild(el('p', { class: 'muted', text: S.rdD }));
    wrap.appendChild(el('p', { class: 'err', text: S.rdWarn }));
    wrap.appendChild(rdIn);
    wrap.appendChild(el('label', { class: 'muted' }, [rdEnt, document.createTextNode(' ' + S.rdEnt)]));
    wrap.appendChild(el('label', { class: 'muted', text: S.rdDom }, [rdDom]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.rdGo, onclick: rdRun }), el('button', { type: 'button', text: S.rdCopy, onclick: function () { rdCopy(rdOut); } }),
      el('button', { type: 'button', text: S.rdClear, onclick: function () { rdMap = {}; rdOut.value = ''; rdShowMap(); rdStat.textContent = S.rdCleared; } })]));
    wrap.appendChild(rdStat); wrap.appendChild(rdOut); wrap.appendChild(rdMapView);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.rdSave, onclick: function () {
      var a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(rdMap, null, 2)], { type: 'application/json' })), download: 'redaction-map.json' }); a.click(); } }), el('label', { class: 'muted', text: S.rdLoad + ' ' }, [rdFile])]));
    wrap.appendChild(el('p', { class: 'muted', text: S.rdMapNote }));
    wrap.appendChild(el('h3', { text: S.rdReplyH })); wrap.appendChild(rdReply);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.rdRestoreGo, onclick: rdRestoreRun }), el('button', { type: 'button', text: S.rdCopy, onclick: function () { rdCopy(rdBack); } })]));
    wrap.appendChild(rdBackStat); wrap.appendChild(rdBack);

    var agTable = AC_PRICES.map(function (x) { return Object.assign({}, x); }), agDate = el('input', { type: 'text', value: AC_PRICES_DATE, size: '12', dir: 'ltr', 'aria-label': S.acDate });
    var agTbl = el('table', { class: 'dttable', dir: 'ltr' }), agSel = el('select', { 'aria-label': S.acModel }), agMode = el('select', { 'aria-label': S.acMode }, [el('option', { value: 'short', text: S.acModeShort }), el('option', { value: 'long', text: S.acModeLong }), el('option', { value: 'none', text: S.acModeNone })]);
    var agCols = [['name', S.hcModel, 'text'], ['inp', S.hcInput, 'number'], ['read', S.hcCacheRead, 'number'], ['wShort', S.hcWShort, 'number'], ['wLong', S.hcWLong, 'number'], ['out', S.hcOutput, 'number'], ['ttlShort', S.hcTtlShort, 'number'], ['ttlLong', S.hcTtlLong, 'number']];
    function agNum(id, v, w) { return el('input', { type: 'number', id: id, value: String(v), min: '0', step: 'any', style: 'width:' + (w || 90) + 'px', dir: 'ltr' }); }
    var agF = { turns: agNum('agT', 40), sys: agNum('agS', 8000), user: agNum('agU', 1000), toolOut: agNum('agO', 1500), outTok: agNum('agP', 400), gap: agNum('agG', 0.5) };
    var agEv = el('textarea', { rows: '3', dir: 'ltr', spellcheck: 'false', placeholder: 'break 20\ngap 8 15\nlog 12 60000', 'aria-label': S.acEv });
    var agOut = el('div'), agErr = el('p', { class: 'err', style: 'display:none' });
    function agTableRender() {
      var cur = agSel.value; agTbl.innerHTML = '';
      agTbl.appendChild(el('tr', {}, agCols.map(function (c) { return el('th', { text: c[1] }); }).concat([el('th', { text: '' })])));
      agTable.forEach(function (row, i) {
        agTbl.appendChild(el('tr', {}, agCols.map(function (c) {
          var inp = el('input', { type: c[2], value: String(row[c[0]]), 'aria-label': c[1] + ' ' + row.name, dir: 'ltr', style: 'width:' + (c[0] === 'name' ? 190 : 62) + 'px', step: 'any', min: '0' });
          inp.addEventListener('input', function () { row[c[0]] = c[2] === 'number' ? +inp.value : inp.value; if (c[0] === 'name') agSelRefresh(); });
          return el('td', {}, [inp]);
        }).concat([el('td', {}, [el('button', { type: 'button', text: '\u00d7', 'aria-label': S.hcRemove, onclick: function () { if (agTable.length > 1) { agTable.splice(i, 1); agTableRender(); agSelRefresh(); } } })])])));
      });
      agSelRefresh(cur);
    }
    function agSelRefresh(keep) { var cur = keep !== undefined ? keep : agSel.value; agSel.innerHTML = ''; agTable.forEach(function (r, i) { agSel.appendChild(el('option', { value: String(i), text: r.name })); }); if (cur && +cur < agTable.length) agSel.value = cur; agRSel1.innerHTML = agSel.innerHTML; agRSel2.innerHTML = agSel.innerHTML; agRSel1.value = agRKeep1; agRSel2.value = agRKeep2; }
    var agRSel1 = el('select', { 'aria-label': S.arStrong }), agRSel2 = el('select', { 'aria-label': S.arCheap }), agRKeep1 = '0', agRKeep2 = '2';
    function agRun() {
      agErr.style.display = 'none';
      var o = { turns: Math.floor(+agF.turns.value), sys: +agF.sys.value, user: +agF.user.value, toolOut: +agF.toolOut.value, outTok: +agF.outTok.value, gapMin: +agF.gap.value };
      if (!(o.turns >= 1 && o.turns <= 2000) || [o.sys, o.user, o.toolOut, o.outTok, o.gapMin].some(function (x) { return !(x >= 0); })) { agErr.style.display = ''; agErr.textContent = S.acBad; return; }
      var pe = acParseEvents(agEv.value); if (pe.errors.length) { agErr.style.display = ''; agErr.textContent = S.acEvBad + pe.errors.join(' | '); return; }
      var price = agTable[+agSel.value], mode = agMode.value, sim = acSim(o, price, mode, pe.events), base = acSim(o, price, mode, []);
      var sims = [{ sim: acSim(o, price, 'none', pe.events), label: S.acModeNone, color: '#7f8c8d' }, { sim: acSim(o, price, 'short', pe.events), label: S.acModeShort, color: '#1f6feb' }, { sim: acSim(o, price, 'long', pe.events), label: S.acModeLong, color: '#8e44ad' }];
      agOut.innerHTML = '';
      agOut.appendChild(el('p', { style: 'font-weight:600', text: price.name + ': ' + acMoney(sim.total) + ' / ' + o.turns + ' ' + S.acTurns + (pe.events.length ? ' (' + S.acNoEv + acMoney(base.total) + ')' : '') }));
      agOut.appendChild(el('p', { class: 'muted', text: S.acFinal + sim.context.toLocaleString() + ' ' + S.acTok + (sim.context > 200000 ? '. ' + S.acBigCtx : '') }));
      agOut.appendChild(el('p', { class: 'muted', text: sims.map(function (x) { return x.label + ' ' + acMoney(x.sim.total); }).join('   |   ') }));
      var sp = acSpikes(o, price, mode, pe.events);
      if (sp.length) sp.forEach(function (x) { agOut.appendChild(el('p', { text: S.acTurn + x.t + ': ' + x.why.join(' + ') + ' \u2192 ' + acMoney(x.cost) + ' (' + x.factor.toFixed(1) + '\u00d7 ' + S.acPrev + '), +' + acMoney(x.extra) + ' ' + S.acThat + ', +' + acMoney(x.runExtra) + ' ' + S.acRun })); });
      else agOut.appendChild(el('p', { class: 'muted', text: S.acNoSpike }));
      var ch = el('div', { dir: 'ltr' }); ch.innerHTML = acChartSvg(sim, sims); agOut.appendChild(ch);
      var dpM = acCompareModels(o, agTable, mode, pe.events), dpT = el('table', { class: 'dttable', dir: 'ltr' });
      agOut.appendChild(el('p', { style: 'font-weight:600', text: S.dpAllModels })); dpT.appendChild(el('tr', {}, [S.hcModel, S.hcCost].map(function (h) { return el('th', { text: h }); })));
      dpM.forEach(function (r) { dpT.appendChild(el('tr', {}, [r.name, acMoney(r.total)].map(function (x) { return el('td', { text: x }); }))); });
      agOut.appendChild(dpT);
      agOut.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.dpCsv, onclick: function () { dpDownload('agent-cost-turns.csv', acCsv(sim)); } })]));
      agOut.appendChild(el('p', { class: 'muted', text: S.acHonest }));
    }
    function agAddRow() { agTable.push({ name: 'My model', inp: 1, out: 5, read: 0.1, wShort: 1.25, wLong: 2, ttlShort: 5, ttlLong: 60 }); agTableRender(); }
    wrap.appendChild(el('h2', { text: S.ac }));
    wrap.appendChild(el('p', { class: 'muted', text: S.acD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.acDate + ' ' }, [agDate]), el('button', { type: 'button', text: S.acAdd, onclick: agAddRow })]));
    wrap.appendChild(el('p', { class: 'muted', text: S.acPriceNote }));
    wrap.appendChild(agTbl);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.acModel + ' ' }, [agSel]), el('label', { class: 'muted', text: S.acMode + ' ' }, [agMode])]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [['agTurnsL', 'turns'], ['agSysL', 'sys'], ['agUserL', 'user'], ['agToolL', 'toolOut'], ['agOutL', 'outTok'], ['agGapL', 'gap']].map(function (k) { return el('label', { class: 'muted', text: S[k[0]] + ' ' }, [agF[k[1]]]); })));
    wrap.appendChild(el('p', { class: 'muted', text: S.acEvH })); wrap.appendChild(agEv);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.acGo, onclick: agRun })]));
    wrap.appendChild(agErr); wrap.appendChild(agOut);
    agTableRender(); agRun();

    var arF = { req: agNum('arR', 100000, 100), inT: agNum('arI', 3000), outT: agNum('arO', 500), easy: agNum('arE', 60, 60), esc: agNum('arX', 10, 60), rt: agNum('arK', 0, 70) }, arOut = el('div'), arErr = el('p', { class: 'err', style: 'display:none' });
    function arRun() {
      arErr.style.display = 'none'; agRKeep1 = agRSel1.value; agRKeep2 = agRSel2.value;
      var o = { requests: +arF.req.value, inTok: +arF.inT.value, outTok: +arF.outT.value, easyShare: +arF.easy.value / 100, escalate: +arF.esc.value / 100, routerPer1k: +arF.rt.value };
      if (!(o.requests >= 0 && o.inTok >= 0 && o.outTok >= 0 && o.easyShare >= 0 && o.easyShare <= 1 && o.escalate >= 0 && o.escalate <= 1 && o.routerPer1k >= 0)) { arErr.style.display = ''; arErr.textContent = S.arBad; return; }
      var st = agTable[+agRSel1.value], ch = agTable[+agRSel2.value], r = acRouting(o, st, ch);
      arOut.innerHTML = '';
      arOut.appendChild(el('p', { style: 'font-weight:600', text: S.arSingle + acMoney(r.single) + '  |  ' + S.arRouted + acMoney(r.routed) + '  |  ' + S.arSaved + acMoney(r.saved) + ' (' + r.pct.toFixed(1) + '%)' }));
      arOut.appendChild(el('p', { class: 'muted', text: S.arBreak + (r.breakEvenEscalation * 100).toFixed(0) + '%' }));
      if (r.saved < 0) arOut.appendChild(el('p', { class: 'err', text: S.arLoss }));
      arOut.appendChild(el('p', { class: 'muted', text: S.arHonest }));
    }
    wrap.appendChild(el('h2', { text: S.ar }));
    wrap.appendChild(el('p', { class: 'muted', text: S.arD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.arStrong + ' ' }, [agRSel1]), el('label', { class: 'muted', text: S.arCheap + ' ' }, [agRSel2])]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [['arReq', 'req'], ['arIn', 'inT'], ['arOutT', 'outT'], ['arEasy', 'easy'], ['arEsc', 'esc'], ['arRt', 'rt']].map(function (k) { return el('label', { class: 'muted', text: S[k[0]] + ' ' }, [arF[k[1]]]); })));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.arGo, onclick: arRun })]));
    wrap.appendChild(arErr); wrap.appendChild(arOut);
    agRSel1.value = '0'; agRSel2.value = '2'; arRun();

    var mcuIn = el('textarea', { rows: '8', dir: 'ltr', spellcheck: 'false', placeholder: '{"tools":[{"name":"read_file","description":"...","inputSchema":{...}}]}', 'aria-label': S.mclIn });
    var mcuSrv = el('input', { type: 'text', size: '24', dir: 'ltr', placeholder: 'filesystem', 'aria-label': S.mclSrv }), mcuFull = el('input', { type: 'checkbox', checked: 'checked' });
    var mcuLockIn = el('textarea', { rows: '5', dir: 'ltr', spellcheck: 'false', placeholder: S.mclLockPh, 'aria-label': S.mclLockIn });
    var mcuErr = el('p', { class: 'err', style: 'display:none' }), mcuOut = el('textarea', { rows: '10', dir: 'ltr', readonly: 'readonly', style: 'display:none', 'aria-label': S.mclLockOut }), mcuRep = el('pre', { class: 'dtout', dir: 'ltr', style: 'display:none' }), mcuFlags = el('pre', { class: 'dtout', dir: 'ltr', style: 'display:none' });
    function mcuFail(m) { mcuErr.style.display = ''; mcuErr.textContent = m; }
    function mcuTools() { mcuErr.style.display = 'none'; var p = mclParse(mcuIn.value); if (!p.ok) { mcuFail(p.err); return null; } return p.tools; }
    function mcuShowFlags(tools) {
      var by = {}, lines = [], n = 0; tools.forEach(function (t) { by[t.name] = mclFlags(t); by[t.name].forEach(function (f) { n++; lines.push('[' + f.sev + '] ' + t.name + ' / ' + f.where + ': ' + f.kind + ' ' + f.detail); }); });
      mcuFlags.style.display = ''; mcuFlags.textContent = tools.length + ' ' + S.mclTools + ', ' + n + ' ' + S.mclFlagsN + (n ? '\n\n' + lines.join('\n') : '') + '\n\n' + S.mclHeur; return by;
    }
    function mcuMake() {
      var tools = mcuTools(); if (!tools) return;
      mcuShowFlags(tools);
      mclLock(tools, { server: mcuSrv.value.trim(), full: mcuFull.checked }).then(function (l) { mcuOut.style.display = ''; mcuOut.value = mclLockText(l); mcuRep.style.display = 'none'; }).catch(function (e) { mcuFail(e.message); });
    }
    function mcuCheck() {
      var tools = mcuTools(); if (!tools) return; var lock;
      try { lock = JSON.parse(mcuLockIn.value); } catch (e) { return mcuFail(S.mclBadLock); }
      var by = mcuShowFlags(tools);
      mclDiff(lock, tools).then(function (d) { if (!d.ok) return mcuFail(d.err); mcuRep.style.display = ''; mcuRep.textContent = mclReport(d, by); }).catch(function (e) { mcuFail(e.message); });
    }
    function mcuDl() { if (!mcuOut.value) return; el('a', { href: URL.createObjectURL(new Blob([mcuOut.value], { type: 'application/json' })), download: 'mcp-tools.lock.json' }).click(); }
    wrap.appendChild(el('h2', { text: S.mcl }));
    wrap.appendChild(el('p', { class: 'muted', text: S.mclD }));
    wrap.appendChild(el('p', { class: 'err', text: S.mclLimit }));
    wrap.appendChild(mcuIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.mclSrv + ' ' }, [mcuSrv]), el('label', { class: 'muted' }, [mcuFull, document.createTextNode(' ' + S.mclFull)])]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.mclMake, onclick: mcuMake }), el('button', { type: 'button', text: S.mclDl, onclick: mcuDl })]));
    wrap.appendChild(mcuOut);
    wrap.appendChild(el('h3', { text: S.mclCheckH })); wrap.appendChild(mcuLockIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.mclCheck, onclick: mcuCheck })]));
    wrap.appendChild(mcuErr); wrap.appendChild(mcuRep); wrap.appendChild(mcuFlags);

    var agfDrop = el('input', { type: 'file', multiple: 'multiple', webkitdirectory: '', directory: '', 'aria-label': S.agfFolder }), agfZip = el('input', { type: 'file', accept: '.zip,application/zip', 'aria-label': S.agfZip });
    var agfDepth = el('select', { 'aria-label': S.agfDepth }, [1, 2, 3, 4].map(function (d) { return el('option', { value: String(d), text: S.agfDepth + ' ' + d }); })), agfView = el('select', { 'aria-label': S.agfView }, [el('option', { value: 'mod', text: S.agfMod }), el('option', { value: 'file', text: S.agfFile })]);
    var agfBud = el('input', { type: 'number', value: '2000', min: '300', max: '20000', style: 'width:80px', dir: 'ltr', 'aria-label': S.agfBud }), agfStat = el('p', { class: 'muted' }), agfSvg = el('div', { dir: 'ltr', style: 'border:1px solid #ccc;background:#fff;max-width:760px;display:none' }), agfInfo = el('pre', { class: 'dtout', dir: 'ltr', style: 'display:none' }), agfSum = el('textarea', { rows: '12', dir: 'ltr', readonly: 'readonly', style: 'display:none', 'aria-label': S.agfSum });
    var agfG = null, agfName = 'repo', agfSel = null, agfVB = null;
    function agfRender() {
      if (!agfG) return; var depth = +agfDepth.value, fileView = agfView.value === 'file', items, links, label, size;
      if (fileView && agfG.nodes.length > 300) { agfView.value = 'mod'; fileView = false; agfStat.textContent = S.agfTooMany; }
      var fo = agrFolders(agfG, depth);
      if (fileView) { items = agfG.nodes.map(function (n) { return { id: n.path, w: n.lines, grp: n.dir.split('/')[0] || '.' }; }); links = agfG.edges; }
      else { items = fo.modules.map(function (m) { return { id: m.name, w: m.lines, grp: m.name.split('/')[0] }; }); links = fo.edges.map(function (e) { return { from: e.from, to: e.to, n: e.n }; }); }
      var W = 740, H = 520, pos = agrLayout(items, links, W, H, 220), groups = {}, cols = ['#1f6feb', '#c0392b', '#27ae60', '#8e44ad', '#d35400', '#16a085', '#7f8c8d', '#b7950b'], gi = 0;
      var sel = agfSel, nb = {}; if (sel) { links.forEach(function (l) { if (l.from === sel) nb[l.to] = 'o'; if (l.to === sel) nb[l.from] = 'i'; }); }
      function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
      var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="touch-action:none;cursor:grab"><defs><marker id="agfarr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#888"/></marker></defs><g id="agfg">';
      links.forEach(function (l) {
        var a = pos[l.from], b = pos[l.to]; if (!a || !b) return; var hi = sel && (l.from === sel || l.to === sel);
        s += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + (hi ? (l.from === sel ? '#c0392b' : '#1f6feb') : '#bbb') + '" stroke-width="' + (hi ? 2 : Math.min(4, 0.6 + (l.n || 1) * 0.3)) + '" marker-end="url(#agfarr)" opacity="' + (sel && !hi ? 0.15 : 0.9) + '"/>';
      });
      items.forEach(function (it) {
        if (groups[it.grp] === undefined) groups[it.grp] = cols[gi++ % cols.length]; var p = pos[it.id], r = Math.max(5, Math.min(26, 3 + Math.sqrt(it.w) * 0.6)), dim = sel && it.id !== sel && !nb[it.id];
        s += '<g data-id="' + esc(it.id).replace(/"/g, '&quot;') + '" style="cursor:pointer" opacity="' + (dim ? 0.25 : 1) + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="' + r + '" fill="' + groups[it.grp] + '" stroke="' + (it.id === sel ? '#000' : '#fff') + '" stroke-width="2"/><text x="' + p.x + '" y="' + (p.y - r - 3) + '" font-size="10" text-anchor="middle" fill="#222">' + esc(it.id.split('/').slice(-2).join('/')) + '</text></g>';
      });
      s += '</g></svg>'; agfSvg.style.display = ''; agfSvg.innerHTML = s;
      var svg = agfSvg.firstChild, vb = { x: 0, y: 0, w: W, h: H }; agfVB = vb;
      function setVB() { svg.setAttribute('viewBox', vb.x + ' ' + vb.y + ' ' + vb.w + ' ' + vb.h); }
      svg.addEventListener('wheel', function (e) { e.preventDefault(); var f = e.deltaY > 0 ? 1.15 : 0.87, r = svg.getBoundingClientRect(), mx = vb.x + (e.clientX - r.left) / r.width * vb.w, my = vb.y + (e.clientY - r.top) / r.height * vb.h; vb.x = mx - (mx - vb.x) * f; vb.y = my - (my - vb.y) * f; vb.w *= f; vb.h *= f; setVB(); }, { passive: false });
      var drag = null, moved = false;
      svg.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y }; moved = false; });
      svg.addEventListener('pointermove', function (e) { if (!drag) return; var r = svg.getBoundingClientRect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; vb.x = drag.vx - dx / r.width * vb.w; vb.y = drag.vy - dy / r.height * vb.h; setVB(); });
      svg.addEventListener('pointerup', function (e) { drag = null; if (moved) return; var g = e.target.closest ? e.target.closest('g[data-id]') : null; agfSel = g ? g.getAttribute('data-id') : null; agfRender(); agfDetail(fileView, fo); });
      agfDetail(fileView, fo);
    }
    function agfDetail(fileView, fo) {
      if (!agfSel) { agfInfo.style.display = 'none'; return; }
      var lines = [agfSel];
      if (fileView) { var n = agfG.nodes.filter(function (x) { return x.path === agfSel; })[0]; if (n) { lines.push(n.lang + ', ' + n.lines + ' ' + S.agfLines, '', S.agfImports + ':'); n.out.forEach(function (x) { lines.push('  -> ' + x); }); lines.push('', S.agfImportedBy + ':'); n.inn.forEach(function (x) { lines.push('  <- ' + x); }); if (n.external.length) lines.push('', S.agfExt + ': ' + n.external.join(', ')); } }
      else { fo.edges.forEach(function (e) { if (e.from === agfSel) lines.push('  -> ' + e.to + ' (' + e.n + ')'); }); fo.edges.forEach(function (e) { if (e.to === agfSel) lines.push('  <- ' + e.from + ' (' + e.n + ')'); }); lines.push('', agfG.nodes.filter(function (x) { return (x.dir.split('/').filter(Boolean).slice(0, +agfDepth.value).join('/') || '.') === agfSel; }).map(function (x) { return x.path; }).slice(0, 40).join('\n')); }
      agfInfo.style.display = ''; agfInfo.textContent = lines.join('\n');
    }
    function agfSummary() { if (!agfG) return; agfSum.style.display = ''; agfSum.value = agrSummary(agfG, { name: agfName, depth: +agfDepth.value, budgetTokens: +agfBud.value || 2000 }); }
    function agfLoad(files, name) {
      agfSel = null; agfName = name || 'repo'; agfG = agrBuild(files);
      var cyc = agrCycles(agfG); agfStat.textContent = agfG.nodes.length + ' ' + S.agfFiles + ', ' + agfG.edges.length + ' ' + S.agfEdges + ', ' + cyc.length + ' ' + S.agfCycles + ', ' + Object.keys(agfG.externals).length + ' ' + S.agfExtN + '. ' + Object.keys(agfG.langs).sort().map(function (k) { return k + ' ' + agfG.langs[k]; }).join(', ') + (agfG.skipped ? '. ' + S.agfSkipped + agfG.skipped : '');
      if (!agfG.nodes.length) { agfStat.textContent = S.agfNone; return; }
      agfRender(); agfSummary();
    }
    agfDrop.addEventListener('change', function () {
      var fl = Array.prototype.slice.call(agfDrop.files); if (!fl.length) return; agfStat.textContent = S.agfReading;
      var root = (fl[0].webkitRelativePath || '').split('/')[0] || 'repo';
      var keep = fl.filter(function (f) { var p = f.webkitRelativePath || f.name; return !AGR_SKIP.test(p) && (AGR_LANGS[agrExt(p)] || /(^|\/)go\.mod$/.test(p)) && f.size <= 1000000; });
      Promise.all(keep.map(function (f) { return f.text().then(function (t) { return { path: (f.webkitRelativePath || f.name).replace(/^[^/]*\//, ''), text: t }; }); })).then(function (r) { agfLoad(r, root); });
    });
    agfZip.addEventListener('change', function () {
      var f = agfZip.files[0]; if (!f) return; agfStat.textContent = S.agfReading;
      f.arrayBuffer().then(function (ab) { return agrZip(new Uint8Array(ab)); }).then(function (r) { agfLoad(r, f.name.replace(/\.zip$/i, '')); }).catch(function (e) { agfStat.textContent = S.agfZipErr + e.message; });
    });
    [agfDepth, agfView].forEach(function (x) { x.addEventListener('change', function () { agfSel = null; agfRender(); agfSummary(); }); }); agfBud.addEventListener('change', agfSummary);
    wrap.appendChild(el('h2', { text: S.agf }));
    wrap.appendChild(el('p', { class: 'muted', text: S.agfD }));
    wrap.appendChild(el('p', { class: 'err', text: S.agfLimit }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.agfFolder + ' ' }, [agfDrop]), el('label', { class: 'muted', text: S.agfZip + ' ' }, [agfZip])]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [agfView, agfDepth, el('label', { class: 'muted', text: S.agfBud + ' ' }, [agfBud])]));
    wrap.appendChild(agfStat); wrap.appendChild(agfSvg); wrap.appendChild(agfInfo);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.rdCopy, onclick: function () { rdCopy(agfSum); } })]));
    wrap.appendChild(agfSum);
    wrap.appendChild(el('p', { class: 'muted', text: S.agfHonest }));

    var cpuTable = AC_PRICES.filter(function (x) { return /^Claude/.test(x.name); }).map(function (x) { return Object.assign({}, x); }), cpuDate = el('input', { type: 'text', value: AC_PRICES_DATE, size: '12', dir: 'ltr', 'aria-label': S.cpcDate });
    var cpuLog = el('textarea', { rows: '4', dir: 'ltr', spellcheck: 'false', placeholder: '{"type":"assistant","timestamp":"2026-04-08T13:10:57.123Z","message":{"id":"msg_...","model":"claude-sonnet-4-6","usage":{...}}}', 'aria-label': S.cpcLog });
    var cpuGit = el('textarea', { rows: '4', dir: 'ltr', spellcheck: 'false', placeholder: 'a1b2c3d4e5f6\t2026-04-08T14:02:11+01:00\tFix login redirect', 'aria-label': S.cpcGit });
    var cpuLogFile = el('input', { type: 'file', multiple: 'multiple', accept: '.jsonl,.json,.txt', 'aria-label': S.cpcLogFile }), cpuGitFile = el('input', { type: 'file', accept: '.txt,.log,.tsv', 'aria-label': S.cpcGitFile });
    var cpuTbl = el('table', { class: 'dttable', dir: 'ltr' }), cpuMap = el('div'), cpuOut = el('div'), cpuRep = el('pre', { class: 'dtout', dir: 'ltr', style: 'display:none' }), cpuErr = el('p', { class: 'err', style: 'display:none' });
    var cpuCols = [['name', S.hcModel, 'text'], ['inp', S.hcInput, 'number'], ['read', S.hcCacheRead, 'number'], ['wShort', S.hcW5, 'number'], ['wLong', S.hcW1h, 'number'], ['out', S.hcOutput, 'number']], cpuSel = {}, cpuModels = {};
    function cpuTableRender() {
      cpuTbl.innerHTML = '';
      cpuTbl.appendChild(el('tr', {}, cpuCols.map(function (c) { return el('th', { text: c[1] }); })));
      cpuTable.forEach(function (row) {
        cpuTbl.appendChild(el('tr', {}, cpuCols.map(function (c) {
          var inp = el('input', { type: c[2], value: String(row[c[0]]), 'aria-label': c[1] + ' ' + row.name, dir: 'ltr', style: 'width:' + (c[0] === 'name' ? 190 : 62) + 'px', step: 'any', min: '0' });
          inp.addEventListener('input', function () { row[c[0]] = c[2] === 'number' ? +inp.value : inp.value; });
          return el('td', {}, [inp]);
        })));
      });
    }
    function cpuMapRender(models) {
      cpuMap.innerHTML = ''; cpuSel = {};
      Object.keys(models).sort().forEach(function (m) {
        var sel = el('select', { 'aria-label': m }, [el('option', { value: '-1', text: S.cpcNoPrice })].concat(cpuTable.map(function (r, i) { return el('option', { value: String(i), text: r.name }); })));
        sel.value = String(cpcGuessPrice(m, cpuTable)); cpuSel[m] = sel;
        cpuMap.appendChild(el('div', { class: 'dtrow' }, [el('span', { dir: 'ltr', text: m + ' (' + models[m] + ' ' + S.cpcCalls + ') ' }), sel]));
      });
    }
    function cpuRead(files) { return Promise.all(Array.prototype.slice.call(files).map(function (f) { return f.text(); })).then(function (a) { return a.join('\n'); }); }
    cpuLogFile.addEventListener('change', function () { cpuRead(cpuLogFile.files).then(function (t) { cpuLog.value = t; cpuScan(); }); });
    cpuGitFile.addEventListener('change', function () { cpuRead(cpuGitFile.files).then(function (t) { cpuGit.value = t; }); });
    function cpuScan() { var p = cpcParseLog(cpuLog.value); cpuMapRender(p.models); return p; }
    function cpuRun() {
      cpuErr.style.display = 'none'; cpuOut.innerHTML = ''; cpuRep.style.display = 'none';
      var lp = cpcParseLog(cpuLog.value), gp = cpcParseGit(cpuGit.value);
      if (!lp.calls.length) { cpuErr.style.display = ''; cpuErr.textContent = S.cpcNoCalls; return; }
      if (!gp.commits.length) { cpuErr.style.display = ''; cpuErr.textContent = S.cpcNoGit; return; }
      if (Object.keys(cpuSel).length !== Object.keys(lp.models).length) cpuMapRender(lp.models);
      var res = cpcAttribute(lp.calls, gp.commits, function (m) { var i = cpuSel[m] ? +cpuSel[m].value : -1; return i >= 0 ? cpuTable[i] : null; });
      cpuOut.appendChild(el('p', { style: 'font-weight:600', text: acMoney(res.total) + ' ' + S.cpcTotal + '; ' + acMoney(res.perCommit) + ' ' + S.cpcPer + ' (' + res.withCalls.length + ' ' + S.cpcCommits + ')' }));
      cpuOut.appendChild(el('p', { class: 'muted', text: S.cpcAfter + acMoney(res.unattributed.cost) + ' (' + res.unattributed.calls + ' ' + S.cpcCalls + '). ' + lp.calls.length + ' ' + S.cpcCalls + ', ' + lp.badLines + ' ' + S.cpcBad }));
      var um = Object.keys(res.unpriced); if (um.length) cpuOut.appendChild(el('p', { class: 'err', text: S.cpcUnpriced + um.join(', ') }));
      var t = el('table', { class: 'dttable', dir: 'ltr' }); t.appendChild(el('tr', {}, [S.hcCommit, S.hcSubject, S.hcCalls, S.hcCost].map(function (h) { return el('th', { text: h }); })));
      res.withCalls.forEach(function (r) { t.appendChild(el('tr', {}, [r.hash.slice(0, 8), r.subject.slice(0, 80), String(r.calls), acMoney(r.cost)].map(function (x) { return el('td', { text: x }); }))); });
      var dpS = cpcStats(res); if (dpS) cpuOut.appendChild(el('p', { class: 'muted', text: S.dpMedian + ' ' + acMoney(dpS.median) + ' | ' + S.dpP90 + ' ' + acMoney(dpS.p90) + ' | ' + S.dpMax + ' ' + acMoney(dpS.max) }));
      var dpBm = Object.keys(res.byModel).sort(); if (dpBm.length) cpuOut.appendChild(el('p', { class: 'muted', text: S.dpByModel + ' ' + dpBm.map(function (m) { return m + ' ' + acMoney(res.byModel[m]); }).join(' | ') }));
      cpuOut.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.dpCsv, onclick: function () { dpDownload('cost-per-change.csv', cpcCsv(res)); } })]));
      cpuOut.appendChild(t); cpuRep.style.display = ''; cpuRep.textContent = cpcReport(res, { date: cpuDate.value });
    }
    cpuLog.addEventListener('change', cpuScan);
    wrap.appendChild(el('h2', { text: S.cpc }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cpcD }));
    wrap.appendChild(el('p', { class: 'err', text: S.cpcLimit }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.cpcLogFile + ' ' }, [cpuLogFile])])); wrap.appendChild(cpuLog);
    wrap.appendChild(el('p', { class: 'muted', text: S.cpcGitHow })); wrap.appendChild(el('pre', { dir: 'ltr', text: 'git log --format="%H%x09%aI%x09%s"' }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.cpcGitFile + ' ' }, [cpuGitFile])])); wrap.appendChild(cpuGit);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.cpcDate + ' ' }, [cpuDate])])); wrap.appendChild(cpuTbl); cpuTableRender();
    wrap.appendChild(el('p', { class: 'muted', text: S.cpcMapH })); wrap.appendChild(cpuMap);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.cpcGo, onclick: cpuRun })]));
    wrap.appendChild(cpuErr); wrap.appendChild(cpuOut); wrap.appendChild(cpuRep);



    /* Chain: several tools in a row. */
    var chnUState = { i: '', s: [] }, chnUTimer = null, chnUTok = 0, chnULast = [], chnURefs = [], chnUMax = 3000, chnUHashed = '';
    var chnUIn = el('textarea', { class: 'dt', placeholder: S.chnInPh, 'aria-label': S.chnIn });
    var chnUFile = el('input', { type: 'file', 'aria-label': S.chnFile });
    var chnULoadFile = el('input', { type: 'file', accept: '.json,application/json', 'aria-label': S.chnLoad });
    var chnUPreset = el('select', { 'aria-label': S.chnPreset });
    var chnUAdd = el('select', { 'aria-label': S.chnAdd });
    var chnUList = el('div'), chnUEmpty = el('p', { class: 'muted', text: S.chnEmpty });
    var chnUFinal = el('div', { class: 'dtchnout', 'aria-live': 'polite' }), chnUFinalNote = el('p', { class: 'muted' });
    var chnUMsg = el('p', { class: 'muted', 'aria-live': 'polite' });
    var chnUInc = el('input', { type: 'checkbox', id: 'chnUInc' });
    function chnUCopy(text, btn) {
      var done = function () { var o = btn.textContent; btn.textContent = S.copied; setTimeout(function () { btn.textContent = o; }, 1200); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
      else { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} document.body.removeChild(ta); }
    }
    function chnUShowText(box, note, text) {
      box.textContent = text.length > chnUMax ? text.slice(0, chnUMax) : text;
      note.textContent = text.length + ' ' + S.chnChars + (text.length > chnUMax ? ' \u00b7 ' + S.chnShown.replace('{n}', String(chnUMax)) : '');
    }
    function chnUSchedule() { clearTimeout(chnUTimer); chnUTimer = setTimeout(chnUExec, 250); }
    function chnUExec() {
      var tok = ++chnUTok, steps = chnUState.s;
      chnRun(chnUState.i, steps).then(function (res) {
        if (tok !== chnUTok) return;
        chnULast = res;
        res.forEach(function (r, i) {
          var ref = chnURefs[i]; if (!ref) return;
          ref.box.classList.toggle('err', !r.ok);
          if (r.skipped) { ref.box.textContent = S.chnSkipped; ref.note.textContent = ''; }
          else if (!r.ok) { ref.box.textContent = r.err; ref.note.textContent = ''; }
          else { chnUShowText(ref.box, ref.note, r.out); ref.note.textContent += ' \u00b7 ' + r.ms + ' ' + S.chnMs; }
          ref.copy.style.display = r.ok ? '' : 'none';
        });
        var last = res.length ? res[res.length - 1] : { ok: true, out: chnUState.i };
        chnUFinal.classList.toggle('err', !last.ok);
        if (last.ok) chnUShowText(chnUFinal, chnUFinalNote, last.out);
        else { chnUFinal.textContent = last.skipped ? S.chnSkipped : last.err; chnUFinalNote.textContent = ''; }
        chnUFinalCopy.style.display = last.ok ? '' : 'none';
        chnUHash();
      });
    }
    var chnUFinalCopy = el('button', { type: 'button', text: S.copy, onclick: function () { var l = chnULast.length ? chnULast[chnULast.length - 1] : { out: chnUState.i }; chnUCopy(l.out, chnUFinalCopy); } });
    function chnUCard(st, i) {
      var def = CHN_STEPS.filter(function (d) { return d.id === st.t; })[0];
      var card = el('div', { class: 'dtchncard' });
      var head = el('div', { class: 'dtrow' });
      head.appendChild(el('strong', { text: S.chnStep + ' ' + (i + 1) + ': ' + S['chnT' + st.t] }));
      head.appendChild(el('button', { type: 'button', text: '\u2191', title: S.chnUp, 'aria-label': S.chnUp, onclick: function () { chnUMove(i, -1); } }));
      head.appendChild(el('button', { type: 'button', text: '\u2193', title: S.chnDown, 'aria-label': S.chnDown, onclick: function () { chnUMove(i, 1); } }));
      head.appendChild(el('button', { type: 'button', text: '\u2715', title: S.chnDel, 'aria-label': S.chnDel, onclick: function () { chnUState.s.splice(i, 1); chnURender(); chnUSchedule(); } }));
      card.appendChild(head);
      (def.opts || []).forEach(function (op) {
        var c;
        if (op.t === 'sel') { c = el('select', { 'aria-label': S[op.lbl] }); op.ch.forEach(function (v) { var o = el('option', { value: v, text: v }); if (st.o[op.k] === v) o.selected = true; c.appendChild(o); }); c.addEventListener('change', function () { st.o[op.k] = c.value; chnUSchedule(); }); }
        else if (op.t === 'bool') { c = el('input', { type: 'checkbox' }); c.checked = !!st.o[op.k]; c.addEventListener('change', function () { st.o[op.k] = c.checked; chnUSchedule(); }); }
        else { c = el('input', { type: 'text', dir: 'ltr', value: st.o[op.k] === undefined ? '' : String(st.o[op.k]), 'aria-label': S[op.lbl] }); c.addEventListener('input', function () { st.o[op.k] = c.value; chnUSchedule(); }); }
        card.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S[op.lbl] + ' ' }, [c])]));
      });
      var box = el('div', { class: 'dtchnout', dir: 'ltr' }), note = el('span', { class: 'muted' });
      var cp = el('button', { type: 'button', text: S.copy, onclick: function () { var r = chnULast[i]; if (r && r.ok) chnUCopy(r.out, cp); } });
      card.appendChild(box); card.appendChild(el('div', { class: 'dtrow' }, [cp, note]));
      chnURefs[i] = { box: box, note: note, copy: cp };
      return card;
    }
    function chnUMove(i, d) { var j = i + d, s = chnUState.s; if (j < 0 || j >= s.length) return; var t = s[i]; s[i] = s[j]; s[j] = t; chnURender(); chnUSchedule(); }
    function chnURender() {
      chnUList.innerHTML = ''; chnURefs = []; chnULast = [];
      chnUState.s.forEach(function (st, i) { chnUList.appendChild(chnUCard(st, i)); });
      chnUEmpty.style.display = chnUState.s.length ? 'none' : '';
    }
    function chnULoad(st) { chnUState = { i: st.i !== '' ? st.i : chnUState.i, s: st.s }; chnUIn.value = chnUState.i; chnURender(); chnUExec(); }
    function chnUBad() { chnUMsg.textContent = S.chnBad; chnUMsg.classList.add('err'); }
    function chnUPayload() { return chnEncode({ i: chnUInc.checked ? chnUState.i : '', s: chnUState.s }); }
    function chnUHash() {
      if (!/^#chain/.test(location.hash || '')) return;
      chnUPayload().then(function (p) {
        if (p.length > 60000) return;
        chnUHashed = '#chain=' + p;
        try { history.replaceState(null, '', location.pathname + location.search + chnUHashed); } catch (e) {}
      });
    }
    chnUIn.addEventListener('input', function () { chnUState.i = chnUIn.value; chnUSchedule(); });
    chnUFile.addEventListener('change', function () {
      var f = chnUFile.files && chnUFile.files[0]; if (!f) return;
      var fr = new FileReader(); fr.onload = function () { chnUState.i = String(fr.result); chnUIn.value = chnUState.i; chnUSchedule(); }; fr.readAsText(f);
    });
    var po = el('option', { value: '', text: S.chnPresetPick }); chnUPreset.appendChild(po);
    CHN_PRESETS.forEach(function (p, i) { chnUPreset.appendChild(el('option', { value: String(i), text: S['chnP' + (i + 1)] })); });
    chnUPreset.addEventListener('change', function () {
      var p = CHN_PRESETS[+chnUPreset.value]; if (!p) return;
      chnUMsg.textContent = ''; chnUMsg.classList.remove('err');
      chnULoad({ i: p.i, s: p.s.map(function (id) { return { t: id, o: chnDefaults(id) }; }) }); chnUPreset.value = '';
    });
    chnUAdd.appendChild(el('option', { value: '', text: S.chnAddPick }));
    CHN_CATS.forEach(function (c) {
      var g = el('optgroup', { label: S['chnC' + c.charAt(0).toUpperCase() + c.slice(1)] });
      CHN_STEPS.filter(function (d) { return d.cat === c; }).forEach(function (d) { g.appendChild(el('option', { value: d.id, text: S['chnT' + d.id] })); });
      chnUAdd.appendChild(g);
    });
    chnUAdd.addEventListener('change', function () {
      if (!chnUAdd.value) return;
      chnUState.s.push({ t: chnUAdd.value, o: chnDefaults(chnUAdd.value) }); chnUAdd.value = ''; chnURender(); chnUSchedule();
    });
    var chnUShareBtn = el('button', { type: 'button', text: S.chnShare, onclick: function () {
      chnUPayload().then(function (p) {
        var url = location.origin + location.pathname + location.search + '#chain=' + p;
        chnUCopy(url, chnUShareBtn);
        chnUMsg.classList.remove('err');
        chnUMsg.textContent = S.chnShareDone + ' (' + url.length + ' ' + S.chnChars + ')' + (url.length > 2000 ? ' ' + S.chnShareBig.replace('{n}', String(url.length)) : '');
      });
    } });
    var chnUSaveBtn = el('button', { type: 'button', text: S.chnSave, onclick: function () {
      var txt = JSON.stringify({ v: 1, i: chnUInc.checked ? chnUState.i : '', s: chnUState.s }, null, 1);
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = 'chain.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } });
    chnULoadFile.addEventListener('change', function () {
      var f = chnULoadFile.files && chnULoadFile.files[0]; if (!f) return;
      var fr = new FileReader(); fr.onload = function () {
        try { var o = JSON.parse(String(fr.result)), st = o && o.v === 1 ? chnCleanState(o) : null; if (!st) return chnUBad(); chnUMsg.textContent = ''; chnULoad(st); } catch (e) { chnUBad(); }
      }; fr.readAsText(f);
    });
    function chnUFromHash() {
      var m = /^#chain=(.+)$/.exec(location.hash || ''); if (!m || location.hash === chnUHashed) return;
      chnUHashed = location.hash;
      chnDecode(m[1]).then(function (st) { if (st) { chnUMsg.textContent = ''; chnULoad(st); } else chnUBad(); });
    }
    wrap.appendChild(el('h2', { text: S.chn }));
    wrap.appendChild(el('p', { class: 'muted', text: S.chnD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.chnPreset + ' ' }, [chnUPreset])]));
    wrap.appendChild(chnUIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.chnFile + ' ' }, [chnUFile])]));
    wrap.appendChild(chnUEmpty); wrap.appendChild(chnUList);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.chnAdd + ' ' }, [chnUAdd]), el('button', { type: 'button', text: S.chnClear, onclick: function () { chnUState = { i: '', s: [] }; chnUIn.value = ''; chnURender(); chnUExec(); } })]));
    wrap.appendChild(el('h3', { text: S.chnFinal }));
    wrap.appendChild(chnUFinal);
    wrap.appendChild(el('div', { class: 'dtrow' }, [chnUFinalCopy, chnUFinalNote]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted', text: S.chnShareIn + ' ' }, [chnUInc])]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [chnUShareBtn, chnUSaveBtn, el('label', { class: 'muted', text: S.chnLoad + ' ' }, [chnULoadFile])]));
    wrap.appendChild(chnUMsg);
    chnURender(); chnUExec();
    window.addEventListener('hashchange', chnUFromHash);

    wrap.appendChild(el('h2', { text: S.srTitle }));
    (function () {
      var input = el('textarea', { id: 'sr-input', class: 'dt', dir: 'ltr', rows: '4', spellcheck: 'false', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', placeholder: S.srInput, 'aria-label': S.srInput });
      var file = el('input', { id: 'sr-file', type: 'file', accept: '.jsonl,.ndjson,.txt', 'aria-label': S.srFile });
      var info = el('p', { id: 'sr-status', role: 'status', class: 'muted' });
      var result = el('div', { id: 'sr-review', hidden: 'hidden' }), list = el('ol', { class: 'sr-list' });
      var preview = el('textarea', { id: 'sr-output', class: 'dt', dir: 'ltr', readonly: 'readonly', rows: '5', 'aria-label': S.srPreview });
      var scan = null, keep = new Set(), ticket = 0;
      function reset() { scan = null; keep.clear(); result.hidden = true; list.textContent = ''; preview.value = ''; info.textContent = ''; info.className = 'muted'; }
      function refresh() { preview.value = srExport(scan, keep); }
      function fail(msg) { info.className = 'err'; info.textContent = msg; }
      function run(text) {
        reset();
        var r = srScan(text);
        if (r.error) { fail(S['sr' + r.error].replace('{n}', r.line)); return; }
        scan = r;
        info.textContent = S.srSummary.replace('{r}', r.records.toLocaleString(langCode)).replace('{n}', r.hits.length.toLocaleString(langCode));
        r.hits.forEach(function (d) {
          var cb = el('input', { type: 'checkbox', checked: 'checked' });
          cb.addEventListener('change', function () { if (cb.checked) keep.delete(d.index); else keep.add(d.index); refresh(); });
          var desc = S.srMatch.replace('{i}', d.index + 1).replace('{t}', d.type).replace('{l}', d.line).replace('{n}', d.size);
          var shown = el('pre', { dir: 'ltr' }), detail = el('details', {}, [el('summary', { text: S.srShow }), shown]);
          detail.addEventListener('toggle', function () { shown.textContent = detail.open ? d.sample : ''; });
          list.appendChild(el('li', {}, [el('label', {}, [cb, document.createTextNode(' ' + desc)]), detail]));
        });
        list.hidden = !r.hits.length;
        refresh(); result.hidden = false;
      }
      file.addEventListener('change', function () {
        var f = file.files && file.files[0], current = ++ticket; reset(); input.value = '';
        if (!f) return;
        if (f.size > SR_MAX) { fail(S.srLarge); return; }
        info.textContent = S.srReading;
        f.arrayBuffer().then(function (bytes) {
          if (current !== ticket) return;
          var text;
          try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
          catch (e) { fail(S.srReadError); return; }
          input.value = text; run(text);
        }, function () { if (current === ticket) fail(S.srReadError); });
      });
      input.addEventListener('input', function () { ++ticket; file.value = ''; reset(); });
      var download = el('button', { id: 'sr-download', type: 'button', text: S.srDownload, onclick: function () {
        if (!scan) return;
        var url = URL.createObjectURL(new Blob([srExport(scan, keep)], { type: 'application/x-ndjson' }));
        var a = el('a', { href: url, download: 'cleaned-session.jsonl' });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      } });
      [el('p', { class: 'muted', text: S.srIntro }), el('p', { class: 'mtbanner', text: S.srWarn }), el('label', { class: 'sr-file' }, [document.createTextNode(S.srFile + ' '), file]), input,
        el('div', { class: 'dtrow' }, [el('button', { id: 'sr-scan', type: 'button', text: S.srGo, onclick: function () { ++ticket; run(input.value); } }), el('button', { type: 'button', text: S.srClear, onclick: function () { ++ticket; input.value = ''; file.value = ''; reset(); input.focus(); } })]), info, result].forEach(function (n) { wrap.appendChild(n); });
      [el('h3', { text: S.srReview }), el('p', { class: 'muted', text: S.srHelp }), list, el('h3', { text: S.srPreview }), preview, el('div', { class: 'dtrow' }, [download])].forEach(function (n) { result.appendChild(n); });
    })();

    /* ---- Structured JSON diff UI ---- */
    wrap.appendChild(el('h2', { text: S.jd }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jdD }));
    var jdAIn = el('textarea', { class: 'dt', dir: 'ltr', rows: '5', placeholder: '{"a": 1}', 'aria-label': S.jdA });
    var jdBIn = el('textarea', { class: 'dt', dir: 'ltr', rows: '5', placeholder: '{"a": 2}', 'aria-label': S.jdB });
    wrap.appendChild(el('p', { class: 'muted', text: S.jdA })); wrap.appendChild(jdAIn);
    wrap.appendChild(el('p', { class: 'muted', text: S.jdB })); wrap.appendChild(jdBIn);
    var jdOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var jdPatchOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var jdLastPatch = '';
    [jdAIn,jdBIn].forEach(function(input){ input.addEventListener('input', function(){jdLastPatch = ''; jdOut.textContent = ''; jdPatchOut.textContent = '';}); });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.jdGo, onclick: function () {
        var r = jsonDiff(jdAIn.value, jdBIn.value);
        if (!r.ok) { jdOut.classList.add('err'); jdOut.textContent = S.jdErr + r.err; jdPatchOut.textContent = ''; jdLastPatch = ''; return; }
        jdOut.classList.remove('err');
        if (!r.changes.length) { jdOut.textContent = S.jdSame; jdPatchOut.textContent = '[]'; jdLastPatch = '[]'; return; }
        var lines = [S.jdSummary.replace('{n}', r.changes.length.toLocaleString(langCode)), ''];
        r.changes.slice(0, 300).forEach(function (c) {
          var p = c.path || '/';
          if (c.op === 'added') lines.push('+ ' + p + ' = ' + jdShort(c.to) + '  (' + S.jdAdded + (c.toEmpty ? ' ' + S.jdNowEmpty : '') + ')');
          else if (c.op === 'removed') lines.push('- ' + p + '  (' + S.jdRemoved + (c.fromEmpty ? ' ' + S.jdWasEmpty : '') + ')');
          else if (c.op === 'type') lines.push('~ ' + p + ': ' + c.fromType + ' -> ' + c.toType + '  (' + S.jdType + ') ' + jdShort(c.from) + ' -> ' + jdShort(c.to));
          else lines.push('~ ' + p + ': ' + jdShort(c.from) + ' -> ' + jdShort(c.to) + '  (' + S.jdChanged + (c.toEmpty ? ' ' + S.jdNowEmpty : c.fromEmpty ? ' ' + S.jdWasEmpty : '') + ')');
        });
        if (r.changes.length > 300) lines.push('... +' + (r.changes.length - 300));
        jdOut.textContent = lines.join('\n');
        jdLastPatch = JSON.stringify(r.patch, null, 2);
        jdPatchOut.textContent = jdLastPatch;
      } }),
      el('button', { type: 'button', text: S.jdDl, onclick: function () {
        if (!jdLastPatch) return;
        var url = URL.createObjectURL(new Blob([jdLastPatch], { type: 'application/json-patch+json' }));
        var a = el('a', { href: url, download: 'changes.patch.json' });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      } })
    ]));
    wrap.appendChild(jdOut);
    wrap.appendChild(el('h3', { text: S.jdPatch }));
    wrap.appendChild(jdPatchOut);

    /* ---- JSON Schema validator UI ---- */
    wrap.appendChild(el('h2', { text: S.jsv }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jsvD }));
    var jsvSch = el('textarea', { class: 'dt', dir: 'ltr', rows: '5', placeholder: '{"type":"object","required":["id"],"properties":{"id":{"type":"integer"}}}', 'aria-label': S.jsvSchema });
    var jsvDat = el('textarea', { class: 'dt', dir: 'ltr', rows: '5', placeholder: '{"id": 7}', 'aria-label': S.jsvData });
    wrap.appendChild(el('p', { class: 'muted', text: S.jsvSchema })); wrap.appendChild(jsvSch);
    wrap.appendChild(el('p', { class: 'muted', text: S.jsvData })); wrap.appendChild(jsvDat);
    var jsvOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var jsvWorker, jsvTimer;
    function jsvStop(){ clearTimeout(jsvTimer); if(jsvWorker) jsvWorker.terminate(); jsvWorker=null; }
    function jsvShow(r){
      jsvStop();
      if (!r.ok) { jsvOut.classList.add('err'); jsvOut.textContent = S.jsvErr + r.err; return; }
      jsvOut.classList.toggle('err', !r.valid);
      var lines = [r.unsupported.length ? S.jsvUnsup + r.unsupported.join(', ') : r.valid ? S.jsvValid : S.jsvInvalid];
      r.errors.forEach(function (e) { lines.push((e.path || '/') + '  ' + e.msg); });
      if (r.moreErrors) lines.push(S.jsvMore.replace('{n}', r.moreErrors));
      jsvOut.textContent = lines.join('\n');
    }
    [jsvSch,jsvDat].forEach(function(t){t.addEventListener('input',function(){jsvStop();jsvOut.textContent='';});});
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.jsvGo, onclick: function () {
      jsvStop(); jsvOut.textContent='…';
      try {
        jsvWorker = new Worker('schema-worker.js');
        jsvWorker.onmessage = function(e){jsvShow(e.data);};
        jsvWorker.onerror = function(){jsvShow({ok:false,err:'Validator worker unavailable'});};
        jsvTimer = setTimeout(function(){jsvShow({ok:false,err:'Validation timed out'});},2500);
        jsvWorker.postMessage([jsvSch.value,jsvDat.value]);
      } catch(e){jsvShow({ok:false,err:'Validator worker unavailable'});}
    } })]));
    wrap.appendChild(jsvOut);

    /* ---- .env template comparison UI ---- */
    wrap.appendChild(el('h2', { text: S.envx }));
    wrap.appendChild(el('p', { class: 'muted', text: S.envxD }));
    var envTpl = el('textarea', { class: 'dt', dir: 'ltr', rows: '5', placeholder: 'DB_HOST=\nDB_PASSWORD=', 'aria-label': S.envxTpl, spellcheck: 'false', autocomplete: 'off' });
    var envAct = el('textarea', { class: 'dt', dir: 'ltr', rows: '5', placeholder: 'DB_HOST=localhost', 'aria-label': S.envxAct, spellcheck: 'false', autocomplete: 'off' });
    wrap.appendChild(el('p', { class: 'muted', text: S.envxTpl })); wrap.appendChild(envTpl);
    wrap.appendChild(el('p', { class: 'muted', text: S.envxAct })); wrap.appendChild(envAct);
    var envOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.envxGo, onclick: function () {
      var r = envCompare(envTpl.value, envAct.value);
      envOut.classList.remove('err');
      function grp(title, arr, fmt) {
        if (!arr.length) return [];
        var lines = ['', title + ' (' + arr.length + '):'];
        arr.forEach(function (x) { lines.push('  ' + fmt(x)); });
        return lines;
      }
      var kl = function (x) { return x.key + '  ' + S.envxLine.replace('{n}', x.line); };
      var kd = function (k) { return k; };
      var lines = [r.tplCount + ' / ' + r.actCount];
      lines = lines.concat(grp(S.envxMissing, r.missing, kl), grp(S.envxExtra, r.extra, kl), grp(S.envxEmpty, r.emptyVals, kl), grp(S.envxUnchanged, r.unchanged, kl), grp(S.envxDupesT, r.tplDupes, kd), grp(S.envxDupesA, r.actDupes, kd));
      envOut.textContent = lines.length > 1 ? lines.join('\n') : S.envxOk;
    } })]));
    wrap.appendChild(envOut);

    /* ---- cURL to code UI ---- */
    wrap.appendChild(el('h2', { text: S.curlx }));
    wrap.appendChild(el('p', { class: 'muted', text: S.curlxD }));
    var cxIn = el('textarea', { class: 'dt', dir: 'ltr', rows: '4', placeholder: "curl -X POST https://api.example.com/v1/items -H 'Content-Type: application/json' -d '{\"a\":1}'", 'aria-label': S.curlxIn, spellcheck: 'false', autocomplete: 'off' });
    wrap.appendChild(cxIn);
    var cxSel = el('select', { 'aria-label': 'target' }, [
      el('option', { value: 'fetch', text: 'JavaScript fetch' }),
      el('option', { value: 'python', text: 'Python requests' }),
      el('option', { value: 'raw', text: 'Raw HTTP' })
    ]);
    var cxOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var cxInfo = el('p', { class: 'muted', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [cxSel, el('button', { type: 'button', text: S.curlxGo, onclick: function () {
      var r = curlConvert(cxIn.value, cxSel.value);
      if (!r.ok) { cxOut.classList.add('err'); cxOut.textContent = S.curlxErr + r.err; cxInfo.textContent = ''; return; }
      cxOut.classList.remove('err');
      cxInfo.textContent = S.curlxParsed.replace('{m}', r.req.method).replace('{u}', r.req.url);
      cxOut.textContent = r.out;
    } })]));
    wrap.appendChild(cxInfo);
    wrap.appendChild(cxOut);

    /* ---- HAR analyzer UI ---- */
    wrap.appendChild(el('h2', { text: S.harx }));
    wrap.appendChild(el('p', { class: 'muted', text: S.harxD }));
    (function () {
      var input = el('textarea', { class: 'dt', dir: 'ltr', rows: '4', placeholder: '{"log":{"entries":[...]}}', 'aria-label': S.harxIn, spellcheck: 'false', autocomplete: 'off' });
      var file = el('input', { type: 'file', accept: '.har,.json', 'aria-label': S.harxFile });
      var info = el('p', { role: 'status', class: 'muted' });
      var out = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
      var result = el('div', { hidden: 'hidden' }), list = el('ol', { class: 'sr-list' });
      var review = el('textarea', {class:'dt',dir:'ltr',rows:'5',readonly:'readonly','aria-label':S.srPreview});
      var checked = el('input', {type:'checkbox'});
      var har = null, keep = {}, ticket = 0;
      function fail(m) { info.className = 'err'; info.textContent = m; }
      function reset() { review.value = ''; checked.checked = false; dl.disabled = true; har = null; keep = {}; result.hidden = true; list.textContent = ''; out.textContent = ''; info.className = 'muted'; info.textContent = ''; }
      input.addEventListener('input', function(){ ++ticket; file.value = ''; reset(); });
      function run(text) {
        reset();
        var p = harParse(text);
        if (!p.ok) { fail(S.harxErr + p.err); return; }
        har = p.har;
        var an = harAnalyze(har);
        var lines = [S.harxSummary.replace('{n}', an.count.toLocaleString(langCode)).replace('{e}', an.errCount.toLocaleString(langCode)).replace('{t}', Math.round(an.totalMs).toLocaleString(langCode)).replace('{b}', an.totalBytes.toLocaleString(langCode)), S.harxTop, ''];
        an.rows.slice(0, 100).forEach(function (r) {
          var u = harHost(r.url) || '?';
          var line = '#' + (r.i + 1) + '  ' + r.method + ' ' + r.status + '  ' + (r.ms === null ? '?' : r.ms) + 'ms  ' + u;
          if (r.flags.length) line += '   [' + r.flags.join('; ') + ']';
          lines.push(line);
        });
        if (an.rows.length > 100) lines.push('... +' + (an.rows.length - 100));
        out.textContent = lines.join('\n');
        var hits = harFindSensitive(har);
        if (hits.length > 3000) { har = null; fail(S.srMany); return; }
        info.textContent = hits.length ? S.harxSens.replace('{n}', hits.length.toLocaleString(langCode)) : S.harxNone;
        hits.forEach(function (h) {
          var cb = el('input', { type: 'checkbox', checked: 'checked' });
          cb.addEventListener('change', function () { if (cb.checked) delete keep[h.path]; else keep[h.path] = 1; review.value=''; checked.checked=false; dl.disabled=true; });
          var shown = el('pre', { dir: 'ltr' }), detail = el('details', {}, [el('summary', { text: S.srShow }), shown]);
          detail.addEventListener('toggle', function () { shown.textContent = detail.open ? h.sample : ''; });
          list.appendChild(el('li', {}, [el('label', {}, [cb, document.createTextNode(' ' + h.path + '  (' + h.kind + ')')]), detail]));
        });
        list.hidden = !hits.length;
        result.hidden = false;
      }
      file.addEventListener('change', function () {
        var f = file.files && file.files[0], current = ++ticket;
        reset(); input.value = '';
        if (!f) return;
        if (f.size > 20 * 1024 * 1024) { fail(S.harxLarge); return; }
        info.className = 'muted'; info.textContent = S.harxReading;
        f.arrayBuffer().then(function (bytes) {
          if (current !== ticket) return;
          var text;
          try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
          catch (e) { fail(S.harxReadError); return; }
          input.value = text; run(text);
        }, function () { if (current === ticket) fail(S.harxReadError); });
      });
      var dl = el('button', { type: 'button', text: S.harxDl, onclick: function () {
        if (!har || !checked.checked || !review.value) return;
        var url = URL.createObjectURL(new Blob([review.value], { type: 'application/json' }));
        var a = el('a', { href: url, download: 'redacted.har' });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      } });
      wrap.appendChild(el('div', { class: 'dtrow' }, [el('label', { class: 'muted' }, [document.createTextNode(S.harxFile + ' '), file])]));
      wrap.appendChild(input);
      wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.harxGo, onclick: function () { ++ticket; run(input.value); } })]));
      wrap.appendChild(info); wrap.appendChild(out);
      result.appendChild(el('h3', { text: S.srReview }));
      result.appendChild(el('p', { class: 'muted', text: S.srHelp }));
      result.appendChild(el('p', { class: 'mtbanner', text: S.harxWarning }));
      result.appendChild(list);
      result.appendChild(el('div', { class:'dtrow' }, [el('button', { type:'button',text:S.srPreview,onclick:function(){if(har) review.value=JSON.stringify(harRedact(har,keep),null,2); checked.checked=false; dl.disabled=true;}})]));
      result.appendChild(review);
      checked.addEventListener('change',function(){dl.disabled=!checked.checked || !review.value;});
      result.appendChild(el('label', {},[checked,document.createTextNode(' '+S.harxReviewed)]));
      result.appendChild(el('div', { class: 'dtrow' }, [dl]));
      wrap.appendChild(result);
    })();

    /* ---- TOML ↔ JSON UI ---- */
    wrap.appendChild(el('h2', { text: S.tj }));
    wrap.appendChild(el('p', { class: 'muted', text: S.tjD }));
    var tjIn = el('textarea', { class: 'dt', placeholder: S.tjPh, 'aria-label': S.tj, dir: 'ltr', spellcheck: 'false' });
    wrap.appendChild(tjIn);
    var tjOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var tjNote = el('p', { class: 'muted', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.tjToJSON, onclick: function () {
        var r = tomlParse(tjIn.value);
        if (!r.ok) { tjOut.classList.add('err'); tjOut.textContent = S.tjErr + r.err; tjNote.textContent = ''; return; }
        tjOut.classList.remove('err');
        tjOut.textContent = JSON.stringify(r.obj, null, 2);
        tjNote.textContent = r.dates ? S.tjDates.replace('{n}', r.dates.toLocaleString(langCode)) : '';
      } }),
      el('button', { type: 'button', text: S.tjToTOML, onclick: function () {
        var j; try { j = JSON.parse(tjIn.value); } catch (e) { tjOut.classList.add('err'); tjOut.textContent = S.tjErr + e.message; tjNote.textContent = ''; return; }
        var r = tomlStringify(j);
        if (!r.ok) { tjOut.classList.add('err'); tjOut.textContent = S.tjErr + r.err; tjNote.textContent = ''; return; }
        tjOut.classList.remove('err');
        tjOut.textContent = r.out;
        tjNote.textContent = r.skipped ? S.tjSkipped.replace('{n}', r.skipped.toLocaleString(langCode)) : '';
      } })
    ]));
    wrap.appendChild(tjOut);
    wrap.appendChild(tjNote);

    /* ---- XML ↔ JSON UI ---- */
    wrap.appendChild(el('h2', { text: S.xj }));
    wrap.appendChild(el('p', { class: 'muted', text: S.xjD }));
    var xjIn = el('textarea', { class: 'dt', placeholder: S.xjPh, 'aria-label': S.xj, dir: 'ltr', spellcheck: 'false' });
    wrap.appendChild(xjIn);
    var xjOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.xjToJSON, onclick: function () {
        var r = xmlParse(xjIn.value);
        if (!r.ok) { xjOut.classList.add('err'); xjOut.textContent = S.xjErr + r.err; return; }
        xjOut.classList.remove('err');
        xjOut.textContent = JSON.stringify(r.obj, null, 2);
      } }),
      el('button', { type: 'button', text: S.xjToXML, onclick: function () {
        var j; try { j = JSON.parse(xjIn.value); } catch (e) { xjOut.classList.add('err'); xjOut.textContent = S.xjErr + e.message; return; }
        var r = xmlStringify(j, 'root');
        xjOut.classList.toggle('err', !r.ok);
        xjOut.textContent = r.ok ? r.out : S.xjErr + r.err;
      } })
    ]));
    wrap.appendChild(xjOut);

    /* ---- Base32 / Base58 UI ---- */
    wrap.appendChild(el('h2', { text: S.b32 }));
    wrap.appendChild(el('p', { class: 'muted', text: S.b32D }));
    var b32In = el('textarea', { class: 'dt', placeholder: S.b32Ph, 'aria-label': S.b32, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px' });
    wrap.appendChild(b32In);
    var b32Out = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.b32Enc, onclick: function () { b32Out.classList.remove('err'); b32Out.textContent = b32encode(b32In.value); } }),
      el('button', { type: 'button', text: S.b32Dec, onclick: function () { show(b32Out, b32decode(b32In.value), S.b32Err); } }),
      el('button', { type: 'button', text: S.b58Enc, onclick: function () { b32Out.classList.remove('err'); b32Out.textContent = b58encode(b32In.value); } }),
      el('button', { type: 'button', text: S.b58Dec, onclick: function () { show(b32Out, b58decode(b32In.value), S.b32Err); } })
    ]));
    wrap.appendChild(b32Out);

    /* ---- URL parser UI ---- */
    wrap.appendChild(el('h2', { text: S.urlp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.urlpD }));
    var upIn = el('input', { class: 'dt', type: 'text', placeholder: S.urlpPh, 'aria-label': S.urlp, dir: 'ltr', spellcheck: 'false' });
    wrap.appendChild(upIn);
    var upOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function upRun() {
      if (!upIn.value.trim()) { upOut.textContent = ''; return; }
      var r = urlParseParts(upIn.value);
      if (!r.ok) { upOut.classList.add('err'); upOut.textContent = S.urlpErr + r.err; return; }
      upOut.classList.remove('err');
      var lines = r.rows.filter(function (x) { return x[1] !== ''; }).map(function (x) { return x[0] + ': ' + x[1]; });
      if (r.assumed) lines.push('(' + S.urlpAssumed + ')');
      lines.push('', S.urlpParams + ':');
      if (r.params.length) r.params.forEach(function (p) { lines.push('  ' + p[0] + ' = ' + p[1]); });
      else lines.push('  ' + S.urlpNone);
      upOut.textContent = lines.join('\n');
    }
    upIn.addEventListener('input', upRun);
    wrap.appendChild(upOut);

    /* ---- Backslash escape / unescape UI ---- */
    wrap.appendChild(el('h2', { text: S.bke }));
    wrap.appendChild(el('p', { class: 'muted', text: S.bkeD }));
    var bkIn = el('textarea', { class: 'dt', placeholder: S.bkePh, 'aria-label': S.bke, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px' });
    wrap.appendChild(bkIn);
    var bkOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.bkeEnc, onclick: function () { bkOut.classList.remove('err'); bkOut.textContent = bkEscape(bkIn.value); } }),
      el('button', { type: 'button', text: S.bkeDec, onclick: function () { show(bkOut, bkUnescape(bkIn.value), S.bkeErr); } })
    ]));
    wrap.appendChild(bkOut);

    /* ---- TOTP / HOTP UI ---- */
    wrap.appendChild(el('h2', { text: S.totp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.totpD }));
    wrap.appendChild(el('p', { class: 'muted', text: S.totpSecret }));
    var totpSec = el('input', { class: 'dt', type: 'text', placeholder: 'JBSWY3DPEHPK3PXP', 'aria-label': S.totpSecret, dir: 'ltr', spellcheck: 'false', autocomplete: 'off' });
    wrap.appendChild(totpSec);
    var totpOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var totpTimer = null;
    function totpTick() {
      if (!document.contains(totpOut)) { if (totpTimer) clearInterval(totpTimer); totpTimer = null; return; }
      var s = totpSec.value.replace(/\s+/g, '');
      if (!s) { totpOut.classList.remove('err'); totpOut.textContent = ''; return; }
      var left = 30 - (Math.floor(Date.now() / 1000) % 30);
      totpCode(s, Date.now(), 6, 30).then(function (r) {
        if (!document.contains(totpOut)) return;
        if (!r.ok) { totpOut.classList.add('err'); totpOut.textContent = S.totpErr + r.err; return; }
        totpOut.classList.remove('err');
        totpOut.textContent = S.totpNow + ': ' + r.out + '  (' + left + ' ' + S.totpLeft + ')';
      });
    }
    totpSec.addEventListener('input', totpTick);
    totpTimer = setInterval(totpTick, 1000);
    var hotpCnt = el('input', { class: 'dt', type: 'number', value: '0', min: '0', 'aria-label': S.totpCounter, dir: 'ltr', style: 'max-width:8em' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('span', { class: 'muted', text: S.totpCounter }), hotpCnt,
      el('button', { type: 'button', text: S.totpGo, onclick: function () {
        var d = b32decodeBytes(totpSec.value);
        if (!d.ok || !d.bytes.length) { totpOut.classList.add('err'); totpOut.textContent = S.totpErr + (d.err || 'empty secret'); return; }
        hotpCode(d.bytes, +hotpCnt.value, 6).then(function (r) {
          totpOut.classList.toggle('err', !r.ok);
          totpOut.textContent = r.ok ? ('HOTP #' + (+hotpCnt.value) + ': ' + r.out) : (S.totpErr + r.err);
        });
      } })
    ]));
    wrap.appendChild(totpOut);
    wrap.appendChild(el('p', { class: 'muted', text: S.totpNote }));

    /* ---- Password strength UI ---- */
    wrap.appendChild(el('h2', { text: S.pws }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pwsD }));
    var pwsIn = el('input', { class: 'dt', type: 'text', placeholder: S.pwsPh, 'aria-label': S.pws, dir: 'ltr', spellcheck: 'false', autocomplete: 'off' });
    wrap.appendChild(pwsIn);
    var pwsOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var pwsScores = [S.pwsS0, S.pwsS1, S.pwsS2, S.pwsS3, S.pwsS4];
    function pwsHuman(sec) {
      if (sec < 1) return S.pwsTInst;
      if (sec < 60) return Math.round(sec).toLocaleString(langCode) + ' ' + S.pwsTSec;
      if (sec < 3600) return Math.round(sec / 60).toLocaleString(langCode) + ' ' + S.pwsTMin;
      if (sec < 86400) return Math.round(sec / 3600).toLocaleString(langCode) + ' ' + S.pwsTHour;
      if (sec < 2592000) return Math.round(sec / 86400).toLocaleString(langCode) + ' ' + S.pwsTDay;
      if (sec < 31536000) return Math.round(sec / 2592000).toLocaleString(langCode) + ' ' + S.pwsTMon;
      if (sec < 3153600000) return Math.round(sec / 31536000).toLocaleString(langCode) + ' ' + S.pwsTYear;
      return '100+ ' + S.pwsTCent;
    }
    pwsIn.addEventListener('input', function () {
      if (!pwsIn.value) { pwsOut.classList.remove('err'); pwsOut.textContent = ''; return; }
      var r = passwordStrength(pwsIn.value);
      if (!r.ok) { pwsOut.classList.add('err'); pwsOut.textContent = r.err; return; }
      pwsOut.classList.remove('err');
      var lines = [pwsScores[r.score] + ' — ' + S.pwsBits.replace('{n}', r.bits.toLocaleString(langCode))];
      r.penalties.forEach(function (p) { lines.push('- ' + p); });
      lines.push('', S.pwsOnline + ': ' + pwsHuman(r.secsOnline), S.pwsFast + ': ' + pwsHuman(r.secsFastHash), S.pwsSlow + ': ' + pwsHuman(r.secsSlowHash));
      pwsOut.textContent = lines.join('\n');
    });
    wrap.appendChild(pwsOut);
    wrap.appendChild(el('p', { class: 'muted', text: S.pwsWarn }));

    /* ---- bcrypt UI (library loads on first use) ---- */
    wrap.appendChild(el('h2', { text: S.bcr }));
    wrap.appendChild(el('p', { class: 'muted', text: S.bcrD }));
    var bcrPwIn = el('input', { class: 'dt', type: 'text', placeholder: S.bcrPw, 'aria-label': S.bcrPw, dir: 'ltr', spellcheck: 'false', autocomplete: 'off' });
    var bcrCost = el('input', { class: 'dt', type: 'number', value: '10', min: '4', max: '15', 'aria-label': S.bcrCost, dir: 'ltr', style: 'max-width:6em' });
    var bcrHashIn = el('input', { class: 'dt', type: 'text', placeholder: S.bcrHashPh, 'aria-label': S.bcrHashPh, dir: 'ltr', spellcheck: 'false', autocomplete: 'off' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [bcrPwIn, el('span', { class: 'muted', text: S.bcrCost }), bcrCost]));
    wrap.appendChild(bcrHashIn);
    var bcrOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function bcrLib() { return (window.dcodeIO && window.dcodeIO.bcrypt) || window.bcrypt; }
    function bcrWithLib(statusEl, cb) {
      if (bcrLib()) return cb(bcrLib());
      statusEl.classList.remove('err'); statusEl.textContent = S.bcrLoad;
      var s = document.createElement('script');
      s.src = 'vendor/bcryptjs/bcrypt.js';
      s.onload = function () { statusEl.textContent = ''; if (!bcrLib()) { statusEl.classList.add('err'); statusEl.textContent = S.bcrErr + 'library failed to load'; return; } cb(bcrLib()); };
      s.onerror = function () { statusEl.classList.add('err'); statusEl.textContent = S.bcrErr + 'library failed to load'; };
      document.head.appendChild(s);
    }
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.bcrGo, onclick: function () {
        bcrWithLib(bcrOut, function (bc) {
          try {
            var cost = Math.max(4, Math.min(15, Math.floor(+bcrCost.value) || 10));
            var h = bc.hashSync(bcrPwIn.value, bc.genSaltSync(cost));
            bcrOut.classList.remove('err'); bcrOut.textContent = h; bcrHashIn.value = h;
          } catch (e) { bcrOut.classList.add('err'); bcrOut.textContent = S.bcrErr + e.message; }
        });
      } }),
      el('button', { type: 'button', text: S.bcrCheck, onclick: function () {
        bcrWithLib(bcrOut, function (bc) {
          var r;
          try { r = bc.compareSync(bcrPwIn.value, bcrHashIn.value.trim()); }
          catch (e) { bcrOut.classList.add('err'); bcrOut.textContent = S.bcrErr + e.message; return; }
          bcrOut.classList.remove('err');
          bcrOut.textContent = r ? S.bcrMatch : S.bcrNoMatch;
        });
      } })
    ]));
    wrap.appendChild(bcrOut);

    /* ---- RSA key pair UI ---- */
    wrap.appendChild(el('h2', { text: S.rsa }));
    wrap.appendChild(el('p', { class: 'muted', text: S.rsaD }));
    var rsaBits = el('select', { class: 'dt', 'aria-label': S.rsaBits, style: 'max-width:8em' }, ['2048', '4096'].map(function (b) { return el('option', { value: b, text: b + ' bit' }); }));
    var rsaGo = el('button', { type: 'button', text: S.rsaGo });
    wrap.appendChild(el('div', { class: 'dtrow' }, [rsaBits, rsaGo]));
    var rsaPubOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var rsaPrivOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    rsaGo.addEventListener('click', function () {
      rsaGo.disabled = true;
      rsaPubOut.classList.remove('err'); rsaPubOut.textContent = S.rsaBusy; rsaPrivOut.textContent = '';
      rsaKeyPairPEM(+rsaBits.value).then(function (r) {
        rsaGo.disabled = false;
        if (!r.ok) { rsaPubOut.classList.add('err'); rsaPubOut.textContent = S.rsaErr + r.err; return; }
        rsaPubOut.textContent = r.pub;
        rsaPrivOut.textContent = r.priv;
      });
    });
    wrap.appendChild(el('p', { class: 'muted', text: S.rsaPub })); wrap.appendChild(rsaPubOut);
    wrap.appendChild(el('p', { class: 'muted', text: S.rsaPriv })); wrap.appendChild(rsaPrivOut);
    wrap.appendChild(el('p', { class: 'muted', text: S.rsaWarn }));

    /* ---- HTTP status codes reference UI ---- */
    wrap.appendChild(el('h2', { text: S.http }));
    wrap.appendChild(el('p', { class: 'muted', text: S.httpD }));
    var httpIn = el('input', { class: 'dt', type: 'search', placeholder: S.httpPh, 'aria-label': S.http, dir: 'ltr' });
    wrap.appendChild(httpIn);
    var httpOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function httpRun() {
      var rows = httpStatusRows(httpIn.value);
      httpOut.textContent = rows.length ? rows.map(function (r) { return r[0] + '  ' + r[1] + ' — ' + r[2]; }).join('\n') : S.httpNone;
    }
    httpIn.addEventListener('input', httpRun);
    httpRun();
    wrap.appendChild(httpOut);

    /* ---- Colour contrast checker UI ---- */
    wrap.appendChild(el('h2', { text: S.con }));
    wrap.appendChild(el('p', { class: 'muted', text: S.conD }));
    var conFg = el('input', { class: 'dt', type: 'text', value: '#1a1a1a', 'aria-label': S.conFg, dir: 'ltr', style: 'max-width:10em' });
    var conBg = el('input', { class: 'dt', type: 'text', value: '#ffffff', 'aria-label': S.conBg, dir: 'ltr', style: 'max-width:10em' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('span', { class: 'muted', text: S.conFg }), conFg, el('span', { class: 'muted', text: S.conBg }), conBg]));
    var conPrev = el('div', { class: 'dtout', dir: 'ltr', text: S.conPreview });
    var conOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function conRun() {
      var r = contrastRatio(conFg.value, conBg.value);
      if (!r.ok) { conOut.classList.add('err'); conOut.textContent = S.conErr + r.err; return; }
      conOut.classList.remove('err');
      var pf = function (b) { return b ? S.conPass : S.conFail; };
      conOut.textContent = S.conRatio + ': ' + r.ratio.toLocaleString(langCode) + ':1\n' +
        S.conAAN + ': ' + pf(r.aaNormal) + '\n' + S.conAAL + ': ' + pf(r.aaLarge) + '\n' +
        S.conAAAN + ': ' + pf(r.aaaNormal) + '\n' + S.conAAAL + ': ' + pf(r.aaaLarge);
      try { conPrev.style.color = parseColor(conFg.value).hex; conPrev.style.background = parseColor(conBg.value).hex; } catch (e) {}
    }
    conFg.addEventListener('input', conRun); conBg.addEventListener('input', conRun);
    wrap.appendChild(conPrev);
    wrap.appendChild(conOut);
    conRun();

    /* ---- AES-GCM encrypt / decrypt UI ---- */
    wrap.appendChild(el('h2', { text: S.aes }));
    wrap.appendChild(el('p', { class: 'muted', text: S.aesD }));
    var aesIn = el('textarea', { class: 'dt', placeholder: S.aesText, 'aria-label': S.aesText, dir: 'ltr', spellcheck: 'false' });
    var aesPwIn = el('input', { class: 'dt', type: 'password', placeholder: S.aesPw, 'aria-label': S.aesPw, dir: 'ltr', autocomplete: 'off' });
    wrap.appendChild(aesIn);
    wrap.appendChild(aesPwIn);
    var aesOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.aesEnc, onclick: function () {
        aesEncrypt(aesIn.value, aesPwIn.value).then(function (r) { show(aesOut, r, S.aesErr); });
      } }),
      el('button', { type: 'button', text: S.aesDec, onclick: function () {
        aesDecrypt(aesIn.value, aesPwIn.value).then(function (r) { show(aesOut, r, S.aesErr); });
      } })
    ]));
    wrap.appendChild(aesOut);
    wrap.appendChild(el('p', { class: 'muted', text: S.aesWarn }));

    /* ---- Unicode inspector UI ---- */
    wrap.appendChild(el('h2', { text: S.uni }));
    wrap.appendChild(el('p', { class: 'muted', text: S.uniD }));
    var uniIn = el('textarea', { class: 'dt', placeholder: S.uniPh, 'aria-label': S.uni, dir: 'auto', spellcheck: 'false', style: 'min-height:70px' });
    wrap.appendChild(uniIn);
    var uniOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function uniRun() {
      if (!uniIn.value) { uniOut.textContent = ''; return; }
      var r = uniInspect(uniIn.value);
      var lines = r.chars.map(function (c) {
        var shown = /^\s$/.test(c.ch) || c.ch === ' ' ? '␣' : c.ch;
        return shown + '  ' + c.cp + '  utf8: ' + c.utf8 + '  utf16: ' + c.utf16 + '  ' + (c.name || c.block);
      });
      if (r.truncated) lines.push('... (50)');
      uniOut.textContent = lines.join('\n');
    }
    uniIn.addEventListener('input', uniRun);
    wrap.appendChild(uniOut);

    /* ---- Markdown to HTML UI ---- */
    wrap.appendChild(el('h2', { text: S.mdh }));
    wrap.appendChild(el('p', { class: 'muted', text: S.mdhD }));
    var mdhIn = el('textarea', { class: 'dt', placeholder: S.mdhPh, 'aria-label': S.mdh, dir: 'ltr' });
    wrap.appendChild(mdhIn);
    var mdhOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var mdhLast = '';
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.mdhGo, onclick: function () {
        mdhLast = mdToHtml(mdhIn.value).out;
        mdhOut.classList.remove('err');
        mdhOut.textContent = mdhLast;
      } }),
      el('button', { type: 'button', text: S.mdhDl, onclick: function () {
        if (!mdhLast) return;
        var url = URL.createObjectURL(new Blob([mdhLast], { type: 'text/html' }));
        var a = el('a', { href: url, download: 'document.html' });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      } })
    ]));
    wrap.appendChild(mdhOut);

    /* ---- HTTP headers reference UI ---- */
    wrap.appendChild(el('h2', { text: S.httph }));
    wrap.appendChild(el('p', { class: 'muted', text: S.httphD }));
    var httphIn = el('input', { class: 'dt', type: 'search', placeholder: S.httphPh, 'aria-label': S.httph, dir: 'ltr' });
    wrap.appendChild(httphIn);
    var httphOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function httphRun() {
      var rows = refFilter(HTTP_HEADERS, httphIn.value);
      httphOut.textContent = rows.length ? rows.map(function (r) { return r[0] + '  (' + r[1] + ') — ' + r[2]; }).join('\n') : S.httphNone;
    }
    httphIn.addEventListener('input', httphRun);
    httphRun();
    wrap.appendChild(httphOut);

    /* ---- MIME types reference UI ---- */
    wrap.appendChild(el('h2', { text: S.mime }));
    wrap.appendChild(el('p', { class: 'muted', text: S.mimeD }));
    var mimeIn = el('input', { class: 'dt', type: 'search', placeholder: S.mimePh, 'aria-label': S.mime, dir: 'ltr' });
    wrap.appendChild(mimeIn);
    var mimeOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function mimeRun() {
      var rows = refFilter(MIME_TYPES, mimeIn.value);
      mimeOut.textContent = rows.length ? rows.map(function (r) { return r[0] + (r[1] ? '  ' + r[1] : '') + ' — ' + r[2]; }).join('\n') : S.mimeNone;
    }
    mimeIn.addEventListener('input', mimeRun);
    mimeRun();
    wrap.appendChild(mimeOut);

    /* ---- Semver compare UI ---- */
    wrap.appendChild(el('h2', { text: S.sv }));
    wrap.appendChild(el('p', { class: 'muted', text: S.svD }));
    var svA = el('input', { class: 'dt', type: 'text', placeholder: '1.2.3', 'aria-label': S.svA, dir: 'ltr', style: 'max-width:10em' });
    var svB = el('input', { class: 'dt', type: 'text', placeholder: '2.0.0-rc.1', 'aria-label': S.svB, dir: 'ltr', style: 'max-width:10em' });
    var svOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function svRun() {
      if (!svA.value.trim() || !svB.value.trim()) { svOut.textContent = ''; return; }
      var r = semverCompare(svA.value, svB.value);
      if (!r.ok) { svOut.classList.add('err'); svOut.textContent = S.svErr + r.err; return; }
      svOut.classList.remove('err');
      svOut.textContent = svA.value.trim() + ' ' + (r.cmp < 0 ? S.svOlder : r.cmp > 0 ? S.svNewer : S.svEqual) + ' ' + svB.value.trim();
    }
    svA.addEventListener('input', svRun); svB.addEventListener('input', svRun);
    wrap.appendChild(el('div', { class: 'dtrow' }, [svA, svB]));
    wrap.appendChild(svOut);

    /* ---- docker run to compose UI ---- */
    wrap.appendChild(el('h2', { text: S.dcp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.dcpD }));
    var dcpIn = el('textarea', { class: 'dt', placeholder: S.dcpPh, 'aria-label': S.dcp, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px' });
    wrap.appendChild(dcpIn);
    var dcpOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.dcpGo, onclick: function () {
      show(dcpOut, dockerRunToCompose(dcpIn.value), S.dcpErr);
    } })]));
    wrap.appendChild(dcpOut);

    /* ---- CSS formatter / minifier UI ---- */
    wrap.appendChild(el('h2', { text: S.cssf }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cssfD }));
    var cssIn = el('textarea', { class: 'dt', placeholder: S.cssfPh, 'aria-label': S.cssf, dir: 'ltr', spellcheck: 'false' });
    wrap.appendChild(cssIn);
    var cssOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.cssfFmt, onclick: function () { show(cssOut, cssFormat(cssIn.value), S.cssfErr); } }),
      el('button', { type: 'button', text: S.cssfMin, onclick: function () { show(cssOut, cssMinify(cssIn.value), S.cssfErr); } })
    ]));
    wrap.appendChild(cssOut);

    /* ---- Image tools UI (canvas resize/convert + Base64) ---- */
    wrap.appendChild(el('h2', { text: S.img }));
    wrap.appendChild(el('p', { class: 'muted', text: S.imgD }));
    var imgFile = el('input', { type: 'file', accept: 'image/*', 'aria-label': S.imgFile });
    wrap.appendChild(el('div', { class: 'dtrow' }, [imgFile]));
    var imgW = el('input', { class: 'dt', type: 'number', min: '1', max: '8000', placeholder: S.imgW, 'aria-label': S.imgW, dir: 'ltr', style: 'max-width:7em' });
    var imgH = el('input', { class: 'dt', type: 'number', min: '1', max: '8000', placeholder: S.imgH, 'aria-label': S.imgH, dir: 'ltr', style: 'max-width:7em' });
    var imgKeep = el('input', { type: 'checkbox', checked: 'checked' });
    var imgFmt = el('select', { class: 'dt', 'aria-label': S.imgFmt }, [['image/png', 'PNG'], ['image/jpeg', 'JPEG'], ['image/webp', 'WebP']].map(function (f) { return el('option', { value: f[0], text: f[1] }); }));
    var imgQ = el('input', { type: 'range', min: '0.3', max: '1', step: '0.05', value: '0.9', 'aria-label': S.imgQ, dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      imgW, imgH, el('label', { class: 'muted' }, [imgKeep, document.createTextNode(' ' + S.imgKeep)]), imgFmt, el('span', { class: 'muted', text: S.imgQ }), imgQ
    ]));
    var imgInfo = el('p', { class: 'muted', role: 'status', dir: 'ltr' });
    var imgEl = null, imgName = 'image', imgTicket = 0;
    function imgFail(m) { imgInfo.className = 'err'; imgInfo.textContent = m; }
    imgFile.addEventListener('change', function () {
      var f = imgFile.files && imgFile.files[0], current = ++imgTicket;
      imgEl = null; imgInfo.className = 'muted'; imgInfo.textContent = '';
      if (!f) return;
      var url = URL.createObjectURL(f);
      var im = new Image();
      im.onload = function () {
        if (current !== imgTicket) { URL.revokeObjectURL(url); return; }
        if (im.naturalWidth * im.naturalHeight > 40000000) { URL.revokeObjectURL(url); imgFail(S.imgBig); return; }
        imgEl = im; imgName = (f.name || 'image').replace(/\.[a-z0-9]+$/i, '');
        imgW.value = im.naturalWidth; imgH.value = im.naturalHeight;
        imgInfo.textContent = S.imgOrig + ': ' + im.naturalWidth + 'x' + im.naturalHeight + ' · ' + (f.type || '?') + ' · ' + f.size.toLocaleString(langCode) + ' B';
      };
      im.onerror = function () { URL.revokeObjectURL(url); if (current === imgTicket) imgFail(S.imgErr + 'not a readable image'); };
      im.src = url;
    });
    imgW.addEventListener('input', function () {
      if (imgKeep.checked && imgEl && imgW.value) imgH.value = Math.max(1, Math.round(imgW.value * imgEl.naturalHeight / imgEl.naturalWidth));
    });
    imgH.addEventListener('input', function () {
      if (imgKeep.checked && imgEl && imgH.value) imgW.value = Math.max(1, Math.round(imgH.value * imgEl.naturalWidth / imgEl.naturalHeight));
    });
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.imgGo, onclick: function () {
      if (!imgEl) { imgFail(S.imgNoImg); return; }
      var w = Math.max(1, Math.min(8000, Math.floor(+imgW.value) || imgEl.naturalWidth));
      var h = Math.max(1, Math.min(8000, Math.floor(+imgH.value) || imgEl.naturalHeight));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var cx = cv.getContext('2d');
      if (imgFmt.value === 'image/jpeg') { cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); }
      cx.drawImage(imgEl, 0, 0, w, h);
      cv.toBlob(function (blob) {
        if (!blob) { imgFail(S.imgErr + 'encode failed'); return; }
        var ext = imgFmt.value.split('/')[1].replace('jpeg', 'jpg');
        var a = el('a', { href: URL.createObjectURL(blob), download: imgName + '-' + w + 'x' + h + '.' + ext });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
        imgInfo.className = 'muted';
        imgInfo.textContent = S.imgOut2 + ': ' + w + 'x' + h + ' · ' + imgFmt.value + ' · ' + blob.size.toLocaleString(langCode) + ' B';
      }, imgFmt.value, +imgQ.value);
    } })]));
    wrap.appendChild(imgInfo);
    wrap.appendChild(el('h3', { text: S.imgB64H }));
    var b64ImgFile = el('input', { type: 'file', accept: 'image/*', 'aria-label': S.imgB64To });
    var b64ImgText = el('textarea', { class: 'dt', placeholder: 'data:image/png;base64,…', 'aria-label': S.imgB64H, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px' });
    var b64ImgBox = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [b64ImgFile]));
    wrap.appendChild(b64ImgText);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.imgB64From, onclick: function () {
        var v = b64ImgText.value.trim();
        if (!/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+$/i.test(v)) {
          if (/^[a-z0-9+/=\s]{40,}$/i.test(v)) v = 'data:image/png;base64,' + v.replace(/\s+/g, '');
          else { b64ImgBox.classList.add('err'); b64ImgBox.textContent = S.imgErr + 'not a base64 image'; return; }
        }
        b64ImgBox.classList.remove('err');
        b64ImgBox.textContent = '';
        var im = new Image();
        im.onload = function () {
          b64ImgBox.appendChild(el('p', { class: 'muted', text: im.naturalWidth + 'x' + im.naturalHeight }));
          var a = el('a', { href: v, download: 'image.' + (v.slice(11, v.indexOf(';')).replace('jpeg', 'jpg').replace('svg+xml', 'svg') || 'png') });
          a.appendChild(im); im.style.maxWidth = '240px'; im.style.display = 'block';
          b64ImgBox.appendChild(a);
        };
        im.onerror = function () { b64ImgBox.classList.add('err'); b64ImgBox.textContent = S.imgErr + 'not a readable image'; };
        im.src = v;
      } })
    ]));
    wrap.appendChild(b64ImgBox);
    b64ImgFile.addEventListener('change', function () {
      var f = b64ImgFile.files && b64ImgFile.files[0];
      if (!f) return;
      if (f.size > 15 * 1024 * 1024) { b64ImgBox.classList.add('err'); b64ImgBox.textContent = S.imgBig; return; }
      var rd = new FileReader();
      rd.onload = function () { b64ImgText.value = String(rd.result); b64ImgBox.classList.remove('err'); b64ImgBox.textContent = ''; };
      rd.onerror = function () { b64ImgBox.classList.add('err'); b64ImgBox.textContent = S.imgErr + 'read failed'; };
      rd.readAsDataURL(f);
    });

    /* ---- HTML formatter / minifier UI ---- */
    wrap.appendChild(el('h2', { text: S.hfmt }));
    wrap.appendChild(el('p', { class: 'muted', text: S.hfmtD }));
    var hfIn = el('textarea', { class: 'dt', placeholder: S.hfmtPh, 'aria-label': S.hfmt, dir: 'ltr', spellcheck: 'false' });
    wrap.appendChild(hfIn);
    var hfOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.fmt, onclick: function () { show(hfOut, htmlFormat(hfIn.value), S.hfmtErr); } }),
      el('button', { type: 'button', text: S.min, onclick: function () { show(hfOut, htmlMinify(hfIn.value), S.hfmtErr); } })
    ]));
    wrap.appendChild(hfOut);

    /* ---- JSON ↔ PHP UI ---- */
    wrap.appendChild(el('h2', { text: S.php }));
    wrap.appendChild(el('p', { class: 'muted', text: S.phpD }));
    var phpIn = el('textarea', { class: 'dt', placeholder: S.phpPh, 'aria-label': S.php, dir: 'ltr', spellcheck: 'false' });
    wrap.appendChild(phpIn);
    var phpOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.phpToPHP, onclick: function () {
        var j; try { j = JSON.parse(phpIn.value); } catch (e) { phpOut.classList.add('err'); phpOut.textContent = S.phpErr + e.message; return; }
        show(phpOut, jsonToPHP(j), S.phpErr);
      } }),
      el('button', { type: 'button', text: S.phpToJSON, onclick: function () {
        var r = phpToJSON(phpIn.value);
        if (!r.ok) { phpOut.classList.add('err'); phpOut.textContent = S.phpErr + r.err; return; }
        phpOut.classList.remove('err');
        phpOut.textContent = JSON.stringify(r.obj, null, 2);
      } })
    ]));
    wrap.appendChild(phpOut);

    /* ---- Gradient generator UI ---- */
    wrap.appendChild(el('h2', { text: S.grad }));
    wrap.appendChild(el('p', { class: 'muted', text: S.gradD }));
    var gradType = el('select', { class: 'dt', 'aria-label': S.gradType }, [['linear', 'linear'], ['radial', 'radial']].map(function (t) { return el('option', { value: t[0], text: t[1] }); }));
    var gradAngle = el('input', { type: 'range', min: '0', max: '360', value: '135', 'aria-label': S.gradAngle, dir: 'ltr' });
    var gradC1 = el('input', { class: 'dt', type: 'text', value: '#0b5c7a', 'aria-label': S.gradFrom, dir: 'ltr', style: 'max-width:8em' });
    var gradC2 = el('input', { class: 'dt', type: 'text', value: '#12c2a3', 'aria-label': S.gradTo, dir: 'ltr', style: 'max-width:8em' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [gradType, el('span', { class: 'muted', text: S.gradAngle }), gradAngle, gradC1, gradC2]));
    var gradPrev = el('div', { style: 'height:90px;border-radius:8px;border:1px solid var(--bd,#ccc);margin:.5em 0' });
    var gradOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function gradRun() {
      var p1 = parseColor(gradC1.value), p2 = parseColor(gradC2.value);
      if (!p1.ok || !p2.ok) { gradOut.classList.add('err'); gradOut.textContent = S.conErr + ((!p1.ok && p1.err) || p2.err); return; }
      gradOut.classList.remove('err');
      var css = gradientCss(gradType.value, gradAngle.value, p1.hex, 0, p2.hex, 100);
      gradPrev.style.background = css;
      gradOut.textContent = 'background: ' + css + ';';
    }
    [gradType, gradAngle, gradC1, gradC2].forEach(function (n) { n.addEventListener('input', gradRun); });
    gradRun();
    wrap.appendChild(gradPrev);
    wrap.appendChild(gradOut);

    /* ---- Box-shadow generator UI ---- */
    wrap.appendChild(el('h2', { text: S.shad }));
    wrap.appendChild(el('p', { class: 'muted', text: S.shadD }));
    function shadNum(label, val, min, max) {
      return el('label', { class: 'muted' }, [document.createTextNode(label + ' '), el('input', { type: 'number', value: val, min: min, max: max, 'aria-label': label, dir: 'ltr', style: 'max-width:5em' })]);
    }
    var shX = shadNum('x', 4, -100, 100), shY = shadNum('y', 4, -100, 100), shB = shadNum(S.shadBlur, 12, 0, 200), shS = shadNum(S.shadSpread, 0, -50, 50);
    var shC = el('input', { class: 'dt', type: 'text', value: '#000000', 'aria-label': S.shadColor, dir: 'ltr', style: 'max-width:7em' });
    var shA = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: '0.3', 'aria-label': S.shadAlpha, dir: 'ltr', style: 'max-width:7em' });
    var shI = el('input', { type: 'checkbox' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [shX, shY, shB, shS, shC, el('span', { class: 'muted', text: S.shadAlpha }), shA, el('label', { class: 'muted' }, [shI, document.createTextNode(' ' + S.shadInset)])]));
    var shPrev = el('div', { style: 'height:70px;width:70%;margin:.6em auto;background:var(--card,#fff);border:1px solid var(--bd,#ccc);border-radius:8px' });
    var shOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function shRun() {
      var rgba = hexToRgba(shC.value, shA.value);
      if (!rgba) { shOut.classList.add('err'); shOut.textContent = S.conErr + 'bad colour'; return; }
      shOut.classList.remove('err');
      var css = shadowCss(shX.querySelector('input').value, shY.querySelector('input').value, shB.querySelector('input').value, shS.querySelector('input').value, rgba, shI.checked);
      shPrev.style.boxShadow = css;
      shOut.textContent = 'box-shadow: ' + css + ';';
    }
    [shX, shY, shB, shS, shC, shA, shI].forEach(function (n) { n.addEventListener('input', shRun); n.addEventListener('change', shRun); });
    shRun();
    wrap.appendChild(shPrev);
    wrap.appendChild(shOut);

    /* ---- Emoji picker UI ---- */
    wrap.appendChild(el('h2', { text: S.emo }));
    wrap.appendChild(el('p', { class: 'muted', text: S.emoD }));
    var emoIn = el('input', { class: 'dt', type: 'search', placeholder: S.emoPh, 'aria-label': S.emo, dir: 'ltr' });
    var emoInfo = el('p', { class: 'muted', role: 'status' });
    var emoGrid = el('div', { class: 'dtout', dir: 'ltr', style: 'line-height:1.9;max-height:260px;overflow:auto' });
    var EMOJI_DATA = window.DevEmoji || [];
    function emoRun() {
      var q = normalizeSearch(emoIn.value || '');
      emoGrid.textContent = '';
      var hits = 0;
      EMOJI_DATA.forEach(function (e) {
        if (hits >= 200) return;
        if (q && e[1].indexOf(q) < 0) return;
        hits++;
        emoGrid.appendChild(el('button', { type: 'button', text: e[0], title: e[2], 'aria-label': e[2], style: 'font-size:1.25rem;background:none;border:none;cursor:pointer;padding:.1em', onclick: function () {
          emoInfo.textContent = e[0] + '  ' + e[2];
          var done = function () { emoInfo.textContent = e[0] + ' ' + S.copied; };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(e[0]).then(done, function () {});
          else { var ta = document.createElement('textarea'); ta.value = e[0]; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (x) {} document.body.removeChild(ta); }
        } }));
      });
      if (!hits) emoGrid.textContent = S.emoNone;
    }
    emoIn.addEventListener('input', emoRun);
    emoRun();
    wrap.appendChild(emoIn);
    wrap.appendChild(emoInfo);
    wrap.appendChild(emoGrid);

    /* ---- Command cheatsheets UI ---- */
    wrap.appendChild(el('h2', { text: S.cs2 }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cs2D }));
    var cs2Sel = el('select', { class: 'dt', 'aria-label': S.cs2 }, [['git', 'Git'], ['docker', 'Docker'], ['linux', 'Linux'], ['kubectl', 'kubectl']].map(function (t) { return el('option', { value: t[0], text: t[1] }); }));
    var cs2In = el('input', { class: 'dt', type: 'search', placeholder: S.cs2Ph, 'aria-label': S.cs2, dir: 'ltr' });
    var cs2Out = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function cs2Run() {
      var data = cs2Sel.value === 'git' ? GIT_CHEATS : cs2Sel.value === 'docker' ? DOCKER_CHEATS : cs2Sel.value === 'kubectl' ? KUBECTL_CHEATS : LINUX_CHEATS;
      var rows = refFilter(data, cs2In.value);
      cs2Out.textContent = rows.length ? rows.map(function (r) { return r[0] + '\n    ' + r[1]; }).join('\n') : S.cs2None;
    }
    cs2Sel.addEventListener('change', cs2Run); cs2In.addEventListener('input', cs2Run);
    cs2Run();
    wrap.appendChild(el('div', { class: 'dtrow' }, [cs2Sel, cs2In]));
    wrap.appendChild(cs2Out);

    /* ---- Favicon pack UI ---- */
    wrap.appendChild(el('h2', { text: S.fk }));
    wrap.appendChild(el('p', { class: 'muted', text: S.fkD }));
    var fkFile = el('input', { type: 'file', accept: 'image/*', 'aria-label': S.fkFile });
    var fkInfo = el('p', { class: 'muted', role: 'status', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [fkFile, el('button', { type: 'button', text: S.fkGo, onclick: function () {
      var f = fkFile.files && fkFile.files[0];
      if (!f) { fkInfo.className = 'err'; fkInfo.textContent = S.fkNeed; return; }
      fkInfo.className = 'muted'; fkInfo.textContent = '...';
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        var sizes = [16, 32, 48, 180, 192, 512], files = {}, pending = sizes.length;
        sizes.forEach(function (sz) {
          var cv = document.createElement('canvas'); cv.width = sz; cv.height = sz;
          var side = Math.min(im.naturalWidth, im.naturalHeight);
          var sx = (im.naturalWidth - side) / 2, sy = (im.naturalHeight - side) / 2;
          cv.getContext('2d').drawImage(im, sx, sy, side, side, 0, 0, sz, sz);
          cv.toBlob(function (blob) {
            blob.arrayBuffer().then(function (buf) {
              files[sz === 180 ? 'apple-touch-icon.png' : 'favicon-' + sz + 'x' + sz + '.png'] = new Uint8Array(buf);
              if (--pending === 0) finish();
            });
          }, 'image/png');
        });
        function finish() {
          files['snippet.html'] = new TextEncoder().encode('<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n');
          var zipped = fflate.zipSync(files, { level: 6 });
          var a = el('a', { href: URL.createObjectURL(new Blob([zipped], { type: 'application/zip' })), download: 'favicon-pack.zip' });
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
          fkInfo.className = 'muted';
          fkInfo.textContent = S.fkDone.replace('{n}', String(sizes.length + 1));
        }
        URL.revokeObjectURL(url);
      };
      im.onerror = function () { URL.revokeObjectURL(url); fkInfo.className = 'err'; fkInfo.textContent = S.fkErr + 'not a readable image'; };
      im.src = url;
    } })]));
    wrap.appendChild(fkInfo);

    /* ---- Passphrase generator UI ---- */
    wrap.appendChild(el('h2', { text: S.ppg }));
    wrap.appendChild(el('p', { class: 'muted', text: S.ppgD }));
    var ppgN = el('input', { class: 'dt', type: 'number', value: '6', min: '3', max: '12', 'aria-label': S.ppgWords, dir: 'ltr', style: 'max-width:5em' });
    var ppgSep = el('input', { class: 'dt', type: 'text', value: '-', maxlength: '3', 'aria-label': S.ppgSep, dir: 'ltr', style: 'max-width:4em' });
    var ppgOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('span', { class: 'muted', text: S.ppgWords }), ppgN, el('span', { class: 'muted', text: S.ppgSep }), ppgSep,
      el('button', { type: 'button', text: S.ppgGo, onclick: function () {
        var r = passPhrase(+ppgN.value, ppgSep.value);
        if (!r.ok) { ppgOut.classList.add('err'); ppgOut.textContent = S.ppgErr + r.err; return; }
        ppgOut.classList.remove('err');
        ppgOut.textContent = r.out + '\n\n' + S.ppgBits.replace('{n}', String(r.bits)).replace('{w}', r.listSize.toLocaleString(langCode));
      } })
    ]));
    wrap.appendChild(ppgOut);

    /* ---- Cron describer UI ---- */
    wrap.appendChild(el('h2', { text: S.crd }));
    wrap.appendChild(el('p', { class: 'muted', text: S.crdD }));
    var crdIn = el('input', { class: 'dt', type: 'text', placeholder: '*/15 9-17 * * MON-FRI', 'aria-label': S.crd, dir: 'ltr', spellcheck: 'false' });
    var crdOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'auto' });
    crdIn.addEventListener('input', function () {
      if (!crdIn.value.trim()) { crdOut.textContent = ''; return; }
      var r = cronDescribe(crdIn.value);
      crdOut.classList.toggle('err', !r.ok);
      crdOut.textContent = r.ok ? r.out : S.crdErr + r.err;
    });
    wrap.appendChild(crdIn);
    wrap.appendChild(crdOut);

    /* ---- JSON ↔ INI / env UI ---- */
    wrap.appendChild(el('h2', { text: S.ini }));
    wrap.appendChild(el('p', { class: 'muted', text: S.iniD }));
    var iniIn = el('textarea', { class: 'dt', placeholder: S.iniPh, 'aria-label': S.ini, dir: 'ltr', spellcheck: 'false' });
    wrap.appendChild(iniIn);
    var iniOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.iniToJSON, onclick: function () {
        var r;
        try { r = iniParse(iniIn.value); } catch (e) { r = { ok: false, err: e.message }; }
        if (!r.ok) { iniOut.classList.add('err'); iniOut.textContent = S.iniErr + r.err; return; }
        iniOut.classList.remove('err');
        iniOut.textContent = JSON.stringify(r.obj, null, 2);
      } }),
      el('button', { type: 'button', text: S.iniToINI, onclick: function () {
        var j; try { j = JSON.parse(iniIn.value); } catch (e) { iniOut.classList.add('err'); iniOut.textContent = S.iniErr + e.message; return; }
        var r = jsonToINI(j);
        iniOut.classList.toggle('err', !r.ok);
        iniOut.textContent = r.ok ? r.out : S.iniErr + r.err;
      } })
    ]));
    wrap.appendChild(iniOut);

    /* ---- robots.txt tester UI ---- */
    wrap.appendChild(el('h2', { text: S.rbt }));
    wrap.appendChild(el('p', { class: 'muted', text: S.rbtD }));
    var rbtRules = el('textarea', { class: 'dt', placeholder: 'User-agent: *\nDisallow: /admin', 'aria-label': S.rbtRules, dir: 'ltr', spellcheck: 'false', rows: '5' });
    var rbtUA = el('input', { class: 'dt', type: 'text', value: 'googlebot', 'aria-label': S.rbtUA, dir: 'ltr', style: 'max-width:12em' });
    var rbtPath = el('input', { class: 'dt', type: 'text', value: '/admin/page', 'aria-label': S.rbtPath, dir: 'ltr', style: 'max-width:12em' });
    var rbtOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('p', { class: 'muted', text: S.rbtRules })); wrap.appendChild(rbtRules);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('span', { class: 'muted', text: S.rbtUA }), rbtUA, el('span', { class: 'muted', text: S.rbtPath }), rbtPath]));
    function rbtRun() {
      if (!rbtRules.value.trim()) { rbtOut.textContent = ''; return; }
      var parsed = robotsParse(rbtRules.value);
      var r = robotsCheck(parsed, rbtUA.value, rbtPath.value);
      rbtOut.classList.remove('err');
      var lines = [(r.allowed ? '✓ ' : '✗ ') + (r.allowed ? S.rbtAllowed : S.rbtBlocked) + ' ' + rbtPath.value + '  (' + rbtUA.value + ')'];
      if (r.rule) lines.push((r.rule.allow ? 'Allow: ' : 'Disallow: ') + (r.rule.path || '(empty)') + '  · ' + S.rbtLine + ' ' + r.rule.line);
      else lines.push('(' + r.note + ')');
      if (parsed.sitemaps.length) lines.push('', 'Sitemap: ' + parsed.sitemaps.join(', '));
      rbtOut.textContent = lines.join('\n');
    }
    [rbtRules, rbtUA, rbtPath].forEach(function (n) { n.addEventListener('input', rbtRun); });
    rbtRun();
    wrap.appendChild(rbtOut);

    /* ---- Open Graph builder UI ---- */
    wrap.appendChild(el('h2', { text: S.og }));
    wrap.appendChild(el('p', { class: 'muted', text: S.ogD }));
    function ogField(label, ph, val) {
      var i = el('input', { class: 'dt', type: 'text', placeholder: ph, value: val || '', 'aria-label': label, dir: 'ltr' });
      return { label: label, input: i };
    }
    var ogTitle = ogField(S.ogTitle, 'My page title');
    var ogDesc = ogField(S.ogDesc, 'One or two sentences about the page');
    var ogUrl = ogField(S.ogUrl, 'https://example.com/page');
    var ogImg = ogField(S.ogImage, 'https://example.com/cover.png');
    var ogSite = ogField(S.ogSite, 'My site');
    var ogTw = ogField(S.ogTwitter, '@handle');
    [ogTitle, ogDesc, ogUrl, ogImg, ogSite, ogTw].forEach(function (f) {
      wrap.appendChild(el('p', { class: 'muted', text: f.label }));
      wrap.appendChild(f.input);
    });
    var ogOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function ogRun() {
      ogOut.textContent = ogTags({ title: ogTitle.input.value, desc: ogDesc.input.value, url: ogUrl.input.value, image: ogImg.input.value, site: ogSite.input.value, twitter: ogTw.input.value });
    }
    [ogTitle, ogDesc, ogUrl, ogImg, ogSite, ogTw].forEach(function (f) { f.input.addEventListener('input', ogRun); });
    ogRun();
    wrap.appendChild(ogOut);

    /* ---- SVG optimizer UI ---- */
    wrap.appendChild(el('h2', { text: S.svgo }));
    wrap.appendChild(el('p', { class: 'muted', text: S.svgoD }));
    var svgoIn = el('textarea', { class: 'dt', placeholder: S.svgoPh, 'aria-label': S.svgo, dir: 'ltr', spellcheck: 'false' });
    var svgoOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var svgoInfo = el('p', { class: 'muted', role: 'status', dir: 'ltr' });
    wrap.appendChild(svgoIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.svgoGo, onclick: function () {
      var r = svgOptimize(svgoIn.value);
      if (!r.ok) { svgoOut.classList.add('err'); svgoOut.textContent = S.svgoErr + r.err; svgoInfo.textContent = ''; return; }
      svgoOut.classList.remove('err');
      svgoOut.textContent = r.out;
      svgoInfo.textContent = S.svgoSaved.replace('{b}', r.saved.toLocaleString(langCode)).replace('{p}', String(r.pct));
    } })]));
    wrap.appendChild(svgoInfo);
    wrap.appendChild(svgoOut);

    /* ---- IPv6 tools UI ---- */
    wrap.appendChild(el('h2', { text: S.ip6 }));
    wrap.appendChild(el('p', { class: 'muted', text: S.ip6D }));
    var ip6In = el('input', { class: 'dt', type: 'text', placeholder: '2001:db8::ff00:42:8329 or 192.168.1.10', 'aria-label': S.ip6, dir: 'ltr', spellcheck: 'false' });
    var ip6Out = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function ip6Run() {
      var v = ip6In.value.trim();
      if (!v) { ip6Out.textContent = ''; return; }
      if (/^[\d.]+$/.test(v)) {
        var m = ipv4ToMapped(v);
        if (!m.ok) { ip6Out.classList.add('err'); ip6Out.textContent = S.ip6Err + m.err; return; }
        ip6Out.classList.remove('err');
        ip6Out.textContent = 'IPv4-mapped: ' + m.mapped + '\nfull: ' + m.full;
        return;
      }
      var r = ipv6Info(v);
      if (!r.ok) { ip6Out.classList.add('err'); ip6Out.textContent = S.ip6Err + r.err; return; }
      ip6Out.classList.remove('err');
      var lines = ['compressed: ' + r.compressed, 'full: ' + r.full];
      if (r.mapped) lines.push('IPv4-mapped: ' + r.mapped);
      if (r.compat) lines.push('IPv4-compatible (deprecated): ' + r.compat);
      ip6Out.textContent = lines.join('\n');
    }
    ip6In.addEventListener('input', ip6Run);
    wrap.appendChild(ip6In);
    wrap.appendChild(ip6Out);

    /* ---- IDN / punycode UI ---- */
    wrap.appendChild(el('h2', { text: S.idn }));
    wrap.appendChild(el('p', { class: 'muted', text: S.idnD }));
    var idnIn = el('input', { class: 'dt', type: 'text', placeholder: 'münchen.de or xn--mnchen-3ya.de', 'aria-label': S.idn, dir: 'ltr', spellcheck: 'false' });
    var idnOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function idnRun() {
      var v = idnIn.value.trim();
      if (!v) { idnOut.textContent = ''; return; }
      if (/xn--/i.test(v)) {
        var d = punycodeToIdn(v);
        idnOut.classList.toggle('err', !d.ok);
        idnOut.textContent = d.ok ? (S.idnIsPuny + '\n' + d.out) : S.idnErr + d.err;
      } else {
        var e = idnToPunycode(v);
        idnOut.classList.toggle('err', !e.ok);
        idnOut.textContent = e.ok ? e.out : S.idnErr + e.err;
      }
    }
    idnIn.addEventListener('input', idnRun);
    wrap.appendChild(idnIn);
    wrap.appendChild(idnOut);

    /* ---- Markdown table converter UI ---- */
    wrap.appendChild(el('h2', { text: S.mdt }));
    wrap.appendChild(el('p', { class: 'muted', text: S.mdtD }));
    var mdtIn = el('textarea', { class: 'dt', placeholder: S.mdtPh, 'aria-label': S.mdt, dir: 'ltr', spellcheck: 'false' });
    wrap.appendChild(mdtIn);
    var mdtOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.mdtToJSON, onclick: function () { show(mdtOut, mdTableToJSON(mdtIn.value), S.mdtErr); } }),
      el('button', { type: 'button', text: S.mdtToCSV, onclick: function () { show(mdtOut, mdTableToCSV(mdtIn.value), S.mdtErr); } }),
      el('button', { type: 'button', text: S.mdtFromJSON, onclick: function () { show(mdtOut, jsonToMdTable(mdtIn.value), S.mdtErr); } })
    ]));
    wrap.appendChild(mdtOut);

    /* ---- File hash / checksum UI ---- */
    wrap.appendChild(el('h2', { text: S.fh }));
    wrap.appendChild(el('p', { class: 'muted', text: S.fhD }));
    var fhFile = el('input', { type: 'file', 'aria-label': S.fhFile });
    var fhAlgo = el('select', { class: 'dt', 'aria-label': 'algorithm' }, ['SHA-256', 'SHA-1', 'SHA-384', 'SHA-512'].map(function (a) { return el('option', { value: a, text: a }); }));
    var fhExpect = el('input', { class: 'dt', type: 'text', placeholder: S.fhExpectPh, 'aria-label': S.fhExpectPh, dir: 'ltr', spellcheck: 'false' });
    var fhOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [fhFile, fhAlgo]));
    wrap.appendChild(fhExpect);
    var fhTicket = 0;
    function fhRun() {
      var f = fhFile.files && fhFile.files[0], current = ++fhTicket;
      if (!f) return;
      fhOut.classList.remove('err'); fhOut.textContent = '…';
      f.arrayBuffer().then(function (buf) {
        return crypto.subtle.digest(fhAlgo.value, buf);
      }).then(function (hash) {
        if (current !== fhTicket) return;
        var b = new Uint8Array(hash), hex = '';
        for (var i = 0; i < b.length; i++) hex += ('0' + b[i].toString(16)).slice(-2);
        var lines = [fhAlgo.value + ': ' + hex, f.name + ' · ' + f.size.toLocaleString(langCode) + ' B'];
        var exp = fhExpect.value.trim().toLowerCase();
        if (exp) lines.push(exp === hex ? S.fhMatch : S.fhNoMatch);
        fhOut.textContent = lines.join('\n');
      }, function (e) { if (current === fhTicket) { fhOut.classList.add('err'); fhOut.textContent = S.fhErr + String((e && e.message) || e); } });
    }
    fhFile.addEventListener('change', fhRun); fhAlgo.addEventListener('change', fhRun); fhExpect.addEventListener('input', fhRun);
    wrap.appendChild(fhOut);

    /* ---- Email header analyzer UI ---- */
    wrap.appendChild(el('h2', { text: S.eh }));
    wrap.appendChild(el('p', { class: 'muted', text: S.ehD }));
    var ehIn = el('textarea', { class: 'dt', placeholder: 'Received: from mail.example.com by mx.example.org; ...\nFrom: a@example.com\nSubject: ...', 'aria-label': S.eh, dir: 'ltr', spellcheck: 'false', rows: '6' });
    var ehOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(ehIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { type: 'button', text: S.ehGo, onclick: function () {
      var r = emailHeadersAnalyze(ehIn.value);
      if (!r.ok) { ehOut.classList.add('err'); ehOut.textContent = S.ehErr + r.err; return; }
      ehOut.classList.remove('err');
      var lines = [];
      ['from', 'to', 'subject', 'date', 'message-id', 'return-path'].forEach(function (k) { if (r.key[k]) lines.push(k + ': ' + r.key[k]); });
      if (Object.keys(r.auth).length) {
        lines.push('', S.ehAuth + ': ' + ['spf', 'dkim', 'dmarc'].map(function (k) { return r.auth[k] ? k.toUpperCase() + ' ' + r.auth[k] : null; }).filter(Boolean).join(' · ') + (r.auth.dkimDomain ? '  (d=' + r.auth.dkimDomain + ')' : ''));
      }
      if (r.hops.length) {
        lines.push('', S.ehHops + ' (' + r.hops.length + ')' + (r.totalDelayS ? ' · ' + S.ehTotal + ' ' + r.totalDelayS + 's' : ''));
        r.hops.forEach(function (hp) {
          lines.push('  ' + hp.from + ' → ' + hp.by + (hp.date ? '  ' + hp.date : '') + (hp.delayS !== null ? '  +' + hp.delayS + 's' : ''));
        });
      }
      ehOut.textContent = lines.join('\n');
    } })]));
    wrap.appendChild(ehOut);

    /* ---- Morse code UI ---- */
    wrap.appendChild(el('h2', { text: S.mor }));
    wrap.appendChild(el('p', { class: 'muted', text: S.morD }));
    var morIn = el('textarea', { class: 'dt', placeholder: 'SOS or ... --- ...', 'aria-label': S.mor, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px' });
    wrap.appendChild(morIn);
    var morOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.morEnc, onclick: function () { morOut.classList.remove('err'); morOut.textContent = morseEncode(morIn.value); } }),
      el('button', { type: 'button', text: S.morDec, onclick: function () { show(morOut, morseDecode(morIn.value), S.morErr); } })
    ]));
    wrap.appendChild(morOut);

    /* ---- Keyboard event inspector UI ---- */
    wrap.appendChild(el('h2', { text: S.kb }));
    wrap.appendChild(el('p', { class: 'muted', text: S.kbD }));
    var kbIn = el('input', { class: 'dt', type: 'text', placeholder: S.kbPh, 'aria-label': S.kb, dir: 'ltr' });
    var kbOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    kbIn.addEventListener('keydown', function (e) {
      e.preventDefault();
      kbOut.textContent = 'key: ' + e.key + '\ncode: ' + e.code + '\nkeyCode (legacy): ' + e.keyCode +
        '\nctrl: ' + e.ctrlKey + '  alt: ' + e.altKey + '  shift: ' + e.shiftKey + '  meta: ' + e.metaKey +
        (e.key.length === 1 ? '\ncodepoint: U+' + e.key.codePointAt(0).toString(16).toUpperCase() : '');
    });
    wrap.appendChild(kbIn);
    wrap.appendChild(kbOut);

    /* ---- Image palette UI ---- */
    wrap.appendChild(el('h2', { text: S.pal }));
    wrap.appendChild(el('p', { class: 'muted', text: S.palD }));
    var palFile = el('input', { type: 'file', accept: 'image/*', 'aria-label': S.palFile });
    var palOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(el('div', { class: 'dtrow' }, [palFile]));
    palFile.addEventListener('change', function () {
      var f = palFile.files && palFile.files[0];
      if (!f) return;
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var w = 100, h = Math.max(1, Math.round(im.naturalHeight * 100 / Math.max(1, im.naturalWidth)));
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h);
        var d = cx.getImageData(0, 0, w, h).data, buckets = {}, i;
        for (i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 128) continue;
          var key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
          if (!buckets[key]) buckets[key] = { n: 0, r: 0, g: 0, b: 0 };
          buckets[key].n++; buckets[key].r += d[i]; buckets[key].g += d[i + 1]; buckets[key].b += d[i + 2];
        }
        var top = Object.keys(buckets).map(function (k) { return buckets[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
        palOut.classList.remove('err');
        palOut.textContent = '';
        if (!top.length) { palOut.textContent = S.palNone; return; }
        top.forEach(function (b) {
          var hex = rgbToHex(Math.round(b.r / b.n), Math.round(b.g / b.n), Math.round(b.b / b.n));
          var row = el('div', { style: 'display:flex;align-items:center;gap:.5em;margin:.15em 0' }, [
            el('span', { style: 'display:inline-block;width:2.2em;height:1.2em;border-radius:3px;border:1px solid #888;background:' + hex }),
            document.createTextNode(hex + '  ·  ' + Math.round(b.n / (w * h) * 100) + '%')
          ]);
          palOut.appendChild(row);
        });
      };
      im.onerror = function () { URL.revokeObjectURL(url); palOut.classList.add('err'); palOut.textContent = S.imgErr + 'not a readable image'; };
      im.src = url;
    });
    wrap.appendChild(palOut);

    /* ---- Colour shade scale UI ---- */
    wrap.appendChild(el('h2', { text: S.shd }));
    wrap.appendChild(el('p', { class: 'muted', text: S.shdD }));
    var shdIn = el('input', { class: 'dt', type: 'text', placeholder: '#3b82f6', 'aria-label': S.shd, dir: 'ltr', spellcheck: 'false' });
    var shdSw = el('div', { class: 'dtrow', style: 'flex-wrap:wrap;gap:.35em' });
    var shdOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var shdMode = 'css';
    var shdCssB = el('button', { type: 'button', text: S.shdCss, onclick: function () { shdMode = 'css'; shdRender(); } });
    var shdTwB = el('button', { type: 'button', text: S.shdTw, onclick: function () { shdMode = 'tw'; shdRender(); } });
    function shdRender() {
      var r = colorScale(shdIn.value || '#3b82f6');
      if (!r.ok) { shdSw.textContent = ''; shdOut.classList.add('err'); shdOut.textContent = r.err; return; }
      shdOut.classList.remove('err');
      shdSw.textContent = '';
      r.stops.forEach(function (st) {
        shdSw.appendChild(el('div', { style: 'text-align:center' }, [
          el('div', { style: 'width:3.2em;height:2em;border-radius:4px;border:1px solid #888;background:' + st.hex }),
          el('div', { class: 'muted', style: 'font-size:.72em', text: String(st.name) })
        ]));
      });
      shdOut.textContent = shdMode === 'css' ? r.css : r.tailwind;
    }
    shdIn.addEventListener('input', shdRender);
    wrap.appendChild(shdIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [shdCssB, shdTwB]));
    wrap.appendChild(shdSw);
    wrap.appendChild(shdOut);
    shdRender();

    /* ---- Cubic-bezier easing editor UI ---- */
    wrap.appendChild(el('h2', { text: S.cb }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cbD }));
    var cbNums = [0.25, 0.1, 0.25, 1].map(function (v) { return el('input', { class: 'dt', type: 'number', step: '0.01', value: String(v), style: 'width:6em', dir: 'ltr', 'aria-label': 'x1 y1 x2 y2' }); });
    var cbSel = el('select', { class: 'dt', 'aria-label': S.cbPresets }, [el('option', { value: '', text: S.cbPresets })].concat(Object.keys(EASINGS).map(function (k) { return el('option', { value: k, text: k }); })));
    var cbTrack = el('div', { style: 'position:relative;height:2.6em;border:1px solid #888;border-radius:6px;margin:.5em 0;overflow:hidden' });
    var cbDot = el('div', { style: 'position:absolute;top:.55em;left:0;width:1.4em;height:1.4em;border-radius:50%;background:#3b82f6' });
    cbTrack.appendChild(cbDot);
    var cbOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function cbVals() { return cbNums.map(function (n) { return parseFloat(n.value); }); }
    function cbShow() {
      var r = bezierCss.apply(null, cbVals());
      cbOut.classList.toggle('err', !r.ok);
      cbOut.textContent = r.ok ? r.css : r.err;
    }
    cbNums.forEach(function (n) { n.addEventListener('input', cbShow); });
    cbSel.addEventListener('change', function () {
      var v = EASINGS[cbSel.value];
      if (v) cbNums.forEach(function (n, i) { n.value = String(v[i]); });
      cbShow();
    });
    var cbAnim = null;
    function cbPlay() {
      var r = bezierCss.apply(null, cbVals());
      if (!r.ok) { cbShow(); return; }
      var v = r.vals, t0 = null;
      if (cbAnim) cancelAnimationFrame(cbAnim);
      var step = function (ts) {
        if (t0 === null) t0 = ts;
        var t = Math.min(1, (ts - t0) / 1200);
        var y = Math.max(-0.1, Math.min(1.1, bezierYatX(v[0], v[1], v[2], v[3], t)));
        cbDot.style.left = 'calc(' + (y * 100) + '% - ' + (y * 1.4) + 'em)';
        if (t < 1) cbAnim = requestAnimationFrame(step);
      };
      cbAnim = requestAnimationFrame(step);
    }
    wrap.appendChild(el('div', { class: 'dtrow' }, cbNums.concat([cbSel, el('button', { type: 'button', text: S.cbPlay, onclick: cbPlay })])));
    wrap.appendChild(cbTrack);
    wrap.appendChild(cbOut);
    cbShow();

    /* ---- IEEE-754 float explorer UI ---- */
    wrap.appendChild(el('h2', { text: S.fx }));
    wrap.appendChild(el('p', { class: 'muted', text: S.fxD }));
    var fxIn = el('input', { class: 'dt', type: 'text', placeholder: '0.1', 'aria-label': S.fx, dir: 'ltr', spellcheck: 'false' });
    var fxBits = el('select', { class: 'dt' }, [el('option', { value: '64', text: S.fx64 }), el('option', { value: '32', text: S.fx32 })]);
    var fxOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function fxShow() {
      if (!fxIn.value.trim()) { fxOut.classList.remove('err'); fxOut.textContent = ''; return; }
      var r = floatExplore(fxIn.value, +fxBits.value);
      if (!r.ok) { show(fxOut, { ok: false, err: r.err }, S.fxErr); return; }
      var clsName = { normal: S.fxNormal, subnormal: S.fxSub, zero: S.fxZero, infinity: S.fxInf, nan: S.fxNan }[r.cls];
      var expAt = r.bits === 64 ? 12 : 9;
      var bitsLabel = r.bitString[0] + ' ' + r.bitString.slice(1, expAt) + ' ' + bwGroupBits(r.bitString.slice(expAt));
      fxOut.classList.remove('err');
      fxOut.textContent = S.fxVal + ': ' + r.value + '\n' + S.fxCls + ': ' + clsName + '\n' +
        S.fxSign + ': ' + r.sign + '    ' + S.fxExp + ': ' + r.exponentRaw + (r.exponentUnbiased !== null ? ' (' + (r.exponentUnbiased >= 0 ? '+' : '') + r.exponentUnbiased + ')' : '') + '\n' +
        S.fxMan + ': ' + (r.mantissa.indexOf('1') >= 0 ? String(BigInt('0b' + r.mantissa)) : '0') + '\n' + r.hex + '\n' + bitsLabel;
    }
    fxIn.addEventListener('input', fxShow);
    fxBits.addEventListener('change', fxShow);
    wrap.appendChild(el('div', { class: 'dtrow' }, [fxIn, fxBits]));
    wrap.appendChild(fxOut);

    /* ---- Bitwise calculator UI ---- */
    wrap.appendChild(el('h2', { text: S.bw }));
    wrap.appendChild(el('p', { class: 'muted', text: S.bwD }));
    var bwA = el('input', { class: 'dt', type: 'text', placeholder: '0b1010 or 0xF0 or 240', 'aria-label': 'a', dir: 'ltr', spellcheck: 'false' });
    var bwB = el('input', { class: 'dt', type: 'text', placeholder: '0b0110 or 12', 'aria-label': 'b', dir: 'ltr', spellcheck: 'false' });
    var bwOp = el('select', { class: 'dt' }, ['and', 'or', 'xor', 'nand', 'nor', 'xnor', 'not', 'shl', 'shr', 'rol', 'ror'].map(function (o) { return el('option', { value: o, text: o.toUpperCase() }); }));
    var bwW = el('select', { class: 'dt' }, [8, 16, 32, 64].map(function (w) {
      var o = el('option', { value: String(w), text: w + '-bit' });
      if (w === 32) o.setAttribute('selected', 'selected');
      return o;
    }));
    var bwOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function bwShow() {
      var r = bitwise(bwOp.value, bwA.value, bwB.value, bwW.value);
      if (!r.ok) { show(bwOut, { ok: false, err: r.err }, S.bwErr); return; }
      bwOut.classList.remove('err');
      bwOut.textContent = 'dec: ' + r.value + '\nhex: ' + r.hex + '\nbin: ' + r.bin;
    }
    [bwA, bwB].forEach(function (n) { n.addEventListener('input', bwShow); });
    [bwOp, bwW].forEach(function (n) { n.addEventListener('change', bwShow); });
    wrap.appendChild(el('div', { class: 'dtrow' }, [bwA, bwOp, bwB, bwW]));
    wrap.appendChild(bwOut);

    /* ---- Hash identifier UI ---- */
    wrap.appendChild(el('h2', { text: S.hsId }));
    wrap.appendChild(el('p', { class: 'muted', text: S.hsIdD }));
    var hsIn = el('input', { class: 'dt', type: 'text', placeholder: '5f4dcc3b5aa765d61d8327deb882cf99', 'aria-label': S.hsId, dir: 'ltr', spellcheck: 'false' });
    var hsOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    hsIn.addEventListener('input', function () {
      var r = identifyHash(hsIn.value);
      if (!r.ok) { hsOut.classList.remove('err'); hsOut.textContent = ''; return; }
      hsOut.classList.remove('err');
      hsOut.textContent = r.candidates.length ? r.candidates.join('\n') : (r.looksUuid ? 'UUID/GUID' : S.hsIdNone);
    });
    wrap.appendChild(hsIn);
    wrap.appendChild(hsOut);

    /* ---- SSH key fingerprint UI ---- */
    wrap.appendChild(el('h2', { text: S.sk }));
    wrap.appendChild(el('p', { class: 'muted', text: S.skD }));
    var skIn = el('textarea', { class: 'dt', placeholder: 'ssh-ed25519 AAAAC3... user@host', 'aria-label': S.sk, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px' });
    var skOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    skIn.addEventListener('input', function () {
      var r = sshParseKey(skIn.value);
      if (!skIn.value.trim()) { skOut.classList.remove('err'); skOut.textContent = ''; return; }
      if (!r.ok) { skOut.classList.add('err'); skOut.textContent = S.skErr + r.err; return; }
      var lines = ['type: ' + r.type + (r.mismatch ? ' (!= ' + r.declared + ')' : '')];
      if (r.bits) lines.push('bits: ' + r.bits);
      if (r.comment) lines.push('comment: ' + r.comment);
      skOut.classList.remove('err');
      skOut.textContent = lines.join('\n') + '\n' + S.skFp + ': …';
      sshFingerprint(r.blob).then(function (f) {
        if (!f.ok) { skOut.textContent = lines.join('\n') + '\n' + S.skErr + f.err; return; }
        skOut.textContent = lines.join('\n') + '\n' + S.skFp + ':\n' + f.fp;
      });
    });
    wrap.appendChild(skIn);
    wrap.appendChild(skOut);

    /* ---- Gzip text UI ---- */
    wrap.appendChild(el('h2', { text: S.gz }));
    wrap.appendChild(el('p', { class: 'muted', text: S.gzD }));
    var gzIn = el('textarea', { class: 'dt', placeholder: S.gz, 'aria-label': S.gz, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px' });
    var gzOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function gzHandle(p, enc) {
      p.then(function (r) {
        if (!r.ok) { gzOut.classList.add('err'); gzOut.textContent = r.err === 'noapi' ? S.gzNoApi : S.gzErr + r.err; return; }
        gzOut.classList.remove('err');
        if (enc) {
          var pct = r.utf8 ? Math.round(r.raw / r.utf8 * 100) : 0;
          gzOut.textContent = r.b64 + '\n\n' + r.utf8 + ' B → ' + r.raw + ' B (' + pct + '%)';
        } else {
          gzOut.textContent = r.out;
        }
      });
    }
    wrap.appendChild(gzIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.gzEnc, onclick: function () { gzHandle(gzipTextEncode(gzIn.value), true); } }),
      el('button', { type: 'button', text: S.gzDec, onclick: function () { gzHandle(gzipTextDecode(gzIn.value), false); } })
    ]));
    wrap.appendChild(gzOut);

    /* ---- SVG placeholder UI ---- */
    wrap.appendChild(el('h2', { text: S.ph }));
    wrap.appendChild(el('p', { class: 'muted', text: S.phD }));
    var phW = el('input', { class: 'dt', type: 'number', value: '640', min: '1', max: '10000', 'aria-label': S.phW, dir: 'ltr', style: 'width:6.5em' });
    var phH = el('input', { class: 'dt', type: 'number', value: '360', min: '1', max: '10000', 'aria-label': S.phH, dir: 'ltr', style: 'width:6.5em' });
    var phBg = el('input', { type: 'color', value: '#cccccc', 'aria-label': S.phBg });
    var phFg = el('input', { type: 'color', value: '#555555', 'aria-label': S.phFg });
    var phTxt = el('input', { class: 'dt', type: 'text', placeholder: S.phTxt, 'aria-label': S.phTxt, dir: 'ltr' });
    var phImg = el('img', { alt: '', style: 'max-width:100%;border:1px solid #888;border-radius:6px;margin:.5em 0' });
    var phOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var phMode = 'svg';
    var phSvgB = el('button', { type: 'button', text: S.phSvg, onclick: function () { phMode = 'svg'; phShow(); } });
    var phUrlB = el('button', { type: 'button', text: S.phUrl, onclick: function () { phMode = 'url'; phShow(); } });
    function phShow() {
      var r = svgPlaceholder({ w: phW.value, h: phH.value, bg: phBg.value, fg: phFg.value, text: phTxt.value });
      if (!r.ok) { phOut.classList.add('err'); phOut.textContent = S.phErr + r.err; return; }
      phOut.classList.remove('err');
      phImg.src = r.dataUrl;
      phOut.textContent = phMode === 'svg' ? r.svg : r.dataUrl;
    }
    [phW, phH, phBg, phFg, phTxt].forEach(function (n) { n.addEventListener('input', phShow); });
    wrap.appendChild(el('div', { class: 'dtrow' }, [phW, phH, phBg, phFg, phTxt]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [phSvgB, phUrlB]));
    wrap.appendChild(phImg);
    wrap.appendChild(phOut);
    phShow();

    /* ---- PWA manifest builder UI ---- */
    wrap.appendChild(el('h2', { text: S.mani }));
    wrap.appendChild(el('p', { class: 'muted', text: S.maniD }));
    var maniName = el('input', { class: 'dt', type: 'text', placeholder: S.maniName, 'aria-label': S.maniName });
    var maniShort = el('input', { class: 'dt', type: 'text', placeholder: S.maniShort, 'aria-label': S.maniShort });
    var maniStart = el('input', { class: 'dt', type: 'text', value: '/', 'aria-label': S.maniStart, dir: 'ltr' });
    var maniDisp = el('select', { class: 'dt', 'aria-label': S.maniDisp }, ['standalone', 'fullscreen', 'minimal-ui', 'browser'].map(function (d) { return el('option', { value: d, text: d }); }));
    var maniTheme = el('input', { type: 'color', value: '#3367d6', 'aria-label': S.maniTheme });
    var maniBg = el('input', { type: 'color', value: '#ffffff', 'aria-label': S.maniBg });
    var maniIcon = el('input', { class: 'dt', type: 'text', placeholder: S.maniIcon, 'aria-label': S.maniIcon, dir: 'ltr' });
    var maniOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function maniShow() {
      var r = buildManifest({ name: maniName.value, short: maniShort.value, startUrl: maniStart.value, display: maniDisp.value, theme: maniTheme.value, bg: maniBg.value, icon: maniIcon.value });
      if (!maniName.value.trim()) { maniOut.classList.remove('err'); maniOut.textContent = ''; return; }
      maniOut.classList.toggle('err', !r.ok);
      maniOut.textContent = r.ok ? 'manifest.json:\n' + r.json + '\n' + r.link : r.err;
    }
    [maniName, maniShort, maniStart, maniIcon].forEach(function (n) { n.addEventListener('input', maniShow); });
    [maniDisp, maniTheme, maniBg].forEach(function (n) { n.addEventListener('change', maniShow); });
    wrap.appendChild(el('div', { class: 'dtrow' }, [maniName, maniShort]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [maniStart, maniDisp, maniTheme, maniBg]));
    wrap.appendChild(maniIcon);
    wrap.appendChild(maniOut);

    /* ---- security.txt UI ---- */
    wrap.appendChild(el('h2', { text: S.st }));
    wrap.appendChild(el('p', { class: 'muted', text: S.stD }));
    var stContact = el('input', { class: 'dt', type: 'text', placeholder: S.stContact, 'aria-label': S.stContact, dir: 'ltr' });
    var stExpires = el('input', { class: 'dt', type: 'text', placeholder: S.stExpires, 'aria-label': S.stExpires, dir: 'ltr' });
    var stPolicy = el('input', { class: 'dt', type: 'text', placeholder: S.stPolicy, 'aria-label': S.stPolicy, dir: 'ltr' });
    var stAck = el('input', { class: 'dt', type: 'text', placeholder: S.stAck, 'aria-label': S.stAck, dir: 'ltr' });
    var stLangs = el('input', { class: 'dt', type: 'text', placeholder: S.stLangs, 'aria-label': S.stLangs, dir: 'ltr' });
    var stOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function stShow() {
      if (!stContact.value.trim() && !stExpires.value.trim()) { stOut.classList.remove('err'); stOut.textContent = ''; return; }
      var r = buildSecurityTxt({ contact: stContact.value, expires: stExpires.value, policy: stPolicy.value, ack: stAck.value, langs: stLangs.value, canonical: location.origin + '/.well-known/security.txt' });
      stOut.classList.toggle('err', !r.ok);
      stOut.textContent = r.ok ? r.txt : S.stErr + r.err;
    }
    [stContact, stExpires, stPolicy, stAck, stLangs].forEach(function (n) { n.addEventListener('input', stShow); });
    wrap.appendChild(el('div', { class: 'dtrow' }, [stContact, stExpires]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [stPolicy, stAck, stLangs]));
    wrap.appendChild(stOut);

    /* ---- Line sorter and list compare UI ---- */
    wrap.appendChild(el('h2', { text: S.ln }));
    wrap.appendChild(el('p', { class: 'muted', text: S.lnD }));
    var lnIn = el('textarea', { class: 'dt', placeholder: 'banana\napple\nitem10\nitem2\napple', 'aria-label': S.ln, dir: 'ltr', spellcheck: 'false', style: 'min-height:90px' });
    var lnBIn = el('textarea', { class: 'dt', placeholder: S.lnB, 'aria-label': S.lnB, dir: 'ltr', spellcheck: 'false', style: 'min-height:60px' });
    var lnOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function lnRun(op) {
      var r = lineOp(op, lnIn.value);
      lnOut.classList.toggle('err', !r.ok);
      lnOut.textContent = r.ok ? r.out + '\n\n(' + r.count + ')' : r.err;
    }
    var lnBtns = [['asc', S.lnAsc], ['desc', S.lnDesc], ['natural', S.lnNat], ['len', S.lnLen], ['rev', S.lnRev], ['shuffle', S.lnShuffle], ['dedupe', S.lnDedupe], ['clean', S.lnClean]]
      .map(function (p) { return el('button', { type: 'button', text: p[1], onclick: function () { lnRun(p[0]); } }); });
    lnBtns.push(el('button', { type: 'button', text: S.lnCmp, onclick: function () {
      var r = lineCompare(lnIn.value, lnBIn.value);
      lnOut.classList.remove('err');
      lnOut.textContent = S.lnOnlyA + ' (' + r.onlyA.length + ')\n' + r.onlyA.join('\n') + '\n\n' +
        S.lnOnlyB + ' (' + r.onlyB.length + ')\n' + r.onlyB.join('\n') + '\n\n' +
        S.lnBoth + ' (' + r.both.length + ')\n' + r.both.join('\n');
    } }));
    wrap.appendChild(lnIn);
    wrap.appendChild(el('div', { class: 'dtrow', style: 'flex-wrap:wrap' }, lnBtns));
    wrap.appendChild(lnBIn);
    wrap.appendChild(lnOut);

    /* ---- Text shadow generator UI ---- */
    wrap.appendChild(el('h2', { text: S.tsh }));
    wrap.appendChild(el('p', { class: 'muted', text: S.tshD }));
    var tsX = el('input', { class: 'dt', type: 'number', value: '2', step: '0.5', 'aria-label': S.tshX, dir: 'ltr', style: 'width:6em' });
    var tsY = el('input', { class: 'dt', type: 'number', value: '2', step: '0.5', 'aria-label': S.tshY, dir: 'ltr', style: 'width:6em' });
    var tsBlur = el('input', { class: 'dt', type: 'number', value: '4', min: '0', step: '0.5', 'aria-label': S.tshBlur, dir: 'ltr', style: 'width:6em' });
    var tsColor = el('input', { type: 'color', value: '#000000', 'aria-label': S.tshColor });
    var tsPrev = el('div', { text: 'Aa إب あ', style: 'font-size:2.2em;margin:.4em 0;text-align:center' });
    var tshOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function tsShow() {
      var r = buildTextShadow({ x: tsX.value, y: tsY.value, blur: tsBlur.value, color: tsColor.value });
      tshOut.classList.toggle('err', !r.ok);
      tshOut.textContent = r.ok ? r.css : r.err;
      if (r.ok) tsPrev.style.textShadow = r.value;
    }
    [tsX, tsY, tsBlur].forEach(function (n) { n.addEventListener('input', tsShow); });
    tsColor.addEventListener('input', tsShow);
    wrap.appendChild(el('div', { class: 'dtrow' }, [tsX, tsY, tsBlur, tsColor]));
    wrap.appendChild(tsPrev);
    wrap.appendChild(tshOut);
    tsShow();

    /* ---- Clip-path generator UI ---- */
    wrap.appendChild(el('h2', { text: S.cp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cpD }));
    var cpSel = el('select', { class: 'dt', 'aria-label': S.cp }, Object.keys(CLIP_SHAPES).map(function (k) { return el('option', { value: k, text: k }); }));
    var cpCustom = el('input', { class: 'dt', type: 'text', placeholder: S.cpCustom + ' polygon(50% 0%, 100% 100%, 0% 100%)', 'aria-label': S.cpCustom, dir: 'ltr', spellcheck: 'false' });
    var cpPrev = el('div', { style: 'width:9em;height:7em;background:linear-gradient(135deg,#3b82f6,#8b5cf6);margin:.4em auto' });
    var cpOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function cpShow() {
      var r = clipPathCss(cpCustom.value.trim() || cpSel.value);
      cpOut.classList.toggle('err', !r.ok);
      cpOut.textContent = r.ok ? r.css : r.err;
      if (r.ok) cpPrev.style.clipPath = r.value;
    }
    cpSel.addEventListener('change', cpShow);
    cpCustom.addEventListener('input', cpShow);
    wrap.appendChild(el('div', { class: 'dtrow' }, [cpSel, cpCustom]));
    wrap.appendChild(cpPrev);
    wrap.appendChild(cpOut);
    cpShow();

    /* ---- HTML table from CSV/JSON UI ---- */
    wrap.appendChild(el('h2', { text: S.ht }));
    wrap.appendChild(el('p', { class: 'muted', text: S.htD }));
    var htIn = el('textarea', { class: 'dt', placeholder: 'name,role\nAnn,dev\nBob,ops', 'aria-label': S.ht, dir: 'ltr', spellcheck: 'false', style: 'min-height:90px' });
    var htCls = el('input', { class: 'dt', type: 'text', placeholder: S.htCls, 'aria-label': S.htCls, dir: 'ltr', style: 'width:14em' });
    var htJson = el('input', { type: 'checkbox', id: 'ht-json', style: 'width:auto' });
    var htOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function htShow() {
      if (!htIn.value.trim()) { htOut.classList.remove('err'); htOut.textContent = ''; return; }
      var r = htmlTable({ src: htIn.value, fmt: htJson.checked ? 'json' : 'csv', cls: htCls.value });
      htOut.classList.toggle('err', !r.ok);
      htOut.textContent = r.ok ? r.html : S.htErr + r.err;
    }
    [htIn, htCls].forEach(function (n) { n.addEventListener('input', htShow); });
    htJson.addEventListener('change', htShow);
    wrap.appendChild(htIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [htCls, el('label', { 'for': 'ht-json' }, [htJson, document.createTextNode(' ' + S.htJson)])]));
    wrap.appendChild(htOut);

    /* ---- SAML decoder UI ---- */
    wrap.appendChild(el('h2', { text: S.saml }));
    wrap.appendChild(el('p', { class: 'muted', text: S.samlD }));
    var samlIn = el('textarea', { class: 'dt', placeholder: 'SAMLResponse=PHNhbWxw... or raw base64', 'aria-label': S.saml, dir: 'ltr', spellcheck: 'false', style: 'min-height:90px' });
    var samlOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    samlIn.addEventListener('input', function () {
      if (!samlIn.value.trim()) { samlOut.classList.remove('err'); samlOut.textContent = ''; return; }
      samlDecode(samlIn.value).then(function (r) {
        if (!r.ok) { samlOut.classList.add('err'); samlOut.textContent = S.samlErr + (r.err === 'noapi' ? S.gzNoApi : r.err); return; }
        var lines = [];
        if (r.issuer) lines.push('Issuer: ' + r.issuer);
        if (r.nameId) lines.push('NameID: ' + r.nameId);
        if (r.notBefore || r.notOnOrAfter) lines.push('Conditions: ' + (r.notBefore || '?') + ' → ' + (r.notOnOrAfter || '?'));
        samlOut.classList.remove('err');
        samlOut.textContent = (lines.length ? lines.join('\n') + '\n\n' : '') + r.xml;
      });
    });
    wrap.appendChild(samlIn);
    wrap.appendChild(samlOut);

    /* ---- Aspect ratio calculator UI ---- */
    wrap.appendChild(el('h2', { text: S.asr }));
    wrap.appendChild(el('p', { class: 'muted', text: S.asrD }));
    var arW = el('input', { class: 'dt', type: 'number', value: '1920', min: '0', step: 'any', 'aria-label': S.asrW, dir: 'ltr', style: 'width:8em' });
    var arH = el('input', { class: 'dt', type: 'number', value: '1080', min: '0', step: 'any', 'aria-label': S.asrH, dir: 'ltr', style: 'width:8em' });
    var asrOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function arShow() {
      var r = aspectRatio(arW.value, arH.value);
      asrOut.classList.toggle('err', !r.ok);
      asrOut.textContent = r.ok ? r.ratio + '  =  ' + r.decimal + '\n' + r.css + '\npadding-top: ' + r.padding : S.asrErr + r.err;
    }
    [arW, arH].forEach(function (n) { n.addEventListener('input', arShow); });
    wrap.appendChild(el('div', { class: 'dtrow' }, [arW, arH]));
    wrap.appendChild(asrOut);
    arShow();

    /* ---- License generator UI ---- */
    wrap.appendChild(el('h2', { text: S.lic }));
    wrap.appendChild(el('p', { class: 'muted', text: S.licD }));
    var licSel = el('select', { class: 'dt' }, [['mit', 'MIT'], ['isc', 'ISC'], ['bsd2', 'BSD 2-Clause'], ['unlicense', 'Unlicense']].map(function (p) { return el('option', { value: p[0], text: p[1] }); }));
    var licName = el('input', { class: 'dt', type: 'text', placeholder: S.licName, 'aria-label': S.licName });
    var licYear = el('input', { class: 'dt', type: 'text', value: String(new Date().getFullYear()), 'aria-label': S.licYear, dir: 'ltr', style: 'width:9em' });
    var licOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function licShow() {
      var r = licenseText(licSel.value, licName.value, licYear.value);
      licOut.classList.toggle('err', !r.ok);
      licOut.textContent = r.ok ? r.out : r.err;
    }
    licSel.addEventListener('change', licShow);
    [licName, licYear].forEach(function (n) { n.addEventListener('input', licShow); });
    wrap.appendChild(el('div', { class: 'dtrow' }, [licSel, licName, licYear]));
    wrap.appendChild(licOut);

    /* ---- px / rem converter UI ---- */
    wrap.appendChild(el('h2', { text: S.pxr }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pxrD }));
    var pxrBase = el('input', { class: 'dt', type: 'number', value: '16', min: '1', step: 'any', 'aria-label': S.pxrBase, dir: 'ltr', style: 'width:7em' });
    var pxrPx = el('input', { class: 'dt', type: 'number', placeholder: S.pxrPx, 'aria-label': S.pxrPx, dir: 'ltr', style: 'width:8em' });
    var pxrRem = el('input', { class: 'dt', type: 'number', placeholder: S.pxrRem, 'aria-label': S.pxrRem, dir: 'ltr', style: 'width:8em', step: 'any' });
    var pxrOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    pxrPx.addEventListener('input', function () {
      var r = pxRem(pxrPx.value, pxrBase.value, 'toRem');
      pxrOut.classList.toggle('err', !r.ok);
      pxrOut.textContent = r.ok ? pxrPx.value + 'px = ' + r.out : r.err;
    });
    pxrRem.addEventListener('input', function () {
      var r = pxRem(pxrRem.value, pxrBase.value, 'toPx');
      pxrOut.classList.toggle('err', !r.ok);
      pxrOut.textContent = r.ok ? pxrRem.value + 'rem = ' + r.out : r.err;
    });
    pxrBase.addEventListener('input', function () { pxrOut.textContent = ''; });
    wrap.appendChild(el('div', { class: 'dtrow' }, [pxrBase, pxrPx, pxrRem]));
    wrap.appendChild(pxrOut);

    /* ---- Border-radius blob UI ---- */
    wrap.appendChild(el('h2', { text: S.blob }));
    wrap.appendChild(el('p', { class: 'muted', text: S.blobD }));
    var blobVals = [30, 70, 70, 30, 30, 30, 70, 70];
    var blobPrev = el('div', { style: 'width:10em;height:8em;background:linear-gradient(135deg,#22c55e,#0ea5e9);margin:.4em auto' });
    var blobOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    var blobSliders = blobVals.map(function (v, i) {
      return el('input', { type: 'range', min: '0', max: '100', value: String(v), 'aria-label': 'r' + (i + 1), style: 'width:9em' });
    });
    function blobShow() {
      var r = blobRadius.apply(null, blobSliders.map(function (sl) { return sl.value; }));
      blobOut.classList.toggle('err', !r.ok);
      blobOut.textContent = r.ok ? r.css : r.err;
      if (r.ok) blobPrev.style.borderRadius = r.value;
    }
    blobSliders.forEach(function (sl) { sl.addEventListener('input', blobShow); });
    wrap.appendChild(el('div', { class: 'dtrow', style: 'flex-wrap:wrap' }, blobSliders));
    wrap.appendChild(blobPrev);
    wrap.appendChild(blobOut);
    blobShow();

    /* ---- Email validator UI ---- */
    wrap.appendChild(el('h2', { text: S.emv }));
    wrap.appendChild(el('p', { class: 'muted', text: S.emvD }));
    var emvIn = el('input', { class: 'dt', type: 'text', placeholder: 'name@example.com', 'aria-label': S.emv, dir: 'ltr', spellcheck: 'false' });
    var emvOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    emvIn.addEventListener('input', function () {
      if (!emvIn.value.trim()) { emvOut.classList.remove('err'); emvOut.textContent = ''; return; }
      var r = emailValidate(emvIn.value);
      emvOut.classList.toggle('err', !r.ok);
      emvOut.textContent = r.ok ? S.emvOk + ': ' + r.local + ' @ ' + r.domain : r.err;
    });
    wrap.appendChild(emvIn);
    wrap.appendChild(emvOut);

    /* ---- HTML to Markdown UI ---- */
    wrap.appendChild(el('h2', { text: S.htm }));
    wrap.appendChild(el('p', { class: 'muted', text: S.htmD }));
    var htmIn = el('textarea', { class: 'dt', placeholder: '<h1>Title</h1>\n<p>Some <strong>bold</strong> text</p>', 'aria-label': S.htm, dir: 'ltr', spellcheck: 'false', style: 'min-height:90px' });
    var htmOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    htmIn.addEventListener('input', function () {
      if (!htmIn.value.trim()) { htmOut.classList.remove('err'); htmOut.textContent = ''; return; }
      var r = htmlToMd(htmIn.value);
      htmOut.classList.toggle('err', !r.ok);
      htmOut.textContent = r.ok ? r.out : S.htmErr + r.err;
    });
    wrap.appendChild(htmIn);
    wrap.appendChild(htmOut);

    /* ---- JSON <-> query string UI ---- */
    wrap.appendChild(el('h2', { text: S.qs }));
    wrap.appendChild(el('p', { class: 'muted', text: S.qsD }));
    var qsIn = el('textarea', { class: 'dt', placeholder: '{"q":"dev tools","page":2}', 'aria-label': S.qs, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px' });
    var qsOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function qsDir() {
      var t = qsIn.value.trim();
      if (!t) { qsOut.classList.remove('err'); qsOut.textContent = ''; return; }
      var r = t[0] === '{' ? jsonToQuery(t) : queryToJson(t);
      qsOut.classList.toggle('err', !r.ok);
      qsOut.textContent = r.ok ? r.out : S.qsErr + r.err;
    }
    qsIn.addEventListener('input', qsDir);
    wrap.appendChild(qsIn);
    wrap.appendChild(qsOut);

    /* ---- EXIF viewer UI ---- */
    wrap.appendChild(el('h2', { text: S.exif }));
    wrap.appendChild(el('p', { class: 'muted', text: S.exifD }));
    var exifFile = el('input', { type: 'file', accept: 'image/jpeg,.jpg,.jpeg', 'aria-label': S.exifFile });
    var exifOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    exifFile.addEventListener('change', function () {
      var f = exifFile.files && exifFile.files[0];
      if (!f) return;
      if (f.size > 50 * 1048576) { exifOut.classList.add('err'); exifOut.textContent = S.exifErr + 'file over 50 MB'; return; }
      var rd = new FileReader();
      rd.onload = function () {
        var r = exifParse(rd.result);
        exifOut.classList.toggle('err', !r.ok);
        if (!r.ok) { exifOut.textContent = S.exifErr + r.err; return; }
        exifOut.textContent = Object.keys(r.fields).map(function (k) {
          var v = r.fields[k];
          return k + ': ' + (Array.isArray(v) ? v.join(', ') : String(v));
        }).join('\n');
      };
      rd.onerror = function () { exifOut.classList.add('err'); exifOut.textContent = S.exifErr + 'cannot read file'; };
      rd.readAsArrayBuffer(f);
    });
    wrap.appendChild(el('div', { class: 'dtrow' }, [exifFile]));
    wrap.appendChild(exifOut);

    /* ---- Code to image UI ---- */
    wrap.appendChild(el('h2', { text: S.c2i }));
    wrap.appendChild(el('p', { class: 'muted', text: S.c2iD }));
    var c2iCode = el('textarea', { class: 'dt', placeholder: 'const hello = "world";', 'aria-label': S.c2i, dir: 'ltr', spellcheck: 'false', style: 'min-height:110px;font-family:ui-monospace,monospace' });
    var c2iTitle = el('input', { class: 'dt', type: 'text', placeholder: S.c2iTitle, 'aria-label': S.c2iTitle, dir: 'ltr' });
    var c2iTheme = el('select', { class: 'dt', 'aria-label': S.c2iTheme }, [['dark', 'dark'], ['light', 'light']].map(function (p) { return el('option', { value: p[0], text: p[1] }); }));
    var c2iLang = el('select', { class: 'dt', 'aria-label': S.c2iLang }, [['js', 'JavaScript'], ['py', 'Python'], ['css', 'CSS'], ['sql', 'SQL']].map(function (p) { return el('option', { value: p[0], text: p[1] }); }));
    var c2iCanvas = el('canvas', { style: 'max-width:100%;border-radius:12px;margin:.5em 0;display:block' });
    var c2iOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function c2iShow() {
      if (!c2iCode.value.trim()) { c2iOut.classList.remove('err'); c2iOut.textContent = ''; c2iCanvas.width = 0; c2iCanvas.height = 0; return; }
      var r = codeImageRender(c2iCanvas, { code: c2iCode.value, title: c2iTitle.value, theme: c2iTheme.value, lang: c2iLang.value, fontSize: 14 });
      c2iOut.classList.toggle('err', !r.ok);
      c2iOut.textContent = r.ok ? r.width + ' × ' + r.height + ' px' : r.err;
    }
    [c2iCode, c2iTitle].forEach(function (n) { n.addEventListener('input', c2iShow); });
    [c2iTheme, c2iLang].forEach(function (n) { n.addEventListener('change', c2iShow); });
    var c2iDlB = el('button', { type: 'button', text: S.c2iDl, onclick: function () {
      if (!c2iCanvas.width) return;
      var a = document.createElement('a');
      a.href = c2iCanvas.toDataURL('image/png');
      a.download = (c2iTitle.value.trim() || 'code') + '.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } });
    wrap.appendChild(c2iCode);
    wrap.appendChild(el('div', { class: 'dtrow' }, [c2iTitle, c2iTheme, c2iLang, c2iDlB]));
    wrap.appendChild(c2iCanvas);
    wrap.appendChild(c2iOut);

    /* ---- CODE128 barcode UI ---- */
    wrap.appendChild(el('h2', { text: S.bc }));
    wrap.appendChild(el('p', { class: 'muted', text: S.bcD }));
    var bcIn = el('input', { class: 'dt', type: 'text', placeholder: 'DEV-TOOLS-128', 'aria-label': S.bc, dir: 'ltr', spellcheck: 'false' });
    var bcShow = el('input', { type: 'checkbox', id: 'bc-show', checked: 'checked', style: 'width:auto' });
    var bcPrev = el('div', { style: 'margin:.4em 0;overflow-x:auto', dir: 'ltr' });
    var bcOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function bcRender() {
      if (!bcIn.value.trim()) { bcPrev.innerHTML = ''; bcOut.classList.remove('err'); bcOut.textContent = ''; return; }
      var r = code128Svg(bcIn.value, { showText: bcShow.checked });
      bcOut.classList.toggle('err', !r.ok);
      if (!r.ok) { bcPrev.innerHTML = ''; bcOut.textContent = S.bcErr + r.err; return; }
      bcPrev.innerHTML = r.svg;
      bcOut.textContent = r.width + ' × ' + r.height + ' px · ' + r.bits.length + ' modules';
    }
    bcIn.addEventListener('input', bcRender);
    bcShow.addEventListener('change', bcRender);
    wrap.appendChild(el('div', { class: 'dtrow' }, [bcIn, el('label', { 'for': 'bc-show' }, [bcShow, document.createTextNode(' ' + S.bcShow)])]));
    wrap.appendChild(bcPrev);
    wrap.appendChild(bcOut);

    /* ---- X.509 certificate inspector UI ---- */
    wrap.appendChild(el('h2', { text: S.xc }));
    wrap.appendChild(el('p', { class: 'muted', text: S.xcD }));
    var xcIn = el('textarea', { class: 'dt', placeholder: '-----BEGIN CERTIFICATE-----\nMIIB...', 'aria-label': S.xc, dir: 'ltr', spellcheck: 'false', style: 'min-height:90px' });
    var xcOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    xcIn.addEventListener('input', function () {
      if (!xcIn.value.trim()) { xcOut.classList.remove('err'); xcOut.textContent = ''; return; }
      var r = x509ParsePem(xcIn.value);
      if (!r.ok) { xcOut.classList.add('err'); xcOut.textContent = S.xcErr + r.err; return; }
      var f = r.fields, lines = [];
      if (f.subject) lines.push('Subject: ' + f.subject);
      if (f.issuer) lines.push('Issuer: ' + f.issuer);
      lines.push('Serial: ' + (f.serial || '?') + '  ·  v' + (f.version || '?'));
      lines.push('Signature: ' + f.sigAlg);
      if (f.keyInfo) lines.push('Public key: ' + f.keyInfo);
      if (f.notBefore || f.notAfter) lines.push('Validity: ' + (f.notBefore || '?') + ' → ' + (f.notAfter || '?'));
      if (f.isCA !== undefined) lines.push('CA: ' + (f.isCA ? 'true' : 'false'));
      if (f.keyUsage && f.keyUsage.length) lines.push('Key usage: ' + f.keyUsage.join(', '));
      if (f.san && f.san.length) lines.push('SANs: ' + f.san.join(', '));
      xcOut.classList.remove('err');
      xcOut.textContent = lines.join('\n') + '\nSHA-256: …';
      x509Fingerprint(r.der, 'SHA-256').then(function (fp) {
        xcOut.textContent = lines.join('\n') + '\nSHA-256:\n' + (fp.ok ? fp.fp : S.xcErr + fp.err);
      });
    });
    wrap.appendChild(xcIn);
    wrap.appendChild(xcOut);

    /* ---- SVG to JSX UI ---- */
    wrap.appendChild(el('h2', { text: S.s2c }));
    wrap.appendChild(el('p', { class: 'muted', text: S.s2cD }));
    var s2cIn = el('textarea', { class: 'dt', placeholder: '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="red"/></svg>', 'aria-label': S.s2c, dir: 'ltr', spellcheck: 'false', style: 'min-height:80px' });
    var s2cName = el('input', { class: 'dt', type: 'text', placeholder: S.s2cName + ' (SvgIcon)', 'aria-label': S.s2cName, dir: 'ltr', style: 'width:14em' });
    var s2cOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function s2cShow() {
      if (!s2cIn.value.trim()) { s2cOut.classList.remove('err'); s2cOut.textContent = ''; return; }
      var r = svgToJsx(s2cIn.value, s2cName.value.trim());
      s2cOut.classList.toggle('err', !r.ok);
      s2cOut.textContent = r.ok ? r.out : S.s2cErr + r.err;
    }
    s2cIn.addEventListener('input', s2cShow);
    s2cName.addEventListener('input', s2cShow);
    wrap.appendChild(s2cIn);
    wrap.appendChild(s2cName);
    wrap.appendChild(s2cOut);

    /* ---- DNS record reference UI ---- */
    wrap.appendChild(el('h2', { text: S.dnsR }));
    wrap.appendChild(el('p', { class: 'muted', text: S.dnsRD }));
    var dnsIn = el('input', { class: 'dt', type: 'search', placeholder: S.cs2Ph, 'aria-label': S.dnsR, dir: 'ltr' });
    var dnsOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function dnsShow() {
      var rows = refFilter(DNS_RECORDS, dnsIn.value);
      dnsOut.textContent = rows.length ? rows.map(function (r) { return r[0] + '\n    ' + r[1]; }).join('\n') : S.cs2None;
    }
    dnsIn.addEventListener('input', dnsShow);
    dnsShow();
    wrap.appendChild(dnsIn);
    wrap.appendChild(dnsOut);


    /* ---- JavaScript formatter (Prettier, lazy-loaded) UI ---- */
    wrap.appendChild(el('h2', { text: S.jsf }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jsfD }));
    var jsfIn = el('textarea', { class: 'dt', placeholder: 'const x={a:1,b:2};', 'aria-label': S.jsf, dir: 'ltr', spellcheck: 'false', style: 'min-height:90px;font-family:ui-monospace,monospace' });
    var jsfOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    function jsfLoad() {
      if (window.prettier && window.prettierPlugins) return Promise.resolve();
      if (window.__jsfLoading) return window.__jsfLoading;
      var files = ['vendor/prettier/standalone.js', 'vendor/prettier/babel.js', 'vendor/prettier/estree.js'];
      window.__jsfLoading = files.reduce(function (p, f) {
        return p.then(function () {
          return new Promise(function (res, rej) {
            var sc = document.createElement('script');
            sc.src = f;
            sc.onload = function () { res(); };
            sc.onerror = function () { rej(new Error('load failed: ' + f)); };
            document.head.appendChild(sc);
          });
        });
      }, Promise.resolve());
      return window.__jsfLoading;
    }
    wrap.appendChild(jsfIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.jsfGo, onclick: function () {
        if (!jsfIn.value.trim()) { jsfOut.classList.remove('err'); jsfOut.textContent = ''; return; }
        jsfOut.classList.remove('err'); jsfOut.textContent = S.jsfLoad;
        jsfLoad().then(function () {
          return window.prettier.format(jsfIn.value, { parser: 'babel', plugins: [window.prettierPlugins.babel, window.prettierPlugins.estree] });
        }).then(function (out) {
          jsfOut.classList.remove('err'); jsfOut.textContent = out;
        }, function (e) {
          jsfOut.classList.add('err'); jsfOut.textContent = S.jsfErr + String((e && e.message) || e);
        });
      } })
    ]));
    wrap.appendChild(jsfOut);

    /* ---- OpenPGP encrypt + detached verify (lazy-loaded OpenPGP.js) UI ---- */
    function pgpLoadLib() {
      if (window.openpgp) return Promise.resolve();
      if (window.__pgpLoading) return window.__pgpLoading;
      window.__pgpLoading = new Promise(function (res, rej) {
        var sc = document.createElement('script');
        sc.src = 'vendor/openpgp/openpgp.min.js';
        sc.onload = function () { res(); };
        sc.onerror = function () { rej(new Error('load failed: vendor/openpgp/openpgp.min.js')); };
        document.head.appendChild(sc);
      });
      return window.__pgpLoading;
    }
    wrap.appendChild(el('h2', { text: S.pge }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pgeD }));
    var pgeKey = el('textarea', { class: 'dt', placeholder: '-----BEGIN PGP PUBLIC KEY BLOCK-----', 'aria-label': S.pgeKey, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px;font-family:ui-monospace,monospace' });
    var pgeMsg = el('textarea', { class: 'dt', placeholder: S.pgeMsg, 'aria-label': S.pgeMsg, spellcheck: 'false', style: 'min-height:70px' });
    var pgeOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(pgeKey);
    wrap.appendChild(pgeMsg);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.pgeGo, onclick: function () {
        if (!pgeKey.value.trim() || !pgeMsg.value) { pgeOut.classList.remove('err'); pgeOut.textContent = ''; return; }
        pgeOut.classList.remove('err'); pgeOut.textContent = S.pgeLoad;
        pgpLoadLib().then(function () {
          return pgpEncrypt(window.openpgp, pgeKey.value.trim(), pgeMsg.value);
        }).then(function (r) {
          if (r.ok) { pgeOut.classList.remove('err'); pgeOut.textContent = r.out; }
          else { pgeOut.classList.add('err'); pgeOut.textContent = S.pgeErr + r.err; }
        }, function (e) {
          pgeOut.classList.add('err'); pgeOut.textContent = S.pgeErr + String((e && e.message) || e);
        });
      } })
    ]));
    wrap.appendChild(pgeOut);
    wrap.appendChild(el('p', { class: 'muted', text: S.pgeLic, style: 'font-size:.8em' }));

    wrap.appendChild(el('h2', { text: S.pgv }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pgvD }));
    var pgvKey = el('textarea', { class: 'dt', placeholder: '-----BEGIN PGP PUBLIC KEY BLOCK-----', 'aria-label': S.pgvKey, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px;font-family:ui-monospace,monospace' });
    var pgvData = el('textarea', { class: 'dt', placeholder: S.pgvData, 'aria-label': S.pgvData, dir: 'ltr', spellcheck: 'false', style: 'min-height:60px' });
    var pgvSig = el('textarea', { class: 'dt', placeholder: '-----BEGIN PGP SIGNATURE-----', 'aria-label': S.pgvSig, dir: 'ltr', spellcheck: 'false', style: 'min-height:70px;font-family:ui-monospace,monospace' });
    var pgvOut = el('div', { class: 'dtout', 'aria-live': 'polite', dir: 'ltr' });
    wrap.appendChild(pgvKey);
    wrap.appendChild(pgvData);
    wrap.appendChild(pgvSig);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { type: 'button', text: S.pgvGo, onclick: function () {
        if (!pgvKey.value.trim() || !pgvSig.value.trim() || !pgvData.value) { pgvOut.classList.remove('err'); pgvOut.textContent = ''; return; }
        pgvOut.classList.remove('err'); pgvOut.textContent = S.pgvLoad;
        pgpLoadLib().then(function () {
          return pgpVerify(window.openpgp, pgvKey.value.trim(), pgvData.value, pgvSig.value.trim());
        }).then(function (r) {
          if (!r.ok) { pgvOut.classList.add('err'); pgvOut.textContent = S.pgvErr + r.err; return; }
          if (r.valid) { pgvOut.classList.remove('err'); pgvOut.textContent = S.pgvOk + (r.keyid ? ' · key ' + r.keyid : ''); }
          else { pgvOut.classList.add('err'); pgvOut.textContent = S.pgvBad; }
        }, function (e) {
          pgvOut.classList.add('err'); pgvOut.textContent = S.pgvErr + String((e && e.message) || e);
        });
      } })
    ]));
    wrap.appendChild(pgvOut);
    wrap.appendChild(el('p', { class: 'muted', text: S.pgeLic, style: 'font-size:.8em' }));

    /* ---- wave-12 cards ---- */
    function w12ta(aria) { return el('textarea', { class: 'dt', placeholder: S.phText, 'aria-label': aria }); }
    function w12out() { return el('div', { class: 'dtout', 'aria-live': 'polite' }); }
    function w12chk(labelText, checked) { var c = el('input', { type: 'checkbox' }); c.checked = !!checked; return { cb: c, node: el('label', { class: 'dtrow', style: 'gap:.35em' }, [c, el('span', { text: labelText })]) }; }

    var wslIn = w12ta(S.wsl), wslOut = w12out();
    wrap.appendChild(el('h2', { text: S.wsl }));
    wrap.appendChild(el('p', { class: 'muted', text: S.wslD }));
    wrap.appendChild(wslIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var r = wsInspect(wslIn.value); wslOut.classList.remove('err'); wslOut.textContent = S.wslRes.replace('{lines}', r.lines).replace('{kind}', r.kind).replace('{crlf}', r.crlf).replace('{lf}', r.lf).replace('{cr}', r.cr).replace('{tabs}', r.tabs).replace('{trailing}', r.trailing); }, text: S.wslBtn }),
      el('button', { onclick: function () { wslOut.classList.remove('err'); wslOut.textContent = wsVisible(wslIn.value); }, text: S.wslShow }),
      el('button', { onclick: function () { wslOut.classList.remove('err'); wslOut.textContent = wsConvert(wslIn.value, 'lf'); }, text: S.wslLf }),
      el('button', { onclick: function () { wslOut.classList.remove('err'); wslOut.textContent = wsConvert(wslIn.value, 'crlf'); }, text: S.wslCrlf })
    ]));
    wrap.appendChild(wslOut);

    var rrpPat = el('input', { class: 'dt', type: 'text', placeholder: S.rrpPat, 'aria-label': S.rrpPat, dir: 'ltr' });
    var rrpFl = el('input', { class: 'dt', type: 'text', placeholder: S.rrpFlags, 'aria-label': S.rrpFlags, dir: 'ltr', style: 'max-width:9em', value: 'g' });
    var rrpRep = el('input', { class: 'dt', type: 'text', placeholder: S.rrpRep, 'aria-label': S.rrpRep, dir: 'ltr' });
    var rrpIn = w12ta(S.rrp), rrpOut = w12out(), rrpCnt = el('p', { class: 'muted' });
    wrap.appendChild(el('h2', { text: S.rrp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.rrpD }));
    wrap.appendChild(rrpPat);
    wrap.appendChild(el('div', { class: 'dtrow' }, [rrpFl, rrpRep]));
    wrap.appendChild(rrpIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var r = rrReplace(rrpIn.value, rrpPat.value, rrpFl.value || 'g', rrpRep.value); show(rrpOut, r, S.rrpErr); rrpCnt.textContent = r.ok ? S.rrpCount.replace('{n}', r.count) : ''; }, text: S.rrpBtn })
    ]));
    wrap.appendChild(rrpOut); wrap.appendChild(rrpCnt);

    var l2cIn = w12ta(S.l2c), l2cOut = w12out();
    var l2cDel = el('input', { class: 'dt', type: 'text', value: ', ', 'aria-label': S.l2cDelim, dir: 'ltr', style: 'max-width:6em' });
    var l2cQ = el('select', { class: 'dt', 'aria-label': S.l2cQuote }, [el('option', { value: 'none', text: S.l2cNo }), el('option', { value: 'single', text: S.l2cSq }), el('option', { value: 'double', text: S.l2cDq })]);
    var l2cSql = w12chk(S.l2cSql, false);
    wrap.appendChild(el('h2', { text: S.l2c }));
    wrap.appendChild(el('p', { class: 'muted', text: S.l2cD }));
    wrap.appendChild(l2cIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [l2cDel, l2cQ, l2cSql.node]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var r = linesToComma(l2cIn.value, { delim: l2cDel.value, quote: l2cQ.value, sqlIn: l2cSql.cb.checked, skipEmpty: true }); show(l2cOut, r, S.l2cErr); }, text: S.l2cTo }),
      el('button', { onclick: function () { var r = commaToLines(l2cIn.value); show(l2cOut, r, S.l2cErr); }, text: S.l2cFrom })
    ]));
    wrap.appendChild(l2cOut);

    var pfxIn = w12ta(S.pfx), pfxOut = w12out();
    var pfxPre = el('input', { class: 'dt', type: 'text', placeholder: S.pfxPre, 'aria-label': S.pfxPre });
    var pfxPost = el('input', { class: 'dt', type: 'text', placeholder: S.pfxPost, 'aria-label': S.pfxPost });
    var pfxNum = w12chk(S.pfxNum, false);
    var pfxStart = el('input', { class: 'dt', type: 'number', value: '1', 'aria-label': S.pfxStart, dir: 'ltr', style: 'max-width:6em' });
    var pfxSep = el('input', { class: 'dt', type: 'text', value: '. ', 'aria-label': S.pfxSep, dir: 'ltr', style: 'max-width:6em' });
    var pfxSkip = w12chk(S.pfxSkip, true);
    wrap.appendChild(el('h2', { text: S.pfx }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pfxD }));
    wrap.appendChild(pfxIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [pfxPre, pfxPost]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [pfxNum.node, pfxStart, pfxSep, pfxSkip.node]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var r = pfxLines(pfxIn.value, { pre: pfxPre.value, post: pfxPost.value, num: pfxNum.cb.checked, start: parseInt(pfxStart.value, 10) || 1, numSep: pfxSep.value, skipEmpty: pfxSkip.cb.checked }); show(pfxOut, r, S.pfxErr); }, text: S.pfxBtn })
    ]));
    wrap.appendChild(pfxOut);

    var wfqIn = w12ta(S.wfq), wfqOut = w12out();
    var wfqMin = el('input', { class: 'dt', type: 'number', value: '1', min: '1', 'aria-label': S.wfqMin, dir: 'ltr', style: 'max-width:6em' });
    var wfqCase = w12chk(S.wfqCase, false);
    wrap.appendChild(el('h2', { text: S.wfq }));
    wrap.appendChild(el('p', { class: 'muted', text: S.wfqD }));
    wrap.appendChild(wfqIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [wfqMin, wfqCase.node, el('button', { onclick: function () { var r = wordFreq(wfqIn.value, { minLen: parseInt(wfqMin.value, 10) || 1, caseSensitive: wfqCase.cb.checked, limit: 200 }); wfqOut.classList.remove('err'); wfqOut.textContent = S.wfqHead.replace('{total}', r.total).replace('{unique}', r.unique).replace('{shown}', r.rows.length) + '\n' + r.rows.map(function (x) { return x[0] + '\t' + x[1]; }).join('\n'); }, text: S.wfqBtn })]));
    wrap.appendChild(wfqOut);

    var diaIn = w12ta(S.dia), diaOut = w12out();
    wrap.appendChild(el('h2', { text: S.dia }));
    wrap.appendChild(el('p', { class: 'muted', text: S.diaD }));
    wrap.appendChild(diaIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { diaOut.classList.remove('err'); diaOut.textContent = stripDiacritics(diaIn.value); }, text: S.diaBtn })]));
    wrap.appendChild(diaOut);

    var smqIn = w12ta(S.smq), smqOut = w12out();
    wrap.appendChild(el('h2', { text: S.smq }));
    wrap.appendChild(el('p', { class: 'muted', text: S.smqD }));
    wrap.appendChild(smqIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { smqOut.classList.remove('err'); smqOut.textContent = smartToStraight(smqIn.value); }, text: S.smqTo }),
      el('button', { onclick: function () { smqOut.classList.remove('err'); smqOut.textContent = straightToSmart(smqIn.value); }, text: S.smqFrom })
    ]));
    wrap.appendChild(smqOut);

    var invIn = w12ta(S.inv), invOut = w12out();
    wrap.appendChild(el('h2', { text: S.inv }));
    wrap.appendChild(el('p', { class: 'muted', text: S.invD }));
    wrap.appendChild(invIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var r = invisScan(invIn.value); invOut.classList.remove('err'); invOut.textContent = r.total === 0 ? S.invNone : S.invFound.replace('{n}', r.total) + '\n' + r.items.map(function (it) { return 'U+' + it.hex + '  ' + it.name + '  x' + it.count; }).join('\n'); }, text: S.invBtn }),
      el('button', { onclick: function () { invOut.classList.remove('err'); invOut.textContent = invisStrip(invIn.value); }, text: S.invStrip })
    ]));
    wrap.appendChild(invOut);

    var fwIn = w12ta(S.fw), fwOut = w12out();
    wrap.appendChild(el('h2', { text: S.fw }));
    wrap.appendChild(el('p', { class: 'muted', text: S.fwD }));
    wrap.appendChild(fwIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { fwOut.classList.remove('err'); fwOut.textContent = fwToHw(fwIn.value); }, text: S.fwTo }),
      el('button', { onclick: function () { fwOut.classList.remove('err'); fwOut.textContent = hwToFw(fwIn.value); }, text: S.fwFrom })
    ]));
    wrap.appendChild(fwOut);

    var dgxIn = w12ta(S.dgx), dgxOut = w12out();
    wrap.appendChild(el('h2', { text: S.dgx }));
    wrap.appendChild(el('p', { class: 'muted', text: S.dgxD }));
    wrap.appendChild(dgxIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { dgxOut.classList.remove('err'); dgxOut.textContent = digitsConvert(dgxIn.value, 'lat'); }, text: S.dgxLat }),
      el('button', { onclick: function () { dgxOut.classList.remove('err'); dgxOut.textContent = digitsConvert(dgxIn.value, 'arb'); }, text: S.dgxArb }),
      el('button', { onclick: function () { dgxOut.classList.remove('err'); dgxOut.textContent = digitsConvert(dgxIn.value, 'per'); }, text: S.dgxPer })
    ]));
    wrap.appendChild(dgxOut);

    var thxIn = w12ta(S.thx), thxOut = w12out();
    var thxUp = w12chk(S.thxUp, false);
    wrap.appendChild(el('h2', { text: S.thx }));
    wrap.appendChild(el('p', { class: 'muted', text: S.thxD }));
    wrap.appendChild(thxIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [thxUp.node,
      el('button', { onclick: function () { show(thxOut, textToHex(thxIn.value, { upper: thxUp.cb.checked }), S.thxErr); }, text: S.thxTo }),
      el('button', { onclick: function () { show(thxOut, hexToText(thxIn.value), S.thxErr); }, text: S.thxFrom })
    ]));
    wrap.appendChild(thxOut);

    var tbnIn = w12ta(S.tbn), tbnOut = w12out();
    wrap.appendChild(el('h2', { text: S.tbn }));
    wrap.appendChild(el('p', { class: 'muted', text: S.tbnD }));
    wrap.appendChild(tbnIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { show(tbnOut, textToBin(tbnIn.value), S.tbnErr); }, text: S.tbnTo }),
      el('button', { onclick: function () { show(tbnOut, binToText(tbnIn.value), S.tbnErr); }, text: S.tbnFrom })
    ]));
    wrap.appendChild(tbnOut);

    var rotIn = w12ta(S.rot), rotOut = w12out();
    var rotN = el('input', { class: 'dt', type: 'number', value: '13', min: '1', max: '25', 'aria-label': S.rotShift, dir: 'ltr', style: 'max-width:6em' });
    wrap.appendChild(el('h2', { text: S.rot }));
    wrap.appendChild(el('p', { class: 'muted', text: S.rotD }));
    wrap.appendChild(rotIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [rotN,
      el('button', { onclick: function () { rotOut.classList.remove('err'); rotOut.textContent = caesar(rotIn.value, parseInt(rotN.value, 10) || 13); }, text: S.rotBtn }),
      el('button', { onclick: function () { rotOut.classList.remove('err'); rotOut.textContent = caesar(rotIn.value, 13); }, text: S.rot13 })
    ]));
    wrap.appendChild(rotOut);

    var qpIn = w12ta(S.qp), qpOut = w12out();
    wrap.appendChild(el('h2', { text: S.qp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.qpD }));
    wrap.appendChild(qpIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { show(qpOut, qpEncode(qpIn.value), S.qpErr); }, text: S.qpEnc }),
      el('button', { onclick: function () { show(qpOut, qpDecode(qpIn.value), S.qpErr); }, text: S.qpDec })
    ]));
    wrap.appendChild(qpOut);

    /* ---- wave-13 cards ---- */
    function w13num(aria, val) { return el('input', { class: 'dt', type: 'text', inputmode: 'decimal', value: val || '', 'aria-label': aria, dir: 'ltr', style: 'max-width:10em' }); }
    function w13sel(aria, opts, def) { var s = el('select', { class: 'dt', 'aria-label': aria }, opts.map(function (o) { var n = el('option', { value: o, text: o }); if (o === def) n.setAttribute('selected', 'selected'); return n; })); return s; }

    var untDim = w13sel(S.untDim, unitDims().concat(['temp']), 'data');
    var untVal = w13num(S.untVal, '1');
    var untFrom = w13sel(S.untFrom, unitList('data'), 'KiB');
    var untTo = w13sel(S.untTo, unitList('data'), 'MiB');
    var untOut = w12out();
    function untRefresh() { var dim = untDim.value; var us = dim === 'temp' ? ['C', 'F', 'K'] : unitList(dim); [untFrom, untTo].forEach(function (sel, si) { sel.innerHTML = ''; us.forEach(function (u) { var o = el('option', { value: u, text: u }); if (u === us[si === 0 ? 0 : Math.min(1, us.length - 1)]) o.setAttribute('selected', 'selected'); sel.appendChild(o); }); }); }
    untDim.addEventListener('change', untRefresh);
    wrap.appendChild(el('h2', { text: S.unt }));
    wrap.appendChild(el('p', { class: 'muted', text: S.uniD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [untDim, untVal, untFrom, el('span', { text: '\u2192' }), untTo]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var v = parseFloat(untVal.value); if (!isFinite(v)) { untOut.classList.add('err'); untOut.textContent = S.untErr; return; } var r = unitConvert(untDim.value, v, untFrom.value, untTo.value); untOut.classList.toggle('err', !r.ok); untOut.textContent = r.ok ? (untVal.value + ' ' + untFrom.value + ' = ' + (+r.out.toPrecision(12)) + ' ' + untTo.value) : S.untErr + r.err; }, text: S.untBtn })
    ]));
    wrap.appendChild(untOut);

    var xferSize = w13num(S.xferSize, '100'), xferSizeU = w13sel(S.xferSize, ['B', 'KB', 'MB', 'GB', 'TB', 'KiB', 'MiB', 'GiB', 'TiB'], 'MiB');
    var xferSpeed = w13num(S.xferSpeed, '100'), xferSpeedU = w13sel(S.xferSpeed, ['Kbit', 'Mbit', 'Gbit'], 'Mbit');
    var xferOut = w12out();
    wrap.appendChild(el('h2', { text: S.xfer }));
    wrap.appendChild(el('p', { class: 'muted', text: S.xferD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [xferSize, xferSizeU]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [xferSpeed, xferSpeedU, el('button', { onclick: function () { var sz = parseFloat(xferSize.value) * (UNITS.data[xferSizeU.value] || 0), sp = parseFloat(xferSpeed.value) * (UNITS.data[xferSpeedU.value] || 0); var r = transferTime(sz, sp); show(xferOut, r.ok ? { ok: true, out: r.human + ' (' + (+r.seconds.toPrecision(6)) + ' s)' } : r, S.xferErr); }, text: S.xferBtn })]));
    wrap.appendChild(xferOut);

    var pctMode = el('select', { class: 'dt', 'aria-label': S.pct }, [el('option', { value: 'of', text: S.pctOf }), el('option', { value: 'what', text: S.pctWhat }), el('option', { value: 'change', text: S.pctChange })]);
    var pctA = w13num(S.pct, ''), pctB = w13num(S.pct, ''), pctOut = w12out();
    wrap.appendChild(el('h2', { text: S.pct }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pctD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [pctMode, pctA, pctB, el('button', { onclick: function () { var a = parseFloat(pctA.value), b = parseFloat(pctB.value); if (!isFinite(a) || !isFinite(b)) { pctOut.classList.add('err'); pctOut.textContent = S.pctErr; return; } var r = pctCalc(pctMode.value, a, b); pctOut.classList.toggle('err', !r.ok); pctOut.textContent = r.ok ? String(+r.out.toPrecision(10)) : S.pctErr + r.err; }, text: S.pctBtn })]));
    wrap.appendChild(pctOut);

    var ntN = w13num(S.numth, ''), ntA = w13num(S.numth, '48'), ntB = w13num(S.numth, '36'), ntOut = w12out();
    wrap.appendChild(el('h2', { text: S.numth }));
    wrap.appendChild(el('p', { class: 'muted', text: S.numthD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [ntN,
      el('button', { onclick: function () { var n = parseInt(ntN.value, 10); if (!Number.isSafeInteger(n)) { ntOut.classList.add('err'); ntOut.textContent = S.numthErr; return; } ntOut.classList.remove('err'); ntOut.textContent = n + (isPrime(n) ? S.numthIsP : S.numthNotP); }, text: S.numthPrime }),
      el('button', { onclick: function () { var n = parseInt(ntN.value, 10); var r = factorize(n); show(ntOut, r.ok ? { ok: true, out: n + ' = ' + r.factors.join(' \u00d7 ') } : r, S.numthErr); }, text: S.numthFact })
    ]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [ntA, ntB,
      el('button', { onclick: function () { try { if (!/^-?\d+$/.test(ntA.value.trim()) || !/^-?\d+$/.test(ntB.value.trim())) throw new Error('x'); ntOut.classList.remove('err'); ntOut.textContent = 'gcd = ' + gcdBig(ntA.value.trim(), ntB.value.trim()) + ' \u00b7 lcm = ' + lcmBig(ntA.value.trim(), ntB.value.trim()); } catch (e) { ntOut.classList.add('err'); ntOut.textContent = S.numthErr; } }, text: S.numthGl })
    ]));
    wrap.appendChild(ntOut);

    var romIn = el('input', { class: 'dt', type: 'text', placeholder: '1994 / MCMXCIV', 'aria-label': S.roman, dir: 'ltr' }), romOut = w12out();
    wrap.appendChild(el('h2', { text: S.roman }));
    wrap.appendChild(el('p', { class: 'muted', text: S.romanD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [romIn,
      el('button', { onclick: function () { show(romOut, toRoman(parseInt(romIn.value, 10)), S.romanErr); }, text: S.romanTo }),
      el('button', { onclick: function () { var r = fromRoman(romIn.value); show(romOut, r.ok ? { ok: true, out: String(r.out) } : r, S.romanErr); }, text: S.romanFrom })
    ]));
    wrap.appendChild(romOut);

    var nwIn = w13num(S.nwords, ''), nwOut = w12out();
    wrap.appendChild(el('h2', { text: S.nwords }));
    wrap.appendChild(el('p', { class: 'muted', text: S.nwordsD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [nwIn, el('button', { onclick: function () { var r = numberToWords(parseInt(nwIn.value.trim(), 10)); show(nwOut, r, S.nwordsErr); }, text: S.nwordsBtn })]));
    wrap.appendChild(nwOut);

    var durIn = el('input', { class: 'dt', type: 'text', placeholder: 'P1DT2H30M', 'aria-label': S.isodur, dir: 'ltr' }), durOut = w12out();
    wrap.appendChild(el('h2', { text: S.isodur }));
    wrap.appendChild(el('p', { class: 'muted', text: S.isodurD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [durIn, el('button', { onclick: function () { var r = isoDurParse(durIn.value); show(durOut, r.ok ? { ok: true, out: isoDurFormat(r) + '  \u00b7  ' + [r.years + 'Y', r.months + 'M', r.weeks + 'W', r.days + 'D', r.hours + 'h', r.minutes + 'm', r.seconds + 's'].join(' ') } : r, S.isodurErr); }, text: S.isodurBtn })]));
    wrap.appendChild(durOut);

    var wkIn = el('input', { class: 'dt', type: 'text', placeholder: 'YYYY-MM-DD', 'aria-label': S.wkday, dir: 'ltr', style: 'max-width:11em' }), wkOut = w12out();
    wrap.appendChild(el('h2', { text: S.wkday }));
    wrap.appendChild(el('p', { class: 'muted', text: S.wkdayD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [wkIn, el('button', { onclick: function () { var r = weekInfo(wkIn.value.trim()); show(wkOut, r.ok ? { ok: true, out: S.wkdayRes.replace('{doy}', r.doy).replace('{days}', r.daysInYear).replace('{week}', r.isoWeek).replace('{year}', r.isoYear).replace('{q}', r.quarter).replace('{leap}', r.leap ? S.wkdayLeap : S.wkdayNoLeap) } : r, S.wkdayErr); }, text: S.wkdayBtn })]));
    wrap.appendChild(wkOut);

    var dfDate = el('input', { class: 'dt', type: 'text', placeholder: '2023-11-14T22:13:20Z', 'aria-label': S.dfmt, dir: 'ltr' });
    var dfFmt = el('input', { class: 'dt', type: 'text', value: '%Y-%m-%d %H:%M:%S', 'aria-label': S.dfmtFmt, dir: 'ltr' });
    var dfmOut = w12out();
    wrap.appendChild(el('h2', { text: S.dfmt }));
    wrap.appendChild(el('p', { class: 'muted', text: S.dfmtD }));
    wrap.appendChild(dfDate);
    wrap.appendChild(el('div', { class: 'dtrow' }, [dfFmt, el('button', { onclick: function () { show(dfmOut, dfmtFormat(dfDate.value.trim(), dfFmt.value), S.dfmtErr); }, text: S.dfmtBtn })]));
    wrap.appendChild(dfmOut);

    var a85In = w12ta(S.a85), a85Out = w12out();
    var a85Var = el('select', { class: 'dt', 'aria-label': S.a85Var }, [el('option', { value: 'a85', text: 'Ascii85 (RFC 1924 / btoa)' }), el('option', { value: 'z85', text: 'Z85 (ZeroMQ)' })]);
    wrap.appendChild(el('h2', { text: S.a85 }));
    wrap.appendChild(el('p', { class: 'muted', text: S.a85D }));
    wrap.appendChild(a85In);
    wrap.appendChild(el('div', { class: 'dtrow' }, [a85Var,
      el('button', { onclick: function () { var r = ascii85Encode(new TextEncoder().encode(a85In.value), a85Var.value === 'z85'); show(a85Out, r, S.a85Err); }, text: S.a85Enc }),
      el('button', { onclick: function () { var r = ascii85Decode(a85In.value, a85Var.value === 'z85'); show(a85Out, r.ok ? { ok: true, out: new TextDecoder('utf-8').decode(r.bytes) } : r, S.a85Err); }, text: S.a85Dec })
    ]));
    wrap.appendChild(a85Out);

    var crcIn = w12ta(S.crc), crcOut = w12out();
    wrap.appendChild(el('h2', { text: S.crc }));
    wrap.appendChild(el('p', { class: 'muted', text: S.crcD }));
    wrap.appendChild(crcIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { var r = checksumText(crcIn.value); crcOut.classList.remove('err'); crcOut.textContent = 'CRC-32: ' + r.crc32 + '\nAdler-32: ' + r.adler32; }, text: S.crcBtn })]));
    wrap.appendChild(crcOut);

    /* ---- wave-14 cards ---- */
    var md5In = w12ta(S.md5), md5Out = w12out();
    wrap.appendChild(el('h2', { text: S.md5 }));
    wrap.appendChild(el('p', { class: 'muted', text: S.md5D }));
    wrap.appendChild(md5In);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { md5Out.classList.remove('err'); md5Out.textContent = md5Hex(md5In.value); }, text: S.md5Btn })]));
    wrap.appendChild(md5Out);

    var sha3In = w12ta(S.sha3), sha3Out = w12out();
    var sha3Alg = el('select', { class: 'dt', 'aria-label': S.sha3Alg }, ['SHA3-256', 'SHA3-512', 'Keccak-256'].map(function (a) { return el('option', { value: a, text: a }); }));
    wrap.appendChild(el('h2', { text: S.sha3 }));
    wrap.appendChild(el('p', { class: 'muted', text: S.sha3D }));
    wrap.appendChild(sha3In);
    wrap.appendChild(el('div', { class: 'dtrow' }, [sha3Alg, el('button', { onclick: function () { var a = sha3Alg.value; sha3Out.classList.remove('err'); sha3Out.textContent = sha3Hex(sha3In.value, a === 'SHA3-512' ? 512 : 256, a === 'Keccak-256'); }, text: S.sha3Btn })]));
    wrap.appendChild(sha3Out);

    var xxhIn = w12ta(S.xxh), xxhOut = w12out();
    wrap.appendChild(el('h2', { text: S.xxh }));
    wrap.appendChild(el('p', { class: 'muted', text: S.xxhD }));
    wrap.appendChild(xxhIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { xxhOut.classList.remove('err'); xxhOut.textContent = 'xxHash32: ' + xxh32(xxhIn.value) + '\nxxHash64: ' + xxh64(xxhIn.value); }, text: S.xxhBtn })]));
    wrap.appendChild(xxhOut);

    var jwtsH = el('input', { class: 'dt', type: 'text', value: '{"alg":"HS256","typ":"JWT"}', 'aria-label': S.jwtsHead, dir: 'ltr' });
    var jwtsP = el('input', { class: 'dt', type: 'text', value: '{"sub":"1234567890","name":"Jane"}', 'aria-label': S.jwtsPay, dir: 'ltr' });
    var jwtsS = el('input', { class: 'dt', type: 'text', placeholder: S.jwtsSec, 'aria-label': S.jwtsSec, dir: 'ltr' });
    var jwtsT = w12ta(S.jwts), jwtsOut = w12out();
    wrap.appendChild(el('h2', { text: S.jwts }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jwtsD }));
    wrap.appendChild(jwtsH); wrap.appendChild(jwtsP); wrap.appendChild(jwtsS);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { jwtSignHs256(jwtsH.value, jwtsP.value, jwtsS.value).then(function (r) { show(jwtsOut, r, S.jwtsErr); }); }, text: S.jwtsSign }),
      el('button', { onclick: function () { jwtVerifyHs256(jwtsT.value, jwtsS.value).then(function (r) { if (!r.ok) { show(jwtsOut, r, S.jwtsErr); return; } jwtsOut.classList.remove('err'); jwtsOut.textContent = r.checked === false ? S.jwtsSkip + (r.alg || '?') : (r.match ? S.jwtsValid : S.jwtsInvalid); }); }, text: S.jwtsVerify })
    ]));
    wrap.appendChild(jwtsT);
    wrap.appendChild(jwtsOut);

    var pkcOut = w12out();
    wrap.appendChild(el('h2', { text: S.pkc }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pkcD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { pkceGenerate().then(function (r) { pkcOut.classList.toggle('err', !r.ok); pkcOut.textContent = r.ok ? 'code_verifier:\n' + r.verifier + '\n\ncode_challenge (' + r.method + '):\n' + r.challenge : S.pkcErr + r.err; }); }, text: S.pkcBtn })]));
    wrap.appendChild(pkcOut);

    var whsS = el('input', { class: 'dt', type: 'text', placeholder: S.whsSec, 'aria-label': S.whsSec, dir: 'ltr' });
    var whsP = w12ta(S.whs), whsH = el('input', { class: 'dt', type: 'text', placeholder: 'sha256=...  or  t=...,v1=...', 'aria-label': S.whs, dir: 'ltr' });
    var whsOut = w12out();
    wrap.appendChild(el('h2', { text: S.whs }));
    wrap.appendChild(el('p', { class: 'muted', text: S.whsD }));
    wrap.appendChild(whsS); wrap.appendChild(whsP); wrap.appendChild(whsH);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { whsigCheck(whsS.value, whsP.value, whsH.value).then(function (r) { if (!r.ok) { show(whsOut, r, S.whsErr); return; } whsOut.classList.remove('err'); whsOut.textContent = (r.match ? S.whsMatch : S.whsNoMatch) + '  [' + r.scheme + ']\n' + S.whsComputed + ' ' + r.computed; }); }, text: S.whsBtn })]));
    wrap.appendChild(whsOut);

    var sriIn = w12ta(S.sri), sriOut = w12out();
    var sriAlg = el('select', { class: 'dt', 'aria-label': S.sriAlg }, ['SHA-384', 'SHA-256', 'SHA-512'].map(function (a) { return el('option', { value: a, text: a }); }));
    wrap.appendChild(el('h2', { text: S.sri }));
    wrap.appendChild(el('p', { class: 'muted', text: S.sriD }));
    wrap.appendChild(sriIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [sriAlg, el('button', { onclick: function () { sriHash(sriIn.value, sriAlg.value).then(function (r) { show(sriOut, r, S.sriErr); }); }, text: S.sriBtn })]));
    wrap.appendChild(sriOut);

    var htpU = el('input', { class: 'dt', type: 'text', placeholder: S.htpUser, 'aria-label': S.htpUser, dir: 'ltr', style: 'max-width:12em' });
    var htpP = el('input', { class: 'dt', type: 'password', placeholder: S.htpPass, 'aria-label': S.htpPass, dir: 'ltr', style: 'max-width:12em' });
    var htpC = el('select', { class: 'dt', 'aria-label': S.htpCost }, [10, 11, 12, 13, 14].map(function (c) { var o = el('option', { value: String(c), text: S.htpCost + ' ' + c }); if (c === 12) o.setAttribute('selected', 'selected'); return o; }));
    var htpOut = w12out();
    wrap.appendChild(el('h2', { text: S.htp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.htpD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [htpU, htpP, htpC,
      el('button', { onclick: function () { var bc = (typeof bcrypt !== 'undefined') ? bcrypt : null; if (!bc) { htpOut.classList.add('err'); htpOut.textContent = S.htpErr + 'bcrypt not loaded'; return; } if (!htpU.value || !htpP.value) { htpOut.classList.add('err'); htpOut.textContent = S.htpNeed; return; } htpOut.classList.remove('err'); htpOut.textContent = S.htpBusy; setTimeout(function () { try { htpOut.textContent = htpU.value + ':' + bc.hashSync(htpP.value, bc.genSaltSync(+htpC.value)); } catch (e) { htpOut.classList.add('err'); htpOut.textContent = S.htpErr + e; } }, 30); }, text: S.htpBtn })
    ]));
    wrap.appendChild(htpOut);

    var pemIn = w12ta(S.pemd), pemOut = w12out();
    var pemLbl = el('input', { class: 'dt', type: 'text', value: 'CERTIFICATE', 'aria-label': S.pemdLbl, dir: 'ltr', style: 'max-width:14em' });
    wrap.appendChild(el('h2', { text: S.pemd }));
    wrap.appendChild(el('p', { class: 'muted', text: S.pemdD }));
    wrap.appendChild(pemIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [pemLbl,
      el('button', { onclick: function () { var r = pemUnwrap(pemIn.value); show(pemOut, r.ok ? { ok: true, out: S.pemdLabel + ' ' + r.label + '\n' + r.der } : r, S.pemdErr); }, text: S.pemdUnwrap }),
      el('button', { onclick: function () { show(pemOut, pemWrap64(pemLbl.value.toUpperCase() || 'CERTIFICATE', pemIn.value), S.pemdErr); }, text: S.pemdWrap })
    ]));
    wrap.appendChild(pemOut);

    var secIn = w12ta(S.sech), secOut = w12out();
    wrap.appendChild(el('h2', { text: S.sech }));
    wrap.appendChild(el('p', { class: 'muted', text: S.sechD }));
    wrap.appendChild(secIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { var r = sechCheck(secIn.value); secOut.classList.remove('err'); secOut.textContent = S.sechScore.replace('{g}', r.good).replace('{t}', r.total) + '\n' + r.findings.map(function (f) { return (f.ok ? '\u2713 ' : '\u2717 ') + f.name + (f.note ? '  (' + f.note + ')' : ''); }).join('\n'); }, text: S.sechBtn })]));
    wrap.appendChild(secOut);

    var cspInputs = {};
    wrap.appendChild(el('h2', { text: S.cspb }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cspbD }));
    CSP_DIRECTIVES.forEach(function (d) { cspInputs[d] = el('input', { class: 'dt', type: 'text', placeholder: "'self'", 'aria-label': d, dir: 'ltr' }); wrap.appendChild(el('label', { class: 'muted', style: 'display:block;margin:.2em 0;font-size:.85em' }, [el('span', { text: d + '  ' }), cspInputs[d]])); });
    var cspUp = w12chk(S.cspbUp, false), cspMix = w12chk(S.cspbMix, false), cspOut = w12out();
    wrap.appendChild(el('div', { class: 'dtrow' }, [cspUp.node, cspMix.node,
      el('button', { onclick: function () { var rules = {}; CSP_DIRECTIVES.forEach(function (d) { var v = cspInputs[d].value.trim(); if (v) rules[d] = v.split(/\s+/); }); var r = cspBuild(rules, { upgrade: cspUp.cb.checked, blockMixed: cspMix.cb.checked }); cspOut.classList.remove('err'); cspOut.textContent = r.out || S.cspbEmpty; }, text: S.cspbBtn })
    ]));
    wrap.appendChild(cspOut);

    /* ---- wave-15 cards ---- */
    var uapIn = el('input', { class: 'dt', type: 'text', placeholder: 'Mozilla/5.0 ...', 'aria-label': S.uap, dir: 'ltr' });
    var uapOut = w12out();
    wrap.appendChild(el('h2', { text: S.uap }));
    wrap.appendChild(el('p', { class: 'muted', text: S.uapD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [uapIn, el('button', { onclick: function () { var r = uaParse(uapIn.value); uapOut.classList.toggle('err', !r.ok); uapOut.textContent = r.ok ? (S.uapBrowser + ' ' + r.browser + (r.version ? ' ' + r.version : '') + '\n' + S.uapOs + ' ' + r.os + '\n' + S.uapDevice + ' ' + r.device + '\n' + S.uapEngine + ' ' + r.engine) : S.uapErr + r.err; }, text: S.uapBtn })]));
    wrap.appendChild(uapOut);

    var prtIn = el('input', { class: 'dt', type: 'text', placeholder: S.prtPh, 'aria-label': S.prt, dir: 'ltr' });
    var prtOut = w12out();
    wrap.appendChild(el('h2', { text: S.prt }));
    wrap.appendChild(el('p', { class: 'muted', text: S.prtD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [prtIn, el('button', { onclick: function () { var r = portFilter(prtIn.value); prtOut.classList.remove('err'); prtOut.textContent = r.rows.length ? r.rows.map(function (p) { return p[0] + '\t' + p[1]; }).join('\n') : S.prtNone; }, text: S.prtBtn })]));
    wrap.appendChild(prtOut);

    var spfInc = el('input', { class: 'dt', type: 'text', placeholder: 'include domains, e.g. _spf.google.com', 'aria-label': S.spfbInc, dir: 'ltr' });
    var spfIp4 = el('input', { class: 'dt', type: 'text', placeholder: 'IPv4 addresses, space separated', 'aria-label': S.spfbIp4, dir: 'ltr' });
    var spfMx = w12chk('mx', true), spfA = w12chk('a', false);
    var spfAll = el('select', { class: 'dt', 'aria-label': S.spfbAll }, [el('option', { value: '-', text: '-all (fail)' }), el('option', { value: '~', text: '~all (softfail)' }), el('option', { value: '?', text: '?all (neutral)' })]);
    var spfChk = w12ta(S.spfb), spfOut = w12out();
    wrap.appendChild(el('h2', { text: S.spfb }));
    wrap.appendChild(el('p', { class: 'muted', text: S.spfbD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [spfInc, spfIp4, spfMx.node, spfA.node, spfAll]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var r = spfBuild({ includes: spfInc.value.trim().split(/\s+/).filter(Boolean), ip4: spfIp4.value.trim().split(/\s+/).filter(Boolean), mx: spfMx.cb.checked, a: spfA.cb.checked, allPolicy: spfAll.value }); show(spfOut, r, S.spfbErr); }, text: S.spfbBuild }),
      el('button', { onclick: function () { var r = spfCheck(spfChk.value); spfOut.classList.remove('err'); spfOut.textContent = (r.issues.length ? r.issues.join('\n') : S.spfbOk) + '\n' + S.spfbLookups + ' ' + r.lookups + ' / 10'; }, text: S.spfbCheck })
    ]));
    wrap.appendChild(spfChk);
    wrap.appendChild(spfOut);

    var dmcP = el('select', { class: 'dt', 'aria-label': S.dmcPol }, ['none', 'quarantine', 'reject'].map(function (p) { return el('option', { value: p, text: p }); }));
    var dmcRua = el('input', { class: 'dt', type: 'text', placeholder: 'mailto:dmarc@example.com', 'aria-label': S.dmcRua, dir: 'ltr' });
    var dmcOut = w12out();
    wrap.appendChild(el('h2', { text: S.dmc }));
    wrap.appendChild(el('p', { class: 'muted', text: S.dmcD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [dmcP, dmcRua, el('button', { onclick: function () { var r = dmarcBuild({ policy: dmcP.value, rua: dmcRua.value.trim() }); show(dmcOut, r, S.dmcErr); }, text: S.dmcBtn })]));
    wrap.appendChild(dmcOut);

    var corsO = el('input', { class: 'dt', type: 'text', value: '*', 'aria-label': 'origin', dir: 'ltr', style: 'max-width:14em' });
    var corsM = el('input', { class: 'dt', type: 'text', placeholder: 'GET, POST', 'aria-label': S.corsbM, dir: 'ltr' });
    var corsH = el('input', { class: 'dt', type: 'text', placeholder: 'Content-Type, Authorization', 'aria-label': S.corsbH, dir: 'ltr' });
    var corsC = w12chk(S.corsbC, false);
    var corsOut = w12out();
    wrap.appendChild(el('h2', { text: S.corsb }));
    wrap.appendChild(el('p', { class: 'muted', text: S.corsbD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [corsO, corsM, corsH, corsC.node]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { var r = corsBuild({ origin: corsO.value.trim(), methods: corsM.value.trim(), headers: corsH.value.trim(), credentials: corsC.cb.checked }); corsOut.classList.remove('err'); corsOut.textContent = r.out + (r.warn ? '\n\u26a0 ' + r.warn : ''); }, text: S.corsbBtn })]));
    wrap.appendChild(corsOut);

    var cchMax = el('input', { class: 'dt', type: 'number', placeholder: 'max-age (s)', 'aria-label': 'max-age', dir: 'ltr', style: 'max-width:9em' });
    var cchBoxes = {};
    var cchRow = el('div', { class: 'dtrow', style: 'flex-wrap:wrap' });
    ['no-cache', 'no-store', 'public', 'private', 'immutable', 'must-revalidate'].forEach(function (d) { var w = w12chk(d, false); cchBoxes[d] = w.cb; cchRow.appendChild(w.node); });
    var cchParseIn = el('input', { class: 'dt', type: 'text', placeholder: 'no-cache, max-age=3600', 'aria-label': S.cch, dir: 'ltr' });
    var cchOut = w12out();
    wrap.appendChild(el('h2', { text: S.cch }));
    wrap.appendChild(el('p', { class: 'muted', text: S.cchD }));
    wrap.appendChild(cchRow);
    wrap.appendChild(el('div', { class: 'dtrow' }, [cchMax,
      el('button', { onclick: function () { var o = { maxAge: cchMax.value }; Object.keys(cchBoxes).forEach(function (k) { o[k] = cchBoxes[k].checked; }); show(cchOut, ccBuild(o), S.cchErr); }, text: S.cchBuild })
    ]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [cchParseIn,
      el('button', { onclick: function () { var r = ccParse(cchParseIn.value); cchOut.classList.remove('err'); cchOut.textContent = r.directives.join('\n') + (r.issues.length ? '\n\u26a0 ' + r.issues.join('\n\u26a0 ') : ''); }, text: S.cchParse })
    ]));
    wrap.appendChild(cchOut);

    var baU = el('input', { class: 'dt', type: 'text', placeholder: S.bauthUser, 'aria-label': S.bauthUser, dir: 'ltr', style: 'max-width:12em' });
    var baP = el('input', { class: 'dt', type: 'password', placeholder: S.bauthPass, 'aria-label': S.bauthPass, dir: 'ltr', style: 'max-width:12em' });
    var baT = el('input', { class: 'dt', type: 'text', placeholder: S.bauthTok, 'aria-label': S.bauthTok, dir: 'ltr' });
    var baOut = w12out();
    wrap.appendChild(el('h2', { text: S.bauth }));
    wrap.appendChild(el('p', { class: 'muted', text: S.bauthD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [baU, baP, el('button', { onclick: function () { show(baOut, basicAuthHeader(baU.value, baP.value), S.bauthErr); }, text: S.bauthBasic })]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [baT, el('button', { onclick: function () { baOut.classList.remove('err'); baOut.textContent = baT.value.trim() ? 'Authorization: Bearer ' + baT.value.trim() : S.bauthNeed; }, text: S.bauthBearer })]));
    wrap.appendChild(baOut);

    var ckIn = el('input', { class: 'dt', type: 'text', placeholder: 'sid=abc; Path=/; HttpOnly', 'aria-label': S.ck, dir: 'ltr' });
    var ckName = el('input', { class: 'dt', type: 'text', placeholder: S.ckName, 'aria-label': S.ckName, dir: 'ltr', style: 'max-width:9em' });
    var ckVal = el('input', { class: 'dt', type: 'text', placeholder: S.ckVal, 'aria-label': S.ckVal, dir: 'ltr', style: 'max-width:9em' });
    var ckPath = el('input', { class: 'dt', type: 'text', placeholder: '/ ', 'aria-label': 'Path', dir: 'ltr', style: 'max-width:7em' });
    var ckS = w12chk('Secure', true), ckH = w12chk('HttpOnly', true);
    var ckSS = el('select', { class: 'dt', 'aria-label': 'SameSite' }, ['', 'Strict', 'Lax', 'None'].map(function (x) { return el('option', { value: x, text: x ? 'SameSite=' + x : 'SameSite: off' }); }));
    var ckOut = w12out();
    wrap.appendChild(el('h2', { text: S.ck }));
    wrap.appendChild(el('p', { class: 'muted', text: S.ckD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [ckIn, el('button', { onclick: function () { var r = cookieParse(ckIn.value); if (!r.ok) { show(ckOut, r, S.ckErr); return; } ckOut.classList.remove('err'); ckOut.textContent = r.name + ' = ' + r.value + '\n' + Object.keys(r.attrs).map(function (k) { return k + (r.attrs[k] === true ? '' : ' = ' + r.attrs[k]); }).join('\n'); }, text: S.ckParse })]));
    wrap.appendChild(el('div', { class: 'dtrow' }, [ckName, ckVal, ckPath, ckS.node, ckH.node, ckSS,
      el('button', { onclick: function () { show(ckOut, cookieBuild({ name: ckName.value.trim(), value: ckVal.value, path: ckPath.value.trim(), secure: ckS.cb.checked, httpOnly: ckH.cb.checked, sameSite: ckSS.value }), S.ckErr); }, text: S.ckBuild })
    ]));
    wrap.appendChild(ckOut);

    var smpIn = w12ta(S.smp), smpOut = w12out();
    wrap.appendChild(el('h2', { text: S.smp }));
    wrap.appendChild(el('p', { class: 'muted', text: S.smpD }));
    wrap.appendChild(smpIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var urls = smpIn.value.split(/\r?\n/).map(function (u) { return { loc: u.trim() }; }).filter(function (u) { return u.loc; }); if (!urls.length) { smpOut.classList.add('err'); smpOut.textContent = S.smpNeed; return; } show(smpOut, sitemapBuild(urls), S.smpErr); }, text: S.smpBuild }),
      el('button', { onclick: function () { var r = sitemapParse(smpIn.value); smpOut.classList.remove('err'); smpOut.textContent = S.smpFound.replace('{n}', r.count) + (r.issues.length ? '\n\u26a0 ' + r.issues.join('\n\u26a0 ') : '\n' + r.urls.slice(0, 50).join('\n')); }, text: S.smpCheck })
    ]));
    wrap.appendChild(smpOut);

    var obiIn = el('input', { class: 'dt', type: 'text', placeholder: '5f9b2e3c4d5e6f7890abcdef', 'aria-label': S.obid, dir: 'ltr' });
    var obiOut = w12out();
    wrap.appendChild(el('h2', { text: S.obid }));
    wrap.appendChild(el('p', { class: 'muted', text: S.obidD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [obiIn, el('button', { onclick: function () { var r = objIdParse(obiIn.value); show(obiOut, r.ok ? { ok: true, out: S.obidCreated + ' ' + r.date + '\n' + S.obidRand + ' ' + r.random + '\n' + S.obidCtr + ' ' + r.counter } : r, S.obidErr); }, text: S.obidBtn })]));
    wrap.appendChild(obiOut);

    var snIn = el('input', { class: 'dt', type: 'text', placeholder: '175928847299117063', 'aria-label': S.snowf, dir: 'ltr' });
    var snEp = el('select', { class: 'dt', 'aria-label': S.snowfEpoch }, [el('option', { value: 'discord', text: 'Discord' }), el('option', { value: 'twitter', text: 'Twitter/X' })]);
    var snOut = w12out();
    wrap.appendChild(el('h2', { text: S.snowf }));
    wrap.appendChild(el('p', { class: 'muted', text: S.snowfD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [snIn, snEp, el('button', { onclick: function () { var r = snowDecode(snIn.value, snEp.value); show(snOut, r.ok ? { ok: true, out: S.snowfCreated + ' ' + r.date + '\nworker ' + r.worker + ' \u00b7 process ' + r.process + ' \u00b7 increment ' + r.increment } : r, S.snowfErr); }, text: S.snowfBtn })]));
    wrap.appendChild(snOut);

    var alogIn = w12ta(S.alog), alogOut = w12out();
    wrap.appendChild(el('h2', { text: S.alog }));
    wrap.appendChild(el('p', { class: 'muted', text: S.alogD }));
    wrap.appendChild(alogIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [el('button', { onclick: function () { var r = alogAnalyze(alogIn.value); alogOut.classList.remove('err'); function fmt(t) { return t.map(function (x) { return '  ' + x[1] + '\t' + x[0]; }).join('\n'); }
      alogOut.textContent = S.alogTotal.replace('{n}', r.total).replace('{b}', r.bad) + '\n' + S.alogIps + '\n' + fmt(r.topIps) + '\n' + S.alogPaths + '\n' + fmt(r.topPaths) + '\n' + S.alogStatus + '\n' + fmt(r.statuses) + '\n' + S.alogMethods + '\n' + fmt(r.methods); }, text: S.alogBtn })]));
    wrap.appendChild(alogOut);

    var jlwIn = w12ta(S.jlw), jlwOut = w12out();
    wrap.appendChild(el('h2', { text: S.jlw }));
    wrap.appendChild(el('p', { class: 'muted', text: S.jlwD }));
    wrap.appendChild(jlwIn);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { var r = jsonlValidate(jlwIn.value); jlwOut.classList.remove('err'); jlwOut.textContent = S.jlwRes.replace('{v}', r.valid).replace('{e}', r.errors.length) + (r.errors.length ? '\n' + r.errors.map(function (x) { return S.jlwLine + ' ' + x.line + ': ' + x.msg; }).join('\n') : ''); }, text: S.jlwBtn }),
      el('button', { onclick: function () { var r = jsonlValidate(jlwIn.value); jlwOut.classList.remove('err'); jlwOut.textContent = r.pretty || S.jlwNone; }, text: S.jlwPretty })
    ]));
    wrap.appendChild(jlwOut);

    var disposeScratch = wb.addScratch(wrap, el, S);

    /* Group the per-tool nodes into filterable sections, then add the live search box. */
    var kids = Array.prototype.slice.call(wrap.children);
    var secs = [], cur = null;
    for (var ci = 2; ci < kids.length; ci++) {
      var n = kids[ci];
      if (n.tagName === 'H2') { cur = [n]; secs.push(cur); }
      else if (cur) cur.push(n);
    }
    wrap.innerHTML = '';
    wrap.appendChild(kids[0]); wrap.appendChild(kids[1]);
    var noRes = el('p', { class: 'muted', text: S.noMatch, style: 'display:none' });
    var searchIn = el('input', { type: 'search', placeholder: S.search, 'aria-label': S.search });
    var clxIdx = [4, 6, 10, 25, 27, 28, 43, 45, 46], clxMode = { kind: 'all', i: -1 };
    var clxHead = el('h1', { text: S.clxTitle, style: 'display:none;font-size:1.4rem;margin:.6em 0 .2em' }), clxBack = el('a', { href: '#', text: '\u2190 ' + S.clxBack, style: 'display:none' });
    var clxMenu = el('details', { class: 'dtmenu' }), clxNav = el('nav', { class: 'dtnav', 'aria-label': S.clxTitle });
    var clxAllMenu = el('details', { class: 'dtmenu' }), clxAllList = el('div', { class: 'dtmenulist' });
    clxAllMenu.appendChild(el('summary', { text: S.clxBack + ' \u25be' })); clxAllMenu.appendChild(clxAllList); clxNav.appendChild(clxAllMenu);
    [clxAllMenu, clxMenu].forEach(function (m, mi) { m.addEventListener('toggle', function () { if (m.open) (mi ? clxAllMenu : clxMenu).removeAttribute('open'); }); });
    clxMenu.appendChild(el('summary', { text: S.clxTitle + ' \u25be' }));
    var clxList = el('div', { class: 'dtmenulist' }); clxList.appendChild(el('a', { href: '#calculators', text: S.clxAll }));
    clxMenu.appendChild(clxList); clxNav.appendChild(clxMenu);
    clxNav.appendChild(el('a', { href: '#chain', text: S.chn }));
    clxNav.appendChild(el('a', { href: '#session-redactor', text: S.srTitle }));
    clxNav.appendChild(el('a', { href: '#javascript', text: S.wbJs }));
    clxNav.appendChild(el('a', { href: '#sqlite', text: S.wbSql })); wrap.appendChild(clxNav); wrap.appendChild(clxHead); wrap.appendChild(clxBack);
    wrap.appendChild(searchIn); wrap.appendChild(noRes);
    secs.push(window.LocalProjects.studioUI(langCode), window.LocalProjects.gitUI(langCode), window.LocalProjects.recipesUI(langCode));
    secs.push(window.DevHandoffUI(langCode, el));
    secs.push(window.DevRagUI(langCode, el));
    var secDivs = [];
    var favs = loadFavs();
    secs.forEach(function (nodes, i) {
      var d = el('div', { class: 'dtsec', 'data-search': (nodes.some(function (node) { return node.id === 'handoff-original'; }) ? 'context compaction handoff summary lost instructions agent memory audit transfer تلخيص سياق تسليم تعليمات' : nodes.some(function (node) { return node.id === 'rag-evidence-source'; }) ? 'rag retrieval evidence trace context truncation packing ai chunk اقتباس استرجاع أدلة سياق' : (TOOLS_META[i] || {}).search || '') + ' ' + (nodes[0].textContent || '') });
      nodes.forEach(function (x) { d.appendChild(x); });
      // copy button after every output box
      Array.prototype.slice.call(d.querySelectorAll('.dtout')).forEach(function (o) {
        if (o.id === 'lp-md-preview') return;
        var cb = el('button', { class: 'dtcopy', type: 'button', text: S.copy });
        cb.addEventListener('click', function () {
          var txt = o.innerText || o.textContent || '';
          var done = function () { cb.textContent = S.copied; setTimeout(function () { cb.textContent = S.copy; }, 1200); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () {});
          else { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} document.body.removeChild(ta); }
        });
        o.parentNode.insertBefore(cb, o.nextSibling);
      });
      // pin button in the heading
      var h = d.querySelector('h2');
      var pb = el('button', { class: 'dtpin', type: 'button', 'aria-pressed': favs.indexOf(i) >= 0 ? 'true' : 'false', text: favs.indexOf(i) >= 0 ? '\u2605 ' + S.unfav : '\u2606 ' + S.fav });
      pb.addEventListener('click', function () {
        var k = favs.indexOf(i);
        if (k >= 0) favs.splice(k, 1); else favs.push(i);
        saveFavs(favs);
        pb.setAttribute('aria-pressed', k >= 0 ? 'false' : 'true');
        pb.textContent = k >= 0 ? '\u2606 ' + S.fav : '\u2605 ' + S.unfav;
        reorder();
      });
      if (h) h.appendChild(pb);
      secDivs.push(d); wrap.appendChild(d);
    });
    function reorder() { orderSections(favs, secDivs.length).forEach(function (ix) { wrap.appendChild(secDivs[ix]); }); }
    clxIdx.forEach(function (ix) { var h = secDivs[ix].querySelector('h2'); clxList.appendChild(el('a', { href: '#calculators/' + ix, text: h.firstChild.textContent })); });
    secDivs.forEach(function (d, di) { d.id = 'dttool-' + di; clxAllList.appendChild(el('a', { href: '#tool-' + di, text: d.querySelector('h2').firstChild.textContent })); });
    [clxAllList, clxList].forEach(function (l) { l.addEventListener('click', function () { setTimeout(clxRoute, 0); }); });
    function clxRoute() {
      var tm = /^#tool-(\d+)$/.exec(location.hash || '');
      var m = /^#calculators(?:\/(\d+))?$/.exec(location.hash || ''), one = m && m[1] !== undefined ? +m[1] : -1;
      clxMode = m ? (one >= 0 && clxIdx.indexOf(one) >= 0 ? { kind: 'one', i: one } : { kind: 'calcs', i: -1 }) : { kind: 'all', i: -1 };
      if (/^#chain/.test(location.hash || '')) { m = true; clxMode = { kind: 'one', i: 50 }; }
      if (location.hash === '#session-redactor') clxMode = { kind: 'one', i: 51 };
      if (location.hash === '#javascript') clxMode = { kind: 'one', i: secDivs.findIndex(function (d) { return d.querySelector('#wb-js-input'); }) };
      if (location.hash === '#sqlite') clxMode = { kind: 'one', i: secDivs.findIndex(function (d) { return d.querySelector('#wb-sql-input'); }) };
      var extras = {'#readme':'#lp-md-input','#mermaid':'#lp-mer-input','#cron':'#lp-cron-export','#static-studio':'#lp-studio-html','#git-review':'#lp-git-log','#qr':'#lp-qr-input','#project-setup':'#lp-recipe','#handoff-audit':'#handoff-original','#rag-evidence':'#rag-evidence-source'};
      if (Object.prototype.hasOwnProperty.call(extras, location.hash)) clxMode = { kind: 'one', i: secDivs.findIndex(function (d) { return d.querySelector(extras[location.hash]); }) };
      var calcPage = clxMode.kind !== 'all';
      clxHead.style.display = calcPage && !Object.prototype.hasOwnProperty.call(extras, location.hash) && !['#session-redactor', '#javascript', '#sqlite'].includes(location.hash) ? '' : 'none'; clxBack.style.display = calcPage ? '' : 'none';
      clxHead.textContent = clxMode.kind === 'one' ? secDivs[clxMode.i].querySelector('h2').firstChild.textContent : S.clxTitle;
      searchIn.style.display = calcPage ? 'none' : ''; clxMenu.removeAttribute('open');
      clxAllMenu.removeAttribute('open');
      if (tm && secDivs[+tm[1]]) { searchIn.value = ''; applyFilter(); var tg = secDivs[+tm[1]]; tg.scrollIntoView(); tg.classList.add('dtflash'); setTimeout(function () { tg.classList.remove('dtflash'); }, 1600); return; }
      applyFilter(); if (calcPage) window.scrollTo(0, 0);
    }
    reorder();
    function applyFilter() {
      var vis = 0;
      secDivs.forEach(function (d, di) {
        var show = clxMode.kind === 'all' ? toolMatches(searchIn.value, d.getAttribute('data-search')) : (clxMode.kind === 'one' ? di === clxMode.i : clxIdx.indexOf(di) >= 0);
        d.style.display = show ? '' : 'none';
        if (show) vis++;
      });
      noRes.style.display = (clxMode.kind === 'all' && !vis && normalizeSearch(searchIn.value)) ? '' : 'none';
    }
    searchIn.addEventListener('input', applyFilter);
    window.addEventListener('hashchange', clxRoute); clxRoute(); chnUFromHash();
    searchIn.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { searchIn.value = ''; applyFilter(); }
    });

    wrap.confirmWorkbenchReplace = wbSql.confirmReplace;
    wrap.disposeWorkbench = function () { window.removeEventListener('hashchange', clxRoute); disposeScratch(); wbSql.dispose(); var gitPane=wrap.querySelector('#lp-git-snapshot-pane'); if(gitPane)gitPane.disposeSnapshot(); };
    return wrap;
  }

  /* ---- wave-12: whitespace & line endings ---- */
  function wsInspect(t) {
    var crlf = (t.match(/\r\n/g) || []).length;
    var allNl = (t.match(/\n/g) || []).length;
    var allCr = (t.match(/\r/g) || []).length;
    var lf = allNl - crlf, lone = allCr - crlf;
    var tabs = (t.match(/\t/g) || []).length;
    var lines = t.split(/\r\n|\n|\r/), trailing = 0;
    for (var i = 0; i < lines.length; i++) if (/[ \t]$/.test(lines[i])) trailing++;
    var kinds = (crlf ? 1 : 0) + (lone ? 1 : 0) + (lf ? 1 : 0);
    var kind = kinds === 0 ? 'none' : (kinds > 1 ? 'mixed' : (crlf ? 'CRLF' : (lf ? 'LF' : 'CR')));
    return { ok: true, crlf: crlf, lf: lf, cr: lone, tabs: tabs, trailing: trailing, lines: lines.length, mixed: kinds > 1, kind: kind };
  }
  function wsConvert(t, e) {
    var n = t.replace(/\r\n|\r/g, '\n');
    return e === 'crlf' ? n.replace(/\n/g, '\r\n') : n;
  }
  function wsVisible(t) {
    return t.replace(/\t/g, '\u21e5').replace(/ /g, '\u00b7').replace(/\r\n/g, '\u00b6\r\n').replace(/\r/g, '\u00b6\r').replace(/\n/g, '\u00b6\n');
  }
  /* ---- wave-12: regex find & replace ---- */
  function rrReplace(t, pat, flags, repl) {
    if (flags.indexOf('g') < 0) flags += 'g';
    var re;
    try { re = new RegExp(pat, flags); } catch (e) { return { ok: false, err: String(e.message || e) }; }
    return rrReplace2(t, re, repl);
  }
  function rrReplace2(t, re, repl) {
    var count = 0;
    var out = t.replace(re, function () {
      count++;
      var args = Array.prototype.slice.call(arguments);
      var groups = args.slice(1, args.length - 2);
      return repl.replace(/\$(\$|&|\d+)/g, function (whole, g) {
        if (g === '$') return '$';
        if (g === '&') return args[0];
        var v = groups[+g - 1];
        return v === undefined ? whole : v;
      });
    });
    return { ok: true, out: out, count: count };
  }
  /* ---- wave-12: lines <-> comma-separated ---- */
  function linesToComma(t, o) {
    var lines = t.split(/\r\n|\n|\r/);
    if (o.skipEmpty) lines = lines.filter(function (l) { return l.trim() !== ''; });
    var q = o.quote === 'single' ? "'" : (o.quote === 'double' ? '"' : '');
    var body = lines.map(function (l) { return q + l.trim() + q; }).join(o.delim || ', ');
    if (o.sqlIn) body = '(' + body + ')';
    return { ok: true, out: body, count: lines.length };
  }
  function l2cSplitLine(line, delim) {
    var cells = [], cur = '', inQ = false, i = 0, c;
    while (i < line.length) {
      c = line[i];
      if (inQ) {
        if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i += 2; continue; } inQ = false; i++; continue; }
        cur += c; i++; continue;
      }
      if (c === '"') { inQ = true; i++; continue; }
      if (c === delim) { cells.push(cur); cur = ''; i++; continue; }
      cur += c; i++;
    }
    cells.push(cur);
    return cells;
  }
  function commaToLines(t) {
    var firstLine = t.split('\n')[0] || '';
    var counts = [',', ';', '\t'].map(function (d) { return firstLine.split(d).length; });
    var delim = [',', ';', '\t'][counts.indexOf(Math.max.apply(null, counts))];
    var lines = t.split(/\r\n|\n|\r/), out = [];
    lines.forEach(function (line) {
      l2cSplitLine(line, delim).forEach(function (p) {
        var s = p.trim(); var m = /^(["'])([\s\S]*)\1$/.exec(s);
        s = m ? m[2] : s;
        if (s !== '') out.push(s);
      });
    });
    return { ok: true, out: out.join('\n'), count: out.length };
  }
  /* ---- wave-12: prefix/suffix/number lines ---- */
  function pfxLines(t, o) {
    var lines = t.split(/\r\n|\n|\r/), n = o.start || 1, out = [];
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (l === '' && o.skipEmpty) { out.push(l); continue; }
      out.push((o.num ? String(n++) + o.numSep : '') + (o.pre || '') + l + (o.post || ''));
    }
    return { ok: true, out: out.join('\n') };
  }
  /* ---- wave-12: word frequency ---- */
  function wordFreq(t, o) {
    var src = o.caseSensitive ? t : t.toLowerCase();
    var words = src.match(/[\p{L}\p{N}''\u2019_-]+/gu) || [];
    var map = {}, i, w;
    for (i = 0; i < words.length; i++) { w = words[i]; if (w.length < (o.minLen || 1)) continue; map[w] = (map[w] || 0) + 1; }
    var arr = Object.keys(map).map(function (k) { return [k, map[k]]; });
    arr.sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); });
    return { ok: true, total: words.length, unique: arr.length, rows: arr.slice(0, o.limit || 200) };
  }
  /* ---- wave-12: diacritics ---- */
  var DIA_MAP = { '\u0142': 'l', '\u0141': 'L', '\u00f8': 'o', '\u00d8': 'O', '\u0111': 'd', '\u0110': 'D', '\u00e6': 'ae', '\u00c6': 'AE', '\u0153': 'oe', '\u0152': 'OE', '\u00df': 'ss', '\u00fe': 'th', '\u00de': 'TH', '\u00f0': 'd', '\u00d0': 'D' };
  function stripDiacritics(t) {
    return t.replace(/[\u0142\u0141\u00f8\u00d8\u0111\u0110\u00e6\u00c6\u0153\u0152\u00df\u00fe\u00de\u00f0\u00d0]/g, function (c) { return DIA_MAP[c]; }).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  /* ---- wave-12: smart quotes <-> straight ---- */
  function smartToStraight(t) {
    return t.replace(/[\u2018\u2019\u201a\u2039\u203a\u2032`]/g, "'").replace(/[\u201c\u201d\u201e\u00ab\u00bb\u2033]/g, '"').replace(/[\u2013\u2014\u2015]/g, '-').replace(/\u2026/g, '...');
  }
  function straightToSmart(t) {
    var s = t.replace(/\.\.\./g, '\u2026').replace(/---/g, '\u2014').replace(/--/g, '\u2013');
    var out = '', i, c, prev;
    for (i = 0; i < s.length; i++) {
      c = s[i]; prev = i ? s[i - 1] : ' ';
      if (c === '"') out += /[\s(\[{\u2014\u2013-]/.test(prev) ? '\u201c' : '\u201d';
      else if (c === "'") out += /\w/.test(prev) && /\w/.test(s[i + 1] || '') ? '\u2019' : (/[\s(\[{\u2014\u2013-]/.test(prev) ? '\u2018' : '\u2019');
      else out += c;
    }
    return out;
  }
  /* ---- wave-12: invisible / zero-width characters ---- */
  var INVIS_NAMES = { '00A0': 'no-break space', '00AD': 'soft hyphen', '034F': 'combining grapheme joiner', '115F': 'Hangul choseong filler', '1160': 'Hangul jungseong filler', '17B4': 'Khmer vowel inherent AQ', '17B5': 'Khmer vowel inherent AA', '180E': 'Mongolian vowel separator', '2000': 'en quad', '2001': 'em quad', '2002': 'en space', '2003': 'em space', '2004': 'three-per-em space', '2005': 'four-per-em space', '2006': 'six-per-em space', '2007': 'figure space', '2008': 'punctuation space', '2009': 'thin space', '200A': 'hair space', '200B': 'zero-width space', '200C': 'zero-width non-joiner', '200D': 'zero-width joiner', '200E': 'left-to-right mark', '200F': 'right-to-left mark', '2028': 'line separator', '2029': 'paragraph separator', '202A': 'left-to-right embedding', '202B': 'right-to-left embedding', '202C': 'pop directional formatting', '202D': 'left-to-right override', '202E': 'right-to-left override', '205F': 'medium mathematical space', '2060': 'word joiner', '2061': 'function application', '2062': 'invisible times', '2063': 'invisible separator', '2064': 'invisible plus', '2066': 'left-to-right isolate', '2067': 'right-to-left isolate', '2068': 'first strong isolate', '2069': 'pop directional isolate', '3000': 'ideographic space', '3164': 'Hangul filler', 'FEFF': 'byte order mark / zero-width no-break space' };
  function invisScan(t) {
    var counts = {}, total = 0, i, hex;
    for (i = 0; i < t.length; i++) {
      hex = ('000' + t.charCodeAt(i).toString(16).toUpperCase()).slice(-4);
      if (INVIS_NAMES[hex] || /^E0[0-1][0-9A-F]$/.test(hex)) {
        var key = /^E0[0-1][0-9A-F]$/.test(hex) && !INVIS_NAMES[hex] ? 'tag character U+' + hex : INVIS_NAMES[hex];
        if (!counts[key]) counts[key] = { name: key, hex: hex, count: 0 };
        counts[key].count++; total++;
      }
    }
    var items = Object.keys(counts).map(function (k) { return counts[k]; });
    items.sort(function (a, b) { return b.count - a.count; });
    return { ok: true, total: total, items: items };
  }
  function invisStrip(t) {
    var out = '', i, hex;
    for (i = 0; i < t.length; i++) {
      hex = ('000' + t.charCodeAt(i).toString(16).toUpperCase()).slice(-4);
      if (INVIS_NAMES[hex] || /^E0[0-1][0-9A-F]$/.test(hex)) continue;
      out += t[i];
    }
    return out;
  }
  /* ---- wave-12: full-width <-> half-width ---- */
  function fwToHw(t) {
    var out = '', i, c;
    for (i = 0; i < t.length; i++) { c = t.charCodeAt(i); if (c === 0x3000) out += ' '; else if (c >= 0xFF01 && c <= 0xFF5E) out += String.fromCharCode(c - 0xFEE0); else out += t[i]; }
    return out;
  }
  function hwToFw(t) {
    var out = '', i, c;
    for (i = 0; i < t.length; i++) { c = t.charCodeAt(i); if (c === 0x20) out += '\u3000'; else if (c >= 0x21 && c <= 0x7E) out += String.fromCharCode(c + 0xFEE0); else out += t[i]; }
    return out;
  }
  /* ---- wave-12: digit systems ---- */
  var DGX_SETS = { lat: '0123456789', arb: '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669', per: '\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9' };
  function digitsConvert(t, target) {
    var to = DGX_SETS[target] || DGX_SETS.lat, rev = {}, s, d;
    Object.keys(DGX_SETS).forEach(function (k) { var set = DGX_SETS[k]; for (var i = 0; i < 10; i++) rev[set[i]] = i; });
    var out = '';
    for (var i = 0; i < t.length; i++) { d = rev[t[i]]; out += (d === undefined ? t[i] : to[d]); }
    return out;
  }
  /* ---- wave-12: text <-> hex / binary ---- */
  function textToHex(t, o) {
    var b = new TextEncoder().encode(t), parts = [];
    for (var i = 0; i < b.length; i++) { var h = b[i].toString(16); parts.push((o.upper ? h.toUpperCase() : h.padStart(2, '0')).padStart(2, o.upper ? '0' : '0')); }
    return { ok: true, out: parts.join(o.sep === undefined ? ' ' : o.sep) };
  }
  function hexToText(h) {
    var clean = h.replace(/[^0-9a-fA-F]/g, '');
    if (clean.length % 2) return { ok: false, err: 'Odd number of hex digits' };
    var b = new Uint8Array(clean.length / 2);
    for (var i = 0; i < b.length; i++) b[i] = parseInt(clean.substr(i * 2, 2), 16);
    return { ok: true, out: new TextDecoder('utf-8').decode(b) };
  }
  function textToBin(t) {
    var b = new TextEncoder().encode(t), parts = [];
    for (var i = 0; i < b.length; i++) parts.push(('0000000' + b[i].toString(2)).slice(-8));
    return { ok: true, out: parts.join(' ') };
  }
  function binToText(s) {
    var clean = s.replace(/[^01]/g, '');
    if (clean.length % 8) return { ok: false, err: 'Not a whole number of bytes (' + clean.length + ' bits)' };
    var b = new Uint8Array(clean.length / 8);
    for (var i = 0; i < b.length; i++) b[i] = parseInt(clean.substr(i * 8, 8), 2);
    return { ok: true, out: new TextDecoder('utf-8').decode(b) };
  }
  /* ---- wave-12: Caesar / ROT13 ---- */
  function caesar(t, n) {
    n = ((n % 26) + 26) % 26;
    return t.replace(/[a-z]/g, function (c) { return String.fromCharCode((c.charCodeAt(0) - 97 + n) % 26 + 97); }).replace(/[A-Z]/g, function (c) { return String.fromCharCode((c.charCodeAt(0) - 65 + n) % 26 + 65); });
  }
  /* ---- wave-12: quoted-printable ---- */
  function qpEncode(t) {
    var b = new TextEncoder().encode(t), raw = '', i, c;
    for (i = 0; i < b.length; i++) {
      c = b[i];
      if ((c >= 33 && c <= 60) || (c >= 62 && c <= 126)) raw += String.fromCharCode(c);
      else if (c === 32 || c === 9) raw += String.fromCharCode(c);
      else if (c === 10) raw += '\r\n';
      else raw += '=' + ('0' + c.toString(16).toUpperCase()).slice(-2);
    }
    var lines = raw.split('\r\n'), out = [];
    lines.forEach(function (ln) {
      while (ln.length > 75) { out.push(ln.slice(0, 75) + '='); ln = ln.slice(75); }
      ln = ln.replace(/[ \t]+$/, function (m) { return m.replace(/ /g, '=20').replace(/\t/g, '=09'); });
      out.push(ln);
    });
    return { ok: true, out: out.join('\r\n') };
  }
  function qpDecode(s) {
    var joined = s.replace(/=(\r\n|\n)/g, '');
    var bytes = [], i;
    for (i = 0; i < joined.length; i++) {
      if (joined[i] === '=' && /^[0-9a-fA-F]{2}$/.test(joined.substr(i + 1, 2))) { bytes.push(parseInt(joined.substr(i + 1, 2), 16)); i += 2; }
      else if (joined[i] === '=') return { ok: false, err: 'Bad =XX escape at offset ' + i };
      else bytes.push(joined.charCodeAt(i) & 0xff);
    }
    return { ok: true, out: new TextDecoder('utf-8').decode(new Uint8Array(bytes)) };
  }

  /* ---- wave-13: unit converter ---- */
  var UNITS = {
    data: { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, PB: 1e15, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776, PiB: 1125899906842624, bit: 0.125, Kbit: 125, Mbit: 125e3, Gbit: 125e6 },
    length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, um: 1e-6, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, nmi: 1852 },
    mass: { kg: 1, g: 0.001, mg: 1e-6, t: 1000, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318 },
    speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 0.514444, 'ft/s': 0.3048 },
    angle: { deg: 1, rad: 180 / Math.PI, grad: 0.9, turn: 360 },
    time: { s: 1, ms: 0.001, us: 1e-6, min: 60, h: 3600, day: 86400, week: 604800 }
  };
  function unitDims() { return Object.keys(UNITS); }
  function unitList(dim) { return Object.keys(UNITS[dim] || {}); }
  function unitConvert(dim, value, from, to) {
    if (dim === 'temp') {
      var c;
      if (from === 'C') c = value; else if (from === 'F') c = (value - 32) * 5 / 9; else if (from === 'K') c = value - 273.15; else return { ok: false, err: 'Unknown unit' };
      if (to === 'C') return { ok: true, out: c };
      if (to === 'F') return { ok: true, out: c * 9 / 5 + 32 };
      if (to === 'K') return { ok: true, out: c + 273.15 };
      return { ok: false, err: 'Unknown unit' };
    }
    var t = UNITS[dim];
    if (!t || !t[from] || !t[to]) return { ok: false, err: 'Unknown unit' };
    return { ok: true, out: value * t[from] / t[to] };
  }
  /* ---- wave-13: transfer time ---- */
  function fmtDuration(sec) {
    if (!isFinite(sec)) return '?';
    if (sec === 0) return '0 s';
    if (sec < 1) return Math.round(sec * 1000) + ' ms';
    var s = Math.round(sec), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
    var parts = [];
    if (d) parts.push(d + ' d'); if (h) parts.push(h + ' h'); if (m) parts.push(m + ' min'); if (ss || !parts.length) parts.push(ss + ' s');
    return parts.join(' ');
  }
  function transferTime(sizeBytes, bitsPerSec) {
    if (!(sizeBytes >= 0) || !(bitsPerSec > 0)) return { ok: false, err: 'Need a size and a positive speed' };
    return { ok: true, seconds: sizeBytes * 8 / bitsPerSec, human: fmtDuration(sizeBytes * 8 / bitsPerSec) };
  }
  /* ---- wave-13: percentage ---- */
  function pctCalc(mode, a, b) {
    if (mode === 'of') return { ok: true, out: a * b / 100 };
    if (mode === 'what') { if (b === 0) return { ok: false, err: 'Division by zero' }; return { ok: true, out: a / b * 100 }; }
    if (mode === 'change') { if (a === 0) return { ok: false, err: 'Division by zero' }; return { ok: true, out: (b - a) / Math.abs(a) * 100 }; }
    return { ok: false, err: 'Unknown mode' };
  }
  /* ---- wave-13: number theory ---- */
  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n % 2 === 0) return n === 2;
    for (var i = 3; i <= Math.sqrt(n); i += 2) if (n % i === 0) return false;
    return true;
  }
  function factorize(n) {
    if (!Number.isInteger(n) || n < 2 || n > 9007199254740991) return { ok: false, err: 'Need an integer from 2 to 2^53-1' };
    var f = [], d = 2;
    while (d * d <= n) { while (n % d === 0) { f.push(d); n /= d; } d += d === 2 ? 1 : 2; if (d > 1e7) return { ok: false, err: 'Factor too large to find quickly' }; }
    if (n > 1) f.push(n);
    return { ok: true, factors: f };
  }
  function gcdBig(a, b) { a = BigInt(a); b = BigInt(b); if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) { var t = a % b; a = b; b = t; } return a; }
  function lcmBig(a, b) { var g = gcdBig(a, b); return g === 0n ? 0n : BigInt(a) / g * BigInt(b); }
  /* ---- wave-13: Roman numerals ---- */
  var ROMAN_T = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  function toRoman(n) {
    if (!Number.isInteger(n) || n < 1 || n > 3999) return { ok: false, err: 'Need an integer from 1 to 3999' };
    var out = '';
    ROMAN_T.forEach(function (p) { while (n >= p[0]) { out += p[1]; n -= p[0]; } });
    return { ok: true, out: out };
  }
  function fromRoman(s) {
    var t = s.toUpperCase().trim();
    if (!/^M{0,3}(CM|CD|D?C{0,3})?(XC|XL|L?X{0,3})?(IX|IV|V?I{0,3})?$/.test(t) || t === '') return { ok: false, err: 'Not a valid Roman numeral' };
    var n = 0, i = 0;
    ROMAN_T.forEach(function (p) { while (t.substr(i, p[1].length) === p[1]) { n += p[0]; i += p[1].length; } });
    return { ok: true, out: n };
  }
  /* ---- wave-13: number to English words ---- */
  var NW_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var NW_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  var NW_SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];
  function nwHundred(n) {
    var out = [];
    if (n >= 100) { out.push(NW_ONES[Math.floor(n / 100)] + ' hundred'); n %= 100; }
    if (n >= 20) { out.push(NW_TENS[Math.floor(n / 10)] + (n % 10 ? '-' + NW_ONES[n % 10] : '')); }
    else if (n > 0) out.push(NW_ONES[n]);
    return out.join(' ');
  }
  function numberToWords(n) {
    if (!Number.isSafeInteger(n)) return { ok: false, err: 'Need a safe integer' };
    if (n < 0) { var r = numberToWords(-n); return r.ok ? { ok: true, out: 'minus ' + r.out } : r; }
    if (n < 20) return { ok: true, out: NW_ONES[n] };
    var groups = [], g = 0, m = n;
    while (m > 0) { groups.push(m % 1000); m = Math.floor(m / 1000); }
    if (groups.length > NW_SCALES.length) return { ok: false, err: 'Too large (trillions max)' };
    var parts = [];
    for (var i = groups.length - 1; i >= 0; i--) if (groups[i]) parts.push(nwHundred(groups[i]) + (NW_SCALES[i] ? ' ' + NW_SCALES[i] : ''));
    return { ok: true, out: parts.join(' ') };
  }
  /* ---- wave-13: ISO-8601 duration ---- */
  function isoDurParse(s) {
    var m = /^P(?:(\d+(?:[.,]\d+)?)Y)?(?:(\d+(?:[.,]\d+)?)M)?(?:(\d+(?:[.,]\d+)?)W)?(?:(\d+(?:[.,]\d+)?)D)?(?:T(?:(\d+(?:[.,]\d+)?)H)?(?:(\d+(?:[.,]\d+)?)M)?(?:(\d+(?:[.,]\d+)?)S)?)?$/i.exec(s.trim());
    if (!m || m[0] === 'P' || m[0] === 'PT') return { ok: false, err: 'Not an ISO-8601 duration (e.g. P1DT2H30M)' };
    function num(i) { return m[i] ? parseFloat(m[i].replace(',', '.')) : 0; }
    return { ok: true, years: num(1), months: num(2), weeks: num(3), days: num(4), hours: num(5), minutes: num(6), seconds: num(7) };
  }
  function isoDurFormat(d) {
    var out = 'P';
    if (d.years) out += d.years + 'Y'; if (d.months) out += d.months + 'M'; if (d.weeks) out += d.weeks + 'W'; if (d.days) out += d.days + 'D';
    var t = '';
    if (d.hours) t += d.hours + 'H'; if (d.minutes) t += d.minutes + 'M'; if (d.seconds) t += d.seconds + 'S';
    if (t) out += 'T' + t;
    return out === 'P' ? 'PT0S' : out;
  }
  /* ---- wave-13: week number / day of year ---- */
  function weekInfo(dateStr) {
    var d = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00Z' : ''));
    if (isNaN(d.getTime())) return { ok: false, err: 'Not a date (YYYY-MM-DD)' };
    var y = d.getUTCFullYear();
    var start = Date.UTC(y, 0, 1), doy = Math.floor((d.getTime() - start) / 86400000) + 1;
    var t = new Date(d.getTime()); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    var yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    var week = Math.ceil((((t.getTime() - yearStart) / 86400000) + 1) / 7);
    var leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return { ok: true, doy: doy, isoWeek: week, isoYear: t.getUTCFullYear(), quarter: Math.floor((d.getUTCMonth()) / 3) + 1, leap: leap, daysInYear: leap ? 366 : 365, weekday: d.getUTCDay() };
  }
  /* ---- wave-13: date format translator (strftime subset) ---- */
  var DFMT_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DFMT_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dfmtFormat(dateStr, fmt) {
    var d = new Date(dateStr);
    if (isNaN(d.getTime())) return { ok: false, err: 'Not a date' };
    function p2(n) { return ('0' + n).slice(-2); }
    var map = {
      Y: String(d.getFullYear()), y: p2(d.getYear() % 100), m: p2(d.getMonth() + 1), d: p2(d.getDate()), e: String(d.getDate()),
      H: p2(d.getHours()), I: p2((d.getHours() % 12) || 12), M: p2(d.getMinutes()), S: p2(d.getSeconds()), p: d.getHours() < 12 ? 'AM' : 'PM',
      B: DFMT_MONTHS[d.getMonth()], b: DFMT_MONTHS[d.getMonth()].slice(0, 3), A: DFMT_DAYS[d.getDay()], a: DFMT_DAYS[d.getDay()].slice(0, 3),
      j: ('00' + Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000)).slice(-3), '%': '%'
    };
    return { ok: true, out: fmt.replace(/%([YymdeHIMS pBbaAj%])/g, function (_, k) { return map[k] !== undefined ? map[k] : '%' + k; }) };
  }
  /* ---- wave-13: Ascii85 / Z85 ---- */
  function ascii85Encode(bytes, useZ85) {
    var alpha = useZ85 ? '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#' : null;
    var out = '', i, n, j, chars;
    for (i = 0; i < bytes.length; i += 4) {
      var chunk = bytes.length - i >= 4 ? 4 : bytes.length - i;
      if (useZ85 && chunk < 4) return { ok: false, err: 'Z85 needs a byte count that is a multiple of 4 (got ' + bytes.length + ')' };
      n = 0;
      for (j = 0; j < 4; j++) n = n * 256 + (j < chunk ? bytes[i + j] : 0);
      if (!useZ85 && chunk === 4 && n === 0) { out += 'z'; continue; }
      chars = [];
      for (j = 0; j < 5; j++) { chars.unshift(useZ85 ? alpha[n % 85] : String.fromCharCode(n % 85 + 33)); n = Math.floor(n / 85); }
      out += chars.join('').slice(0, chunk + 1);
    }
    return { ok: true, out: out };
  }
  function ascii85Decode(s, useZ85) {
    var alpha = useZ85 ? '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#' : null;
    var bytes = [], group = [], i, v;
    function flushGroup() {
      var n = 0, j;
      for (j = 0; j < 5; j++) n = n * 85 + (j < group.length ? group[j] : 84);
      var b = [0, 0, 0, 0];
      for (j = 3; j >= 0; j--) { b[j] = n % 256; n = Math.floor(n / 256); }
      for (j = 0; j < group.length - 1; j++) bytes.push(b[j]);
    }
    for (i = 0; i < s.length; i++) {
      var ch = s[i];
      if (/\s/.test(ch)) continue;
      if (!useZ85 && ch === 'z' && group.length === 0) { bytes.push(0, 0, 0, 0); continue; }
      v = useZ85 ? alpha.indexOf(ch) : ch.charCodeAt(0) - 33;
      if (v < 0 || v > 84) return { ok: false, err: 'Bad character at offset ' + i };
      group.push(v);
      if (group.length === 5) { flushGroup(); group = []; }
    }
    if (group.length === 1) return { ok: false, err: 'Dangling single character' };
    if (group.length > 1) flushGroup();
    return { ok: true, bytes: new Uint8Array(bytes) };
  }
  /* ---- wave-13: CRC32 / Adler-32 ---- */
  var CRC32_T = (function () {
    var t = [], n, c, k;
    for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32Bytes(b) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < b.length; i++) c = CRC32_T[(c ^ b[i]) & 255] ^ (c >>> 8);
    return ((c ^ 0xFFFFFFFF) >>> 0);
  }
  function adler32Bytes(b) {
    var a = 1, s2 = 0, i;
    for (i = 0; i < b.length; i++) { a = (a + b[i]) % 65521; s2 = (s2 + a) % 65521; }
    return ((s2 << 16) | a) >>> 0;
  }
  function checksumText(t) {
    var b = new TextEncoder().encode(t);
    return { ok: true, crc32: ('0000000' + crc32Bytes(b).toString(16)).slice(-8), adler32: ('0000000' + adler32Bytes(b).toString(16)).slice(-8) };
  }

  /* ---- wave-14: MD5 (RFC 1321) ---- */
  function md5Hex(str) {
    var msg = new TextEncoder().encode(str);
    var ml = msg.length, bitLen = ml * 8;
    var padded = ml + 1; while (padded % 64 !== 56) padded++;
    var b = new Uint8Array(padded + 8);
    b.set(msg); b[ml] = 0x80;
    for (var i = 0; i < 8; i++) b[padded + i] = (bitLen / Math.pow(256, i)) & 0xff;
    var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    var S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
    var K = [];
    for (i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
    function rol(x, n) { return (x << n) | (x >>> (32 - n)); }
    for (var off = 0; off < b.length; off += 64) {
      var M = [];
      for (i = 0; i < 16; i++) M[i] = b[off + i * 4] | (b[off + i * 4 + 1] << 8) | (b[off + i * 4 + 2] << 16) | (b[off + i * 4 + 3] << 24);
      var A = a0, B = b0, C = c0, Dv = d0, F, g;
      for (i = 0; i < 64; i++) {
        if (i < 16) { F = (B & C) | (~B & Dv); g = i; }
        else if (i < 32) { F = (Dv & B) | (~Dv & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ Dv; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~Dv); g = (7 * i) % 16; }
        F = (F + A + K[i] + M[g]) | 0;
        A = Dv; Dv = C; C = B; B = (B + rol(F, S[i])) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + Dv) | 0;
    }
    function le(w) { return [w & 255, (w >>> 8) & 255, (w >>> 16) & 255, (w >>> 24) & 255].map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
    return le(a0) + le(b0) + le(c0) + le(d0);
  }
  /* ---- wave-14: SHA-3 / Keccak (Keccak-f[1600], 32-bit lane pairs) ---- */
  var KECCAK_RC = [[0x00000001, 0x00000000], [0x00008082, 0x00000000], [0x0000808a, 0x80000000], [0x80008000, 0x80000000], [0x0000808b, 0x00000000], [0x80000001, 0x00000000], [0x80008081, 0x80000000], [0x00008009, 0x80000000], [0x0000008a, 0x00000000], [0x00000088, 0x00000000], [0x80008009, 0x00000000], [0x8000000a, 0x00000000], [0x8000808b, 0x00000000], [0x0000008b, 0x80000000], [0x00008089, 0x80000000], [0x00008003, 0x80000000], [0x00008002, 0x80000000], [0x00000080, 0x80000000], [0x0000800a, 0x00000000], [0x8000000a, 0x80000000], [0x80008081, 0x80000000], [0x00008080, 0x80000000], [0x80000001, 0x00000000], [0x80008008, 0x80000000]];
  var KECCAK_ROT = [[0, 36, 3, 41, 18], [1, 44, 10, 45, 2], [62, 6, 43, 15, 61], [28, 55, 25, 21, 56], [27, 20, 39, 8, 14]];
  function keccakF(st) {
    var x, y, i, t, lo, hi, C = [], D = [], B = [];
    for (var round = 0; round < 24; round++) {
      for (x = 0; x < 5; x++) { C[x] = [st[x][0] ^ st[x + 5][0] ^ st[x + 10][0] ^ st[x + 15][0] ^ st[x + 20][0], st[x][1] ^ st[x + 5][1] ^ st[x + 10][1] ^ st[x + 15][1] ^ st[x + 20][1]]; }
      for (x = 0; x < 5; x++) {
        var c = C[(x + 1) % 5], r = 1;
        lo = (c[0] << r) | (c[1] >>> (32 - r)); hi = (c[1] << r) | (c[0] >>> (32 - r));
        D[x] = [C[(x + 4) % 5][0] ^ lo, C[(x + 4) % 5][1] ^ hi];
      }
      for (x = 0; x < 5; x++) for (y = 0; y < 5; y++) { st[x + y * 5][0] ^= D[x][0]; st[x + y * 5][1] ^= D[x][1]; }
      for (x = 0; x < 5; x++) for (y = 0; y < 5; y++) {
        var idx = x + y * 5, nx = y, ny = (2 * x + 3 * y) % 5, rot = KECCAK_ROT[x][y] % 64;
        var s = st[idx];
        if (rot === 0) { B[nx + ny * 5] = [s[0], s[1]]; }
        else if (rot < 32) { B[nx + ny * 5] = [(s[0] << rot) | (s[1] >>> (32 - rot)), (s[1] << rot) | (s[0] >>> (32 - rot))]; }
        else { rot -= 32; B[nx + ny * 5] = [(s[1] << rot) | (s[0] >>> (32 - rot)), (s[0] << rot) | (s[1] >>> (32 - rot))]; }
      }
      for (x = 0; x < 5; x++) for (y = 0; y < 5; y++) {
        i = x + y * 5;
        st[i] = [B[i][0] ^ ((~B[(x + 1) % 5 + y * 5][0]) & B[(x + 2) % 5 + y * 5][0]), B[i][1] ^ ((~B[(x + 1) % 5 + y * 5][1]) & B[(x + 2) % 5 + y * 5][1])];
      }
      st[0][0] ^= KECCAK_RC[round][0]; st[0][1] ^= KECCAK_RC[round][1];
    }
  }
  function sha3Hex(str, bits, keccakPad) {
    var rate = (1600 - 2 * bits) / 8;
    var msg = new TextEncoder().encode(str);
    var st = [];
    for (var i = 0; i < 25; i++) st.push([0, 0]);
    var suffix = keccakPad ? 0x01 : 0x06;
    var padded = msg.slice();
    var need = rate - (msg.length % rate);
    var b = new Uint8Array(msg.length + need);
    b.set(msg);
    b[msg.length] = suffix;
    b[b.length - 1] |= 0x80;
    for (var off = 0; off < b.length; off += rate) {
      for (i = 0; i < rate / 8; i++) {
        var lane = 0, base = off + i * 8, l = [0, 0];
        for (var k = 0; k < 4; k++) { l[0] |= b[base + k] << (8 * k); l[1] |= b[base + 4 + k] << (8 * k); }
        st[i][0] ^= l[0]; st[i][1] ^= l[1];
      }
      keccakF(st);
    }
    var out = '', bytes = [];
    for (i = 0; i < 25 && bytes.length < bits / 8; i++) { for (k = 0; k < 4; k++) { bytes.push(st[i][0] >>> (8 * k) & 255); } for (k = 0; k < 4; k++) { bytes.push(st[i][1] >>> (8 * k) & 255); } }
    return bytes.slice(0, bits / 8).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  /* ---- wave-14: xxHash32/64 ---- */
  function xxh32(data, seed) {
    var b = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    seed = seed >>> 0;
    var P1 = 0x9E3779B1, P2 = 0x85EBCA77, P3 = 0xC2B2AE3D, P4 = 0x27D4EB2F, P5 = 0x165667B1;
    function rol(x, n) { return (x << n) | (x >>> (32 - n)); }
    function mul(a, c) { return Math.imul(a, c) >>> 0; }
    function round(acc, lane) { return mul(rol((acc + mul(lane, P2)) >>> 0, 13), P1); }
    var i = 0, h;
    function lane32(p) { return (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0; }
    if (b.length >= 16) {
      var v1 = (seed + P1 + P2) >>> 0, v2 = (seed + P2) >>> 0, v3 = seed, v4 = (seed - P1) >>> 0;
      while (i <= b.length - 16) { v1 = round(v1, lane32(i)); v2 = round(v2, lane32(i + 4)); v3 = round(v3, lane32(i + 8)); v4 = round(v4, lane32(i + 12)); i += 16; }
      h = (rol(v1, 1) + rol(v2, 7) + rol(v3, 12) + rol(v4, 18)) >>> 0;
    } else h = (seed + P5) >>> 0;
    h = (h + b.length) >>> 0;
    while (i <= b.length - 4) { h = mul(rol((h + mul(lane32(i), P3)) >>> 0, 17), P4); i += 4; }
    while (i < b.length) { h = mul(rol((h + mul(b[i], P5)) >>> 0, 11), P1); i++; }
    h ^= h >>> 15; h = mul(h, P2); h ^= h >>> 13; h = mul(h, P3); h ^= h >>> 16;
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function xxh64(data, seed) {
    var b = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    var P1 = 0x9E3779B185EBCA87n, P2 = 0xC2B2AE3D27D4EB4Fn, P3 = 0x165667B19E3779F9n, P4 = 0x85EBCA77C2B2AE63n, P5 = 0x27D4EB2F165667C5n, M = 0xFFFFFFFFFFFFFFFFn;
    seed = BigInt(seed || 0) & M;
    function rol(x, n) { return ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M; }
    function lane(p) { var v = 0n; for (var k = 0; k < 8; k++) v |= BigInt(b[p + k]) << BigInt(8 * k); return v; }
    function lane4(p) { var v = 0n; for (var k = 0; k < 4; k++) v |= BigInt(b[p + k]) << BigInt(8 * k); return v; }
    function round(acc, l) { acc = (acc + l * P2) & M; acc = rol(acc, 31); return (acc * P1) & M; }
    function merge(acc, v) { acc ^= round(0n, v); return ((acc * P1) + P4) & M; }
    var i = 0, h;
    if (b.length >= 32) {
      var v1 = (seed + P1 + P2) & M, v2 = (seed + P2) & M, v3 = seed, v4 = (seed - P1) & M;
      while (i <= b.length - 32) { v1 = round(v1, lane(i)); v2 = round(v2, lane(i + 8)); v3 = round(v3, lane(i + 16)); v4 = round(v4, lane(i + 24)); i += 32; }
      h = (rol(v1, 1) + rol(v2, 7) + rol(v3, 12) + rol(v4, 18)) & M;
      h = merge(h, v1); h = merge(h, v2); h = merge(h, v3); h = merge(h, v4);
    } else h = (seed + P5) & M;
    h = (h + BigInt(b.length)) & M;
    while (i <= b.length - 8) { var k1 = round(0n, lane(i)); h ^= k1; h = (rol(h, 27) * P1 + P4) & M; i += 8; }
    if (i <= b.length - 4) { h ^= (lane4(i) * P1) & M; h = (rol(h, 23) * P2 + P3) & M; i += 4; }
    while (i < b.length) { h ^= (BigInt(b[i]) * P5) & M; h = (rol(h, 11) * P1) & M; i++; }
    h ^= h >> 33n; h = (h * P2) & M; h ^= h >> 29n; h = (h * P3) & M; h ^= h >> 32n;
    var hex = h.toString(16);
    return ('000000000000000' + hex).slice(-16);
  }

  /* ---- wave-14: JWT HS256 sign ---- */
  function b64urlBytes(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function jwtSignHs256(headerJson, payloadJson, secret) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    var enc = new TextEncoder(), hB64, pB64;
    try {
      hB64 = b64urlBytes(enc.encode(JSON.stringify(JSON.parse(headerJson))));
      pB64 = b64urlBytes(enc.encode(JSON.stringify(JSON.parse(payloadJson))));
    } catch (e) { return Promise.resolve({ ok: false, err: 'header or payload is not valid JSON' }); }
    var data = enc.encode(hB64 + '.' + pB64);
    return subtle.importKey('raw', enc.encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']).then(function (k) {
      return subtle.sign('HMAC', k, data);
    }).then(function (sig) {
      return { ok: true, out: hB64 + '.' + pB64 + '.' + b64urlBytes(new Uint8Array(sig)) };
    }, function (e) { return { ok: false, err: String((e && e.message) || e) }; });
  }
  /* ---- wave-14: PKCE (RFC 7636) ---- */
  function pkceGenerate() {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    var rnd = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto.getRandomValues.bind(crypto) : null;
    if (!subtle || !rnd) return Promise.resolve({ ok: false, err: 'crypto unavailable' });
    var bytes = new Uint8Array(64);
    rnd(bytes);
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~', verifier = '';
    for (var i = 0; i < 64; i++) verifier += chars[bytes[i] % 66];
    return subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (d) {
      return { ok: true, verifier: verifier, challenge: b64urlBytes(new Uint8Array(d)), method: 'S256' };
    });
  }
  /* ---- wave-14: SRI hash ---- */
  function sriHash(text, algo) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    if (!subtle) return Promise.resolve({ ok: false, err: 'crypto.subtle unavailable (needs HTTPS or localhost)' });
    algo = ['SHA-256', 'SHA-384', 'SHA-512'].indexOf(algo) >= 0 ? algo : 'SHA-384';
    return subtle.digest(algo, new TextEncoder().encode(text)).then(function (d) {
      var b = new Uint8Array(d), bin = '';
      for (var i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
      return { ok: true, out: algo.toLowerCase().replace('-', '') + '-' + btoa(bin) };
    });
  }
  /* ---- wave-14: webhook HMAC signature check (local validation only) ---- */
  function timingSafeEq(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }
  function whsigCheck(secret, payload, header) {
    var h = String(header).trim();
    var algo = 'SHA-256', expected = '';
    if (/^sha1=/i.test(h)) { algo = 'SHA-1'; expected = h.slice(6); }
    else if (/^sha256=/i.test(h)) { algo = 'SHA-256'; expected = h.slice(7); }
    else if (/^t=\d+,v1=/.test(h)) {
      var m = /^t=(\d+),v1=([0-9a-f]+)/i.exec(h);
      if (!m) return Promise.resolve({ ok: false, err: 'unrecognised Stripe signature header' });
      return hmacSign('SHA-256', secret, m[1] + '.' + payload).then(function (r) {
        if (!r.ok) return r;
        return { ok: true, scheme: 'Stripe', match: timingSafeEq(r.out, m[2].toLowerCase()), computed: r.out };
      });
    } else if (/^[0-9a-f]{64}$/i.test(h)) { algo = 'SHA-256'; expected = h; }
    else if (/^[0-9a-f]{40}$/i.test(h)) { algo = 'SHA-1'; expected = h; }
    else return Promise.resolve({ ok: false, err: 'unrecognised signature format (use sha256=..., sha1=..., a hex digest, or a Stripe t=...,v1=... header)' });
    return hmacSign(algo, secret, payload).then(function (r) {
      if (!r.ok) return r;
      return { ok: true, scheme: algo === 'SHA-1' ? 'GitHub legacy sha1' : 'GitHub/generic sha256', match: timingSafeEq(r.out, expected.toLowerCase()), computed: r.out };
    });
  }
  /* ---- wave-14: PEM <-> DER ---- */
  function pemUnwrap(pem) {
    var m = /-----BEGIN ([A-Z0-9 ]+)-----([A-Za-z0-9+/=\r\n]+)-----END \1-----/.exec(String(pem).trim());
    if (!m) return { ok: false, err: 'No PEM block found' };
    var b64 = m[2].replace(/\s+/g, ''), bin;
    try { bin = atob(b64); } catch (e) { return { ok: false, err: 'Bad base64 body' }; }
    var hex = '';
    for (var i = 0; i < bin.length; i++) hex += ('0' + (bin.charCodeAt(i) & 255).toString(16)).slice(-2);
    return { ok: true, label: m[1], der: hex, base64: b64 };
  }
  function pemWrap64(label, derHex) {
    if (!/^[0-9a-fA-F\s]+$/.test(derHex) || derHex.replace(/\s+/g, '').length % 2) return { ok: false, err: 'DER must be an even number of hex digits' };
    var clean = derHex.replace(/\s+/g, '').toLowerCase(), bin = '';
    for (var i = 0; i < clean.length; i += 2) bin += String.fromCharCode(parseInt(clean.substr(i, 2), 16));
    var b64 = btoa(bin), lines = [];
    for (i = 0; i < b64.length; i += 64) lines.push(b64.substr(i, 64));
    return { ok: true, out: '-----BEGIN ' + label + '-----\n' + lines.join('\n') + '\n-----END ' + label + '-----' };
  }
  /* ---- wave-14: security headers check ---- */
  function sechCheck(text) {
    var headers = {}, lines = String(text).split(/\r?\n/);
    lines.forEach(function (l) { var i = l.indexOf(':'); if (i > 0) headers[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); });
    var findings = [];
    function has(k) { return Object.prototype.hasOwnProperty.call(headers, k); }
    function f(name, ok, note) { findings.push({ name: name, ok: ok, note: note }); }
    f('Content-Security-Policy', has('content-security-policy'), has('content-security-policy') ? '' : 'missing');
    if (has('content-security-policy') && /unsafe-inline|unsafe-eval/.test(headers['content-security-policy'])) f('CSP strength', false, 'allows unsafe-inline or unsafe-eval');
    f('Strict-Transport-Security', has('strict-transport-security'), has('strict-transport-security') ? '' : 'missing');
    if (has('strict-transport-security')) { var ma = /max-age=(\d+)/i.exec(headers['strict-transport-security']); if (ma && +ma[1] < 15768000) f('HSTS max-age', false, 'max-age below 6 months'); }
    f('X-Content-Type-Options', headers['x-content-type-options'] === 'nosniff', has('x-content-type-options') ? 'not nosniff' : 'missing');
    f('X-Frame-Options or CSP frame-ancestors', has('x-frame-options') || (has('content-security-policy') && /frame-ancestors/.test(headers['content-security-policy'])), 'missing');
    f('Referrer-Policy', has('referrer-policy'), has('referrer-policy') ? '' : 'missing');
    f('Permissions-Policy', has('permissions-policy'), has('permissions-policy') ? '' : 'missing');
    if (has('server')) f('Server header', false, 'reveals: ' + headers['server'].slice(0, 40));
    if (has('x-powered-by')) f('X-Powered-By header', false, 'reveals: ' + headers['x-powered-by'].slice(0, 40));
    var good = findings.filter(function (x) { return x.ok; }).length;
    return { ok: true, findings: findings, good: good, total: findings.length };
  }
  /* ---- wave-14: CSP builder ---- */
  var CSP_DIRECTIVES = ['default-src', 'script-src', 'style-src', 'img-src', 'font-src', 'connect-src', 'media-src', 'object-src', 'frame-src', 'frame-ancestors', 'base-uri', 'form-action'];
  function cspBuild(rules, extras) {
    var parts = [];
    CSP_DIRECTIVES.forEach(function (d) {
      var srcs = (rules[d] || []).filter(Boolean);
      if (srcs.length) parts.push(d + ' ' + srcs.join(' '));
    });
    if (extras && extras.upgrade) parts.push('upgrade-insecure-requests');
    if (extras && extras.blockMixed) parts.push('block-all-mixed-content');
    return { ok: true, out: parts.join('; ') };
  }

  /* ---- wave-15: user-agent parser ---- */
  function uaParse(ua) {
    var s = String(ua || '').trim();
    if (!s) return { ok: false, err: 'Empty user agent' };
    var browser = 'Unknown', ver = '', os = 'Unknown', device = 'Desktop', engine = 'Unknown', m;
    if ((m = /Edg(?:e|A|iOS)?\/([\d.]+)/.exec(s))) { browser = 'Edge'; ver = m[1]; }
    else if ((m = /OPR\/([\d.]+)/.exec(s))) { browser = 'Opera'; ver = m[1]; }
    else if ((m = /Chrome\/([\d.]+)/.exec(s)) && !/Chromium/.test(s)) { browser = 'Chrome'; ver = m[1]; }
    else if ((m = /Chromium\/([\d.]+)/.exec(s))) { browser = 'Chromium'; ver = m[1]; }
    else if ((m = /Firefox\/([\d.]+)/.exec(s))) { browser = 'Firefox'; ver = m[1]; }
    else if ((m = /Version\/([\d.]+).*Safari/.exec(s))) { browser = 'Safari'; ver = m[1]; }
    else if ((m = /MSIE ([\d.]+)/.exec(s)) || (m = /rv:([\d.]+).*Trident/.exec(s))) { browser = 'Internet Explorer'; ver = m[1]; }
    else if ((m = /curl\/([\d.]+)/.exec(s))) { browser = 'curl'; ver = m[1]; }
    else if ((m = /(python-requests|axios|node-fetch|wget|PostmanRuntime|Go-http-client|okhttp|Java)\/?([\d.]*)/.exec(s))) { browser = m[1]; ver = m[2]; }
    if (/Windows NT 10/.test(s)) os = 'Windows 10/11';
    else if (/Windows NT 6\.3/.test(s)) os = 'Windows 8.1';
    else if (/Windows NT 6\.1/.test(s)) os = 'Windows 7';
    else if (/Windows/.test(s)) os = 'Windows';
    else if (/Android ([\d.]+)/.test(s)) os = 'Android ' + /Android ([\d.]+)/.exec(s)[1];
    else if (/iPhone|iPod/.test(s)) os = 'iOS (iPhone)';
    else if (/iPad/.test(s)) os = 'iPadOS';
    else if (/Mac OS X ([\d_]+)/.test(s)) os = 'macOS ' + /Mac OS X ([\d_]+)/.exec(s)[1].replace(/_/g, '.');
    else if (/CrOS/.test(s)) os = 'ChromeOS';
    else if (/Linux/.test(s)) os = 'Linux';
    if (/Mobile|iPhone|Android/.test(s) && !/iPad/.test(s)) device = 'Mobile';
    else if (/iPad|Tablet/.test(s)) device = 'Tablet';
    if (/bot|crawler|spider|Googlebot|bingbot|Slurp/i.test(s)) device = 'Bot/crawler';
    if (/Gecko\//.test(s) && /like Gecko/.test(s) === false && /Firefox/.test(s)) engine = 'Gecko';
    if (/AppleWebKit/.test(s)) engine = /Chrome|Chromium|Edg|OPR/.test(s) ? 'Blink (WebKit lineage)' : 'WebKit';
    else if (/Trident/.test(s)) engine = 'Trident';
    else if (/Gecko\//.test(s)) engine = 'Gecko';
    return { ok: true, browser: browser, version: ver, os: os, device: device, engine: engine };
  }
  /* ---- wave-15: well-known ports ---- */
  var PORTS = [[20, 'FTP data'], [21, 'FTP control'], [22, 'SSH / SFTP'], [23, 'Telnet'], [25, 'SMTP'], [53, 'DNS'], [67, 'DHCP server'], [68, 'DHCP client'], [69, 'TFTP'], [80, 'HTTP'], [110, 'POP3'], [123, 'NTP'], [143, 'IMAP'], [161, 'SNMP'], [389, 'LDAP'], [443, 'HTTPS'], [445, 'SMB'], [465, 'SMTPS (implicit TLS)'], [514, 'Syslog'], [587, 'SMTP submission'], [636, 'LDAPS'], [993, 'IMAPS'], [995, 'POP3S'], [1080, 'SOCKS proxy'], [1194, 'OpenVPN'], [1433, 'MSSQL'], [1521, 'Oracle DB'], [2049, 'NFS'], [2375, 'Docker (plain)'], [2376, 'Docker (TLS)'], [3000, 'Dev servers (common)'], [3306, 'MySQL/MariaDB'], [3389, 'RDP'], [4200, 'Angular dev'], [5000, 'Flask/dev'], [5173, 'Vite dev'], [5432, 'PostgreSQL'], [5672, 'AMQP (RabbitMQ)'], [5900, 'VNC'], [6379, 'Redis'], [6443, 'Kubernetes API'], [8000, 'HTTP dev (common)'], [8080, 'HTTP alternate / proxy'], [8443, 'HTTPS alternate'], [9000, 'PHP-FPM / Portainer'], [9092, 'Kafka'], [9200, 'Elasticsearch'], [11211, 'Memcached'], [27017, 'MongoDB'], [25565, 'Minecraft']];
  function portFilter(q) {
    q = String(q || '').toLowerCase().trim();
    if (!q) return { ok: true, rows: PORTS };
    return { ok: true, rows: PORTS.filter(function (p) { return String(p[0]).indexOf(q) >= 0 || p[1].toLowerCase().indexOf(q) >= 0; }) };
  }
  /* ---- wave-15: SPF builder/checker ---- */
  function spfBuild(o) {
    var parts = ['v=spf1'];
    (o.includes || []).forEach(function (d) { if (d) parts.push('include:' + d); });
    if (o.a) parts.push('a');
    if (o.mx) parts.push('mx');
    (o.ip4 || []).forEach(function (x) { if (x) parts.push('ip4:' + x); });
    (o.ip6 || []).forEach(function (x) { if (x) parts.push('ip6:' + x); });
    parts.push((o.allPolicy || '~') + 'all');
    return { ok: true, out: parts.join(' ') };
  }
  function spfCheck(rec) {
    var t = String(rec).trim(), issues = [];
    if (!/^v=spf1\b/.test(t)) issues.push('must start with v=spf1');
    var mechs = t.split(/\s+/).slice(1);
    var lookups = 0;
    mechs.forEach(function (m2) {
      var bare = m2.replace(/^[+~?-]/, '');
      if (/^(include:|exists:|redirect=|a$|a[:/]|mx$|mx[:/]|ptr$|ptr[:/])/.test(bare)) lookups++;
      if (/^(\+|-|~|\?)?ptr[:\s]/.test(m2) || /(^|[+~?-])ptr$/.test(m2)) issues.push('ptr mechanism is deprecated (RFC 7208)');
      if (m2 && !/^[+~?-]?(all|a|mx|ptr|ip4|ip6|include|exists|redirect|exp)([:=]|$)/.test(m2)) issues.push('unknown mechanism: ' + m2);
    });
    if (lookups > 10) issues.push('DNS lookup budget exceeded: ' + lookups + ' mechanisms cause lookups (limit 10)');
    if (!/[+~?-]?all\b/.test(t)) issues.push('no all mechanism at the end');
    if (/\ball\b/.test(t) && !/-all/.test(t)) issues.push('consider -all (fail) or ~all (softfail) instead of allowing everything');
    return { ok: true, issues: issues, lookups: lookups };
  }
  /* ---- wave-15: DMARC builder ---- */
  function dmarcBuild(o) {
    var parts = ['v=DMARC1', 'p=' + (o.policy || 'none')];
    if (o.rua) parts.push('rua=' + o.rua);
    if (o.ruf) parts.push('ruf=' + o.ruf);
    if (o.sp && o.sp !== o.policy) parts.push('sp=' + o.sp);
    if (o.pct && o.pct !== 100) parts.push('pct=' + o.pct);
    if (o.adkim && o.adkim !== 'r') parts.push('adkim=' + o.adkim);
    if (o.aspf && o.aspf !== 'r') parts.push('aspf=' + o.aspf);
    if (o.fo) parts.push('fo=' + o.fo);
    return { ok: true, out: parts.join('; ') };
  }
  /* ---- wave-15: CORS builder ---- */
  function corsBuild(o) {
    var out = [];
    out.push('Access-Control-Allow-Origin: ' + (o.origin || '*'));
    if (o.methods) out.push('Access-Control-Allow-Methods: ' + o.methods);
    if (o.headers) out.push('Access-Control-Allow-Headers: ' + o.headers);
    if (o.credentials) out.push('Access-Control-Allow-Credentials: true');
    if (o.maxAge) out.push('Access-Control-Max-Age: ' + o.maxAge);
    if (o.expose) out.push('Access-Control-Expose-Headers: ' + o.expose);
    var warn = (o.credentials && (o.origin === '*' || !o.origin)) ? 'Credentials cannot be combined with origin *' : '';
    return { ok: true, out: out.join('\n'), warn: warn };
  }
  /* ---- wave-15: Cache-Control ---- */
  var CC_DIRS = ['no-cache', 'no-store', 'public', 'private', 'must-revalidate', 'no-transform', 'immutable', 'stale-while-revalidate', 'stale-if-error'];
  function ccBuild(o) {
    var parts = [];
    CC_DIRS.forEach(function (d) { if (o[d]) parts.push(d); });
    if (o.maxAge !== '' && o.maxAge != null) parts.push('max-age=' + o.maxAge);
    if (o.sMaxAge) parts.push('s-maxage=' + o.sMaxAge);
    return { ok: true, out: parts.join(', ') || '(empty)' };
  }
  function ccParse(s) {
    var out = [];
    String(s).split(',').forEach(function (p) { p = p.trim(); if (p) out.push(p); });
    var issues = [];
    if (out.indexOf('no-store') >= 0 && out.indexOf('public') >= 0) issues.push('no-store contradicts public');
    if (out.some(function (p) { return /^max-age=0$/.test(p); }) && out.indexOf('immutable') >= 0) issues.push('max-age=0 contradicts immutable');
    return { ok: true, directives: out, issues: issues };
  }
  /* ---- wave-15: HTTP auth header ---- */
  function basicAuthHeader(user, pass) {
    return { ok: true, out: 'Authorization: Basic ' + btoa(unescape(encodeURIComponent(user + ':' + pass))) };
  }
  /* ---- wave-15: Set-Cookie parse/build ---- */
  function cookieParse(h) {
    var parts = String(h).split(';').map(function (p) { return p.trim(); });
    var eq = parts[0].indexOf('=');
    if (eq <= 0) return { ok: false, err: 'First part must be name=value' };
    var c = { ok: true, name: parts[0].slice(0, eq), value: parts[0].slice(eq + 1), attrs: {} };
    parts.slice(1).forEach(function (p) {
      var i = p.indexOf('='), k = (i > 0 ? p.slice(0, i) : p).toLowerCase(), v = i > 0 ? p.slice(i + 1) : true;
      c.attrs[k] = v;
    });
    return c;
  }
  function cookieBuild(o) {
    if (!o.name) return { ok: false, err: 'Name is required' };
    var s = o.name + '=' + (o.value || '');
    if (o.expires) s += '; Expires=' + o.expires;
    if (o.maxAge) s += '; Max-Age=' + o.maxAge;
    if (o.domain) s += '; Domain=' + o.domain;
    if (o.path) s += '; Path=' + o.path;
    if (o.secure) s += '; Secure';
    if (o.httpOnly) s += '; HttpOnly';
    if (o.sameSite) s += '; SameSite=' + o.sameSite;
    return { ok: true, out: s };
  }
  /* ---- wave-15: sitemap ---- */
  function sitemapBuild(urls) {
    var body = urls.map(function (u) {
      var x = '  <url>\n    <loc>' + u.loc.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</loc>\n';
      if (u.lastmod) x += '    <lastmod>' + u.lastmod + '</lastmod>\n';
      if (u.changefreq) x += '    <changefreq>' + u.changefreq + '</changefreq>\n';
      if (u.priority) x += '    <priority>' + u.priority + '</priority>\n';
      return x + '  </url>';
    }).join('\n');
    return { ok: true, out: '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + body + '\n</urlset>' };
  }
  function sitemapParse(xml) {
    var locs = [], re = /<loc>([^<]+)<\/loc>/g, m;
    while ((m = re.exec(xml))) locs.push(m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
    var issues = [];
    if (!/<urlset|<sitemapindex/.test(xml)) issues.push('no <urlset> or <sitemapindex> root');
    if (locs.length === 0) issues.push('no <loc> entries');
    locs.forEach(function (u) { if (!/^https?:\/\//.test(u)) issues.push('not an absolute URL: ' + u.slice(0, 60)); });
    if (locs.length > 50000) issues.push('over 50,000 URLs (sitemap limit)');
    return { ok: true, urls: locs, count: locs.length, issues: issues };
  }
  /* ---- wave-15: Mongo ObjectId ---- */
  function objIdParse(s) {
    var t = String(s).trim();
    if (!/^[0-9a-fA-F]{24}$/.test(t)) return { ok: false, err: 'An ObjectId is 24 hex characters' };
    var ts = parseInt(t.slice(0, 8), 16);
    return { ok: true, timestamp: ts, date: new Date(ts * 1000).toISOString(), random: t.slice(8, 18), counter: parseInt(t.slice(18, 24), 16) };
  }
  /* ---- wave-15: Snowflake IDs ---- */
  var SNOW_EPOCHS = { discord: 1420070400000, twitter: 1288834974657 };
  function snowDecode(id, epochName) {
    if (!/^\d{5,25}$/.test(String(id).trim())) return { ok: false, err: 'A snowflake is a decimal number' };
    var v = BigInt(id.trim());
    var epoch = BigInt(SNOW_EPOCHS[epochName] || 0);
    var ms = Number((v >> 22n) + epoch);
    return { ok: true, date: new Date(ms).toISOString(), worker: Number((v >> 17n) & 31n), process: Number((v >> 12n) & 31n), increment: Number(v & 4095n) };
  }
  /* ---- wave-15: access log analyzer (CLF / combined) ---- */
  function alogAnalyze(text) {
    var lines = String(text).split(/\r?\n/), total = 0, bad = 0;
    var ips = {}, paths = {}, statuses = {}, methods = {};
    var re = /^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"(\S+)\s+(\S+)[^"]*"\s+(\d{3})\s+(\S+)/;
    lines.forEach(function (l) {
      if (!l.trim()) return;
      var m = re.exec(l);
      if (!m) { bad++; return; }
      total++;
      ips[m[1]] = (ips[m[1]] || 0) + 1;
      paths[m[4]] = (paths[m[4]] || 0) + 1;
      statuses[m[5]] = (statuses[m[5]] || 0) + 1;
      methods[m[3]] = (methods[m[3]] || 0) + 1;
    });
    function top(obj, n) { return Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n || 10); }
    return { ok: true, total: total, bad: bad, topIps: top(ips), topPaths: top(paths), statuses: top(statuses, 50), methods: top(methods, 20) };
  }
  /* ---- wave-15: JSONL workbench ---- */
  function jsonlValidate(text) {
    var lines = String(text).split(/\r?\n/), ok = 0, errs = [], pretty = [];
    lines.forEach(function (l, i) {
      if (!l.trim()) return;
      try { var v = JSON.parse(l); ok++; pretty.push(JSON.stringify(v, null, 2)); }
      catch (e) { errs.push({ line: i + 1, msg: String(e.message || e).slice(0, 120) }); }
    });
    return { ok: true, valid: ok, errors: errs, pretty: pretty.join('\n\n') };
  }

  /* ---- OpenPGP helpers (lazy-loaded OpenPGP.js; module passed in so Node tests can inject it) ---- */
  function pgpEncrypt(ogp, pubArmored, text) {
    return ogp.readKey({ armoredKey: pubArmored }).then(function (key) {
      return ogp.createMessage({ text: text }).then(function (msg) {
        return ogp.encrypt({ message: msg, encryptionKeys: key, format: 'armored' });
      });
    }).then(function (out) {
      return { ok: true, out: out };
    }, function (e) {
      return { ok: false, err: String((e && e.message) || e) };
    });
  }
  function pgpVerify(ogp, pubArmored, data, sigArmored) {
    return Promise.all([ogp.readKey({ armoredKey: pubArmored }), ogp.readSignature({ armoredSignature: sigArmored })]).then(function (parts) {
      return ogp.createMessage({ text: data }).then(function (msg) {
        return ogp.verify({ message: msg, signature: parts[1], verificationKeys: parts[0], format: 'utf8' });
      });
    }).then(function (res) {
      var sig = res.signatures && res.signatures[0];
      if (!sig) return { ok: true, valid: false };
      return Promise.resolve(sig.verified).then(function (v) {
        return { ok: true, valid: !!v, keyid: (sig.keyID && sig.keyID.toHex) ? sig.keyID.toHex().toUpperCase() : '' };
      }, function () {
        return { ok: true, valid: false };
      });
    }, function (e) {
      return { ok: false, err: String((e && e.message) || e) };
    });
  }

  return { srScan: srScan, srExport: srExport, fmtJSON: fmtJSON, minJSON: minJSON, b64encode: b64encode, b64decode: b64decode,
           urlEncode: urlEncode, urlDecode: urlDecode, uuid4: uuid4, UUID_NIL: UUID_NIL, UUID_MAX: UUID_MAX, uuidFormat: uuidFormat, tsToDate: tsToDate, dateToTs: dateToTs, regexTest: regexTest, parseColor: parseColor, rgbToHex: rgbToHex, rgbToHsl: rgbToHsl, hslToRgb: hslToRgb, lineDiff: lineDiff, jwtDecode: jwtDecode, hashText: hashText, convertBase: convertBase, caseConvert: caseConvert, normalizeSearch: normalizeSearch, toolMatches: toolMatches, TOOLS_META: TOOLS_META, cronNext: cronNext, cronMatcher: cronMatcher, parseCSV: parseCSV, csvToJSON: csvToJSON, jsonToCSV: jsonToCSV, htmlEncode: htmlEncode, htmlEncodeAll: htmlEncodeAll, htmlDecode: htmlDecode, genPassword: genPassword, loremGen: loremGen, textStats: textStats, jsonEscape: jsonEscape, jsonUnescape: jsonUnescape, slugify: slugify, hasWebGPU: hasWebGPU, buildRegexExplainPrompt: buildRegexExplainPrompt, mdRender: mdRender, yamlToJSON: yamlToJSON, jsonToYAML: jsonToYAML, hmacSign: hmacSign, ulid: ulid, nanoid: nanoid, orderSections: orderSections, sqlFormat: sqlFormat, tzConvert: tzConvert, tsFromJSON: tsFromJSON, qrEncode: qrEncode, openapiValidate: openapiValidate, MERMAID_SAMPLES: MERMAID_SAMPLES, jsonGraphBuild: jsonGraphBuild, jsonGraphLayout: jsonGraphLayout, jsonGraphSvg: jsonGraphSvg, jgPath: jgPath, dbmlParse: dbmlParse, ddlToDbml: ddlToDbml, connParse: connParse, fcCompare: fcCompare, binParse: binParse, cpcParseLog: cpcParseLog, cpcParseGit: cpcParseGit, cpcGuessPrice: cpcGuessPrice, cpcCost: cpcCost, cpcAttribute: cpcAttribute, cpcReport: cpcReport, agrImports: agrImports, agrBuild: agrBuild, agrCycles: agrCycles, agrFolders: agrFolders, agrSummary: agrSummary, agrZip: agrZip, agrLayout: agrLayout, mclParse: mclParse, mclLock: mclLock, mclLockText: mclLockText, mclDiff: mclDiff, mclFlags: mclFlags, mclReport: mclReport, mclCanon: mclCanon, acSim: acSim, acSpikes: acSpikes, acParseEvents: acParseEvents, acChartSvg: acChartSvg, acMoney: acMoney, acRouting: acRouting, AC_PRICES: AC_PRICES, rdScan: rdScan, rdRedact: rdRedact, rdRestore: rdRestore, rdEntropy: rdEntropy, vbEngine: vbEngine, vbMemory: vbMemory, vbModel: vbModel, vbCrossover: vbCrossover, vbAdvise: vbAdvise, vbChartSvg: vbChartSvg, vbFmtMs: vbFmtMs, vbFmtBytes: vbFmtBytes, hexToBytes: hexToBytes, disRun: disRun, fcFirstDiff: fcFirstDiff, fcHexDump: fcHexDump, fcIsText: fcIsText, fcIgnored: fcIgnored, connBuild: connBuild, dbmlSvg: dbmlSvg, dbmlSql: dbmlSql, diffRows: diffRows, wordDiff: wordDiff, diffUnified: diffUnified, sqlResultCSV: sqlResultCSV, qrSvg: qrSvg, qrRsDivisor: qrRsDivisor, qrRsRemainder: qrRsRemainder, mockGenerate: mockGenerate, mockParseSchema: mockParseSchema, cidrInfo: cidrInfo, jsonPathQuery: jsonPathQuery, dateDiff: dateDiff, chmodCalc: chmodCalc, asciiTable: asciiTable, STR: STR, page: page, jsonDiff: jsonDiff, jdShort: jdShort, jsonSchemaValidate: jsonSchemaValidate, envParse: envParse, envCompare: envCompare, curlParse: curlParse, curlConvert: curlConvert, curlToFetch: curlToFetch, curlToPython: curlToPython, curlToRaw: curlToRaw, harParse: harParse, harAnalyze: harAnalyze, harFindSensitive: harFindSensitive, harRedact: harRedact, CHN_STEPS: CHN_STEPS, CHN_CATS: CHN_CATS, CHN_PRESETS: CHN_PRESETS, vbQuant: vbQuant, acCompareModels: acCompareModels, acCsv: acCsv, cpcStats: cpcStats, cpcCsv: cpcCsv, mclSchemaChanges: mclSchemaChanges, dpCsv: dpCsv, chnRun: chnRun, chnEncode: chnEncode, chnDecode: chnDecode, chnCleanState: chnCleanState, chnDefaults: chnDefaults,
           bkEscape: bkEscape, bkUnescape: bkUnescape,
           ipv6Expand: ipv6Expand, ipv6Compress: ipv6Compress, ipv6Full: ipv6Full, ipv6Info: ipv6Info, ipv4ToMapped: ipv4ToMapped,
           idnToPunycode: idnToPunycode, punycodeToIdn: punycodeToIdn, punyEncode: punyEncode, punyDecode: punyDecode,
           mdTableParse: mdTableParse, mdTableToJSON: mdTableToJSON, mdTableToCSV: mdTableToCSV, jsonToMdTable: jsonToMdTable,
           emailHeadersParse: emailHeadersParse, emailHeadersAnalyze: emailHeadersAnalyze,
           morseEncode: morseEncode, morseDecode: morseDecode, MORSE: MORSE, colorScale: colorScale, EASINGS: EASINGS, bezierYatX: bezierYatX, bezierCss: bezierCss, floatExplore: floatExplore, bitwise: bitwise, bwParse: bwParse, identifyHash: identifyHash, sshParseKey: sshParseKey, sshFingerprint: sshFingerprint, gzipTextEncode: gzipTextEncode, gzipTextDecode: gzipTextDecode, svgPlaceholder: svgPlaceholder, buildManifest: buildManifest, buildSecurityTxt: buildSecurityTxt, lineOp: lineOp, lineCompare: lineCompare, natCmp: natCmp, buildTextShadow: buildTextShadow, CLIP_SHAPES: CLIP_SHAPES, clipPathCss: clipPathCss, htmlTable: htmlTable, xmlPretty: xmlPretty, samlDecode: samlDecode, aspectRatio: aspectRatio, LICENSES: LICENSES, licenseText: licenseText, pxRem: pxRem, blobRadius: blobRadius, emailValidate: emailValidate, htmlToMd: htmlToMd, jsonToQuery: jsonToQuery, queryToJson: queryToJson, EXIF_TAGS: EXIF_TAGS, exifParse: exifParse, C2I_THEMES: C2I_THEMES, C2I_KEYWORDS: C2I_KEYWORDS, codeImageTokens: codeImageTokens, codeImageOpts: codeImageOpts, codeImageRender: codeImageRender, CODE128_PATTERNS: CODE128_PATTERNS, code128B: code128B, code128Svg: code128Svg, X509_OIDS: X509_OIDS, x509ParsePem: x509ParsePem, x509Fingerprint: x509Fingerprint, svgToJsx: svgToJsx, SVG_ATTR_MAP: SVG_ATTR_MAP, DNS_RECORDS: DNS_RECORDS,
           passPhrase: passPhrase, PPG_WORDS: PPG_WORDS, cronDescribe: cronDescribe, cronFieldParts: cronFieldParts,
           iniParse: iniParse, jsonToINI: jsonToINI, robotsParse: robotsParse, robotsCheck: robotsCheck,
           ogTags: ogTags, svgOptimize: svgOptimize,
           htmlFormat: htmlFormat, htmlMinify: htmlMinify, jsonToPHP: jsonToPHP, phpToJSON: phpToJSON,
           gradientCss: gradientCss, hexToRgba: hexToRgba, shadowCss: shadowCss,
           GIT_CHEATS: GIT_CHEATS, DOCKER_CHEATS: DOCKER_CHEATS, LINUX_CHEATS: LINUX_CHEATS, KUBECTL_CHEATS: KUBECTL_CHEATS,
           aesEncrypt: aesEncrypt, aesDecrypt: aesDecrypt, bytesToB64: bytesToB64, b64ToBytes: b64ToBytes,
           uniInspect: uniInspect, uniBlockName: uniBlockName, mdToHtml: mdToHtml,
           semverParse: semverParse, semverCompare: semverCompare, dockerRunToCompose: dockerRunToCompose,
           cssFormat: cssFormat, cssMinify: cssMinify, HTTP_HEADERS: HTTP_HEADERS, MIME_TYPES: MIME_TYPES, refFilter: refFilter, b32encode: b32encode, b32decode: b32decode, b32encodeBytes: b32encodeBytes, b32decodeBytes: b32decodeBytes, b58encode: b58encode, b58decode: b58decode,
           tomlParse: tomlParse, tomlStringify: tomlStringify, xmlParse: xmlParse, xmlStringify: xmlStringify, xmlEscapeText: xmlEscapeText,
           urlParseParts: urlParseParts, hotpCode: hotpCode, totpCode: totpCode, passwordStrength: passwordStrength,
           uuid7: uuid7, idInfo: idInfo, contrastRatio: contrastRatio, HTTP_STATUS: HTTP_STATUS, httpStatusRows: httpStatusRows,
           jsonToCode: jsonToCode, jwtVerifyHs256: jwtVerifyHs256, pemWrap: pemWrap, rsaKeyPairPEM: rsaKeyPairPEM,
           wsInspect: wsInspect, wsConvert: wsConvert, wsVisible: wsVisible, rrReplace: rrReplace, linesToComma: linesToComma, commaToLines: commaToLines, pfxLines: pfxLines, wordFreq: wordFreq, stripDiacritics: stripDiacritics, smartToStraight: smartToStraight, straightToSmart: straightToSmart, invisScan: invisScan, invisStrip: invisStrip, fwToHw: fwToHw, hwToFw: hwToFw, digitsConvert: digitsConvert, textToHex: textToHex, hexToText: hexToText, textToBin: textToBin, binToText: binToText, caesar: caesar, qpEncode: qpEncode, qpDecode: qpDecode,
           UNITS: UNITS, unitDims: unitDims, unitList: unitList, unitConvert: unitConvert, fmtDuration: fmtDuration, transferTime: transferTime, pctCalc: pctCalc, isPrime: isPrime, factorize: factorize, gcdBig: gcdBig, lcmBig: lcmBig, toRoman: toRoman, fromRoman: fromRoman, numberToWords: numberToWords, isoDurParse: isoDurParse, isoDurFormat: isoDurFormat, weekInfo: weekInfo, dfmtFormat: dfmtFormat, ascii85Encode: ascii85Encode, ascii85Decode: ascii85Decode, crc32Bytes: crc32Bytes, adler32Bytes: adler32Bytes, checksumText: checksumText,
           md5Hex: md5Hex, sha3Hex: sha3Hex, xxh32: xxh32, xxh64: xxh64, jwtSignHs256: jwtSignHs256, pkceGenerate: pkceGenerate, sriHash: sriHash, whsigCheck: whsigCheck, timingSafeEq: timingSafeEq, pemUnwrap: pemUnwrap, pemWrap64: pemWrap64, sechCheck: sechCheck, CSP_DIRECTIVES: CSP_DIRECTIVES, cspBuild: cspBuild,
           uaParse: uaParse, PORTS: PORTS, portFilter: portFilter, spfBuild: spfBuild, spfCheck: spfCheck, dmarcBuild: dmarcBuild, corsBuild: corsBuild, CC_DIRS: CC_DIRS, ccBuild: ccBuild, ccParse: ccParse, basicAuthHeader: basicAuthHeader, cookieParse: cookieParse, cookieBuild: cookieBuild, sitemapBuild: sitemapBuild, sitemapParse: sitemapParse, objIdParse: objIdParse, SNOW_EPOCHS: SNOW_EPOCHS, snowDecode: snowDecode, alogAnalyze: alogAnalyze, jsonlValidate: jsonlValidate,
           pgpEncrypt: pgpEncrypt, pgpVerify: pgpVerify };
});
