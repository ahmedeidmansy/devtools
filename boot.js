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
    en: { title: 'Dev Tools', picker: 'Language', author: 'Author: @ahmedeidmansy. MIT licence. Open source on GitHub.', note: "Tool inputs are processed in your browser. The optional AI regex explainer downloads software and model files from external providers. The separate shared-diagram pilot uses GitHub sign-in and Supabase storage." },
    fr: { title: 'Outils de développement', picker: 'Langue', author: 'Auteur : @ahmedeidmansy. Licence MIT. Open source sur GitHub.', note: "Les outils traitent vos données dans le navigateur. L’assistant regex facultatif télécharge le logiciel et le modèle depuis des services externes. Le test séparé de partage de diagrammes utilise GitHub pour la connexion et Supabase pour le stockage." },
    de: { title: 'Entwickler-Werkzeuge', picker: 'Sprache', author: 'Autor: @ahmedeidmansy. MIT-Lizenz. Open Source auf GitHub.', note: "Die Werkzeuge verarbeiten Eingaben im Browser. Der optionale KI-RegEx-Erklärer lädt Software und Modelldateien von externen Anbietern. Die separate Testversion zur Diagrammfreigabe nutzt GitHub zur Anmeldung und Supabase zur Speicherung." },
    zh: { title: '开发者工具', picker: '语言', author: '作者：@ahmedeidmansy。MIT 许可。在 GitHub 上开源。', note: "工具在浏览器中处理输入。可选的 AI 正则表达式解释器从外部服务下载软件和模型文件。独立的图表共享试点使用 GitHub 登录及 Supabase 存储。" },
    ko: { title: '개발자 도구', picker: '언어', author: '작성자: @ahmedeidmansy. MIT 라이선스. GitHub에서 오픈 소스로 공개.', note: "도구는 입력을 브라우저에서 처리합니다. 선택 기능인 AI 정규식 설명 도구는 외부 서비스에서 소프트웨어와 모델 파일을 다운로드합니다. 별도 다이어그램 공유 시험판은 GitHub 로그인과 Supabase 저장소를 사용합니다." },
    hi: { title: 'डेवलपर टूल्स', picker: 'भाषा', author: 'लेखक: @ahmedeidmansy। MIT लाइसेंस। GitHub पर ओपन सोर्स।', note: "टूल आपके इनपुट को ब्राउज़र में प्रोसेस करते हैं। वैकल्पिक AI रेगेक्स टूल बाहरी सेवाओं से सॉफ़्टवेयर और मॉडल फ़ाइलें डाउनलोड करता है। अलग डायग्राम शेयरिंग पायलट में GitHub से साइन इन और Supabase पर स्टोरेज होता है।" },
    ar: { title: 'أدوات المطوّر', picker: 'اللغة', author: 'المؤلف: @ahmedeidmansy. رخصة MIT. مفتوح المصدر على GitHub.', note: "أدوات الموقع تعالج مدخلاتك داخل المتصفح. أداة شرح التعبيرات النمطية الاختيارية تنزّل البرنامج وملفات النموذج من مزوّدين خارجيين. النسخة التجريبية المنفصلة لمشاركة المخططات تستخدم GitHub لتسجيل الدخول وSupabase للتخزين." }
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
    var s = document.createElement('script'); s.src = 'lang/' + c + '.js?v=' + '44';
    s.onload = function () { cb(!!(window.OrthoDevLangs && window.OrthoDevLangs[c])); }; s.onerror = function () { cb(false); };
    document.head.appendChild(s);
  }
  var theme = null;
  var systemTheme = matchMedia('(prefers-color-scheme: dark)');
  try { theme = localStorage.getItem('devtools-theme'); } catch (e) {}
  function themeMode() { return theme === 'light' || theme === 'dark' ? theme : systemTheme.matches ? 'dark' : 'light'; }
  function updateTheme() {
    var mode = themeMode();
    document.documentElement.dataset.theme = mode;
    document.querySelector('meta[name=theme-color]').content = mode === 'dark' ? '#0b1218' : '#f2f5f7';
    var btn = app.querySelector('.themebtn');
    if (btn) { btn.textContent = mode === 'dark' ? '☀' : '☾'; btn.setAttribute('aria-pressed', String(mode === 'dark')); }
  }
  updateTheme();
  if (systemTheme.addEventListener) systemTheme.addEventListener('change', updateTheme);
  function render() {
    var S = STR[cur] || STR.en;
    var previous = app.querySelector('header + div');
    if (previous && previous.disposeWorkbench) previous.disposeWorkbench();
    app.innerHTML = '';
    var sel = el('select', { class: 'langsel', 'aria-label': S.picker, onchange: function () { var c = sel.value; var body = app.querySelector('header + div'); if (body && body.confirmWorkbenchReplace && !body.confirmWorkbenchReplace()) { sel.value = cur; return; } load(c, function (ok) { setLang(ok ? c : 'en'); render(); }); } },
      LANGS.map(function (l) { var o = el('option', { value: l.c, text: l.n, lang: l.tag }); if (l.c === cur) o.setAttribute('selected', 'selected'); return o; }));
    var themeName = {en:'Dark mode', ar:'الوضع الداكن', fr:'Mode sombre', de:'Dunkelmodus', zh:'深色模式', hi:'डार्क मोड', ko:'다크 모드'}[cur];
    var themeBtn = el('button', { class:'themebtn', type:'button', 'aria-label':themeName, title:themeName });
    themeBtn.addEventListener('click', function () {
      theme = themeMode() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('devtools-theme', theme); } catch (e) {}
      updateTheme();
    });
    var brand = el('a', {class:'brand', href:'#', 'aria-label':S.title}, [el('img', {class:'brandmark', src:'brand.svg', alt:'', width:'34', height:'34'}), el('span', {dir:'ltr', text:'DevTools'})]);
    app.appendChild(el('header', {}, [brand, el('div', {class:'hdrctl'}, [themeBtn, sel])]));
    updateTheme();
    app.appendChild(window.OrthoDev.page(cur));
    var gh = el('a', { href: 'https://github.com/ahmedeidmansy/devtools', text: 'GitHub' });
    app.appendChild(el('footer', {}, [
      el('p', { class: 'disc', text: S.note }),
      el('p', { text: S.author + ' ' }), gh
    ]));
  }
  var saved = null; try { saved = localStorage.getItem('lang'); } catch (e) {}
  var nav = (navigator.language || '').slice(0, 2);
  var want = known(saved) ? saved : (known(nav) ? nav : 'en');
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js');
  load(want, function (ok) { setLang(ok ? want : 'en'); render(); });
})();
