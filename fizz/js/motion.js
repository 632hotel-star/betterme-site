/*
 * Motion that follows the scroll (the way BetterMe's site does it, no library): it plays forward as you go down and
 * backward as you go up, and never makes anyone wait. A track is read(vh) → a target from 0 to 1, and write(p) → styles;
 * a light follow keeps touch scrolling smooth. Nothing starts with a fade: things rise into place.
 * With Reduce Motion none of this runs and the page is simply laid out.
 */
(function () {
  'use strict';
  var FZ = window.FZ, root = document.documentElement;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  FZ.calm = function () { return calm.matches; };

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(p, a, b) { return clamp((p - a) / (b - a)); }
  function out(t) { return 1 - Math.pow(1 - t, 3); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  var tracks = [], ticking = false;
  function track(read, write) { tracks.push({ read: read, write: write, cur: null, last: null }); }
  function schedule() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  // Every position is read first, then written, so a frame never forces layout twice.
  function frame() {
    ticking = false;
    var vh = root.clientHeight || window.innerHeight, moving = false;
    var targets = tracks.map(function (t) { return t.read(vh); });
    tracks.forEach(function (t, i) {
      var tg = targets[i];
      if (t.cur == null || Math.abs(tg - t.cur) < 0.0008) t.cur = tg; else { t.cur += (tg - t.cur) * 0.24; moving = true; }
      if (t.cur !== t.last) { t.last = t.cur; t.write(t.cur); }
    });
    if (moving) schedule();
  }
  // Where an element rests, whatever its own transform is doing: measured once for each layout.
  function rest(el) { el.style.transform = ''; return el.getBoundingClientRect().top + window.scrollY; }

  // The top of the page. The words lift away, the clock comes up and turns to 6:30, he rings, and then the snooze goes.
  function wake() {
    var stage = document.querySelector('.wake'), copy = stage.querySelector('.hero-copy'), clock = stage.querySelector('.clock'), time = clock.querySelector('b');
    var snooze = stage.querySelector('.snooze-words'), bubbles = stage.querySelector('.bubbles'), scene = FZ.scene('wake'), b = FZ.BEATS;
    function place(el, came, left) {
      var y = (1 - out(came)) * 90 - smooth(left) * 90, seen = Math.min(seg(came, 0, 0.6), 1 - seg(left, 0.3, 1));
      el.style.transform = y ? 'translate3d(0,' + y.toFixed(1) + 'px,0)' : ''; el.style.opacity = seen.toFixed(3);
      el.style.visibility = seen <= 0 ? 'hidden' : '';
    }
    track(function (vh) { return clamp(-stage.getBoundingClientRect().top / (stage.offsetHeight - vh)); }, function (p) {
      scene.p = p;
      place(copy, 1, seg(p, 0.01, 0.14));
      place(clock, seg(p, 0.11, 0.21), seg(p, b.bin - 0.05, b.bin + 0.03));
      place(snooze, seg(p, b.bin + 0.01, b.bin + 0.12), 0);
      var rings = p >= b.ring && p < b.bin;
      time.textContent = p >= b.ring ? '6:30' : '6:29'; clock.classList.toggle('rings', rings);
      FZ.alarm('page', rings);
      bubbles.style.opacity = (1 - seg(p, b.ring - 0.06, b.ring)).toFixed(3);
    });
  }

  function rises() {
    each('[data-rise]', function (el) {
      var far = Number(el.getAttribute('data-rise')) || 60, late = (Number(el.getAttribute('data-late')) || 0) * 0.06, top = 0;
      FZ.onLayout.push(function () { top = rest(el); });
      track(function (vh) { return clamp((vh * (1.04 - late) - (top - window.scrollY)) / (vh * 0.42)); }, function (p) {
        var e = out(p), grow = el.hasAttribute('data-grow') ? ' scale(' + (0.9 + 0.1 * e).toFixed(4) + ')' : '';
        el.style.transform = p >= 1 ? '' : 'translate3d(0,' + ((1 - e) * far).toFixed(1) + 'px,0)' + grow;
      });
    });
  }

  // The week fills as its card comes up; the looks are poured one after another as theirs passes.
  function follows() {
    var card = document.querySelector('.cell-week'), week = FZ.scene('week');
    track(function (vh) { return clamp((vh * 0.78 - card.getBoundingClientRect().top) / (vh * 0.62)); }, function (p) { week.goal = p; });
    var looks = document.querySelector('.looks .stage');
    track(function (vh) { return clamp((vh * 0.62 - looks.getBoundingClientRect().top) / (vh * 0.62)); }, function (p) { FZ.showLook(Math.min(3, Math.floor(p * 4.2))); });
  }

  FZ.onLayout = [];
  FZ.relayout = function () {
    FZ.onLayout.forEach(function (fn) { fn(); });
    tracks.forEach(function (t) { t.cur = null; t.last = null; });
    frame();
  };
  FZ.startMotion = function () {
    if (!FZ.calm()) { wake(); rises(); follows(); window.addEventListener('scroll', schedule, { passive: true }); }
    FZ.relayout();
    // Reduce Motion switched while the page is open: start again from a clean page.
    if (calm.addEventListener) calm.addEventListener('change', function () { location.reload(); });
  };
})();
