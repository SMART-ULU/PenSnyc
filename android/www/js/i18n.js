// PenSync — interfeys dili (az / en / ru). Tərcümələr: js/i18n-data.js (i18n/i18n.json-dan yaradılır)
'use strict';
(function () {
  let lang = 'az';
  try { lang = (JSON.parse(localStorage.getItem('pensync.settings')) || {}).lang || 'az'; } catch (_) { }
  const data = window.I18N_DATA || {};
  function T(s) {
    if (lang === 'az' || s == null) return s;
    const d = data[lang] || {};
    const str = String(s), core = str.trim();
    if (!core) return str;
    const pre = str.slice(0, str.indexOf(core)), post = str.slice(str.indexOf(core) + core.length);
    if (d[core]) return pre + d[core] + post;
    // Rəqəmli mətnlər: "Səhifə 3 / 5" → "Səhifə {0} / {1}"
    const nums = [];
    const key = core.replace(/\d+(?:[.,]\d+)?/g, m => { nums.push(m); return '{' + (nums.length - 1) + '}'; });
    if (nums.length && d[key]) return pre + d[key].replace(/\{(\d+)\}/g, (_, i) => nums[+i]) + post;
    return str;
  }
  function apply(root) {
    if (lang === 'az') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) { if (n.nodeValue.trim()) n.nodeValue = T(n.nodeValue); }
    root.querySelectorAll('[title],[aria-label],[placeholder]').forEach(el => {
      for (const a of ['title', 'aria-label', 'placeholder']) if (el.hasAttribute(a)) el.setAttribute(a, T(el.getAttribute(a)));
    });
    document.documentElement.lang = lang;
  }
  window.T = T;
  window.I18N = { lang, T, apply };
})();
