/* DROP BOOST — dil katmanı (Türkçe ↔ English)
 * Uygulama Türkçe yazılır; İngilizce seçiliyse ekrandaki metinler sözlükle çevrilir.
 * Sayılar metinden ayrılır (# yer tutucusu), böylece "120 FPS" gibi değişen metinler de çevrilir.
 */
'use strict';
const I18N = (() => {
  const KEY = 'dropboost.lang';
  let lang = 'tr';
  try { lang = localStorage.getItem(KEY) || ((navigator.language || 'tr').toLowerCase().startsWith('tr') ? 'tr' : 'en'); } catch (e) { /* */ }
  const DICT = window.I18N_EN || {};
  const PATTERNS = window.I18N_EN_PATTERNS || [];
  const NUM = /[-+]?\d+(?:[.,:]\d+)*/g;
  const missing = new Set();
  const orig = new WeakMap();          // düğüm → özgün Türkçe metin
  const out = new WeakMap();           // düğüm → son yazılan çeviri
  const ATTRS = ['placeholder', 'title', 'aria-label'];

  function tr(text) {
    const s = text.trim(); if (!s || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s)) return null;
    let r = DICT[s];
    if (r == null) {
      const nums = s.match(NUM) || [];
      if (nums.length) { const k = s.replace(NUM, '#'), t = DICT[k]; if (t != null) { let i = 0; r = t.replace(/#/g, () => nums[i++] ?? '#'); } }
    }
    if (r == null) for (const [re, fn] of PATTERNS) { const m = s.match(re); if (m) { r = typeof fn === 'function' ? fn(m, tr) : fn; break; } }
    if (r == null) { missing.add(s.replace(NUM, '#')); return null; }
    return text.replace(s, r);
  }
  function walk(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentNode && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)) || (n.parentNode && n.parentNode.closest && n.parentNode.closest('.no-i18n')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n; while ((n = w.nextNode())) node(n);
    if (root.querySelectorAll) for (const el of [root, ...root.querySelectorAll('[placeholder],[title],[aria-label]')]) if (el.getAttribute) for (const a of ATTRS) attr(el, a);
  }
  function node(n) {
    // Uygulama metni değiştirdiyse yeni özgün metin odur
    if (out.get(n) !== n.data) orig.set(n, n.data);
    const o = orig.get(n);
    const v = lang === 'en' ? (tr(o) ?? o) : o;
    if (n.data !== v) n.data = v;
    out.set(n, v);
  }
  function attr(el, a) {
    if (!el.hasAttribute(a)) return;
    const ko = '__i18n_' + a, cur = el.getAttribute(a);
    if (el[ko + 'o'] !== cur) el[ko] = cur;
    const v = lang === 'en' ? (tr(el[ko]) ?? el[ko]) : el[ko];
    if (cur !== v) el.setAttribute(a, v);
    el[ko + 'o'] = v;
  }
  let pending = false;
  const mo = new MutationObserver(muts => {
    if (pending) return; pending = true;
    requestAnimationFrame(() => { pending = false; walk(document.body); });
  });
  function apply() {
    document.documentElement.lang = lang;
    walk(document.body);
    const b = document.getElementById('tbLang'); if (b) { b.textContent = lang === 'en' ? 'TR' : 'EN'; b.setAttribute('aria-label', lang === 'en' ? 'Türkçe' : 'English'); }
  }
  function set(l) { lang = l; try { localStorage.setItem(KEY, l); } catch (e) { /* */ } apply(); }
  // Tarayıcı iletişim kutuları
  const _p = window.prompt.bind(window), _c = window.confirm.bind(window);
  window.prompt = (m, d) => _p(lang === 'en' ? (tr(String(m)) ?? m) : m, d);
  window.confirm = m => _c(lang === 'en' ? (tr(String(m)) ?? m) : m);

  document.addEventListener('DOMContentLoaded', () => {
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    apply();
    const b = document.getElementById('tbLang');
    if (b) b.addEventListener('click', () => set(lang === 'en' ? 'tr' : 'en'));
  });
  if (document.readyState !== 'loading') setTimeout(() => document.dispatchEvent(new Event('DOMContentLoaded')), 0);
  return { get lang() { return lang; }, set, tr: s => (lang === 'en' ? (tr(s) ?? s) : s), missing };
})();
