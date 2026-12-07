/* Boot for the standalone dev tools site: language handling, header, footer, service worker. */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var STR = {
    en: { title: 'Dev Tools', switchTo: 'العربية', author: 'Author: @ahmedeidmansy. MIT licence. Open source on GitHub.', note: 'Everything runs on your device. No data is collected or sent anywhere.' },
    ar: { title: 'أدوات المطوّر', switchTo: 'English', author: 'المؤلف: @ahmedeidmansy. رخصة MIT. مفتوح المصدر على GitHub.', note: 'كل شيء يعمل على جهازك. لا تُجمع أو تُرسل أي بيانات.' }
  };
  function el(tag, attrs, kids) {
    var n = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'onclick') n.addEventListener('click', attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  function lang() { return document.documentElement.lang === 'ar' ? 'ar' : 'en'; }
  function setLang(l) {
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem('lang', l); } catch (e) {}
  }
  function render() {
    var L = lang(), S = STR[L];
    app.innerHTML = '';
    app.appendChild(el('header', {}, [
      el('strong', { text: S.title }),
      el('span', { class: 'lang' }, [el('button', { text: S.switchTo, onclick: function () { setLang(L === 'ar' ? 'en' : 'ar'); render(); } })])
    ]));
    app.appendChild(window.OrthoDev.page(L));
    var gh = el('a', { href: 'https://github.com/ahmedeidmansy/devtools', text: 'GitHub' });
    app.appendChild(el('footer', {}, [
      el('p', { class: 'disc', text: S.note }),
      el('p', { text: S.author + ' ' }), gh
    ]));
    document.title = S.title;
  }
  var saved = null; try { saved = localStorage.getItem('lang'); } catch (e) {}
  var nav = (navigator.language || '').slice(0, 2);
  setLang(saved === 'ar' || saved === 'en' ? saved : (nav === 'ar' ? 'ar' : 'en'));
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  render();
})();
