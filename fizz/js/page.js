/* The language of the plain pages (#en or the visitor's last choice), and the contact address from config.js. */
(function () {
  'use strict';
  var root = document.documentElement;
  function saved() { try { return localStorage.getItem('fizz-lang'); } catch (e) { return null; } }
  function show(l) { root.lang = l; root.dir = l === 'en' ? 'ltr' : 'rtl'; var d = document.getElementById(l); if (d) document.title = d.getAttribute('data-title'); }
  function pick() { var h = location.hash.slice(1); show(h === 'en' || h === 'ar' ? h : saved() === 'en' ? 'en' : 'ar'); }
  root.className = 'js'; pick();
  document.addEventListener('DOMContentLoaded', function () {
    pick();
    document.querySelectorAll('.switch').forEach(function (a) { a.addEventListener('click', function (e) {
      e.preventDefault(); var l = a.hash.slice(1);
      try { localStorage.setItem('fizz-lang', l); } catch (x) {}
      history.replaceState(null, '', a.hash); show(l); window.scrollTo(0, 0);
    }); });
    var mail = window.FZ && FZ.config.supportEmail;
    if (mail) document.querySelectorAll('.mail').forEach(function (a) { a.href = 'mailto:' + mail; a.textContent = mail; a.hidden = false; a.nextElementSibling.hidden = true; });
  });
  window.addEventListener('hashchange', pick);
})();
