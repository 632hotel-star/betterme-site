/*
 * The living scenes, drawn as the app draws them (Fizz/App/Screens/MissionScenes.swift and PitchCards.swift): the same
 * rooms (280 by 230; the snooze bin 340 by 330), the same places and the same timing. Each scene is one canvas with one
 * Fizz in it. Only scenes on the screen are drawn. With Reduce Motion each is drawn once, standing still.
 */
(function () {
  'use strict';
  var FZ = window.FZ, sin = Math.sin, cos = Math.cos, PI = Math.PI, min = Math.min, max = Math.max;
  var INK = '#141318', SOFT = '#6B6871', LINE = '#E7E5E2', FIELD = '#F5F4F3', CRIMSON = '#C41230', WATER = '#6DBBF0', GREEN = '#35B47C';
  var LIGHTS = { ink: ['#57545F', '#141318'], pearl: ['#FFA3B8', '#B9A0FA', '#72C6F7', '#84E0B8'], rose: ['#F9B9A6', '#E07D8B'], gold: ['#EBD5A2', '#C39E57'] };
  var ORANGE = '#FF9F0A';
  function unit(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(p, a, b) { return unit((p - a) / (b - a)); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  /// Springs up past its size and settles, `s` seconds after its moment.
  function pop(s) { return s <= 0 ? 0.001 : s > 0.45 ? 1 : 1 + 0.55 * Math.exp(-9 * s) * cos(17 * s) - Math.exp(-26 * s) * 1.5; }

  function arabic() { return document.documentElement.lang !== 'en'; }
  function words(key) { return FZ.words[arabic() ? 'ar' : 'en'][key]; }
  // Numerals are the ornament of the app, so they have a face of their own; words use the page's.
  function numeral(size, weight) { return (weight || 400) + ' ' + size + 'px ui-serif, "New York", "Noto Serif", "Times New Roman", serif'; }
  function text(size, weight) { return arabic() ? (weight >= 600 ? 700 : 400) + ' ' + size + 'px Almarai, sans-serif' : (weight || 400) + ' ' + size + 'px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif'; }

  // ---------- small tools ----------
  function box(g, x, y, w, h, r) {
    r = min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function disc(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 2 * PI); }
  function fade(g, y0, y1, a, b) { var l = g.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, a); l.addColorStop(1, b); return l; }
  function slant(g, x, y, w, h, colors) { var l = g.createLinearGradient(x, y, x + w, y + h); colors.forEach(function (c, i) { l.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, c); }); return l; }
  /// Runs `draw` moved to (x, y), turned and scaled around it.
  function at(g, x, y, angle, scale, draw) { g.save(); g.translate(x, y); if (angle) g.rotate(angle); if (scale !== 1) g.scale(scale, scale); draw(g); g.restore(); }
  function say(g, s, x, y, font, color, align) { g.font = font; g.fillStyle = color; g.textAlign = align || 'center'; g.textBaseline = 'alphabetic'; g.direction = arabic() ? 'rtl' : 'ltr'; g.fillText(s, x, y); }
  function digits(g, s, x, y, font, color, align) { g.font = font; g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.direction = 'ltr'; g.fillText(s, x, y); }

  // A finished piece is drawn once, with its shadow, and pushed around after that.
  function piece(s, key, w, h, pad, draw) {
    var id = key + '|' + s.px.toFixed(3), c = s.pieces[id];
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil((w + pad * 2) * s.px); c.height = Math.ceil((h + pad * 2) * s.px);
      var g = c.getContext('2d');
      g.setTransform(s.px, 0, 0, s.px, pad * s.px, pad * s.px);
      draw(g, function (alpha, radius, drop) { g.shadowColor = 'rgba(0,0,0,' + alpha + ')'; g.shadowBlur = radius * 1.7 * s.px; g.shadowOffsetY = drop * s.px; }, function () { g.shadowColor = 'transparent'; });
      s.pieces[id] = c;
    }
    return function (g, x, y) { g.drawImage(c, x - w / 2 - pad, y - h / 2 - pad, w + pad * 2, h + pad * 2); };
  }
  function plate(s, w, h, r, alpha, radius, drop) {
    return piece(s, 'plate' + w + 'x' + h, w, h, radius * 2.4 + drop, function (g, shade) { shade(alpha, radius, drop); box(g, 0, 0, w, h, r); g.fillStyle = '#fff'; g.fill(); });
  }

  /// The same count the mission shows, so the picture explains itself.
  function tally(s, g, n, total, x, y) {
    g.font = numeral(25, 500); var digit = g.measureText('0').width, wn = digit * String(total).length;
    g.font = numeral(14); var wt = g.measureText('/' + total).width, w = Math.round(wn + wt + 23);
    plate(s, w, 36, 18, 0.10, 7, 3)(g, x, y);
    var left = x - (wn + 1 + wt) / 2;
    digits(g, String(n), left + wn, y + 8.6, numeral(25, 500), INK, 'right');
    digits(g, '/' + total, left + wn + 1, y + 8.6, numeral(14), SOFT);
  }
  function tick(g, x, y, r, color, scale) {
    if (scale < 0.01) return;
    at(g, x, y, 0, scale, function () {
      disc(g, 0, 0, r); g.fillStyle = color; g.fill();
      g.beginPath(); g.moveTo(-r * 0.36, r * 0.03); g.lineTo(-r * 0.10, r * 0.30); g.lineTo(r * 0.38, -r * 0.26);
      g.strokeStyle = '#fff'; g.lineWidth = r * 0.20; g.lineCap = g.lineJoin = 'round'; g.stroke();
    });
  }

  // ---------- drops ----------
  function droplet(g, w, h) {
    var r = w / 2, top = -h / 2, cy = h / 2 - r;
    g.beginPath(); g.moveTo(0, top); g.quadraticCurveTo(r * 0.8, cy - r * 0.8, r, cy); g.arc(0, cy, r, 0, PI); g.quadraticCurveTo(-r * 0.8, cy - r * 0.8, 0, top);
    g.fillStyle = WATER; g.fill();
  }
  /// Sweat that jumps off his head.
  function sweat(g, t, x, y, leaning, alpha) {
    for (var i = 0; i < 3; i++) {
      var u = (t * 0.95 + i / 3) % 1, side = leaning + (i - 1) * 0.32;
      g.globalAlpha = min(1, 4 * u) * (1 - u * u) * (alpha == null ? 1 : alpha);
      at(g, x + sin(side) * 46 * u, y - cos(side) * 40 * u + 46 * u * u, side * (1 - 2 * u), 1 - u * 0.55, function () { droplet(g, 9.2, 13.4); });
    }
    g.globalAlpha = 1;
  }

  // ---------- pieces with a shape of their own ----------
  function basin(s) {
    return piece(s, 'basin', 92, 128, 4, function (g) {
      var w = 92, h = 128;
      g.lineCap = g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 3;
      g.beginPath(); g.moveTo(w * 0.38, h * 0.66); g.lineTo(w * 0.42, h * 0.97); g.lineTo(w * 0.62, h * 0.97); g.lineTo(w * 0.66, h * 0.66); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(w * 0.72, h * 0.40); g.lineTo(w * 0.72, h * 0.20); g.quadraticCurveTo(w * 0.58, h * 0.02, w * 0.44, h * 0.21); g.lineWidth = 7; g.stroke(); g.lineWidth = 3;
      g.beginPath(); g.moveTo(w * 0.05, h * 0.42); g.lineTo(w * 0.97, h * 0.42); g.quadraticCurveTo(w * 0.95, h * 0.68, w * 0.70, h * 0.70); g.lineTo(w * 0.32, h * 0.70); g.quadraticCurveTo(w * 0.07, h * 0.68, w * 0.05, h * 0.42); g.closePath();
      g.fillStyle = fade(g, 0, h * 0.8, '#fff', '#E9E6EE'); g.fill(); g.stroke();
    });
  }
  /// His phone, seen from behind: that is where the lens is.
  function handset(s) {
    return piece(s, 'handset', 32, 54, 12, function (g, shade, clear) {
      shade(0.16, 5, 3); box(g, 0, 0, 32, 54, 9); g.fillStyle = slant(g, 0, 0, 32, 54, ['#fff', '#DCD9E4']); g.fill(); clear();
      box(g, 1.2, 1.2, 29.6, 51.6, 8); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke();
      disc(g, 20.5, 11.5, 5.5); g.fillStyle = INK; g.fill(); disc(g, 20.5, 11.5, 2); g.fillStyle = '#72C6F7'; g.fill();
    });
  }
  function bed(g) {
    g.fillStyle = INK; g.beginPath();
    g.moveTo(-25, -15); g.lineTo(-25, 17); g.lineTo(-20.5, 17); g.lineTo(-20.5, 10); g.lineTo(20.5, 10); g.lineTo(20.5, 17); g.lineTo(25, 17); g.lineTo(25, 0); g.quadraticCurveTo(25, -9, 16, -9); g.lineTo(-3, -9); g.lineTo(-3, 3); g.lineTo(-20.5, 3); g.lineTo(-20.5, -15); g.closePath(); g.fill();
    disc(g, -12, -4.6, 5.4); g.fill();
  }
  function pencil(g) {   // its point is at (0, 0)
    g.rotate(-PI / 4); g.fillStyle = '#4E5CC4';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(7, -3.4); g.lineTo(23, -3.4); g.lineTo(23, 3.4); g.lineTo(7, 3.4); g.closePath(); g.fill();
    box(g, 24.6, -3.4, 5, 6.8, 2); g.fill();
    g.beginPath(); g.moveTo(3.1, -1.5); g.lineTo(7, -3.4); g.lineTo(7, 3.4); g.lineTo(3.1, 1.5); g.closePath(); g.fillStyle = '#fff'; g.globalAlpha *= 0.55; g.fill();
  }
  function snoozeKey(s) {
    return piece(s, 'snooze' + arabic(), 158, 56, 26, function (g, shade, clear) {
      shade(0.18, 10, 5); box(g, 0, 0, 158, 56, 28); g.fillStyle = ORANGE; g.fill(); clear();
      say(g, words('snooze'), 79, arabic() ? 35 : 36, text(22, 600), '#000');
    });
  }
  function stopSlide(s) {
    var ar = arabic();
    return piece(s, 'stop' + ar, 200, 56, 26, function (g, shade, clear) {
      shade(0.18, 10, 5); box(g, 0, 0, 200, 56, 28); g.fillStyle = '#1C1C1E'; g.fill(); clear();
      var cx = ar ? 172 : 28; disc(g, cx, 28, 24); g.fillStyle = fade(g, 4, 52, '#4A4A4D', '#2A2A2C'); g.fill(); box(g, cx - 8, 20, 16, 16, 4); g.fillStyle = '#fff'; g.fill();
      var l = g.createLinearGradient(ar ? 142 : 58, 0, ar ? 20 : 180, 0); l.addColorStop(0, '#fff'); l.addColorStop(1, 'rgba(255,255,255,0.45)');
      say(g, words('stop'), ar ? 84 : 116, 34, text(18, 500), l);
    });
  }
  /// A bin that enjoys its work: `hit` is how hard something just landed in it.
  function bin(g, hit) {
    var w = 112, h = 142, sag = hit * 7;
    g.save(); g.translate(-w / 2, -h / 2); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(w * 0.13 - sag * 0.4, h * 0.24 + sag); g.lineTo(w * 0.23, h * 0.90); g.quadraticCurveTo(w * 0.24, h * 0.97, w * 0.33, h * 0.97); g.lineTo(w * 0.67, h * 0.97); g.quadraticCurveTo(w * 0.76, h * 0.97, w * 0.77, h * 0.90); g.lineTo(w * 0.87 + sag * 0.4, h * 0.24 + sag); g.closePath();
    g.fillStyle = slant(g, 0, 0, w, h, ['#fff', '#E6E3EC']); g.fill(); g.strokeStyle = INK; g.stroke();
    g.strokeStyle = 'rgba(20,19,24,0.22)';
    for (var i = 0; i < 3; i++) { var x = w * (0.36 + 0.14 * i); g.beginPath(); g.moveTo(x, h * 0.42 + sag); g.lineTo(x + (w * 0.5 - x) * 0.16, h * 0.82); g.stroke(); }
    box(g, w * 0.06, h * 0.16 + sag, w * 0.88, h * 0.10, h * 0.05); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.stroke();
    g.restore();
  }
  function plane(g) {
    g.save(); g.rotate(PI / 4); g.translate(-12, -11.6); g.beginPath();
    g.moveTo(12, 1.5); g.bezierCurveTo(13.2, 1.5, 14, 2.9, 14, 4.7); g.lineTo(14, 9); g.lineTo(22, 14); g.lineTo(22, 16.2); g.lineTo(14, 13.8); g.lineTo(14, 18.2); g.lineTo(16.4, 20.1); g.lineTo(16.4, 21.8); g.lineTo(12, 20.7); g.lineTo(7.6, 21.8); g.lineTo(7.6, 20.1); g.lineTo(10, 18.2); g.lineTo(10, 13.8); g.lineTo(2, 16.2); g.lineTo(2, 14); g.lineTo(10, 9); g.lineTo(10, 4.7); g.bezierCurveTo(10, 2.9, 10.8, 1.5, 12, 1.5); g.closePath(); g.fill(); g.restore();
  }
  function note(g) {
    g.lineWidth = 1.9; box(g, -10.5, -6.5, 21, 13, 2.4); g.stroke(); disc(g, 0, 0, 2.7); g.fill(); disc(g, -6.8, 0, 1.1); g.fill(); disc(g, 6.8, 0, 1.1); g.fill();
  }
  function cap(g) {
    g.beginPath(); g.moveTo(0, -8); g.lineTo(11.5, -2.6); g.lineTo(0, 2.8); g.lineTo(-11.5, -2.6); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-6.6, 1.4); g.lineTo(0, 4.5); g.lineTo(6.6, 1.4); g.lineTo(6.6, 5); g.quadraticCurveTo(0, 10, -6.6, 5); g.closePath(); g.fill();
    g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(10, -1.8); g.lineTo(10, 5); g.stroke();
  }
  function star(g, r) {
    g.beginPath();
    for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, q = i % 2 ? r * 0.46 : r; g.lineTo(cos(a) * q, sin(a) * q); }
    g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * 0.28; g.fill(); g.stroke();
  }
  /// The red light that means it is serious.
  function beacon(g) {
    g.fillStyle = g.strokeStyle = CRIMSON; g.lineCap = 'round'; g.lineWidth = 6.4;
    box(g, -29, 19, 58, 13, 6.5); g.fill();
    g.beginPath(); g.moveTo(-20, 15); g.lineTo(-20, -4); g.arc(0, -4, 20, PI, 0); g.lineTo(20, 15); g.closePath(); g.fill();
    [[-90, 33, 42], [-142, 35, 44], [-38, 35, 44], [-184, 35, 43], [4, 35, 43]].forEach(function (r) { var a = r[0] * PI / 180; g.beginPath(); g.moveTo(cos(a) * r[1], -4 + sin(a) * r[1]); g.lineTo(cos(a) * r[2], -4 + sin(a) * r[2]); g.stroke(); });
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(0, -3, 11, PI, PI * 1.5); g.stroke();
  }

  // ---------- the scenes ----------
  // act(t, s): what Fizz does and where he stands { mood, input, h, x, y }. paint(g, t, him, s): the rest, around him.
  var SUMS = ['7 + 8 = 15', '14 − 6 = 8', '12 + 9 = 21'];
  function sums(t) {
    var turn = Math.floor(t / 2.3), u = (t / 2.3) % 1, sum = SUMS[turn % 3], n = min(sum.length, Math.floor(u / 0.62 * (sum.length + 1)));
    return { turn: turn, u: u, text: sum.slice(0, n), done: u > 0.68 };
  }
  var COPY = ['tongue', 'wide', 'smile', 'puff', 'frown'];
  function faces(t) { var all = (t / 1.5) % 5.9, i = Math.floor(all), won = i >= 5; return { at: i, u: all - i, won: won }; }
  function rattle(t) { var u = (t / 5) % 1; return { u: u, hard: min(1, u * 5) * (u > 0.94 ? 0.2 : 1) }; }

  var SCENES = {
    // Equations: he writes them out, one after another
    math: {
      act: function (t) { var m = sums(t); return { mood: m.done ? 'pleased' : 'thinking', input: { look: m.done ? null : [0.95, -0.25] }, h: 178, x: 84, y: 122 }; },
      paint: function (g, t, him, s) {
        var m = sums(t); him();
        at(g, 204, 112, 4 * PI / 180, 1, function () {
          piece(s, 'paper', 146, 92, 30, function (c, shade, clear) {
            shade(0.12, 11, 5); box(c, 0, 0, 146, 92, 18); c.fillStyle = '#fff'; c.fill(); clear();
            c.fillStyle = 'rgba(131,148,245,0.2)'; for (var i = 0; i < 4; i++) c.fillRect(13, 18 + i * 18.2, 120, 1.2);
          })(g, 0, 0);
          var font = numeral(24, 500); digits(g, m.text, -59, 4, font, INK);
          if (!m.done) { var w = g.measureText(m.text).width; at(g, -57 + w + 2, 3 + 3 * sin(t * 30), 0, 0.92, pencil); }
        });
        var up = m.done ? min(1, (m.u - 0.68) * 14) : 0;
        if (up) { disc(g, 266, 66, 16 * up); g.fillStyle = '#fff'; g.fill(); tick(g, 266, 66, 13.4, GREEN, up); }
        tally(s, g, m.turn % 3 + (m.done ? 1 : 0), 3, 214, 26);
      }
    },
    // The sink: a man at a crime scene. He aims, he panics, he shoots
    sink: {
      act: function () { return { mood: 'nervous', h: 190, x: 86, y: 118 }; },
      paint: function (g, t, him, s) {
        var beat = t % 3.2, flash = beat > 2.35 && beat < 2.75 ? 1 - (beat - 2.35) / 0.4 : 0, shake = s.calm ? 0 : sin(t * 41) * 1.7 + sin(t * 27) * 1.1;
        basin(s)(g, 230, 150);
        var u = (t * 0.9) % 1; g.globalAlpha = 1 - Math.pow(u, 6); at(g, 224.5, 118 + 20 * u * u, 0, 1, function () { droplet(g, 6.4, 9.4); }); g.globalAlpha = 1;
        him(); sweat(g, t, 68, 50, -0.5);
        var x = 173 + shake, y = 92 + shake * 0.8;
        if (flash) { var r = g.createRadialGradient(x + 30, y, 0, x + 30, y, 62); r.addColorStop(0, '#fff'); r.addColorStop(0.5, 'rgba(255,255,255,0.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = flash; disc(g, x + 30, y, 62); g.fillStyle = r; g.fill(); g.globalAlpha = 1; }
        at(g, x, y, (10 + shake * 1.8) * PI / 180, 1, function () { handset(s)(g, 0, 0); });
        disc(g, x - 8, y + 21, 11.5); g.fillStyle = slant(g, x - 19, y + 9, 23, 23, ['#3A393E', '#1D1C20']); g.fill();
        if (flash) s.flood('rgba(255,255,255,' + (0.45 * flash).toFixed(3) + ')');
      }
    },
    pushup: {
      act: function (t) { return { mood: 'pushUp', input: { effort: 0.5 - 0.5 * cos(t * 2.2) }, h: 204, x: 140, y: 112 }; },
      paint: function (g, t, him, s) {
        var u = t * 2.2, e = 0.5 - 0.5 * cos(u);
        box(g, 40, 203.5, 212, 5, 2.5); g.fillStyle = 'rgba(20,19,24,0.10)'; g.fill();
        him(); sweat(g, t, 150, 46 + e * 24, 0.1, 0.25 + 0.75 * e); tally(s, g, Math.floor(u / (2 * PI)) % 3 + 1, 3, 236, 28);
      }
    },
    // Thirty steps, at a run. The bed is the one he will not be going back to
    walk: {
      act: function () { return { mood: 'running', h: 192, x: 146, y: 112 }; },
      paint: function (g, t, him, s) {
        var i, w; g.fillStyle = 'rgba(20,19,24,0.13)';
        for (i = 0; i < 7; i++) { w = [34, 20, 46, 26, 38, 18, 30][i]; box(g, 350 - (t * 235 + i * 53) % 371 - w / 2, 202.5, w, 5, 2.5); g.fill(); }
        g.fillStyle = 'rgba(20,19,24,0.09)';
        for (i = 0; i < 5; i++) { w = [40, 26, 52, 30, 44][i]; box(g, 360 - (t * (330 + i * 32) + i * 91) % 420 - w / 2, [44, 78, 108, 140, 168][i] - 1.5, w, 3, 1.5); g.fill(); }
        if (t % 5 < 1.5) { g.globalAlpha = 0.55; at(g, 250 - (t % 5) * 235, 184, 0, 1, bed); g.globalAlpha = 1; }
        him(); sweat(g, t * 1.3, 128, 48, -1.1); tally(s, g, Math.floor(t * 5.5) % 30 + 1, 30, 236, 28);
      }
    },
    // One face after another
    copy: {
      act: function (t) { var f = faces(t); return { mood: f.won ? 'pleased' : 'mirror', input: { face: COPY[min(f.at, 4)] }, h: 212, x: 138, y: 118 }; },
      paint: function (g, t, him, s) {
        var f = faces(t), now = f.won ? 0 : unit((f.u - 0.35) / 0.55), done = min(f.at, 5);
        disc(g, 140, 115, 98); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill();
        g.lineWidth = 6; g.lineCap = 'round';
        for (var i = 0; i < 5; i++) {
          var from = -PI / 2 + (i + 0.09) / 5 * 2 * PI, long = 0.82 / 5 * 2 * PI, full = i < done ? 1 : i === done ? now : 0;
          g.beginPath(); g.arc(140, 115, 101, from, from + long); g.strokeStyle = LINE; g.stroke();
          if (full > 0.01) { g.beginPath(); g.arc(140, 115, 101, from, from + long * full); g.strokeStyle = slant(g, 240, 14, -200, 200, LIGHTS[FZ.look]); g.stroke(); }
        }
        him(); tally(s, g, min(5, f.at + (f.won || f.u < 0.9 ? 0 : 1)), 5, 236, 28);
      }
    },
    // Shake well before waking: a phone being rattled, with him inside
    shake: {
      act: function (t) { var r = rattle(t), z = sin(t * 21) * r.hard; return { mood: 'shaken', input: { effort: r.hard }, h: 128, x: 140 + z * 8, y: 119 }; },
      paint: function (g, t, him, s) {
        var r = rattle(t), z = sin(t * 21) * r.hard, i;
        g.lineCap = 'round'; g.lineWidth = 4;
        for (i = 0; i < 2; i++) [0, PI].forEach(function (side) { g.beginPath(); g.arc(140, 115, 104 + i * 17, side - 0.42, side + 0.42); g.strokeStyle = 'rgba(20,19,24,' + ((i ? 0.2 : 0.42) * r.hard).toFixed(3) + ')'; g.stroke(); });
        g.save(); g.translate(140 + z * 8, 115); g.rotate(z * 7 * PI / 180); g.translate(-140 - z * 8, -115);
        var x = 66 + z * 8; box(g, x, 8, 148, 214, 30); g.fillStyle = '#fff'; g.fill();
        fizz(g, t, 0, 6, r.u, 140 + z * 8); him(); fizz(g, t, 6, 11, r.u, 140 + z * 8);
        box(g, x + 2.5, 10.5, 143, 209, 27.5); g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
        box(g, 121 + z * 8, 18.5, 38, 9, 4.5); g.fillStyle = INK; g.fill();
        g.restore(); tally(s, g, min(50, Math.floor(r.u * 54) + 1), 50, 238, 26);
      }
    },
    // The week: he hops from day to day and ticks each one off. `s.goal` (0 to 1) follows the scroll
    week: {
      act: function (t, s) {
        var goal = s.calm ? 6.6 : min(6.6, (s.goal || 0) * 7.4), day = goal >= 6 ? 6.6 : Math.floor(goal), dt = s.dt / 0.52;
        if (s.calm) s.cycle = 6.6; else if (s.cycle == null) s.cycle = 0; else s.cycle += max(-dt * 1.6, min(dt, day - s.cycle));
        var c = s.cycle, i = min(6, Math.floor(c)), u = c < 6 ? c - i : 0, x = lerp(spot(i, s), spot(min(6, i + 1), s), smooth(u)), moving = u > 0.02;
        x = max(48, min(s.room[0] - 48, x));   // never past the edge of the card
        return { mood: c >= 6.3 ? 'pleased' : moving ? 'marching' : 'hello', h: 96, x: x, y: 70 - 30 * sin(u * PI), flip: arabic() };
      },
      paint: function (g, t, him, s) {
        plate(s, Math.round(s.room[0] - 16), 104, 24, 0.10, 11, 5)(g, s.room[0] / 2, 166);
        var days = words('days');
        for (var i = 0; i < 7; i++) {
          var x = spot(i, s), since = (s.cycle - i) * 0.52;
          say(g, days[i], x, 137, text(10, 500), SOFT);
          disc(g, x, 162, 14); g.fillStyle = FIELD; g.fill();
          if (since > 0 || (i === 0 && s.cycle >= 0)) tick(g, x, 162, 14, INK, i === 0 ? 1 : pop(since));
          digits(g, ['6:30', '6:30', '7:15', '6:30', '6:00', '9:00', '9:00'][i], x, 194, numeral(11, 500), INK, 'center');
        }
        him();
      }
    },
    // Big days: the page turns to the ones that matter
    days: {
      act: function (t) { return { mood: t % 2.1 > 0.5 ? 'pleased' : 'looking', h: 150, x: 72, y: 132 }; },
      paint: function (g, t, him, s) {
        var turn = Math.floor(t / 2.1) % 3, u = t % 2.1; him();
        at(g, 200, 112, 4 * PI / 180, 1, function () {
          g.translate(0, -71); if (u < 0.3) g.scale(1, cos(70 * PI / 180 * (1 - u / 0.3)));
          piece(s, 'date' + turn + arabic(), 124, 142, 34, function (c, shade, clear) {
            shade(0.13, 12, 6); box(c, 0, 0, 124, 142, 24); c.fillStyle = '#fff'; c.fill(); clear();
            c.save(); box(c, 0, 0, 124, 142, 24); c.clip(); c.fillStyle = INK; c.fillRect(0, 0, 124, 40); c.restore();
            var word = words('big')[turn]; c.font = text(16, 600); var w = c.measureText(word).width, all = w + 25, ar = arabic();
            say(c, word, 62 + (ar ? 1 : -1) * all / 2, 26, text(16, 600), '#fff', 'start');
            c.fillStyle = c.strokeStyle = '#fff'; at(c, 62 + (ar ? -1 : 1) * (all / 2 - 9), 20.5, 0, 0.78, [plane, note, cap][turn]);
            digits(c, ['14', '27', '3'][turn], 62, 114, numeral(66, 500), INK, 'center');
          })(g, 0, 71);
        });
        var up = u > 0.5 ? pop(u - 0.5) : 0;
        if (up) at(g, 258, 42, 0, up, function () { disc(g, 0, 0, 21); g.fillStyle = '#fff'; g.fill(); disc(g, 0, 0, 18); g.fillStyle = '#FFB020'; g.fill(); g.fillStyle = g.strokeStyle = '#fff'; star(g, 7.6); });
      }
    },
    // Sirens. While one is heard, its rings are stronger and its name stays
    sirens: {
      act: function (t, s) { return { mood: s.loud ? 'alarmed' : 'hello', h: 176, x: 196, y: 118 }; },
      paint: function (g, t, him, s) {
        g.lineWidth = 3;
        for (var i = 0; i < 3; i++) { var u = (t * (s.loud ? 0.95 : 0.4) + i / 3) % 1; g.globalAlpha = (s.loud ? 0.5 : 0.22) * (1 - u); disc(g, 84, 112, 100 * (0.3 + 0.95 * u)); g.strokeStyle = CRIMSON; g.stroke(); }
        g.globalAlpha = 1;
        at(g, 84, 108, s.loud ? sin(t * 23) * 3 * PI / 180 : 0, 1.12 * (s.loud ? 1 + 0.05 * sin(t * 18) : 1), beacon); him();
      }
    },
    looks: { act: function () { return { mood: 'hello', h: 246, x: 136, y: 112 }; }, paint: function (g, t, him) { him(); } },
    point: { act: function () { return { mood: 'pointing', h: 150, x: 80, y: 75 }; }, paint: function (g, t, him) { him(); }, room: [170, 150] },

    // The top of the page: asleep, then ringing, then the end of an era: "snooze" and "stop" go in the bin.
    // Everything here follows `s.p`, the scroll through the pinned part, from 0 to 1.
    wake: {
      room: [340, 330],
      act: function (t, s) {
        var p = s.p || 0, b = FZ.BEATS, go = smooth(seg(p, b.bin, b.bin + 0.11)), mood;
        if (s.startled) mood = 'alarmed';
        else if (p < b.ring) mood = 'sleeping';
        else if (p < b.bin) mood = 'alarmed';
        else { var f1 = seg(p, b.throw1, b.throw1 + 0.10), f2 = seg(p, b.throw2, b.throw2 + 0.10); mood = (f1 > 0 && f1 < 0.9) || (f2 > 0 && f2 < 0.9) ? 'throwing' : f2 >= 0.9 || (f1 >= 0.9 && p < b.throw2 - 0.09) ? 'pleased' : 'hello'; }
        return { mood: mood, input: mood === 'sleeping' || !s.look ? {} : { look: s.look }, h: lerp(330, 246, go), x: lerp(166, 104, go), y: lerp(165, 178, go) };
      },
      paint: function (g, t, him, s) {
        var p = s.p || 0, b = FZ.BEATS, here = smooth(seg(p, b.bin, b.bin + 0.13)), away = s.w / s.k; him();
        if (!here) return;
        var one = thrown(p, b.throw1), two = thrown(p, b.throw2);
        [one, two].forEach(function (o, i) { if (o.fly >= 1 && !s['in' + i]) s['hit'] = t; s['in' + i] = o.fly >= 1; });
        if (one.up > 0 && one.fly < 1) key(g, s, t, one, snoozeKey(s));
        if (two.up > 0 && two.fly < 1) key(g, s, t, two, stopSlide(s));
        at(g, 264 + (1 - here) * away * 0.6, 246, 0, 1, function () { bin(g, s.calm ? 0 : unit(1 - (t - (s.hit == null ? -9 : s.hit)) / 0.42)); });
      }
    }
  };
  /// Where the scroll is when each thing at the top of the page happens.
  FZ.BEATS = { ring: 0.24, bin: 0.44, throw1: 0.62, throw2: 0.84 };

  /// Where a day stands in the week; a wide card gives the days more room.
  function spot(i, s) { var wide = s.room[0]; return 32 + (arabic() ? 6 - i : i) * (wide - 64) / 6; }
  function fizz(g, t, from, to, amount, cx) {
    for (var i = from; i < to; i++) {
      var k = i * 0.618, u = (t * (0.32 + 0.22 * (k % 1)) + k) % 1, r = (5 + 7 * ((k * 3.3) % 1)) * (0.5 + 0.5 * u);
      g.globalAlpha = min(1, 6 * u) * min(1, 5 * (1 - u)) * unit(amount * 11 - (from === 0 ? i : i - 5));
      disc(g, cx + 52 * sin(k * 9.7) + sin(t * 2.2 + k * 7) * 5, 203 - 176 * u, r); g.fillStyle = 'rgba(131,148,245,0.16)'; g.fill(); g.strokeStyle = 'rgba(131,148,245,0.8)'; g.lineWidth = 1.6; g.stroke();
    }
    g.globalAlpha = 1;
  }
  /// He holds it up, lets fly, and it drops in.
  function thrown(p, when) { return { up: seg(p, when - 0.10, when - 0.05), fly: seg(p, when, when + 0.10) }; }
  function key(g, s, t, o, draw) {
    var f = o.fly, wave = s.calm ? 0 : sin(t * 9), x = f ? lerp(172, 262, f) : 172, y = f ? lerp(78, 232, f) - sin(f * PI) * 92 : 78 + wave * 3;
    at(g, x, lerp(150, y, o.up), (f ? -8 + f * 380 : -8 + wave * 4) * PI / 180, (1 - 0.38 * f) * (0.2 + 0.8 * o.up), function () { draw(g, 0, 0); });
  }

  // ---------- one canvas for each scene ----------
  var scenes = [], raf = 0, count = 0, stills = {};
  function Scene(el) {
    this.el = el; this.kind = el.getAttribute('data-scene'); this.def = SCENES[this.kind]; this.half = el.hasAttribute('data-half');
    this.room = this.def.room || [280, 230];
    this.canvas = document.createElement('canvas'); this.canvas.setAttribute('aria-hidden', 'true');
    this.g = this.canvas.getContext('2d'); this.pieces = {}; this.on = false; this.born = 0; this.dt = 0;
    el.appendChild(this.canvas);
    this.calm = FZ.calm(); this.p = this.calm ? 0.6 : 0;   // standing still, the top of the page shows the snooze about to go
    this.engine = new FZ.Engine(this.kind === 'wake' ? 'sleeping' : 'calm', FZ.look); this.engine.calm = this.calm;
  }
  Scene.prototype.measure = function () {
    var pad = (this.el.getAttribute('data-pad') || '0 0 0').split(' ').map(Number), w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    var dpr = min(window.devicePixelRatio || 1, this.half ? 2 : 2.5), iw = w - pad[1] * 2, ih = h - pad[0] - pad[2];
    if (this.kind === 'week') this.room = [max(280, min(400, iw / ih * 230)), 230];
    this.k = min(iw / this.room[0], ih / this.room[1]); this.dpr = dpr; this.px = this.k * dpr; this.w = w; this.h = h;
    this.x = (w - this.room[0] * this.k) / 2; this.y = pad[0] + (ih - this.room[1] * this.k) * (this.el.hasAttribute('data-low') ? 1 : 0.5);
    // the picture keeps the size it was drawn at: if its place changes it is drawn again, never stretched
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    var cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; this.pieces = {}; }
  };
  Scene.prototype.flood = function (color) { var g = this.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = color; g.fillRect(0, 0, this.canvas.width, this.canvas.height); g.restore(); };
  Scene.prototype.prepare = function (now) {
    if (!this.born) { this.born = now; this.dt = 0; } else this.dt = min(0.05, now - this.last);
    this.last = now;
    // the clock stops while the scene is off the screen, so he carries on where he was
    this.t = this.calm ? (this.kind === 'wake' ? 0.7 : MISSION[this.kind] ? 1.4 : 3.2) : (this.t || 0) + this.dt;
    var a = this.a = this.def.act(this.t, this);
    this.engine.input = a.input || {}; this.engine.feelLike(a.mood);
    var h = Math.round(a.h * this.px);
    this.job = { values: this.engine.frame(this.t + 1), w: Math.round(h * FZ.ASPECT), h: h };
    return this.job;
  };
  var MISSION = { math: 1, sink: 1, pushup: 1, walk: 1, copy: 1, shake: 1 };
  Scene.prototype.paint = function (sheet) {
    var g = this.g, a = this.a, j = this.job, self = this, h = a.h, w = h * FZ.ASPECT, k = this.k * this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(k, 0, 0, k, this.x * this.dpr, this.y * this.dpr);
    this.def.paint(g, this.t, function () {
      g.save(); g.translate(a.x, a.y); if (a.flip) g.scale(-1, 1);
      if (sheet) g.drawImage(sheet, j.x, j.y, j.w, j.h, -w / 2, -h / 2, w, h);
      else { var still = picture(a.mood); if (still) g.drawImage(still, -w / 2, -h / 2, w, h); }
      g.restore();
    }, this);
    if (!this.shown) { this.shown = true; this.el.classList.add('live'); }
  };
  /// Without WebGL: a picture of him in that mood (Site/assets/still, made by tools/stills.html).
  function picture(mood) {
    if (!stills[mood]) { var i = stills[mood] = new Image(); i.onload = function () { i.ready = true; FZ.redraw(); }; i.src = FZ.base + 'assets/still/' + mood + '.webp'; }
    return stills[mood].ready ? stills[mood] : null;
  }

  function draw(list, now) {
    list = list.filter(function (s) { return s.w; });
    if (!list.length) return;
    var sheet = FZ.paint(list.map(function (s) { return s.prepare(now); }));
    list.forEach(function (s) { s.paint(sheet); });
  }
  function loop(ms) {
    raf = 0; count++;
    var live = scenes.filter(function (s) { return s.on; });
    if (!live.length || document.hidden) return;
    // six small ones do not need what one big one does: they are drawn every other frame, three at a time
    draw(live.filter(function (s, i) { return !s.half || (count + s.turn) % 2 === 0; }), ms / 1000);
    raf = requestAnimationFrame(loop);
  }
  function wake() { if (!raf && !FZ.calm()) raf = requestAnimationFrame(loop); }
  FZ.redraw = function () { if (FZ.calm() || !raf) draw(scenes, performance.now() / 1000); };

  FZ.scene = function (kind) { return scenes.filter(function (s) { return s.kind === kind; })[0]; };
  FZ.scenes = scenes;
  FZ.measure = function () { scenes.forEach(function (s) { s.measure(); }); FZ.redraw(); };
  /// Every Fizz on the page puts it on.
  FZ.wear = function (look) { FZ.look = look; scenes.forEach(function (s) { s.engine.wear(look); }); if (FZ.calm()) FZ.redraw(); };

  FZ.startScenes = function () {
    FZ.canPaint();
    document.querySelectorAll('[data-scene]').forEach(function (el, i) { var s = new Scene(el); s.turn = i; scenes.push(s); touch(s); });
    FZ.measure();
    // Each scene watches its own place and is measured again the moment it changes, before the eye can see it: styles or
    // the font arriving late (Safari on a first visit), a turned phone, another language.
    if ('ResizeObserver' in window) {
      var watch = new ResizeObserver(function (list) {
        var moved = scenes.filter(function (s) { return list.some(function (e) { return e.target === s.el; }) && (s.el.clientWidth !== s.w || s.el.clientHeight !== s.h); });
        moved.forEach(function (s) { s.measure(); });
        draw(moved, performance.now() / 1000);
      });
      scenes.forEach(function (s) { watch.observe(s.el); });
    }
    if (FZ.calm()) return;
    var seen = new IntersectionObserver(function (list) {
      list.forEach(function (e) { scenes.forEach(function (s) { if (s.el === e.target) s.on = e.isIntersecting; }); });
      wake();
    }, { rootMargin: '80px 0px' });
    scenes.forEach(function (s) { seen.observe(s.el); });
    document.addEventListener('visibilitychange', wake);
  };

  /// A finger on him: he gives way like water. A mouse only makes him look.
  function touch(s) {
    s.canvas.addEventListener('pointerdown', function (e) {
      if (s.calm) return;
      var r = s.canvas.getBoundingClientRect(); s.engine.poke(e.clientX < r.left + r.width / 2 ? 1 : -1);
      if (s.onPoke) s.onPoke();
    });
  }
})();
