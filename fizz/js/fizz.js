/*
 * Fizz himself, ported from the app: Fizz/App/Character/HeroFigure.msl (the drawing), HeroPose.swift (the moods) and
 * HeroEngine.swift (the springs). Same numbers, so he looks and moves as he does on the phone. If he changes there,
 * change him here too.
 * One hidden WebGL canvas paints every Fizz on the page; each scene copies its own out of it.
 */
(function () {
  'use strict';
  var FZ = window.FZ = window.FZ || {};

  // The order must match `Trait` in the shader.
  var NAMES = ['time', 'flow', 'style', 'styleFrom', 'pour', 'yaw', 'pitch', 'roll', 'lift', 'sway', 'scale', 'squash',
    'eyeWide', 'eyeTall', 'lid', 'lidTilt', 'happy', 'blink', 'mouth', 'mouthCurve', 'mouthOpen', 'mouthRound',
    'tongue', 'puff', 'tail', 'tailAngle', 'wave', 'buzz', 'drops', 'armL', 'angleL', 'armR', 'angleR', 'shadow', 'edge'];
  var T = {};
  NAMES.forEach(function (n, i) { T[n] = i; });
  var COUNT = NAMES.length;
  FZ.ASPECT = 380 / 340;
  FZ.LOOKS = ['ink', 'pearl', 'rose', 'gold'];

  // ---------- the drawing ----------
  var VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
  var FRAGMENT = [
    'precision highp float;',
    'uniform float v[' + COUNT + ']; uniform vec2 size; uniform vec2 origin;',
    NAMES.map(function (n, i) { return '#define t_' + n + ' v[' + i + ']'; }).join('\n'),
    'vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }',
    'float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }',
    'float ellipse(vec2 p, vec2 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k1 < 1e-5 ? -min(r.x, r.y) : k0 * (k0 - 1.0) / k1; }',
    // his outline, in units of his radius
    'vec3 stream(int i) { if (i == 0) return vec3(-0.700, 0.20, 0.160); if (i == 1) return vec3(-0.170, 0.44, 0.160); if (i == 2) return vec3(0.320, 0.27, 0.125); return vec3(0.800, 0.46, 0.130); }',
    'vec2 streamEnd(int i, vec2 along, vec2 across, float late) {',
    '  vec3 s = stream(i); float n = float(i);',
    '  float t = t_flow * (1.5 + 0.21 * n) + n * 1.9 - late;',
    '  float reach = max(0.0, t_tail * s.y * (1.0 + t_wave * 0.26 * sin(t)));',
    '  float side = s.x + t_wave * 0.045 * sin(t * 0.83 + 1.3) * (0.4 + t_tail);',
    '  return across * side + along * (sqrt(max(0.0, 1.0 - s.x * s.x)) + reach - s.z);',
    '}',
    'float outline(vec2 q, float late, float extra) {',
    '  float a = atan(q.y, q.x);',
    '  float d = length(q) - 1.0 - t_buzz * 0.016 * sin(a * 11.0 + t_time * 34.0);',
    '  vec2 along = vec2(cos(t_tailAngle), sin(t_tailAngle)), across = vec2(-along.y, along.x);',
    '  for (int i = 0; i < 4; i++) {',
    '    vec3 s = stream(i);',
    '    vec2 from = across * s.x * 0.90 + along * (sqrt(max(0.0, 1.0 - s.x * s.x)) - 0.45), to = streamEnd(i, along, across, late) + along * extra;',
    '    vec2 pa = q - from, ba = to - from;',
    '    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);',
    '    d = smin(d, length(pa - ba * h) - s.z * mix(1.12, 1.0, h), 0.13);',
    '  }',
    '  if (t_puff > 0.02) { vec2 c = vec2(0.72, -0.20); d = smin(d, min(length(q - c), length(q - vec2(-c.x, c.y))) - 0.47 * t_puff, 0.10); }',
    '  vec2 l = vec2(-cos(t_angleL), sin(t_angleL)), r = vec2(cos(t_angleR), sin(t_angleR));',
    '  if (t_armL > 0.02) d = smin(d, length(q - l * (0.72 + 0.62 * t_armL)) - 0.185, 0.16);',
    '  if (t_armR > 0.02) d = smin(d, length(q - r * (0.72 + 0.62 * t_armR)) - 0.185, 0.16);',
    '  return d;',
    '}',
    'float drops(vec2 q) {',
    '  float d = 9.0;',
    '  vec2 along = vec2(cos(t_tailAngle), sin(t_tailAngle)), across = vec2(-along.y, along.x);',
    '  for (int i = 0; i < 3; i++) {',
    '    float n = float(i), u = fract(t_flow * 0.15 + n * 0.37);',
    '    vec2 at = streamEnd(i + 1, along, across, 1.0) + along * (0.08 + u * 0.42) + across * (0.05 * sin(u * 5.0 + n));',
    '    float r = t_drops * (0.080 - 0.016 * n) * smoothstep(0.0, 0.25, u) * (1.0 - smoothstep(0.60, 1.0, u));',
    '    if (r > 0.012) d = min(d, length(q - at) - r);',
    '  }',
    '  return d;',
    '}',
    // what he is made of
    'struct Skin { vec3 color; vec3 echo; vec3 eye; };',
    'float glow(vec2 q, vec2 at, float s) { vec2 e = q - at; return exp(-dot(e, e) / (s * s)); }',
    'Skin skin(int style, vec2 q, float d, float t) {',
    '  float deep = clamp(-d / 0.85, 0.0, 1.0), z = sqrt(1.0 - (1.0 - deep) * (1.0 - deep));',
    '  vec3 n = normalize(vec3(q * 0.92, 0.30 + 0.75 * z));',
    '  float key = clamp(dot(n, normalize(vec3(-0.42, 0.70, 0.62))) * 0.62 + 0.38, 0.0, 1.0), edge = pow(max(0.0, 1.0 - z), 2.2);',
    '  vec2 w = 0.10 * vec2(sin(t * 0.50), cos(t * 0.43));',
    '  Skin s; vec3 c;',
    '  if (style == 0) {',
    '    s.color = mix(vec3(0.090, 0.088, 0.097), vec3(0.315, 0.312, 0.325), key * key);',
    '    s.color += vec3(0.085, 0.085, 0.100) * edge * smoothstep(0.0, 1.0, q.x * 0.5 - q.y * 0.6);',
    '    s.echo = vec3(0.62, 0.615, 0.63); s.eye = vec3(1.0);',
    '  } else if (style == 1) {',
    '    c = vec3(0.992, 0.988, 0.995);',
    '    c = mix(c, vec3(0.985, 0.750, 0.765), 0.85 * glow(q, vec2(-0.46, -0.08) + w, 0.52));',
    '    c = mix(c, vec3(0.790, 0.800, 0.990), 0.85 * glow(q, vec2(-0.02, 0.66) - w, 0.54));',
    '    c = mix(c, vec3(0.690, 0.940, 0.780), 0.85 * glow(q, vec2(0.16, -0.50) + w.yx, 0.42));',
    '    c = mix(c, vec3(0.560, 0.870, 0.965), 0.85 * glow(q, vec2(0.70, -0.20) - w.yx, 0.44));',
    '    c = mix(c, vec3(0.995, 0.945, 0.780), 0.55 * glow(q, vec2(0.40, 0.24) + w, 0.32));',
    '    c = mix(c, vec3(0.900, 0.860, 0.985), 0.80 * glow(q, vec2(-1.05, -0.62), 0.50));',
    '    s.color = c - edge * vec3(0.130, 0.130, 0.080); s.echo = vec3(0.775, 0.770, 0.815); s.eye = vec3(0.075, 0.072, 0.085);',
    '  } else if (style == 2) {',
    '    c = mix(vec3(0.860, 0.560, 0.580), vec3(0.990, 0.835, 0.820), key);',
    '    c = mix(c, vec3(0.990, 0.740, 0.620), 0.55 * glow(q, vec2(0.55, -0.40) + w, 0.60));',
    '    c = mix(c, vec3(0.930, 0.770, 0.930), 0.55 * glow(q, vec2(-0.50, 0.35) - w, 0.50));',
    '    s.color = c - edge * vec3(0.05, 0.09, 0.08); s.echo = vec3(0.945, 0.800, 0.800); s.eye = vec3(0.200, 0.075, 0.095);',
    '  } else {',
    '    c = mix(vec3(0.700, 0.520, 0.250), vec3(0.975, 0.885, 0.680), smoothstep(0.05, 0.95, key));',
    '    float band = glow(turn(q - vec2(0.32, -0.36) - w * 0.5, 0.75) * vec2(0.5, 1.9), vec2(0.0), 0.42);',
    '    c = mix(c, vec3(0.995, 0.925, 0.750), 0.50 * band);',
    '    s.color = c - edge * vec3(0.10, 0.12, 0.13); s.echo = vec3(0.895, 0.815, 0.655); s.eye = vec3(0.185, 0.120, 0.040);',
    '  }',
    '  float shine = glow(turn(q - vec2(-0.42, 0.56), 0.62) * vec2(0.66, 1.55), vec2(0.0), 0.24);',
    '  s.color += shine * (style == 0 ? 0.13 : style == 1 ? 0.04 : 0.07);',
    '  return s;',
    '}',
    // his face
    'float arc(vec2 p, float w, float bend) {',
    '  float x = clamp(p.x, -w, w), k = bend / (w * w);',
    '  for (int i = 0; i < 2; i++) { float f = bend * 0.5 - k * x * x, g = -2.0 * k * x; x = clamp(x + ((p.x - x) + (p.y - f) * g) / (1.0 + g * g), -w, w); }',
    '  return length(p - vec2(x, bend * 0.5 - k * x * x));',
    '}',
    'float eye(vec2 q, float side) {',
    '  float x = t_yaw + side * 0.262, y = t_pitch + 0.10;',
    '  vec2 at = vec2(sin(x), sin(y) * cos(x * 0.5));',
    '  float near = max(0.35, cos(x));',
    '  vec2 e = q - at;',
    '  float open = clamp(t_lid, 0.0, 1.4) * t_blink;',
    '  vec2 r = vec2(0.143 * t_eyeWide * near, 0.205 * t_eyeTall);',
    '  float oval = ellipse(e, vec2(r.x * (1.0 + 0.10 * (1.0 - min(open, 1.0))), max(0.024, r.y * min(open, 1.0))));',
    '  float cut = e.y - r.y * (2.0 * min(open, 1.0) - 1.0) + side * t_lidTilt * e.x * 2.2;',
    '  float lidded = max(ellipse(e, r), cut);',
    '  oval = mix(oval, lidded, clamp(abs(t_lidTilt) * 4.0, 0.0, 1.0));',
    '  float h = clamp(t_happy, -1.0, 1.0);',
    '  float line = arc(vec2(e.x / near, e.y), 0.150, h > 0.0 ? 0.125 : -0.085) - 0.034;',
    '  return mix(oval, line, smoothstep(0.25, 0.75, abs(h)));',
    '}',
    'float mouth(vec2 q) {',
    '  float x = t_yaw, y = t_pitch - 0.225, k = max(0.02, t_mouth);',
    '  vec2 e = (q - vec2(sin(x), sin(y))) / k; e.x /= max(0.5, cos(x));',
    '  float w = 0.120, bend = -t_mouthCurve * 0.055, o = max(0.0, t_mouthOpen);',
    '  float d = arc(e, w, bend) - 0.024;',
    '  if (o > 0.02) { float top = bend * (0.5 - e.x * e.x / (w * w)); d = min(d, max(ellipse(e - vec2(0.0, -bend * 0.4), vec2(w, 0.035 + 0.135 * o)), e.y - top) - 0.018); }',
    '  d = mix(d, ellipse(e, vec2(0.080, 0.112)), clamp(t_mouthRound, 0.0, 1.0));',
    '  return d * k;',
    '}',
    'vec2 tongue(vec2 q) {',
    '  float x = t_yaw, y = t_pitch - 0.225, k = max(0.02, t_mouth);',
    '  vec2 e = (q - vec2(sin(x), sin(y))) / k; e.x /= max(0.5, cos(x));',
    '  float bend = -t_mouthCurve * 0.055, reach = 0.150 * t_tongue;',
    '  vec2 p = e - vec2(0.0, -0.055);',
    '  float d = length(vec2(p.x, p.y - clamp(p.y, -reach, 0.0))) - 0.072;',
    '  d = max(d, e.y - bend * (0.5 - e.x * e.x / 0.0144) + 0.012);',
    '  return vec2(d * k, e.x);',
    '}',
    // the picture (gl_FragCoord already points up, so nothing is flipped)
    'void main() {',
    '  vec2 p = (gl_FragCoord.xy - origin - size * 0.5) / size.y;',
    '  float unit = 0.285 * t_scale;',
    '  vec2 middle = vec2(0.030, 0.045) + vec2(t_sway, t_lift);',
    '  vec2 q = turn(p - middle, -t_roll) / unit;',
    '  q /= vec2(pow(t_squash, -0.75), t_squash);',
    '  float px = 1.0 / (size.y * unit);',
    '  vec2 g = (p - vec2(0.030 + t_sway * 0.6 - 0.012, -0.405)) / vec2(0.190 * t_scale, 0.022);',
    '  float far = clamp(0.75 - t_lift * 5.0, 0.25, 1.1);',
    '  float shade = t_shadow * 0.17 * far * exp(-dot(g, g) * 1.35);',
    '  vec4 col = vec4(0.0, 0.0, 0.0, shade);',
    '  if (dot(q, q) > 7.3) { gl_FragColor = col; return; }',
    '  float body = outline(q, 0.0, 0.0);',
    '  Skin now = skin(int(t_style + 0.5), q, body, t_time);',
    '  if (t_pour < 0.999) {',
    '    Skin old = skin(int(t_styleFrom + 0.5), q, body, t_time);',
    '    float level = -1.9 + 3.9 * t_pour + 0.09 * sin(q.x * 5.0 + t_time * 5.0);',
    '    float k = 1.0 - smoothstep(-0.02, 0.02, q.y - level);',
    '    now.color = mix(old.color, now.color, k); now.echo = mix(old.echo, now.echo, k); now.eye = mix(old.eye, now.eye, smoothstep(0.4, 0.6, t_pour));',
    '  }',
    '  float back = min(outline(q, 0.75, 0.075 * min(1.0, t_tail)), drops(q));',
    '  float a = clamp(0.5 - (min(back, body) - 0.075 * t_edge) / px, 0.0, 1.0) * step(0.02, t_edge);',
    '  col = vec4(vec3(a), a) + col * (1.0 - a);',
    '  a = clamp(0.5 - back / px, 0.0, 1.0);',
    '  col = vec4(now.echo * a, a) + col * (1.0 - a);',
    '  a = clamp(0.5 - body / px, 0.0, 1.0);',
    '  col = vec4(now.color * a, a) + col * (1.0 - a);',
    '  float face = min(eye(q, -1.0), eye(q, 1.0));',
    '  if (t_mouth > 0.03) face = min(face, mouth(q));',
    '  float inside = a;',
    '  a *= clamp(0.5 - face / px, 0.0, 1.0);',
    '  col = vec4(now.eye * a, a) + col * (1.0 - a);',
    '  if (t_tongue > 0.03) {',
    '    vec2 t = tongue(q);',
    '    a = inside * clamp(0.5 - t.x / px, 0.0, 1.0);',
    '    vec3 c = mix(vec3(0.955, 0.420, 0.490), vec3(0.850, 0.290, 0.380), 0.75 * exp(-t.y * t.y * 9000.0));',
    '    col = vec4(c * a, a) + col * (1.0 - a);',
    '  }',
    '  gl_FragColor = col;',
    '}'
  ].join('\n');

  var gl = null, glCanvas = null, loc = null;
  /// False where WebGL is missing: then the still pictures stand in.
  function start() {
    if (glCanvas) return !!gl;
    glCanvas = document.createElement('canvas');
    try {
      gl = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    } catch (e) { gl = null; }
    if (!gl) return false;
    function shader(type, source) {
      var s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s);
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.SCISSOR_TEST);
    loc = { v: gl.getUniformLocation(p, 'v'), size: gl.getUniformLocation(p, 'size'), origin: gl.getUniformLocation(p, 'origin') };
    // A phone short of memory can take the canvas away; the scenes start it again on the next frame.
    glCanvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; });
    glCanvas.addEventListener('webglcontextrestored', function () { glCanvas = null; start(); });
    return true;
  }

  /// Paints every Fizz a frame needs in one go. `jobs`: [{ values, w, h }] in pixels; each gets its place on the sheet.
  FZ.paint = function (jobs) {
    if (!start() || !gl) return null;
    var x = 0, y = 0, row = 0, width = 0, LIMIT = 2600;
    jobs.forEach(function (j) {
      if (x && x + j.w > LIMIT) { x = 0; y += row + 2; row = 0; }
      j.x = x; j.y = y; x += j.w + 2; row = Math.max(row, j.h); width = Math.max(width, x);
    });
    var height = y + row;
    if (glCanvas.width < width) glCanvas.width = width;
    if (glCanvas.height < height) glCanvas.height = height;
    // the whole sheet is wiped first, so nothing of an older frame shows at the edges
    gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    jobs.forEach(function (j) {
      var bottom = glCanvas.height - j.y - j.h;
      gl.viewport(j.x, bottom, j.w, j.h); gl.scissor(j.x, bottom, j.w, j.h);
      gl.uniform1fv(loc.v, j.values); gl.uniform2f(loc.size, j.w, j.h); gl.uniform2f(loc.origin, j.x, bottom);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    return glCanvas;
  };
  FZ.canPaint = start;

  // ---------- the moods ----------
  var sin = Math.sin, abs = Math.abs, max = Math.max, min = Math.min;
  function unit(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  var REST = { pour: 1, yaw: 0.20, scale: 1, squash: 1, eyeWide: 1, eyeTall: 1, lid: 1, blink: 1, mouthCurve: 1,
    tail: 1, tailAngle: -2.42, wave: 1, drops: 1, angleL: 0, angleR: 0, shadow: 1 };
  FZ.FACES = ['smile', 'tongue', 'wide', 'frown', 'gasp', 'puff'];

  // Each mood: the numbers that differ from rest, and `speed`, how fast his trail flows.
  var MOODS = {
    calm: function (t, i) { var d = i.drowsy || 0; return { lid: 1 - 0.55 * d, roll: -0.05 * d, lift: 0.012 * sin(t * 1.3), tail: 1 - 0.25 * d, speed: 1 - 0.4 * d }; },
    sleeping: function (t) { return { yaw: 0.10, pitch: -0.20, roll: 0.13, lift: -0.085, squash: 0.90 + 0.022 * sin(t * 1.4), happy: -1, tail: 0.36, tailAngle: -2.05, wave: 0.8, drops: 0, speed: 0.45 }; },
    hello: function (t) { return { yaw: 0.10, pitch: 0.05, roll: 0.07, lift: 0.012, eyeTall: 1.08, mouth: 0.9, mouthOpen: 0.35, armR: 1, angleR: 0.42 + 0.26 * sin(t * 8.5), speed: 1.5 }; },
    alarmed: function (t) {
      var j = sin(t * 26);
      return { yaw: 0.05 * j, pitch: 0.04, roll: 0.055 * j, lift: 0.016 * abs(sin(t * 13)), eyeWide: 1.12, eyeTall: 1.24, mouth: 1, mouthRound: 1, wave: 1.6, buzz: 1,
        armL: 1, angleL: 0.30 + 0.24 * j, armR: 1, angleR: 0.30 - 0.24 * j, speed: 5 };
    },
    thinking: function (t) { return { yaw: -0.02, pitch: 0.17, roll: 0.09, lid: 0.80, lift: 0.008 * sin(t * 1.6), tail: 0.8, armR: 0.80 + 0.16 * max(0, sin(t * 2.2)), angleR: -0.86, speed: 1.1 }; },
    looking: function (t) { return { yaw: 0.34 * sin(t * 1.5), pitch: -0.10, roll: 0.03 * sin(t * 1.5), scale: 1.03, eyeWide: 1.08, eyeTall: 1.14, speed: 1.4 }; },
    nervous: function (t) {
      var glance = sin(t * 1.35) > 0.62, j = sin(t * 38);
      return { yaw: glance ? -0.12 : 0.50, pitch: glance ? 0.06 : -0.04, roll: 0.05 + 0.012 * j, lift: 0.004 * j, eyeWide: 1.05, eyeTall: glance ? 1.30 : 1.12, lidTilt: 0.10,
        mouth: 0.85, mouthCurve: -0.55 + 0.35 * sin(t * 13), buzz: 0.28, wave: 1.4, armR: 0.98, angleR: 0.14 + 0.03 * j, speed: 2.6 };
    },
    running: function (t) {
      var s = sin(t * 15), hop = abs(s);
      return { yaw: 0.44, pitch: 0.02, roll: -0.17, lift: -0.004 + 0.050 * hop, squash: 0.93 + 0.11 * hop, eyeTall: 1.10, mouth: 0.75, mouthRound: 1, tail: 1.75, tailAngle: -3.02, wave: 1.5,
        armL: 0.92, angleL: -0.62 + 0.42 * s, armR: 0.96, angleR: -0.36 - 0.42 * s, speed: 5 };
    },
    marching: function (t) {
      var s = sin(t * 9.8), hop = abs(s);
      return { yaw: 0.40, pitch: 0.02, roll: -0.10, lift: -0.010 + 0.052 * hop, squash: 0.95 + 0.09 * hop, tail: 1.30, tailAngle: -2.95, wave: 1.2, armR: 0.98, angleR: -0.45 + 0.42 * s, speed: 3.2 };
    },
    pushUp: function (t, i) {
      var e = unit(i.effort || 0);
      return { yaw: 0.02, pitch: 0.02 - 0.10 * e, lift: 0.045 - 0.105 * e, squash: 1.02 - 0.12 * e, lid: 1 - 0.30 * e, lidTilt: -0.16 * e, tail: 0.12, tailAngle: -2.62, wave: 0.6, drops: 0,
        armL: 1 + 0.05 * e, angleL: -0.98 + 0.50 * e, armR: 1 + 0.05 * e, angleR: -0.98 + 0.50 * e, speed: 1 };
    },
    shaken: function (t, i) {
      var p = unit(i.effort || 0), s = sin(t * 21);
      return { yaw: -0.42 * p * sin(t * 21 - 0.9), pitch: 0.10 * p * sin(t * 13), roll: 0.24 * p * s, lift: 0.020 * p * abs(s), squash: 1 + 0.07 * p * sin(t * 42), eyeWide: 1 + 0.12 * p, eyeTall: 1.04 + 0.16 * p,
        mouth: 0.5 + 0.5 * p, mouthRound: 1, buzz: 0.7 * p, wave: 1 + p, tail: 1 + 0.4 * p, tailAngle: -1.95 + 0.5 * p * s, armL: 0.95 * p, angleL: 0.2 + 0.5 * s, armR: 0.95 * p, angleR: 0.2 - 0.5 * s, speed: 1 + 5 * p };
    },
    pleased: function (t) {
      var hop = abs(sin(t * 5.2));
      return { yaw: 0.06, pitch: 0.05, roll: 0.06 * sin(t * 5.2), lift: 0.004 + 0.040 * hop, squash: 0.97 + 0.06 * hop, happy: 1, mouth: 1.10, mouthOpen: 0.90,
        armL: 1, angleL: 0.34 + 0.24 * hop, armR: 1, angleR: 0.34 + 0.24 * hop, wave: 1.3, speed: 2.4 };
    },
    throwing: function () { return { yaw: 0.46, pitch: 0.22, roll: -0.42, squash: 1.05, eyeTall: 0.95, lidTilt: -0.24, mouth: 1.1, mouthOpen: 1, tail: 1.3, wave: 1.6, shadow: 0, edge: 1, armL: 0.8, angleL: -0.6, armR: 1.25, angleR: 0.86, speed: 6 }; },
    pointing: function (t) {
      var jab = max(0, sin(t * 7.5));
      return { yaw: 0.40, pitch: 0.16, roll: 0.05, lift: 0.012 * jab, eyeTall: 1.10, mouth: 1.05, mouthOpen: 0.75, shadow: 0, edge: 1, armR: 0.96 + 0.26 * jab, angleR: 0.46, speed: 1.6 };
    },
    mirror: function (t, i) {
      var p = { yaw: 0.02, pitch: 0.04, lift: 0.008 * sin(t * 2.6), tail: 0.8, speed: 1.2 }, more;
      switch (i.face || FZ.FACES[Math.floor(t / 1.6) % 6]) {
        case 'smile': more = { mouth: 1.75, mouthCurve: 1.10, mouthOpen: 0.85, eyeTall: 0.92, pitch: 0.09, roll: 0.05 * sin(t * 3) }; break;
        case 'tongue': more = { mouth: 1.70, mouthCurve: 0.90, mouthOpen: 0.50, tongue: 1 + 0.10 * sin(t * 9), roll: 0.10, pitch: 0.13 }; break;
        case 'wide': more = { eyeWide: 1.42, eyeTall: 1.52, mouth: 0.62, mouthCurve: 0, pitch: 0.02, squash: 1.04 }; break;
        case 'frown': more = { lid: 0.80, lidTilt: -0.42, eyeWide: 1.08, mouth: 1.60, mouthCurve: -1.35, pitch: 0.03, squash: 0.95, roll: 0.012 * sin(t * 30) }; break;
        case 'gasp': more = { mouth: 1.95, mouthRound: 1, eyeTall: 1.10, pitch: 0.13, squash: 1.05 }; break;
        default: more = { puff: 1 + 0.05 * sin(t * 5), mouth: 0.72, mouthRound: 1, eyeTall: 0.92, pitch: 0.06, squash: 0.98, tail: 0.7 };
      }
      for (var k in more) p[k] = more[k];
      return p;
    }
  };

  // ---------- the springs ----------
  // The face is quick, the body wobbles like water, the hands swing a little past their place: [speed, damping].
  var QUICK = { alarmed: 1, marching: 1, running: 1, pushUp: 1, throwing: 1, shaken: 1 };
  function feel(name, quick) {
    switch (name) {
      case 'yaw': case 'pitch': return [quick ? 30 : 13, 0.86];
      case 'squash': return [18, 0.30];
      case 'scale': return [12, 0.55];
      case 'lift': return [quick ? 26 : 13, 0.60];
      case 'roll': case 'sway': return [quick ? 40 : 9, 0.62];
      case 'armL': case 'armR': return [quick ? 22 : 13, 0.58];
      case 'angleL': case 'angleR': return [quick ? 26 : 16, 0.66];
      case 'tail': return [9, 0.34];
      case 'tailAngle': return [6, 0.80];
      case 'pour': return [3.6, 1];
      case 'tongue': return [17, 0.48];
      case 'puff': return [13, 0.42];
      case 'eyeWide': case 'eyeTall': case 'lid': case 'lidTilt': case 'happy': case 'mouth': case 'mouthCurve': case 'mouthOpen': return [16, 0.82];
      default: return [9, 1];
    }
  }
  var FEEL = [NAMES.map(function (n) { return feel(n, false); }), NAMES.map(function (n) { return feel(n, true); })];
  function between(a, b) { return a + Math.random() * (b - a); }

  /// Moves every number toward his mood, so any expression can be interrupted halfway and flow into the next.
  FZ.Engine = function (mood, look) {
    this.mood = mood; this.input = {}; this.calm = false;
    this.look = this.from = FZ.LOOKS.indexOf(look || 'ink');
    this.value = new Float32Array(COUNT); this.velocity = new Float32Array(COUNT); this.out = new Float32Array(COUNT);
    this.last = 0; this.clock = 0; this.flow = 2;
    this.nextBlink = 1.6; this.blinkAt = -1; this.nextGlance = 2; this.glance = [0, 0];
    this.target = this.pose(0);
    this.value.set(this.target);
  };
  var E = FZ.Engine.prototype;
  E.pose = function (t) {
    var p = MOODS[this.mood](t, this.input), out = new Float32Array(COUNT);
    for (var i = 0; i < COUNT; i++) { var n = NAMES[i]; out[i] = p[n] != null ? p[n] : REST[n] || 0; }
    this.speed = p.speed;
    return out;
  };
  E.feelLike = function (mood) { if (mood !== this.mood) { this.mood = mood; this.velocity[T.squash] += 0.9; } };
  /// A new look fills him from below.
  E.wear = function (look) {
    var n = FZ.LOOKS.indexOf(look);
    if (n === this.look) return;
    this.from = this.look; this.look = n;
    this.value[T.pour] = this.calm ? 1 : 0; this.velocity[T.pour] = 0;
    this.cheer();
  };
  /// A finger on him.
  E.poke = function (side) { if (!this.calm) { this.velocity[T.squash] -= 1.7; this.velocity[T.roll] += side * 1.3; this.velocity[T.tail] += 5; } };
  E.cheer = function () { if (!this.calm) { this.velocity[T.squash] += 1.8; this.velocity[T.lift] += 0.45; this.velocity[T.tail] += 6; } };

  E.frame = function (now) {
    var dt = !this.last ? 0 : now - this.last > 0.5 ? 1 / 60 : min(now - this.last, 1 / 20);
    this.last = now; this.clock += dt;
    var t = this.clock, target = this.pose(this.calm ? 0 : t), v = this.value, w = this.velocity, out = this.out, i;
    this.flow += dt * this.speed * (this.calm ? 0 : 1);
    if (this.calm) { v.set(target); v[T.pour] = 1; }
    else if (dt > 0) {
      var look = this.input.look;
      if (look) { target[T.yaw] = look[0] * 0.55; target[T.pitch] = look[1] * 0.42; }
      else if (this.mood === 'calm' || this.mood === 'hello') {
        if (t > this.nextGlance) { this.glance = Math.random() < 0.45 ? [0, 0] : [between(-0.42, 0.22), between(-0.10, 0.16)]; this.nextGlance = t + between(1.4, 4.2); }
        target[T.yaw] += this.glance[0]; target[T.pitch] += this.glance[1];
      }
      var set = FEEL[QUICK[this.mood] ? 1 : 0], steps = max(2, Math.ceil(dt * 120)), h = dt / steps;
      for (i = 0; i < COUNT; i++) {
        var sp = set[i][0], damp = 2 * set[i][1] * sp;
        for (var k = 0; k < steps; k++) { w[i] += (sp * sp * (target[i] - v[i]) - damp * w[i]) * h; v[i] += w[i] * h; }
      }
    }
    out.set(v);
    out[T.time] = t; out[T.flow] = this.flow; out[T.style] = this.look; out[T.styleFrom] = this.from;
    out[T.blink] = v[T.blink] * this.blink();
    if (!this.calm) { out[T.sway] += sin(t * 0.61) * 0.006; out[T.roll] += sin(t * 0.47 + 1) * 0.022; }
    return out;
  };
  E.blink = function () {
    if (this.calm) return 1;
    var t = this.clock;
    if (t > this.nextBlink) { this.blinkAt = t; this.nextBlink = t + (Math.random() < 0.16 ? 0.26 : between(2.2, 5.4)); }
    var u = (t - this.blinkAt) / 0.17;
    if (this.blinkAt < 0 || u >= 1 || abs(this.value[T.happy]) > 0.3 || this.mood === 'mirror') return 1;
    return abs(u * 2 - 1);
  };
})();
