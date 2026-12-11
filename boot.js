/* Boot for the standalone dev tools site: language handling, header, footer, service worker. */
(function () {
  'use strict';
  var app = document.getElementById('app');
  /* Languages. 'ready' ones appear in the picker. en and ar are built into devtools.js; the rest load lang/<code>.js on demand. */
  var LANGS = [
    { c: 'en', n: 'English', tag: 'en' },
    { c: 'ar', n: '\u0627\u0644\u0639\u0631\u0628\u064a\u0629', tag: 'ar' },
    { c: 'fr', n: 'Fran\u00e7ais', tag: 'fr' },
    { c: 'de', n: 'Deutsch', tag: 'de' },
    { c: 'zh', n: '\u4e2d\u6587', tag: 'zh-Hans' },
    { c: 'hi', n: '\u0939\u093f\u0928\u094d\u0926\u0940', tag: 'hi' },
    { c: 'ko', n: '\ud55c\uad6d\uc5b4', tag: 'ko' }
  ];
  var STR = {
    en: { title: 'Dev Tools', picker: 'Language', author: 'Author: @ahmedeidmansy. MIT licence. Open source on GitHub.', note: 'Everything runs on your device. No data is collected or sent anywhere.' },
    fr: { title: 'Outils de développement', picker: 'Langue', author: 'Auteur : @ahmedeidmansy. Licence MIT. Open source sur GitHub.', note: 'Tout s\'exécute sur votre appareil. Aucune donnée n\'est collectée ni envoyée.' },
    de: { title: 'Entwickler-Werkzeuge', picker: 'Sprache', author: 'Autor: @ahmedeidmansy. MIT-Lizenz. Open Source auf GitHub.', note: 'Alles läuft auf Ihrem Gerät. Es werden keine Daten gesammelt oder irgendwohin gesendet.' },
    zh: { title: '开发者工具', picker: '语言', author: '作者：@ahmedeidmansy。MIT 许可。在 GitHub 上开源。', note: '一切都在你的设备上运行。不会收集或发送任何数据。' },
    ko: { title: '개발자 도구', picker: '언어', author: '작성자: @ahmedeidmansy. MIT 라이선스. GitHub에서 오픈 소스로 공개.', note: '모든 것이 기기에서 실행됩니다. 어떤 데이터도 수집되거나 전송되지 않습니다.' },
    hi: { title: 'डेवलपर टूल्स', picker: 'भाषा', author: 'लेखक: @ahmedeidmansy। MIT लाइसेंस। GitHub पर ओपन सोर्स।', note: 'सब कुछ आपके डिवाइस पर चलता है। कोई डेटा इकट्ठा या कहीं भेजा नहीं जाता।' },
    ar: { title: 'أدوات المطوّر', picker: 'اللغة', author: 'المؤلف: @ahmedeidmansy. رخصة MIT. مفتوح المصدر على GitHub.', note: 'كل شيء يعمل على جهازك. لا تُجمع أو تُرسل أي بيانات.' }
  };
  window.OrthoDevBoot = window.OrthoDevBoot || {};
  window.OrthoDevBoot.STR = STR;
  function el(tag, attrs, kids) {
    var n = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'onchange') n.addEventListener('change', attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  var cur = 'en';
  function known(c) { return LANGS.some(function (l) { return l.c === c; }); }
  function setLang(l) {
    cur = known(l) ? l : 'en';
    var meta = LANGS.filter(function (x) { return x.c === cur; })[0];
    document.documentElement.lang = meta.tag;
    document.documentElement.dir = cur === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem('lang', cur); } catch (e) {}
  }
  function load(c, cb) {
    if (c === 'en' || c === 'ar' || (window.OrthoDevLangs && window.OrthoDevLangs[c])) { cb(true); return; }
    var s = document.createElement('script'); s.src = 'lang/' + c + '.js?v=' + '43';
    s.onload = function () { cb(!!(window.OrthoDevLangs && window.OrthoDevLangs[c])); }; s.onerror = function () { cb(false); };
    document.head.appendChild(s);
  }
  function render() {
    var S = STR[cur] || STR.en;
    var previous = app.querySelector('header + div');
    if (previous && previous.disposeWorkbench) previous.disposeWorkbench();
    app.innerHTML = '';
    var sel = el('select', { class: 'langsel', 'aria-label': S.picker, onchange: function () { var c = sel.value; var body = app.querySelector('header + div'); if (body && body.confirmWorkbenchReplace && !body.confirmWorkbenchReplace()) { sel.value = cur; return; } load(c, function (ok) { setLang(ok ? c : 'en'); render(); }); } },
      LANGS.map(function (l) { var o = el('option', { value: l.c, text: l.n, lang: l.tag }); if (l.c === cur) o.setAttribute('selected', 'selected'); return o; }));
    app.appendChild(el('header', {}, [el('strong', { text: S.title }), el('span', { class: 'lang' }, [sel])]));
    app.appendChild(window.OrthoDev.page(cur));
    var gh = el('a', { href: 'https://github.com/ahmedeidmansy/devtools', text: 'GitHub' });
    app.appendChild(el('footer', {}, [
      el('p', { class: 'disc', text: S.note }),
      el('p', { text: S.author + ' ' }), gh
    ]));
    document.title = S.title;
  }
  var saved = null; try { saved = localStorage.getItem('lang'); } catch (e) {}
  var nav = (navigator.language || '').slice(0, 2);
  var want = known(saved) ? saved : (known(nav) ? nav : 'en');
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js');
  load(want, function (ok) { setLang(ok ? want : 'en'); render(); });
})();
