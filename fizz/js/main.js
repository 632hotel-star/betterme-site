(function () {
  'use strict';
  var FZ = window.FZ, root = document.documentElement, cfg = FZ.config;
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  FZ.base = ''; FZ.look = 'pearl';   // the one he wears on this page until a visitor picks another

  // ---------- language ----------
  // Arabic is the page's own text; it is kept the first time so we can come back to it.
  var texts = all('[data-i18n]'), arabic = texts.map(function (el) { return el.textContent; });
  var title = document.title, desc = document.querySelector('meta[name="description"]'), descArabic = desc.content;
  function lang() { return root.lang === 'en' ? 'en' : 'ar'; }
  function speak(l) {
    root.lang = l; root.dir = l === 'ar' ? 'rtl' : 'ltr';
    texts.forEach(function (el, i) { el.textContent = l === 'ar' ? arabic[i] : FZ.english[el.getAttribute('data-i18n')] || arabic[i]; });
    document.title = l === 'ar' ? title : FZ.english['meta.title'];
    desc.content = l === 'ar' ? descArabic : FZ.english['meta.description'];
    all('.js-page').forEach(function (a) { a.href = a.getAttribute('data-page') + '/' + (l === 'en' ? '#en' : ''); });
    all('.js-store img').forEach(function (i) { i.src = cfg.badge[l]; i.alt = l === 'ar' ? 'حمّله من App Store' : FZ.english.store; });
    var t = document.getElementById('lang'); t.lang = l === 'ar' ? 'en' : 'ar'; t.textContent = l === 'ar' ? 'English' : 'العربية';
    root.classList.remove('i18n-pending');
  }
  document.getElementById('lang').addEventListener('click', function () {
    var l = lang() === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('fizz-lang', l); } catch (e) {}
    try { var u = new URL(location.href); if (l === 'en') u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang'); history.replaceState(null, '', u); } catch (e) {}
    speak(l); FZ.measure(); FZ.relayout();
  });

  // ---------- the store link, from config.js ----------
  if (cfg.appStoreUrl) all('.js-soon').forEach(function (el) {
    var a = document.createElement('a'), i = document.createElement('img');
    a.className = 'badge js-store'; a.href = cfg.appStoreUrl; i.width = 250; i.height = 83;
    i.addEventListener('error', function () { if (i.src !== cfg.badge.en) i.src = cfg.badge.en; });
    a.appendChild(i); el.replaceWith(a);
    var buy = a.closest('.buy'); if (buy) buy.classList.add('linked');
  });

  // ---------- TikTok on an iPhone ----------
  // It refuses App Store links from a tap. Pressing and holding a link still opens iOS's own menu, so there the badge
  // opens a sheet with one button to press and hold (what works on BetterMe's site since 2026-11-12).
  var ua = navigator.userAgent, hold = document.getElementById('hold');
  if (cfg.appStoreUrl && /musical_ly|Bytedance|TikTok/i.test(ua) && /iPhone|iPad|iPod/.test(ua)) {
    var link = hold.querySelector('.hold-link'), from = null;
    var close = function () { hold.hidden = true; root.classList.remove('hold-open'); if (from) from.focus({ preventScroll: true }); };
    link.href = cfg.appStoreUrl;
    all('.js-store').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); from = a; hold.hidden = false; root.classList.add('hold-open'); hold.querySelector('.hold-sheet').focus({ preventScroll: true }); }); });
    hold.querySelectorAll('[data-close]').forEach(function (el) { el.addEventListener('click', close); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !hold.hidden) close(); });
    // a plain tap would be refused again, so it shakes the button instead
    link.addEventListener('click', function (e) { e.preventDefault(); link.classList.remove('nudge'); void link.offsetWidth; link.classList.add('nudge'); });
  }

  // ---------- the red edge ----------
  // The app's: the edge of the screen breathes red while something rings.
  var edge = document.querySelector('.edge'), ringing = {};
  FZ.alarm = function (who, on) { ringing[who] = on; edge.classList.toggle('on', !!(ringing.page || ringing.tap || ringing.siren)); };

  // ---------- the scenes, and the scroll ----------
  speak(lang());
  // Nothing is measured before the page has its styles. On a first visit the font can be slow, and Safari on iPhone runs
  // this code before it has applied any stylesheet: Fizz was then sized for a page without a design and came out squeezed.
  function styled() { return getComputedStyle(root).getPropertyValue('--ink') !== ''; }
  var begun = false;
  function begin() { if (!begun) { begun = true; clearInterval(asking); start(); } }
  function ask() { if (styled()) begin(); }
  var asking = setInterval(ask, 40);
  all('link[rel="stylesheet"]').forEach(function (l) { l.addEventListener('load', ask); l.addEventListener('error', ask); });
  window.addEventListener('load', function () { setTimeout(begin, 0); });
  ask();

  function start() {
    FZ.startScenes();

    // Three taps wake him, as on the first page of the app.
    var hero = FZ.scene('wake'), taps = 0, rest = 0;
    hero.onPoke = function () {
      if (hero.p > 0.1 || hero.startled || ++taps < 3) return;
      taps = 0; hero.startled = true; FZ.alarm('tap', true);
      clearTimeout(rest); rest = setTimeout(function () { hero.startled = false; FZ.alarm('tap', false); }, 2300);
    };

    // Sirens: a tap plays a sample of the real sound, another tap stops it.
    var siren = FZ.scene('sirens'), keys = all('.siren'), sound = null, playing = null;
    function hush() {
      if (sound) { sound.pause(); sound = null; }
      playing = null; siren.loud = false; FZ.alarm('siren', false); keys.forEach(function (k) { k.setAttribute('aria-pressed', 'false'); });
      if (FZ.calm()) FZ.redraw();
    }
    keys.forEach(function (k) {
      k.addEventListener('click', function () {
        var name = k.getAttribute('data-siren'), same = playing === name;
        hush();
        if (same) return;
        playing = name; sound = new Audio('assets/sounds/' + name + '.mp3'); sound.addEventListener('ended', hush);
        siren.loud = true; FZ.alarm('siren', true); k.setAttribute('aria-pressed', 'true');
        if (FZ.calm()) FZ.redraw();
        var p = sound.play(); if (p && p.catch) p.catch(function () { if (playing === name) hush(); });
      });
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden && playing) hush(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (l) { if (!l[0].isIntersecting && playing) hush(); }).observe(document.querySelector('.sirens'));

    // Looks: the others are poured one after another with the scroll and he ends as Pearl again, until one is picked.
    // Then the whole page wears it.
    var PASS = ['pearl', 'ink', 'rose', 'gold', 'pearl'];
    var looks = FZ.scene('looks'), swatches = all('.swatch'), picked = false;
    function mark(look) { swatches.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-look') === look)); }); document.querySelector('.looks').setAttribute('data-look', look); }
    FZ.showLook = function (i) { if (!picked) { looks.engine.wear(PASS[i]); mark(PASS[i]); } };
    swatches.forEach(function (b) {
      b.addEventListener('click', function () { picked = true; var l = b.getAttribute('data-look'); root.setAttribute('data-look', l); mark(l); FZ.wear(l); });
    });

    FZ.startMotion();

    // Anything that changes the length of the page (a late font, a turned phone) moves the points the motion follows.
    var waiting = 0, again = function () { if (!waiting) waiting = requestAnimationFrame(function () { waiting = 0; FZ.relayout(); }); };
    if ('ResizeObserver' in window) new ResizeObserver(again).observe(document.querySelector('main'));
    else window.addEventListener('resize', function () { FZ.measure(); again(); });
    // The words inside the scenes need the page's font.
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 16px Almarai', 'غفوة'), document.fonts.load('400 16px Almarai', 'أحد'), document.fonts.ready]).then(function () { FZ.scenes.forEach(function (s) { s.pieces = {}; }); FZ.redraw(); FZ.relayout(); }, function () {});
  }
})();
