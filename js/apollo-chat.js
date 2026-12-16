/*
 * Apollo on the home page (owner 2026-12-16), played as the app's subscription page plays him
 * (ios Features/Settings/Showcase StoryApolloVisual): once the chat is on screen, Apollo goes from waving to working,
 * each question and his answer rise in one after another, a card's «تم» lights up a moment after it lands, and he is
 * glad at the end. Plays once. No IntersectionObserver or Reduce Motion: the finished state at once.
 */
(function () {
  'use strict';
  var box = document.querySelector('[data-apchat]');
  if (!box) return;
  var img = box.querySelector('.ap-hero-img');
  var lines = Array.prototype.slice.call(box.querySelectorAll('.ap-ex-t, .ap-you, .ap-he, .ap-do'));
  var reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function pose(name) {
    var src = 'assets/apollo-p-' + name + '.webp';
    if (!img || img.getAttribute('src') === src) return;
    if (reduced) { img.src = src; return; }
    img.classList.add('swap');
    setTimeout(function () { img.src = src; img.classList.remove('swap'); }, 300);
  }
  function finish() {
    lines.forEach(function (l) { l.classList.add('on'); });
    Array.prototype.forEach.call(box.querySelectorAll('.ap-do'), function (d) { d.classList.add('done'); });
    pose('celebrate');
  }
  if (reduced || !('IntersectionObserver' in window)) { finish(); return; }

  ['working', 'celebrate'].forEach(function (p) { var i = new Image(); i.src = 'assets/apollo-p-' + p + '.webp'; });
  box.classList.add('ap-wait');
  var io = new IntersectionObserver(function (entries) {
    if (!entries.some(function (e) { return e.isIntersecting; })) return;
    io.disconnect();
    play();
  }, { threshold: 0.18 });
  io.observe(box);

  function play() {
    pose('working');
    var t = 350;
    lines.forEach(function (l) {
      // the heading comes quickly, your question a beat later, his answer after a moment of «thinking»
      t += l.classList.contains('ap-ex-t') ? 380 : l.classList.contains('ap-you') ? 420 : 700;
      setTimeout(function () {
        l.classList.add('on');
        if (l.classList.contains('ap-do')) setTimeout(function () { l.classList.add('done'); }, 650);
      }, t);
    });
    setTimeout(function () { pose('celebrate'); }, t + 900);
  }
})();
