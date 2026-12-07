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
      msNote: 'read as milliseconds', secNote: 'read as seconds'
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
      msNote: 'قُرئ كمللي ثانية', secNote: 'قُرئ كثوانٍ'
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

    return wrap;
  }

  return { fmtJSON: fmtJSON, minJSON: minJSON, b64encode: b64encode, b64decode: b64decode,
           urlEncode: urlEncode, urlDecode: urlDecode, uuid4: uuid4, tsToDate: tsToDate, dateToTs: dateToTs, page: page };
});
