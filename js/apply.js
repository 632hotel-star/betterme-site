/*
 * The sign-up pages, one question at a time, then a review and the send (owner 2026-11-29):
 *   affiliate-apply.html (data-kind="affiliate") → edge function affiliate-apply (0114) → admin «طلبات التسويق بالعمولة»;
 *   coaches-apply.html (data-kind="coach") → edge function coach-apply (0115) → the admin app's coach sign-ups.
 * The questions are the page's .ap-step sections in order; this file knows each step by its data-step name. Smart bits: a pasted profile link picks its platform and handle, follower counts are read
 * the way people write them (12k, 12.5 ألف, ١٢٠٠٠, 1.2m), YouTube channels get their official subscriber count,
 * the BetterMe username is checked live, Saudi numbers are written in full (+966…), the browser keeps the draft on
 * this device until it is sent, the phone's back button goes to the previous question.
 * Coaches (0146, owner 2026-12-08): the BetterMe username is required and must be an account (no «I don't have one»);
 * «!» beside it shows how to make one in three steps; BetterMe's «سجّل الآن» opens the page with #u=<username>, which
 * fills it in and is read only here (it stays in the fragment, so it never reaches a server log).
 * Affiliates (0149, owner 2026-12-08: «اما كود او رابط … لازم تختار واحد»): the first question is the way they work, the
 * Apple link or a code, one of the two required; it goes to the server as preferred_type. Picking the code adds the next
 * step, «اكتب كودك» (the same day: «يتأكد مع صفحتنا إذا كان الكود مكرر ولا جديد»): the code is read the way the server
 * reads it (affiliate_apply_code_normalize: capitals, spaces . _ - dropped, 3–20 Latin letters or digits), checked with the
 * function as they type (free → «متاح», taken → can't go on), sent as requested_code and checked again on send.
 */
