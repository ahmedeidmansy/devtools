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
  /* Search index per tool, in the order sections are built in page(). */
  var TOOLS_META = [
    { search: 'json formatter minify validator منسّق تحقق ضغط جيسون' },
    { search: 'base64 encode decode بيس64 ترميز فك' },
    { search: 'url encode decode percent رابط روابط ترميز' },
    { search: 'uuid v4 generator guid معرّف معرف توليد عشوائي' },
    { search: 'unix timestamp epoch time date converter طابع زمني تاريخ يونكس' },
    { search: 'regex regular expression tester تعابير نمطية مختبر ريجكس' },
    { search: 'colour color converter hex rgb hsl ألوان لون محوّل' },
    { search: 'diff compare lines مقارنة أسطر فرق' },
    { search: 'jwt decoder token json web فك رمز توكن' },
    { search: 'hash sha generator sha256 sha512 بصمة بصمات تشفير هاش' },
    { search: 'number base converter binary octal hex decimal bigint أسس عددية ثنائي ثماني عشري' },
    { search: 'case converter camel pascal snake kebab title lower حالات أسماء تحويل' }
  ];

  var STR = {
    en: {
      title: 'Developer tools', intro: 'Small utilities for everyday programming. Everything runs on your device; nothing is sent anywhere.',
      json: 'JSON formatter and validator', jsonD: 'Paste JSON, then format it with two-space indentation, minify it, or check it is valid.',
      b64: 'Base64 encode / decode', b64D: 'UTF-8 safe: Arabic and emoji encode and decode correctly.',
      url: 'URL encode / decode', urlD: 'Percent-encode text for a URL query, or decode it back.',
      uuid: 'UUID v4 generator', uuidD: 'Random RFC 4122 version 4 identifiers, from the browser crypto source.',
      unix: 'Unix timestamp converter', unixD: 'Seconds (or milliseconds) to a date, or a date back to a timestamp.',
      fmt: 'Format', min: 'Minify', validate: 'Validate', enc: 'Encode', dec: 'Decode', gen: 'Generate',
      toDate: 'To date', toTs: 'To timestamp', phText: 'Type or paste here', phTs: 'e.g. 1700000000', phDate: 'e.g. 2023-11-14T22:13:20Z',
      errJSON: 'Invalid JSON: ', errB64: 'Not valid Base64: ', errURL: 'Could not decode: ', errTs: 'Not a timestamp: ', errDate: 'Not a date: ',
      msNote: 'read as milliseconds', secNote: 'read as seconds',
      re: 'Regex tester', reD: 'Test a JavaScript regular expression against text. Up to 100 matches shown.', rePh: 'pattern, e.g. (\\d+)-(\\d+)', reFlags: 'flags (gim)', test: 'Test', reErr: 'Bad pattern: ', reNone: 'No matches.', reMore: 'first 100 shown',
      col: 'Colour converter', colD: 'Accepts #rgb, #rrggbb, rgb(r,g,b) or hsl(h,s%,l%); shows hex, RGB and HSL.', colPh: 'e.g. #0b5c7a or rgb(11,92,122)', conv: 'Convert', colErr: 'Unrecognised colour: ',
      dif: 'Line diff', difD: 'Compare two texts line by line. Lines only in the first text are red (-), only in the second green (+).', difA: 'First text', difB: 'Second text', compare: 'Compare', difErr: 'Diff failed: ',
      search: 'Search tools', noMatch: 'No matching tools.',
      added: 'added', removed: 'removed',
      jwt: 'JWT decoder', jwtD: 'Decodes the header and payload of a JSON Web Token and shows the time claims as dates. The signature is NOT verified: decoded does not mean trusted.', jwtPh: 'paste a JWT', dec2: 'Decode', jwtErr: 'Not a JWT: ', jwtSigned: 'signature present (not verified)', jwtUnsigned: 'no signature segment', jwtHeader: 'Header', jwtPayload: 'Payload',
      hash: 'Hash generator', hashD: 'SHA-1, SHA-256, SHA-384 and SHA-512 of any text, from the browser crypto module.', hashPh: 'text to hash', hashBtn: 'Hash', hashErr: 'Hash failed: ',
      base: 'Number base converter', baseD: 'Decimal, hex (0x..), binary (0b..) and octal (0o..), arbitrary size via BigInt.', basePh: 'e.g. 255 or 0xff or 0b1111', baseBtn: 'Convert', baseErr: 'Not a number: ',
      caseC: 'Case converter', caseD: 'One name in every convention: camelCase, PascalCase, snake_case, kebab-case, UPPER_SNAKE, Title and lower case.', casePh: 'e.g. user first name', caseBtn: 'Convert', caseErr: 'Could not convert: '
    },
    ar: {
      title: 'أدوات المطوّر', intro: 'أدوات صغيرة للبرمجة اليومية. كل شيء يعمل على جهازك ولا يُرسل أي شيء.',
      json: 'منسّق JSON ومتحقّق منه', jsonD: 'ألصق JSON ثم نسّقه بمسافتين، أو اضغطه، أو تحقق من صلاحيته.',
      b64: 'ترميز بيس64 وفكّه', b64D: 'آمن مع UTF-8: العربية والرموز تُرمَّز وتُفكّ بشكل صحيح.',
      url: 'ترميز الروابط وفكّه', urlD: 'رمّز النص بنسب مئوية لاستعلام رابط، أو فكّه.',
      uuid: 'مولّد UUID v4', uuidD: 'معرّفات عشوائية وفق RFC 4122 الإصدار الرابع، من مولّد التشفير في المتصفح.',
      unix: 'محوّل الطابع الزمني Unix', unixD: 'من ثوانٍ (أو مللي ثانية) إلى تاريخ، أو من تاريخ إلى طابع زمني.',
      fmt: 'تنسيق', min: 'ضغط', validate: 'تحقق', enc: 'ترميز', dec: 'فكّ الترميز', gen: 'توليد',
      toDate: 'إلى تاريخ', toTs: 'إلى طابع زمني', phText: 'اكتب أو ألصق هنا', phTs: 'مثال: 1700000000', phDate: 'مثال: 2023-11-14T22:13:20Z',
      errJSON: 'JSON غير صالح: ', errB64: 'ليس بيس64 صالحًا: ', errURL: 'تعذّر الفك: ', errTs: 'ليس طابعًا زمنيًا: ', errDate: 'ليس تاريخًا: ',
      msNote: 'قُرئ كمللي ثانية', secNote: 'قُرئ كثوانٍ',
      re: 'مختبر التعابير النمطية', reD: 'جرّب تعبيرًا نمطيًا بجافاسكربت على نص. تُعرض حتى 100 مطابقة.', rePh: 'النمط، مثل (\\d+)-(\\d+)', reFlags: 'الأعلام (gim)', test: 'اختبر', reErr: 'نمط غير صالح: ', reNone: 'لا مطابقات.', reMore: 'تُعرض أول 100',
      col: 'محوّل الألوان', colD: 'يقبل #rgb أو #rrggbb أو rgb(r,g,b) أو hsl(h,s%,l%) ويعرض hex وRGB وHSL.', colPh: 'مثال: #0b5c7a أو rgb(11,92,122)', conv: 'حوّل', colErr: 'لون غير معروف: ',
      dif: 'مقارنة الأسطر', difD: 'قارن نصّين سطرًا بسطر. الأسطر الموجودة في النص الأول فقط حمراء (-) وفي الثاني فقط خضراء (+).', difA: 'النص الأول', difB: 'النص الثاني', compare: 'قارن', difErr: 'فشلت المقارنة: ',
      search: 'ابحث في الأدوات', noMatch: 'لا أدوات مطابقة.',
      added: 'مضافة', removed: 'محذوفة',
      jwt: 'فاكّ رموز JWT', jwtD: 'يفكّ ترويسة الرمز وحمولته ويعرض حقول الوقت كتواريخ. التوقيع لا يُتحقق منه: الفكّ لا يعني الثقة.', jwtPh: 'ألصق رمز JWT', dec2: 'فكّ', jwtErr: 'ليس رمز JWT: ', jwtSigned: 'التوقيع موجود (غير متحقق منه)', jwtUnsigned: 'لا مقطع توقيع', jwtHeader: 'الترويسة', jwtPayload: 'الحمولة',
      hash: 'مولّد البصمات', hashD: 'SHA-1 وSHA-256 وSHA-384 وSHA-512 لأي نص، من وحدة التشفير في المتصفح.', hashPh: 'النص المراد بصمته', hashBtn: 'ابصم', hashErr: 'فشلت البصمة: ',
      base: 'محوّل الأسس العددية', baseD: 'عشري وست عشري (0x..) وثنائي (0b..) وثماني (0o..)، بأي حجم عبر BigInt.', basePh: 'مثال: 255 أو 0xff أو 0b1111', baseBtn: 'حوّل', baseErr: 'ليس عددًا: ',
      caseC: 'محوّل حالات الأسماء', caseD: 'اسم واحد بكل اصطلاح: camelCase وPascalCase وsnake_case وkebab-case وUPPER_SNAKE والعنوانية والصغرى.', casePh: 'مثال: user first name', caseBtn: 'حوّل', caseErr: 'تعذّر التحويل: '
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
  function show(out, r, errPrefix) {
    out.classList.toggle('err', !r.ok);
    out.textContent = r.ok ? r.out : errPrefix + r.err;
  }

  function page(langCode) {
    var S = STR[langCode === 'ar' ? 'ar' : 'en'];
    function lang2() { return langCode === 'ar' ? 'ar' : 'en'; }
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

    var idOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.uuid }));
    wrap.appendChild(el('p', { class: 'muted', text: S.uuidD }));
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () { idOut.classList.remove('err'); idOut.textContent = uuid4(); }, text: S.gen })
    ]));
    wrap.appendChild(idOut);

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
        reOut.textContent = r.count + (r.more ? '+ (' + S.reMore + ')' : '') + (lang2() === 'ar' ? S.reMatches : ' match' + (r.count === 1 ? '' : 'es')) + ':\n' +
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

    var dA = el('textarea', { class: 'dt', placeholder: S.difA, 'aria-label': S.difA });
    var dB = el('textarea', { class: 'dt', placeholder: S.difB, 'aria-label': S.difB });
    var dfOut = el('div', { class: 'dtout', 'aria-live': 'polite' });
    wrap.appendChild(el('h2', { text: S.dif }));
    wrap.appendChild(el('p', { class: 'muted', text: S.difD }));
    wrap.appendChild(dA); wrap.appendChild(dB);
    wrap.appendChild(el('div', { class: 'dtrow' }, [
      el('button', { onclick: function () {
        var r = lineDiff(dA.value, dB.value);
        if (!r.ok) { dfOut.classList.add('err'); dfOut.textContent = S.difErr + r.err; return; }
        dfOut.classList.remove('err');
        dfOut.innerHTML = '';
        dfOut.appendChild(el('div', { text: '+ ' + r.adds + ' ' + S.added + '  /  - ' + r.dels + ' ' + S.removed }));
        r.ops.forEach(function (o) {
          dfOut.appendChild(el('div', { class: o.t === 'add' ? 'diffadd' : o.t === 'del' ? 'diffdel' : '',
            text: (o.t === 'add' ? '+ ' : o.t === 'del' ? '- ' : '  ') + o.line }));
        });
      }, text: S.compare })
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
    wrap.appendChild(searchIn); wrap.appendChild(noRes);
    var secDivs = [];
    secs.forEach(function (nodes, i) {
      var d = el('div', { class: 'dtsec', 'data-search': (TOOLS_META[i] || {}).search || '' });
      nodes.forEach(function (x) { d.appendChild(x); });
      secDivs.push(d); wrap.appendChild(d);
    });
    function applyFilter() {
      var vis = 0;
      secDivs.forEach(function (d) {
        var show = toolMatches(searchIn.value, d.getAttribute('data-search'));
        d.style.display = show ? '' : 'none';
        if (show) vis++;
      });
      noRes.style.display = (!vis && normalizeSearch(searchIn.value)) ? '' : 'none';
    }
    searchIn.addEventListener('input', applyFilter);
    searchIn.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { searchIn.value = ''; applyFilter(); }
    });

    return wrap;
  }

  return { fmtJSON: fmtJSON, minJSON: minJSON, b64encode: b64encode, b64decode: b64decode,
           urlEncode: urlEncode, urlDecode: urlDecode, uuid4: uuid4, tsToDate: tsToDate, dateToTs: dateToTs, regexTest: regexTest, parseColor: parseColor, rgbToHex: rgbToHex, rgbToHsl: rgbToHsl, hslToRgb: hslToRgb, lineDiff: lineDiff, jwtDecode: jwtDecode, hashText: hashText, convertBase: convertBase, caseConvert: caseConvert, normalizeSearch: normalizeSearch, toolMatches: toolMatches, TOOLS_META: TOOLS_META, page: page };
});