(function () {
  'use strict';
  var form = document.getElementById('ap-form');
  if (!form) return;
  var cfg = window.BM.config, root = document.documentElement;

  var KIND = form.getAttribute('data-kind') === 'coach' ? 'coach' : 'affiliate';
  var STEPS = Array.prototype.map.call(document.querySelectorAll('.ap-step'), function (s) { return s.getAttribute('data-step'); });
  // The steps this person goes through: the code step only after picking the code (affiliates). Questions are
  // everything between the welcome and the review.
  function skipped(name) { return name === 'code' && state.preferred_type !== 'code'; }
  function flow() { return STEPS.filter(function (n) { return !skipped(n); }); }
  function questions() { return flow().length - 3; }
  var DRAFT = 'bm-' + KIND + '-apply-v1';
  var MAX_ACCOUNTS = 8;

  var T = {
    ar: {
      count: 'سؤال {n} من {total}', reviewCount: 'آخر خطوة',
      nameShort: 'اكتب اسمك الكامل.',
      accNone: 'أضف حساب واحد على الأقل.', accEditing: 'احفظ الحساب اللي تكتبه، أو ألغه.',
      accPlatform: 'اختر المنصة أول.', accHandle: 'اكتب اليوزر أو الصق رابط الحساب.',
      accHandleBad: 'اليوزر فيه أحرف إنجليزية وأرقام و . و _ و - فقط.', accPost: 'هذا رابط بوست، حط رابط الحساب نفسه.',
      accLink: 'حط رابط الحساب كامل، يبدأ بـ https://', accFollowers: 'اكتب عدد المتابعين تقريبًا، مثل 12 ألف أو 12k.',
      accDup: 'أضفت هذا الحساب من قبل.', accMax: 'يكفي 8 حسابات.',
      pick: 'اختر وحدة على الأقل، أو اكتب بكلماتك.', mawPick: 'اختر نعم أو لا.',
      typePick: 'لازم تختار وحدة: الرابط أو الكود.', types: { link: 'الرابط', code: 'الكود' },
      codeMissing: 'اكتب الكود اللي تبغاه.', codeBad: 'الكود من 3 إلى 20: أحرف إنجليزية وأرقام بس.',
      codeChars: 'أحرف إنجليزية وأرقام بس.', codeChecking: 'نتأكد من الكود…', codeFree: 'متاح',
      codeTaken: 'الكود مستخدم، اختر غيره.',
      waBad: 'اكتب رقم صحيح، مثل 0501234567.',
      traineesBad: 'اكتب عدد متدربينك الحاليين، ولو صفر.', modePick: 'اختر وحدة.', packagePick: 'اختر الباقة اللي تناسبك.',
      perMonth: 'ريال شهريًا', fits: 'تناسب عدد متدربينك', multiCoach: 'يتشارك فيها أكثر من مدرب',
      trainees: '{n} متدرب', noAccounts: 'ما عندي حسابات أشاركها', none: 'ما فيه',
      modes: { online: 'أونلاين', in_person: 'حضوري', both: 'أونلاين وحضوري' }, waBadSa: 'رقم الجوال السعودي يبدأ بـ 05 وفيه 10 أرقام.',
      userBad: 'اليوزر من 3 إلى 20: أحرف إنجليزية وأرقام و _ و . فقط.', userMissing: 'اكتب يوزرك، أو اختر «ما عندي حساب في التطبيق للحين».',
      detected: 'عرفناه: حساب {p}',
      fHint: 'يعني {n} متابع تقريبًا',
      ytChecking: 'نتأكد من القناة في يوتيوب…', ytFound: 'العدد من يوتيوب نفسه', ytHidden: 'القناة موجودة، وعدد مشتركينها مخفي',
      ytMissing: 'ما لقينا هذي القناة في يوتيوب، تأكد من اليوزر.',
      followers: '{n} متابع', subscribers: '{n} مشترك', edit: 'تعديل', remove: 'حذف', open: 'افتح الحساب',
      total: 'مجموع متابعينك تقريبًا: {n}',
      userChecking: 'نتأكد من اليوزر…', userFound: 'لقينا حسابك في BetterMe', userNotFound: 'ما لقينا هذا اليوزر في BetterMe، تأكد منه.',
      // coaches: the username is required (0146) and «!» shows how to make an account
      userHelpCoach: 'لازم يكون لك حساب في تطبيق BetterMe، وعليه نفعّل لك حساب المدرب.',
      userMissingCoach: 'اكتب يوزرك في BetterMe. ما عندك حساب؟ اضغط علامة التعجب (!) وتشوف كيف تسويه.',
      userNoAccount: 'ما عندك حساب؟ اضغط علامة التعجب (!) وتشوف كيف تسويه.',
      howBtn: 'كيف أسوي حساب في BetterMe؟', close: 'إغلاق', howT: 'سوّ حسابك في BetterMe بـ3 خطوات',
      how1: 'حمّل BetterMe من App Store.', how2: 'سوّ حسابك واختر اسم المستخدم (اليوزر).',
      how3: 'بصفحة الاشتراك ابدأ التجربة المجانية، أو وقّف عندها. ما يحتاج تشترك لين نقبلك كمدرب.',
      howAfter: 'بعدها ارجع هنا واكتب يوزرك.', howStore: 'حمّل BetterMe',
      yes: 'نعم', no: 'لا', licence: 'رقم الرخصة {n}', noAccount: 'ما عندي حساب في التطبيق للحين',
      sendRate: 'أرسلت طلبات كثيرة اليوم من هذا الجهاز. جرّب بكرة.',
      sendNet: 'ما قدرنا نرسل الحين. تأكد من الإنترنت وجرّب مرة ثانية.',
      sendServer: 'صار خطأ من عندنا. جرّب بعد شوي.', sendInvalid: 'فيه جواب يحتاج تعديل:',
      sending: 'نرسل…', doneWa: 'لما نقبلك يوصلك إشعار في تطبيق BetterMe.',
      // the done page's WhatsApp button (owner 2026-12-21: no number on the page) and the message it opens with, his words
      doneChat: 'تواصل معنا على الواتساب',
      chat: { affiliate: 'أنا سجلت معكم في التسويق بالعمولة، حاب أسأل وش صار على طلبي', coach: 'أنا سجلت معكم كمدرب، حاب أسأل وش صار على طلبي' },
      ph: { snapchat: 'يوزر السناب', tiktok: 'username', instagram: 'username', x: 'username', youtube: 'اسم القناة بعد @', other: 'https://' },
      p: { snapchat: 'سناب', tiktok: 'تيك توك', instagram: 'انستقرام', x: 'X', youtube: 'يوتيوب', other: 'موقع آخر' },
      k: 'ألف', m: 'مليون'
    },
    en: {
      count: 'Question {n} of {total}', reviewCount: 'Last step',
      nameShort: 'Write your full name.',
      accNone: 'Add at least one account.', accEditing: 'Save the account you are writing, or cancel it.',
      accPlatform: 'Pick the platform first.', accHandle: 'Write the username or paste the profile link.',
      accHandleBad: 'Usernames use English letters, numbers, . _ and - only.', accPost: 'That is a post link; paste the profile link.',
      accLink: 'Paste the full profile link, starting with https://', accFollowers: 'Write the rough follower count, like 12k or 12000.',
      accDup: 'You already added this account.', accMax: 'Eight accounts is enough.',
      pick: 'Pick at least one, or write it in your own words.', mawPick: 'Pick yes or no.',
      typePick: 'You have to pick one: the link or the code.', types: { link: 'The link', code: 'The code' },
      codeMissing: 'Write the code you want.', codeBad: 'Codes are 3 to 20 English letters and numbers only.',
      codeChars: 'English letters and numbers only.', codeChecking: 'Checking the code…', codeFree: 'Available',
      codeTaken: 'That code is taken; pick another.',
      waBad: 'Write a valid number with its country code, like +966501234567.',
      traineesBad: 'Write how many trainees you have now, even zero.', modePick: 'Pick one.', packagePick: 'Pick the package that suits you.',
      upTo: 'Up to {n} trainees', perMonth: 'SAR a month', fits: 'Fits your trainees', multiCoach: 'Shared by several coaches',
      trainees: '{n} trainees', noAccounts: 'No accounts to share', none: 'None',
      modes: { online: 'Online', in_person: 'In person', both: 'Online and in person' }, waBadSa: 'Saudi mobile numbers start with 05 and have 10 digits.',
      userBad: '3 to 20 characters: English letters, numbers, _ and . only.', userMissing: 'Write your username, or pick “I don’t have an account yet”.',
      detected: 'Spotted: a {p} account',
      fHint: 'That’s about {n} followers',
      ytChecking: 'Checking the channel on YouTube…', ytFound: 'Count straight from YouTube', ytHidden: 'The channel exists; its subscriber count is hidden',
      ytMissing: 'We couldn’t find that channel on YouTube; check the handle.',
      followers: '{n} followers', subscribers: '{n} subscribers', edit: 'Edit', remove: 'Remove', open: 'Open the account',
      total: 'Your followers in all: about {n}',
      userChecking: 'Checking…', userFound: 'Found your BetterMe account', userNotFound: 'We couldn’t find that username on BetterMe; check it.',
      userHelpCoach: 'You need an account in the BetterMe app; that’s the one we turn into your coach account.',
      userMissingCoach: 'Write your BetterMe username. No account yet? Tap the (!) to see how to make one.',
      userNoAccount: 'No account yet? Tap the (!) to see how to make one.',
      howBtn: 'How do I make a BetterMe account?', close: 'Close', howT: 'Make your BetterMe account in 3 steps',
      how1: 'Download BetterMe from the App Store.', how2: 'Create your account and pick your username.',
      how3: 'On the subscription page, start the free trial or just stop there. No need to subscribe until you’re accepted as a coach.',
      howAfter: 'Then come back here and type your username.', howStore: 'Download BetterMe',
      yes: 'Yes', no: 'No', licence: 'Licence number {n}', noAccount: 'No account in the app yet',
      sendRate: 'Too many applications from this device today. Try again tomorrow.',
      sendNet: 'We couldn’t send it right now. Check your connection and try again.',
      sendServer: 'Something went wrong on our side. Try again in a moment.', sendInvalid: 'One answer needs a fix:',
      sending: 'Sending…', doneWa: 'Once we accept you, BetterMe sends you a notification.',
      doneChat: 'Message us on WhatsApp',
      chat: { affiliate: 'I signed up for your affiliate program, and I’d like to ask what happened with my application', coach: 'I signed up as a coach, and I’d like to ask what happened with my application' },
      ph: { snapchat: 'Snapchat username', tiktok: 'username', instagram: 'username', x: 'username', youtube: 'channel handle after @', other: 'https://' },
      p: { snapchat: 'Snapchat', tiktok: 'TikTok', instagram: 'Instagram', x: 'X', youtube: 'YouTube', other: 'other site' },
      k: 'K', m: 'M'
    }
  };
  function lang() { return root.lang === 'en' ? 'en' : 'ar'; }
  function t(key, args) {
    var s = T[lang()][key];
    if (args) Object.keys(args).forEach(function (k) { s = s.replace('{' + k + '}', args[k]); });
    return s;
  }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function step(name) { return $('.ap-step[data-step="' + name + '"]'); }

  // ---------- numbers ----------
  function latinDigits(s) {
    return String(s == null ? '' : s)
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); });
  }
  // 12k, 12.5K, ١٢ ألف, 12,500, 12.500, 1.2m, مليون → a whole number (null when it isn't one).
  function parseCount(raw) {
    var s = latinDigits(raw).toLowerCase().replace(/٫/g, '.').replace(/تقريب[اًا]*|متابع(ين)?|مشترك(ين)?|followers?|subscribers?|about|~/g, '');
    s = s.replace(/[\s+]/g, '');
    if (/^\d{1,3}([.,٬]\d{3})+$/.test(s)) s = s.replace(/[.,٬]/g, '');
    s = s.replace(/[,٬]/g, '');
    if (!s) return null;
    var m = s.match(/^(\d+(?:\.\d+)?)?(k|m|ألف|الف|آلاف|الاف|ك|مليون|ملايين|م)?$/);
    if (!m || (!m[1] && !m[2])) return null;
    var n = m[1] ? parseFloat(m[1]) : 1, u = m[2] || '';
    if (/^(k|ألف|الف|آلاف|الاف|ك)$/.test(u)) n *= 1e3;
    else if (u) n *= 1e6;
    n = Math.round(n);
    return n >= 0 && n <= 2e9 ? n : null;
  }
  function oneDecimal(x) { return (Math.round(x * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 }); }
  function compact(n) {
    var ar = lang() === 'ar';
    if (n >= 1e6) return oneDecimal(n / 1e6) + (ar ? ' ' : '') + t('m');
    if (n >= 1e4) return oneDecimal(n / 1e3) + (ar ? ' ' : '') + t('k');
    return n.toLocaleString('en-US');
  }

  // ---------- platforms ----------
  var LINKS = {
    snapchat: /snapchat\.com\/(?:add\/|@)([a-z0-9._-]+)/i,
    tiktok: /tiktok\.com\/@([a-z0-9._-]+)/i,
    instagram: /instagram\.com\/([a-z0-9._]+)/i,
    x: /(?:\/\/|^|\.)(?:x|twitter)\.com\/([a-z0-9_]+)/i,
    youtube: /youtube\.com\/@([^/?#\s]+)/i
  };
  var NOT_PROFILES = /^(p|reel|reels|stories|explore|tv|status|home|intent|share|watch|channel|c|user|video)$/i;
  // A pasted link → its platform and handle; '@name' or 'name' → the handle alone.
  function readHandle(raw, platform) {
    var s = String(raw || '').trim();
    if (!s) return { error: 'accHandle' };
    var found = null;
    Object.keys(LINKS).some(function (p) {
      var m = s.match(LINKS[p]);
      if (m) { found = { platform: p, handle: decodeSafe(m[1]) }; return true; }
      return false;
    });
    if (found) {
      if (NOT_PROFILES.test(found.handle)) return { error: 'accPost' };
      return { platform: found.platform, handle: found.handle.toLowerCase(), fromLink: true };
    }
    if (platform === 'other') {
      if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(s)) return { error: 'accLink' };
      return { platform: 'other', url: s.slice(0, 200) };
    }
    if (/^https?:\/\//i.test(s)) return { platform: 'other', url: s.replace(/^http:/i, 'https:').slice(0, 200), guessed: true };
    if (!platform) return { error: 'accPlatform' };
    var h = s.replace(/^@+/, '').replace(/\s+/g, '').toLowerCase();
    if (!/^[a-z0-9._-]{1,60}$/.test(h)) return { error: 'accHandleBad' };
    return { platform: platform, handle: h };
  }
  function decodeSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function profileUrl(a) {
    if (a.platform === 'other') return a.url;
    return {
      snapchat: 'https://www.snapchat.com/add/', tiktok: 'https://www.tiktok.com/@', instagram: 'https://www.instagram.com/',
      x: 'https://x.com/', youtube: 'https://www.youtube.com/@'
    }[a.platform] + a.handle;
  }
  function accountLabel(a) { return a.platform === 'other' ? a.url.replace(/^https:\/\/(www\.)?/i, '') : '@' + a.handle; }

  // ---------- WhatsApp and username ----------
  function normWa(raw) {
    var s = latinDigits(raw).replace(/[^\d+]/g, '');
    if (s.indexOf('00') === 0) s = '+' + s.slice(2);
    if (/^05\d{8}$/.test(s)) s = '+966' + s.slice(1);
    else if (/^5\d{8}$/.test(s)) s = '+966' + s;
    else if (/^9665\d{8}$/.test(s)) s = '+' + s;
    if (!/^\+[1-9]\d{7,14}$/.test(s)) return null;
    if (/^\+966/.test(s) && !/^\+9665\d{8}$/.test(s)) return null;
    return s;
  }
  function prettyWa(e) {
    return /^\+9665\d{8}$/.test(e) ? '+966 ' + e.slice(4, 6) + ' ' + e.slice(6, 9) + ' ' + e.slice(9) : e;
  }
  function normUser(raw) { return String(raw || '').trim().replace(/^@+/, '').toLowerCase(); }
  // A requested code the way the server reads it (0149 affiliate_apply_code_normalize).
  function normCode(raw) { return latinDigits(raw).toUpperCase().replace(/[\s._-]+/g, ''); }
  function codeOk(c) { return /^[A-Z0-9]{3,20}$/.test(c); }
  function userOk(u) { return /^[a-z0-9_.]{3,20}$/.test(u); }

  // ---------- the server ----------
  function apiUrl() {
    var url = KIND === 'coach' ? cfg.coachApplyUrl : cfg.affiliateApplyUrl;
    // Local preview only: ?api=http://localhost:…/ points the page at a stand-in.
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      try {
        var q = new URLSearchParams(location.search).get('api');
        if (q && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(q)) url = q;
      } catch (e) {}
    }
    return url;
  }
  function api(body) {
    return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return { ok: false, error: { code: 'internal_error' } }; })
          .then(function (j) { j.status = r.status; return j; });
      });
  }

  // ---------- state, kept on this device until it is sent ----------
  function fresh() {
    return {
      step: 'intro', preferred_type: null, requested_code: '', code_free: null, full_name: '', accounts: [], content_tags: [], content_note: '', audience_tags: [], audience_note: '',
      plan_tags: [], plan_note: '', mawthooq: null, mawthooq_number: '', whatsapp: '', app_username: '', no_account: false,
      // coaches
      trainees_count: '', mode: null, follow_tags: [], follow_note: '', package: null, referral: '', no_accounts: false
    };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      // Coaches can no longer skip the username (0146): a draft saved before that keeps its answers, not the skip.
      // A code's answer is asked again (someone may have taken it since).
      if (s && typeof s === 'object' && Array.isArray(s.accounts)) return Object.assign(fresh(), s, { code_free: null }, KIND === 'coach' ? { no_account: false } : {});
    } catch (e) {}
    return null;
  }
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { if (state.step !== 'done') localStorage.setItem(DRAFT, JSON.stringify(state)); } catch (e) {}
    }, 250);
  }
  function forget() { try { localStorage.removeItem(DRAFT); } catch (e) {} }

  var draft = load();
  var state = fresh();
  var current = 'intro';
  // BetterMe's «سجّل الآن»: …/coaches-apply.html#u=<username>. Read once here (the address is cleaned at the end of this
  // file), kept only in this form, never logged.
  var PREFILL = null;
  if (KIND === 'coach') {
    try {
      var pu = normUser(new URLSearchParams((location.hash || '').slice(1)).get('u'));
      if (userOk(pu)) PREFILL = pu;
    } catch (e) {}
  }
  function prefill() { if (PREFILL) { state.app_username = PREFILL; state.user_found = null; } }
  prefill();
  var backToReview = false;

  // ---------- moving between questions ----------
  var progress = $('#ap-progress'), count = $('#ap-count'), back = $('#ap-back');
  function show(name, opts) {
    opts = opts || {};
    // a step this person skips (the code, after picking the link): the one after it
    while (skipped(name)) name = STEPS[STEPS.indexOf(name) + 1];
    var from = STEPS.indexOf(current), to = STEPS.indexOf(name);
    $$('.ap-step').forEach(function (s) {
      var on = s.getAttribute('data-step') === name;
      s.classList.toggle('on', on);
      s.classList.toggle('from-back', on && to < from);
      s.hidden = !on;
    });
    current = name;
    // The welcome page never overwrites a saved draft (it offers to carry on from it).
    if (name !== 'done' && name !== 'intro') { state.step = name; save(); }
    if (opts.push !== false) {
      try { history.pushState(null, '', name === 'intro' ? location.pathname + location.search : '#' + name); } catch (e) {}
    }
    var q = flow().indexOf(name), total = questions(); // 1 … total questions, then the review
    progress.style.width = name === 'done' ? '100%' : (Math.min(q, total + 1) / (total + 1) * 100) + '%';
    paintCount();
    back.hidden = name === 'intro' || name === 'done';
    if (name === 'accounts') paintAccounts();
    if (name === 'review') paintReview();
    if (name === 'package') paintPackages();
    if (name === 'username' && KIND === 'coach') checkUser();
    if (name === 'code') { paintCode(); if (state.code_free == null) checkCode(); }
    root.classList.toggle('ap-at-start', name === 'intro');
    window.scrollTo(0, 0);
    if (opts.focus !== false) {
      var el = step(name), first = el.querySelector('input:not([type=checkbox]):not([hidden]), textarea');
      if (name === 'accounts' && !editorOpen()) first = null;
      var target = (first && window.matchMedia('(hover: hover)').matches) ? first : el.querySelector('.ap-title');
      if (target) {
        if (!target.matches('input, textarea')) target.setAttribute('tabindex', '-1');
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }
    }
  }
  function paintCount() {
    var i = flow().indexOf(current), total = questions();
    count.textContent = i >= 1 && i <= total ? t('count', { n: i, total: total }) : current === 'review' ? t('reviewCount') : '';
  }
  var userWaiting = false, codeWaiting = false;
  function next() {
    var err = validate(current);
    if (err) return fail(current, err);
    // Coaches: the username must be an account, so a check still to come is waited for (when it can't be made, the
    // server checks it again on send).
    if (current === 'username' && KIND === 'coach' && state.user_found == null) {
      if (userWaiting) return;
      userWaiting = true;
      checkUser().then(function () {
        userWaiting = false;
        if (current !== 'username') return;
        var e2 = validate('username');
        if (e2) return fail('username', e2);
        clearErr('username');
        advance();
      });
      return;
    }
    // The code: a check still to come is waited for; taken stops here (when it can't be made, the server checks on send).
    if (current === 'code' && state.code_free == null) {
      if (codeWaiting) return;
      codeWaiting = true;
      checkCode().then(function () {
        codeWaiting = false;
        if (current !== 'code') return;
        var e3 = validate('code');
        if (e3) return fail('code', e3);
        clearErr('code');
        advance();
      });
      return;
    }
    clearErr(current);
    advance();
  }
  function advance() {
    if (backToReview && current !== 'review') {
      // changed to the code from the review: its code first
      if (current === 'type' && !skipped('code') && validate('code')) return show('code');
      backToReview = false;
      return show('review');
    }
    var f = flow();
    show(f[f.indexOf(current) + 1]);
  }
  function fail(name, msg) {
    // a taken code is said once, by its status under the field
    if (name === 'code' && state.code_free === false && msg === t('codeTaken')) msg = '';
    var el = $('.ap-err:not([id])', step(name)) || $('.ap-err', step(name));
    if (name === 'accounts') el = $('#ap-accs-err');
    el.textContent = msg;
    var s = step(name);
    s.classList.remove('shake');
    void s.offsetWidth;
    s.classList.add('shake');
  }
  function clearErr(name) { $$('.ap-err', step(name)).forEach(function (e) { e.textContent = ''; }); }

  window.addEventListener('popstate', function () {
    var h = (location.hash || '').slice(1);
    if (current === 'done') { show('done', { push: false }); return; }
    show(STEPS.indexOf(h) > 0 && h !== 'done' ? h : 'intro', { push: false });
  });
  back.addEventListener('click', function () { history.back(); });

  // ---------- validation ----------
  function validate(name) {
    switch (name) {
      case 'name': return state.full_name.trim().length >= 2 ? null : t('nameShort');
      case 'accounts':
        if (editorOpen() && ($('#ap-handle').value.trim() || $('#ap-followers').value.trim())) return t('accEditing');
        return state.accounts.length || (KIND === 'coach' && state.no_accounts) ? null : t('accNone');
      case 'trainees': return /^\d{1,6}$/.test(latinDigits(state.trainees_count).trim()) ? null : t('traineesBad');
      case 'mode': return state.mode ? null : t('modePick');
      case 'package': return state.package ? null : t('packagePick');
      case 'content': case 'audience': case 'plan': case 'follow':
        return state[name + '_tags'].length || state[name + '_note'].trim() ? null : t('pick');
      case 'mawthooq': return state.mawthooq ? null : t('mawPick');
      case 'type': return state.preferred_type === 'link' || state.preferred_type === 'code' ? null : t('typePick');
      case 'code': {
        if (skipped('code')) return null;
        var c = normCode(state.requested_code);
        if (!c) return t('codeMissing');
        if (!codeOk(c)) return t('codeBad');
        return state.code_free === false ? t('codeTaken') : null;
      }
      case 'whatsapp': {
        if (normWa(state.whatsapp)) return null;
        var d = latinDigits(state.whatsapp).replace(/\D/g, '');
        return /^0?5/.test(d) || /^9665/.test(d) ? t('waBadSa') : t('waBad');
      }
      case 'username':
        if (KIND === 'coach') {
          var cu = normUser(state.app_username);
          if (!cu) return t('userMissingCoach');
          if (!userOk(cu)) return t('userBad');
          return state.user_found === false ? t('userNoAccount') : null;
        }
        if (state.no_account) return null;
        if (!normUser(state.app_username)) return t('userMissing');
        return userOk(normUser(state.app_username)) ? null : t('userBad');
      default: return null;
    }
  }

  // ---------- name ----------
  $('#ap-name').addEventListener('input', function (e) { state.full_name = e.target.value; save(); });

  // ---------- accounts ----------
  var editing = -1, editorPlatform = null;
  function editorOpen() { return !$('#ap-editor').hidden; }
  function setPlatform(p) {
    editorPlatform = p;
    $$('.ap-plat').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-p') === p)); });
    var input = $('#ap-handle');
    input.placeholder = p ? T[lang()].ph[p] : '';
    $('#ap-at').hidden = p === 'other';
    $('#ap-editor').classList.toggle('is-other', p === 'other');
  }
  function openEditor(i) {
    editing = i;
    var a = i >= 0 ? state.accounts[i] : null;
    $('#ap-editor').hidden = false;
    $('#ap-add').hidden = true;
    $('#ap-acc-cancel').hidden = state.accounts.length === 0 && i < 0;
    setPlatform(a ? a.platform : null);
    $('#ap-handle').value = a ? (a.platform === 'other' ? a.url : a.handle) : '';
    $('#ap-followers').value = a ? String(a.followers) : '';
    $('#ap-acc-err').textContent = '';
    paintDetect();
    paintFollowersHint();
  }
  function closeEditor() {
    editing = -1;
    $('#ap-editor').hidden = true;
    $('#ap-add').hidden = state.accounts.length >= MAX_ACCOUNTS;
    $('#ap-handle').value = '';
    $('#ap-followers').value = '';
    $('#ap-detect').textContent = '';
    $('#ap-fhint').textContent = '';
    setPlatform(null);
  }
  function paintDetect() {
    var raw = $('#ap-handle').value.trim(), out = $('#ap-detect');
    out.textContent = '';
    out.className = 'ap-detect';
    if (!raw) return;
    var r = readHandle(raw, editorPlatform);
    if (r.fromLink) {
      if (editorPlatform !== r.platform) setPlatform(r.platform);
      out.append(t('detected', { p: T[lang()].p[r.platform] }) + ' · ', ltr('@' + r.handle));
      out.classList.add('ok');
    }
  }
  function paintFollowersHint() {
    var raw = $('#ap-followers').value.trim(), out = $('#ap-fhint'), n = parseCount(raw);
    out.textContent = raw && n !== null && !/^\d+$/.test(latinDigits(raw).replace(/[,٬\s]/g, '')) ? t('fHint', { n: n.toLocaleString('en-US') }) : '';
  }
  $$('.ap-plat').forEach(function (b) {
    b.addEventListener('click', function () {
      setPlatform(b.getAttribute('data-p'));
      $('#ap-acc-err').textContent = '';
      $('#ap-handle').focus();
    });
  });
  $('#ap-handle').addEventListener('input', function (e) { if (editorPlatform !== 'other') dropAt(e.target); paintDetect(); });
  $('#ap-followers').addEventListener('input', paintFollowersHint);
  $('#ap-add').addEventListener('click', function () { openEditor(-1); });
  $('#ap-acc-cancel').addEventListener('click', function () { closeEditor(); paintAccounts(); });
  $('#ap-acc-save').addEventListener('click', saveAccount);

  function saveAccount() {
    var err = $('#ap-acc-err');
    var raw = $('#ap-handle').value.trim();
    if (!editorPlatform && !raw) { err.textContent = t('accPlatform'); return; }
    var r = readHandle(raw, editorPlatform);
    if (r.error) { err.textContent = t(r.error); return; }
    var fRaw = $('#ap-followers').value.trim();
    var followers = parseCount(fRaw);
    if (followers === null && !(KIND === 'coach' && !fRaw)) { err.textContent = t('accFollowers'); $('#ap-followers').focus(); return; }
    var a = { platform: r.platform, followers: followers };
    if (r.platform === 'other') a.url = r.url; else a.handle = r.handle;
    var dup = state.accounts.some(function (b, i) { return i !== editing && b.platform === a.platform && accountLabel(b) === accountLabel(a); });
    if (dup) { err.textContent = t('accDup'); return; }
    if (editing < 0 && state.accounts.length >= MAX_ACCOUNTS) { err.textContent = t('accMax'); return; }
    if (editing >= 0) state.accounts[editing] = a; else state.accounts.push(a);
    state.no_accounts = false;
    var index = editing >= 0 ? editing : state.accounts.length - 1;
    save();
    closeEditor();
    paintAccounts();
    $('#ap-accs-err').textContent = '';
    if (a.platform === 'youtube' && KIND === 'affiliate') checkYoutube(index);
  }

  // YouTube's own count (the function asks the official API; nothing shows when it can't).
  function checkYoutube(i) {
    var a = state.accounts[i];
    if (!a || a.platform !== 'youtube') return;
    a.check = 'checking';
    paintAccounts();
    api({ action: 'youtube', handle: a.handle }).then(function (j) {
      var d = j && j.ok ? j.data : null;
      if (!d || !d.available) a.check = null;
      else if (!d.found) a.check = 'missing';
      else if (typeof d.followers === 'number') { a.check = 'found'; a.checked = d.followers; a.followers = d.followers; }
      else a.check = 'hidden';
      save();
      paintAccounts();
    }).catch(function () { a.check = null; paintAccounts(); });
  }

  var ICON_EDIT = '<svg aria-hidden="true" viewBox="0 0 256 256"><path d="M225.9,74.78,181.21,30.09a14,14,0,0,0-19.8,0L38.1,153.41a13.94,13.94,0,0,0-4.1,9.9V208a14,14,0,0,0,14,14H92.69a13.94,13.94,0,0,0,9.9-4.1L225.9,94.58a14,14,0,0,0,0-19.8ZM94.1,209.41a2,2,0,0,1-1.41.59H48a2,2,0,0,1-2-2V163.31a2,2,0,0,1,.59-1.41L136,72.48,183.51,120ZM217.41,86.1,192,111.51,144.49,64,169.9,38.58a2,2,0,0,1,2.83,0l44.68,44.69a2,2,0,0,1,0,2.83Z"/></svg>';
  var ICON_TRASH = '<svg aria-hidden="true" viewBox="0 0 256 256"><path d="M216,50H174V40a22,22,0,0,0-22-22H104A22,22,0,0,0,82,40V50H40a6,6,0,0,0,0,12H50V208a14,14,0,0,0,14,14H192a14,14,0,0,0,14-14V62h10a6,6,0,0,0,0-12ZM94,40a10,10,0,0,1,10-10h48a10,10,0,0,1,10,10V50H94ZM194,208a2,2,0,0,1-2,2H64a2,2,0,0,1-2-2V62H194ZM110,104v64a6,6,0,0,1-12,0V104a6,6,0,0,1,12,0Zm48,0v64a6,6,0,0,1-12,0V104a6,6,0,0,1,12,0Z"/></svg>';
  function ltr(text) {
    var b = document.createElement('bdi');
    b.dir = 'ltr';
    b.textContent = text;
    return b;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function paintAccounts() {
    var list = $('#ap-accounts');
    list.textContent = '';
    state.accounts.forEach(function (a, i) {
      var li = el('li', 'ap-acc' + (i === editing ? ' is-editing' : ''));
      var ico = el('span', 'ap-acc-ico p-' + a.platform);
      ico.innerHTML = '<svg aria-hidden="true"><use href="#p-' + a.platform + '"/></svg>';
      var body = el('span', 'ap-acc-body');
      var link = el('a', 'ap-acc-handle', accountLabel(a));
      link.href = profileUrl(a);
      link.target = '_blank';
      link.rel = 'noopener';
      link.dir = 'ltr';
      link.title = t('open');
      body.append(link);
      var meta = el('span', 'ap-acc-meta');
      meta.append(el('span', null, T[lang()].p[a.platform] + (a.followers == null ? ''
        : ' · ' + t(a.platform === 'youtube' ? 'subscribers' : 'followers', { n: compact(a.followers) }))));
      if (a.check) {
        var c = el('span', 'ap-acc-check is-' + a.check, a.check === 'checking' ? t('ytChecking') : a.check === 'found'
          ? t('ytFound', { n: compact(a.checked) }) : a.check === 'hidden' ? t('ytHidden') : t('ytMissing'));
        meta.append(c);
      }
      body.append(meta);
      var tools = el('span', 'ap-acc-tools');
      var edit = el('button', 'ap-icon-btn');
      edit.type = 'button';
      edit.innerHTML = ICON_EDIT;
      edit.setAttribute('aria-label', t('edit') + ' ' + accountLabel(a));
      edit.addEventListener('click', function () { openEditor(i); paintAccounts(); $('#ap-handle').focus(); });
      var del = el('button', 'ap-icon-btn');
      del.type = 'button';
      del.innerHTML = ICON_TRASH;
      del.setAttribute('aria-label', t('remove') + ' ' + accountLabel(a));
      del.addEventListener('click', function () {
        state.accounts.splice(i, 1);
        if (editing === i) closeEditor();
        save();
        if (!state.accounts.length) openEditor(-1);
        paintAccounts();
      });
      tools.append(edit, del);
      li.append(ico, body, tools);
      list.append(li);
    });
    var counted = state.accounts.filter(function (a) { return a.followers != null; });
    var total = counted.reduce(function (s, a) { return s + a.followers; }, 0);
    var tot = $('#ap-total');
    tot.hidden = counted.length < 2;
    tot.textContent = t('total', { n: compact(total) });
    if (!state.accounts.length && !editorOpen()) openEditor(-1);
    $('#ap-add').hidden = editorOpen() || state.accounts.length >= MAX_ACCOUNTS;
    $('#ap-acc-cancel').hidden = state.accounts.length === 0 && editing < 0;
  }

  // ---------- chips and notes ----------
  $$('.ap-chips').forEach(function (group) {
    var key = group.getAttribute('data-tags');
    $$('.ap-chip', group).forEach(function (c) {
      c.addEventListener('click', function () {
        var v = c.getAttribute('data-v'), list = state[key], i = list.indexOf(v);
        if (i >= 0) list.splice(i, 1); else list.push(v);
        c.setAttribute('aria-pressed', String(i < 0));
        clearErr(group.closest('.ap-step').getAttribute('data-step'));
        save();
      });
    });
  });
  $$('textarea.ap-text').forEach(function (ta) {
    ta.addEventListener('input', function () { state[ta.name] = ta.value; save(); });
  });

  // ---------- the way: the link or a code (affiliates, 0149) ----------
  $$('.ap-way[data-type]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.preferred_type = b.getAttribute('data-type');
      paintType();
      clearErr('type');
      save();
      setTimeout(function () { if (current === 'type' && state.preferred_type) next(); }, 320);
    });
  });
  function paintType() {
    $$('.ap-way[data-type]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-type') === state.preferred_type)); });
  }

  // ---------- the code they want, checked with the server as they type (affiliates, 0149) ----------
  var codeTimer = null, codeAsked = '', codePending = null, codeInput = $('#ap-code');
  function paintCode(status) {
    var out = $('#ap-code-status');
    if (!out) return;
    var c = normCode(state.requested_code);
    if (status === undefined) {
      status = !c ? null : /[^A-Z0-9]/.test(c) ? 'chars' : !codeOk(c) ? null
        : state.code_free === true ? 'free' : state.code_free === false ? 'taken' : null;
    }
    out.className = 'ap-detect' + (status === 'free' ? ' is-found' : status === 'taken' ? ' is-taken' : status === 'chars' ? ' is-missing'
      : status === 'checking' ? ' is-checking' : '');
    out.textContent = status === 'checking' ? t('codeChecking') : status === 'free' ? t('codeFree') : status === 'taken' ? t('codeTaken')
      : status === 'chars' ? t('codeChars') : '';
    $('#ap-code-field').classList.toggle('is-found', status === 'free');
    $('#ap-code-field').classList.toggle('is-taken', status === 'taken');
  }
  // Asks the function (the «next» button waits for it). Unknown when it can't answer: the server checks again on send.
  function checkCode() {
    clearTimeout(codeTimer);
    var c = normCode(state.requested_code);
    if (!codeOk(c)) { state.code_free = null; paintCode(); return Promise.resolve(); }
    if (c === codeAsked && state.code_free != null) { paintCode(); return Promise.resolve(); }
    if (c === codeAsked && codePending) return codePending;
    codeAsked = c;
    paintCode('checking');
    var asked = codePending = api({ action: 'code', code: c }).then(function (j) {
      if (c !== normCode(state.requested_code)) return;
      if (j && j.ok && j.data && j.data.valid) state.code_free = !!j.data.available;
      else { state.code_free = null; codeAsked = ''; }
      save();
      paintCode();
    }).catch(function () {
      if (c !== normCode(state.requested_code)) return;
      state.code_free = null; codeAsked = ''; paintCode();
    }).then(function () { if (codePending === asked) codePending = null; });
    return asked;
  }
  if (codeInput) codeInput.addEventListener('input', function (e) {
    state.requested_code = e.target.value;
    state.code_free = null;
    save();
    clearErr('code');
    paintCode();
    clearTimeout(codeTimer);
    codeTimer = setTimeout(checkCode, 500);
  });

  // ---------- Mawthooq (affiliates) ----------
  $$('.ap-choice[data-maw]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.mawthooq = b.getAttribute('data-maw');
      paintMawthooq();
      clearErr('mawthooq');
      save();
      if (state.mawthooq === 'no') setTimeout(function () { if (current === 'mawthooq' && state.mawthooq === 'no') next(); }, 320);
      else $('#ap-maw-num').focus();
    });
  });
  function paintMawthooq() {
    $$('.ap-choice[data-maw]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-maw') === state.mawthooq)); });
    var more = $('#ap-maw-more');
    if (more) more.hidden = state.mawthooq !== 'yes';
  }
  var mawNum = $('#ap-maw-num');
  if (mawNum) mawNum.addEventListener('input', function (e) { state.mawthooq_number = e.target.value; save(); });

  // ---------- coaches: trainees, online / in person, the package, who sent them ----------
  // Arabic counts its noun: 3–10 plural, 11–99 singular accusative, hundreds singular.
  function traineesText(n) {
    if (lang() !== 'ar') return t('trainees', { n: n.toLocaleString('en-US') });
    if (n === 1) return 'متدرب واحد';
    if (n === 2) return 'متدربان';
    var r = n % 100;
    return n.toLocaleString('en-US') + ' ' + ((r >= 3 && r <= 10) ? 'متدربين' : (r >= 11 && r <= 99) ? 'متدربًا' : 'متدرب');
  }
  function upTo(n) { return lang() === 'ar' ? 'حتى ' + traineesText(n) : t('upTo', { n: n }); }
  var traineesInput = $('#ap-trainees');
  if (traineesInput) traineesInput.addEventListener('input', function (e) {
    state.trainees_count = e.target.value;
    var n = parseInt(latinDigits(e.target.value), 10), hint = $('#ap-trainees-hint');
    if (hint) hint.textContent = isNaN(n) ? '' : traineesText(n);
    save();
  });
  $$('.ap-choice[data-mode]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.mode = b.getAttribute('data-mode');
      paintMode();
      clearErr('mode');
      save();
      setTimeout(function () { if (current === 'mode' && state.mode) next(); }, 320);
    });
  });
  function paintMode() {
    $$('.ap-choice[data-mode]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-mode') === state.mode)); });
  }
  var refInput = $('#ap-ref');
  if (refInput) refInput.addEventListener('input', function (e) { state.referral = e.target.value; save(); });
  var noAccs = $('#ap-noaccs');
  if (noAccs) noAccs.addEventListener('click', function () {
    state.no_accounts = true;
    if (!state.accounts.length) closeEditor();
    save();
    next();
  });

  // The packages as the server has them; the list here (live prices on 2026-11-29) shows until it answers.
  var PLANS = [
    { code: 'starter', seats: 5, price_sar: 149, multi_coach: false }, { code: 'pro', seats: 10, price_sar: 249, multi_coach: false },
    { code: 'elite', seats: 20, price_sar: 449, multi_coach: false }, { code: 'master', seats: 40, price_sar: 1299, multi_coach: false },
    { code: 'academy', seats: 100, price_sar: 3499, multi_coach: true }
  ];
  var PLAN_NAMES = { starter: 'Starter', pro: 'Pro', elite: 'Elite', master: 'Master', academy: 'Academy' };
  function planOf(code) { return PLANS.filter(function (p) { return p.code === code; })[0] || null; }
  function planName(p) { return PLAN_NAMES[p.code] || p.code; }
  // The smallest package that holds the trainees they have now.
  function fitting() {
    var n = parseInt(latinDigits(state.trainees_count), 10);
    if (isNaN(n)) return null;
    var p = PLANS.filter(function (x) { return x.seats >= n; })[0];
    return (p || PLANS[PLANS.length - 1]).code;
  }
  function price(v) { return Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function paintPackages() {
    var box = $('#ap-packages');
    if (!box) return;
    box.textContent = '';
    var fit = fitting();
    PLANS.forEach(function (p) {
      var b = el('button', 'ap-pack' + (fit === p.code ? ' is-fit' : ''));
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(state.package === p.code));
      var top = el('span', 'ap-pack-top');
      top.append(el('span', 'ap-pack-name latin', planName(p)));
      if (fit === p.code) top.append(el('span', 'ap-pack-fit', t('fits')));
      var seats = el('span', 'ap-pack-seats', upTo(p.seats));
      var cost = el('span', 'ap-pack-price');
      cost.append(ltr(price(p.price_sar)), ' ' + t('perMonth'));
      b.append(top, seats, cost);
      if (p.multi_coach) b.append(el('span', 'ap-pack-note', t('multiCoach')));
      b.addEventListener('click', function () { state.package = p.code; save(); clearErr('package'); paintPackages(); });
      box.append(b);
    });
  }
  if ($('#ap-packages')) {
    paintPackages();
    api({ action: 'plans' }).then(function (j) {
      if (!(j && j.ok && Array.isArray(j.data) && j.data.length)) return;
      PLANS = j.data.filter(function (p) { return p && p.code && p.seats > 0; })
        .map(function (p) { return { code: String(p.code), seats: Number(p.seats), price_sar: Number(p.price_sar), multi_coach: !!p.multi_coach }; });
      paintPackages();
    }).catch(function () {});
  }

  // ---------- WhatsApp ----------
  function paintWa() {
    var e = normWa(state.whatsapp), out = $('#ap-wa-hint');
    out.textContent = '';
    out.className = 'ap-hint';
    if (e && e !== latinDigits(state.whatsapp).replace(/\s/g, '')) {
      out.append(ltr(prettyWa(e)));
      out.classList.add('ok');
    }
  }
  $('#ap-wa').addEventListener('input', function (e) { state.whatsapp = e.target.value; paintWa(); save(); });

  // ---------- BetterMe username, checked as they type ----------
  var userTimer = null, userAsked = '', userPending = null;
  function paintUser(status) {
    var out = $('#ap-user-status');
    out.className = 'ap-detect' + (status ? ' is-' + status : '');
    out.textContent = status === 'checking' ? t('userChecking') : status === 'found' ? t('userFound') : status === 'missing' ? t('userNotFound') : '';
    $('#ap-user-field').classList.toggle('is-found', status === 'found');
  }
  function checkUser() {
    clearTimeout(userTimer);
    var u = normUser(state.app_username);
    if (state.no_account || !userOk(u)) { paintUser(null); state.user_found = null; return Promise.resolve(); }
    if (u === userAsked && state.user_found != null) { paintUser(state.user_found ? 'found' : 'missing'); return Promise.resolve(); }
    if (u === userAsked && userPending) return userPending;
    userAsked = u;
    paintUser('checking');
    var asked = userPending = api({ action: 'username', username: u }).then(function (j) {
      if (u !== normUser(state.app_username)) return;
      if (j && j.ok && j.data) { state.user_found = !!j.data.found; paintUser(state.user_found ? 'found' : 'missing'); }
      else { state.user_found = null; paintUser(null); userAsked = ''; }
    }).catch(function () {
      if (u !== normUser(state.app_username)) return;
      state.user_found = null; paintUser(null); userAsked = '';
    }).then(function () { if (userPending === asked) userPending = null; });
    return asked;
  }
  function dropAt(input) {
    if (/^\s*@/.test(input.value)) { input.value = input.value.replace(/^\s*@+/, ''); }
  }
  $('#ap-user').addEventListener('input', function (e) {
    dropAt(e.target);
    state.app_username = e.target.value;
    state.user_found = null;
    save();
    clearTimeout(userTimer);
    paintUser(null);
    if (KIND === 'coach') clearErr('username');
    userTimer = setTimeout(checkUser, 550);
  });
  var noAccBox = $('#ap-noacc');
  if (noAccBox) noAccBox.addEventListener('change', function (e) {
    state.no_account = e.target.checked;
    paintNoAccount();
    clearErr('username');
    save();
    if (!state.no_account) checkUser();
  });
  function paintNoAccount() {
    if (!noAccBox) return;
    $('#ap-user').disabled = state.no_account;
    $('#ap-user-field').classList.toggle('is-off', state.no_account);
    $('#ap-noacc-hint').hidden = !state.no_account;
    if (state.no_account) paintUser(null);
  }

  // ---------- review ----------
  function tagText(name) {
    var labels = state[name + '_tags'].map(function (v) {
      var c = $('.ap-chips[data-tags="' + name + '_tags"] .ap-chip[data-v="' + v + '"]');
      return c ? c.textContent.trim() : v;
    });
    var note = state[name + '_note'].trim();
    return labels.join(lang() === 'ar' ? '، ' : ', ') + (labels.length && note ? (lang() === 'ar' ? '. ' : '. ') : '') + note;
  }
  function reviewValue(name) {
    switch (name) {
      case 'name': return state.full_name.trim();
      case 'type': return T[lang()].types[state.preferred_type] || '';
      case 'code': return [ltr(normCode(state.requested_code))];
      case 'accounts':
        if (!state.accounts.length) return t('noAccounts');
        return state.accounts.map(function (a) {
          return [T[lang()].p[a.platform] + ' ', ltr(accountLabel(a)), a.followers == null ? '' : ' · ' + compact(a.followers)];
        });
      case 'content': case 'audience': case 'plan': case 'follow': return tagText(name);
      case 'mawthooq':
        return state.mawthooq === 'yes' ? t('yes') + (state.mawthooq_number.trim() ? ' · ' + t('licence', { n: state.mawthooq_number.trim() }) : '') : t('no');
      case 'whatsapp': return [ltr(prettyWa(normWa(state.whatsapp) || state.whatsapp))];
      case 'username': return state.no_account ? t('noAccount') : [ltr('@' + normUser(state.app_username))];
      case 'trainees': return traineesText(parseInt(latinDigits(state.trainees_count), 10) || 0);
      case 'mode': return T[lang()].modes[state.mode] || '';
      case 'package': {
        var p = planOf(state.package);
        return p ? [ltr(planName(p)), ' · ' + upTo(p.seats) + ' · ', ltr(price(p.price_sar)), ' ' + t('perMonth')] : '';
      }
      case 'referral': return state.referral.trim() || t('none');
      default: return '';
    }
  }
  function paintReview() {
    var dl = $('#ap-review');
    dl.textContent = '';
    var rows = flow().slice(1, questions() + 1).map(function (n) { return [n, reviewValue(n)]; });
    rows.forEach(function (r) {
      var row = el('button', 'ap-rev-row');
      row.type = 'button';
      var dt = el('span', 'ap-rev-k', $('[data-step="' + r[0] + '"] .ap-title').textContent.trim());
      var dd = el('span', 'ap-rev-v');
      if (r[0] === 'accounts' && Array.isArray(r[1])) r[1].forEach(function (parts) { var line = el('span', 'ap-rev-line'); line.append.apply(line, parts); dd.append(line); });
      else if (Array.isArray(r[1])) { var one = el('span', 'ap-rev-line'); one.append.apply(one, r[1]); dd.append(one); }
      else dd.textContent = r[1];
      var pen = el('span', 'ap-rev-edit');
      pen.innerHTML = ICON_EDIT;
      pen.setAttribute('aria-hidden', 'true');
      row.setAttribute('aria-label', t('edit') + ': ' + dt.textContent);
      row.append(dt, dd, pen);
      row.addEventListener('click', function () { backToReview = true; show(r[0]); });
      var wrap = el('div', 'ap-rev');
      wrap.append(row);
      dl.append(wrap);
    });
  }

  // ---------- sending ----------
  var sending = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (current !== 'review' || sending) return;
    var f = flow();
    for (var i = 1; i <= questions(); i++) {
      var err = validate(f[i]);
      if (err) { backToReview = true; show(f[i]); fail(f[i], err); return; }
    }
    var accountsOut = state.accounts.map(function (a) {
      return a.platform === 'other' ? { platform: 'other', url: a.url, followers: a.followers }
        : { platform: a.platform, handle: a.handle, followers: a.followers };
    });
    var phone = normWa(state.whatsapp);
    var payload = KIND === 'coach' ? {
      action: 'submit',
      full_name: state.full_name.trim(),
      phone: phone,
      app_username: normUser(state.app_username),
      trainees_count: parseInt(latinDigits(state.trainees_count), 10),
      mode: state.mode,
      follow_tags: state.follow_tags, follow_note: state.follow_note.trim() || null,
      plan: state.package,
      accounts: accountsOut,
      referral: state.referral.trim() || null,
      lang: lang(),
      company: form.elements.company.value
    } : {
      action: 'submit',
      preferred_type: state.preferred_type,
      requested_code: state.preferred_type === 'code' ? normCode(state.requested_code) : null,
      full_name: state.full_name.trim(),
      whatsapp: phone,
      app_username: state.no_account ? null : normUser(state.app_username),
      accounts: accountsOut,
      content_tags: state.content_tags, content_note: state.content_note.trim() || null,
      audience_tags: state.audience_tags, audience_note: state.audience_note.trim() || null,
      plan_tags: state.plan_tags, plan_note: state.plan_note.trim() || null,
      mawthooq: state.mawthooq === 'yes',
      mawthooq_number: state.mawthooq === 'yes' ? (state.mawthooq_number.trim() || null) : null,
      lang: lang(),
      company: form.elements.company.value
    };
    var btn = $('#ap-send'), out = $('#ap-send-err');
    sending = true;
    btn.disabled = true;
    btn.classList.add('is-busy');
    out.textContent = '';
    api(payload).then(function (j) {
      if (j && j.ok) {
        forget();
        $('#ap-done-dup').hidden = !(j.data && j.data.duplicate);
        state.step = 'done';
        show('done');
        return;
      }
      var code = j && j.error && j.error.code || '';
      if (j && j.status === 429) out.textContent = t('sendRate');
      else if (KIND === 'coach' && (code === 'unknown_application_username' || code === 'invalid_application_username')) {
        // 0146: no username, or one that is no BetterMe account
        if (code === 'unknown_application_username') { userAsked = normUser(state.app_username); state.user_found = false; }
        backToReview = true;
        show('username');
        fail('username', validate('username') || t('userMissingCoach'));
      } else if (code === 'application_code_taken') {
        // 0149: someone else asked for it first
        codeAsked = normCode(state.requested_code);
        state.code_free = false;
        backToReview = true;
        show('code');
        fail('code', t('codeTaken'));
      } else if (/^invalid_application/.test(code)) {
        var map = KIND === 'coach'
          ? { name: 'name', phone: 'whatsapp', accounts: 'accounts', followers: 'accounts', trainees: 'trainees', mode: 'mode',
            follow: 'follow', plan: 'package', username: 'username' }
          : { type: 'type', code: 'code', name: 'name', whatsapp: 'whatsapp', accounts: 'accounts', followers: 'accounts', content: 'content',
            audience: 'audience', plan: 'plan', mawthooq: 'mawthooq', username: 'username' };
        var which = map[code.replace('invalid_application_', '')];
        if (which) { backToReview = true; show(which); fail(which, t('sendInvalid') + ' ' + (validate(which) || '')); }
        else out.textContent = t('sendServer');
      } else out.textContent = t('sendServer');
    }).catch(function () {
      out.textContent = t('sendNet');
    }).then(function () {
      sending = false;
      btn.disabled = false;
      btn.classList.remove('is-busy');
    });
  });

  // ---------- keyboard: Enter moves on ----------
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing) return;
    var tag = e.target.tagName;
    if (tag === 'TEXTAREA') {
      if (!(e.metaKey || e.ctrlKey)) return;
    } else if (tag !== 'INPUT') return;
    if (e.target.type === 'checkbox') return;
    e.preventDefault();
    if (e.target.closest('#ap-editor')) {
      if (e.target.id === 'ap-handle') $('#ap-followers').focus(); else saveAccount();
      return;
    }
    if (current === 'review') form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
    else next();
  });
  $$('[data-go="next"]').forEach(function (b) { b.addEventListener('click', next); });

  // ---------- start ----------
  function fill() {
    $('#ap-name').value = state.full_name;
    $$('.ap-chips').forEach(function (g) {
      var key = g.getAttribute('data-tags');
      $$('.ap-chip', g).forEach(function (c) { c.setAttribute('aria-pressed', String(state[key].indexOf(c.getAttribute('data-v')) >= 0)); });
    });
    $$('textarea.ap-text').forEach(function (ta) { ta.value = state[ta.name] || ''; });
    if (mawNum) mawNum.value = state.mawthooq_number;
    paintMawthooq();
    paintType();
    if (codeInput) { codeInput.value = state.requested_code; paintCode(); }
    if (traineesInput) traineesInput.value = state.trainees_count;
    paintMode();
    if (refInput) refInput.value = state.referral;
    paintPackages();
    $('#ap-wa').value = state.whatsapp;
    paintWa();
    $('#ap-user').value = state.app_username;
    if (noAccBox) noAccBox.checked = state.no_account;
    paintNoAccount();
    closeEditor();
    if (!state.accounts.length) openEditor(-1);
    paintAccounts();
  }
  var hasDraft = draft && draft.step && draft.step !== 'intro' && STEPS.indexOf(draft.step) > 0 && draft.step !== 'done';
  $('#ap-resume').hidden = !hasDraft;
  $('.ap-start-new').hidden = !!hasDraft;
  $('.ap-start-resume').hidden = !hasDraft;
  $('#ap-start').addEventListener('click', function () {
    if (hasDraft && draft) {
      var to = draft.step;
      state = Object.assign(fresh(), draft);
      prefill();
      draft = null;
      hasDraft = false;
      fill();
      $('#ap-resume').hidden = true;
      show(to === 'review' ? 'review' : to);
      if (state.app_username && !state.no_account && KIND !== 'coach') checkUser();
      return;
    }
    show(STEPS[1]);
  });
  $('#ap-reset').addEventListener('click', function () {
    forget();
    draft = null;
    hasDraft = false;
    state = fresh();
    prefill();
    fill();
    $('#ap-resume').hidden = true;
    $('.ap-start-new').hidden = false;
    $('.ap-start-resume').hidden = true;
  });

  // ---------- texts this file writes into the page (data-apt / data-apt-attr), in both languages ----------
  function paintTexts() {
    $$('[data-apt]').forEach(function (n) { n.textContent = t(n.getAttribute('data-apt')); });
    $$('[data-apt-attr]').forEach(function (n) {
      var pair = n.getAttribute('data-apt-attr').split(':');
      n.setAttribute(pair[0], t(pair[1]));
    });
    // Our WhatsApp (config.whatsapp), never the number the applicant wrote.
    var chat = $('#ap-done-chat');
    if (chat) chat.href = 'https://wa.me/' + cfg.whatsapp + '?text=' + encodeURIComponent(T[lang()].chat[KIND]);
  }

  // ---------- «!»: how to make a BetterMe account, in three steps ----------
  var how = $('#ap-how'), howOpener = null;
  function openHow(from) {
    howOpener = from;
    root.classList.add('hold-open');
    how.classList.add('open');
    $('.hold-sheet', how).focus({ preventScroll: true });
  }
  function closeHow() {
    if (!how.classList.contains('open')) return;
    root.classList.remove('hold-open');
    how.classList.remove('open');
    if (howOpener) howOpener.focus({ preventScroll: true });
  }
  if (how) {
    $('#ap-how-open').addEventListener('click', function (e) { openHow(e.currentTarget); });
    $$('[data-close]', how).forEach(function (n) { n.addEventListener('click', closeHow); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeHow(); });
  }

  // The language button swaps the page's own text; repaint the parts written here.
  new MutationObserver(function () {
    paintTexts();
    paintCount();
    if (editorOpen()) { setPlatform(editorPlatform); paintDetect(); paintFollowersHint(); }
    paintAccounts();
    paintWa();
    if (current === 'username') checkUser();
    if (current === 'code') paintCode();
    if (current === 'review') paintReview();
    paintPackages();
    if (traineesInput && traineesInput.value) traineesInput.dispatchEvent(new Event('input'));
  }).observe(root, { attributes: true, attributeFilter: ['lang'] });

  paintTexts();
  fill();
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  show('intro', { push: false, focus: false });
})();
