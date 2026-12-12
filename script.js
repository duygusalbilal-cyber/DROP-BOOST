/* DROP BOOST — PUBG Mobile GFX & Game Optimizer
 * Saf JavaScript, sunucu gerektirmez. Tüm veriler localStorage'da tutulur.
 * İlke: uygulama yapamadığı hiçbir işlemi yapıyormuş gibi göstermez.
 */
'use strict';

/* ---------------- yardımcılar ---------------- */
const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = t => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); }

/* ---------------- sabitler ---------------- */
const FPS_TARGETS = [30, 40, 60, 90, 120, 144, 165, 240];
const GAME_FPS_STEPS = [20, 25, 30, 40, 60, 90, 120];           // PUBG menüsündeki kademeler
const FPS_NAMES = { 20: 'Düşük', 25: 'Orta', 30: 'Yüksek', 40: 'Ultra', 60: 'Ekstrem', 90: 'Ekstrem+', 120: 'Ultra Ekstrem' };
const FPS_NAMES_EN = { 20: 'Low', 25: 'Medium', 30: 'High', 40: 'Ultra', 60: 'Extreme', 90: 'Extreme+', 120: 'Ultra Extreme' };
const QUALITIES = ['Smooth', 'Balanced', 'HD', 'HDR', 'Ultra HD'];
// Grafik kalitesine göre oyunun açtığı yaklaşık en yüksek kare hızı (oyun güncellemeleriyle değişebilir)
const QUALITY_FPS_CAP = { 'Smooth': 120, 'Balanced': 90, 'HD': 60, 'HDR': 40, 'Ultra HD': 40 };
const TIER_MAX_QUALITY = { 1: 'Balanced', 2: 'HD', 3: 'HDR', 4: 'HDR', 5: 'Ultra HD' };
const TIER_NAMES = { 1: 'Giriş', 2: 'Orta-alt', 3: 'Orta-üst', 4: 'Üst', 5: 'Amiral' };
const STYLES = ['Classic', 'Colorful', 'Realistic', 'Soft', 'Movie'];
const HEAT = [['cool', 'Serin'], ['warm', 'Ilık'], ['hot', 'Sıcak'], ['vhot', 'Çok sıcak']];
const BRANDS = ['Apple', 'Samsung', 'Xiaomi', 'Redmi', 'POCO', 'OnePlus', 'OPPO', 'Vivo', 'Realme', 'Diğer'];

/* ---------------- durum ---------------- */
const KEY = 'dropboost.v1';
const DEFAULT = {
  name: '', deviceId: null, custom: null, version: 'global', presetId: 'competitive', active: null,
  saved: [], fpsOverride: {}, hz: null, ping: [], tests: [], heat: 'cool', guide: {}, brand: null, last: null, firstRun: true
};
let S = load();
function load() { try { return Object.assign({}, DEFAULT, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { ...DEFAULT }; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* özel modda depolama kapalı olabilir */ } }

let DB = { devices: [], updated: null }, VER = { versions: [] }, PRESETS = [];
const AUTO = {};
let battery = null;

/* ---------------- platform ---------------- */
const UA = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(UA);

/* ---------------- veri yükleme ---------------- */
async function getJSON(url) { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(url); return r.json(); }
async function loadData() {
  const [d, v, p] = await Promise.allSettled([getJSON('data/devices.json'), getJSON('data/versions.json'), getJSON('profiles/presets.json')]);
  if (d.status === 'fulfilled') DB = d.value;
  if (v.status === 'fulfilled') VER = v.value;
  if (p.status === 'fulfilled') PRESETS = p.value.presets;
  if (!VER.versions.length) VER.versions = [{ id: 'global', name: 'Global', maxFps: 120, ios: { appStore: 'https://apps.apple.com/app/id1330123889', verified: true }, android: { package: 'com.tencent.ig' } }];
  if (!PRESETS.length) PRESETS = [{ id: 'balanced', name: 'BALANCED', desc: 'Grafik ve FPS dengesi', fps: 'balanced', quality: 'Balanced', style: 'Realistic', aa: true, shadow: true, autoAdjust: false, brightness: '%55', priority: 'balanced' }];
}

/* ---------------- otomatik algılama ---------------- */
function detectOS() {
  let m;
  if (isIOS) { m = UA.match(/OS (\d+)[_.](\d+)/); return 'iOS / iPadOS ' + (m ? m[1] + '.' + m[2] : ''); }
  if (isAndroid) { m = UA.match(/Android ([\d.]+)/); return 'Android ' + (m ? m[1] : ''); }
  if (/Windows/.test(UA)) return 'Windows'; if (/Mac OS X/.test(UA)) return 'macOS'; if (/Linux/.test(UA)) return 'Linux';
  return 'Bilinmiyor';
}
function detectBrowser() {
  if (/CriOS/.test(UA)) return 'Chrome (iOS)'; if (/FxiOS/.test(UA)) return 'Firefox (iOS)'; if (/EdgA|EdgiOS|Edg\//.test(UA)) return 'Edge';
  if (/SamsungBrowser/.test(UA)) return 'Samsung Internet'; if (/OPR|Opera/.test(UA)) return 'Opera';
  if (/Chrome/.test(UA)) return 'Chrome'; if (/Safari/.test(UA)) return 'Safari'; if (/Firefox/.test(UA)) return 'Firefox'; return 'Bilinmiyor';
}
function detectGPU() {
  try {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl') || c.getContext('experimental-webgl'); if (!gl) return 'WebGL yok';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch (e) { return 'Okunamadı'; }
}
function collectAuto() {
  const w = screen.width, h = screen.height, dpr = window.devicePixelRatio || 1;
  AUTO.type = isIOS ? (/iPad/.test(UA) || (navigator.maxTouchPoints > 1 && !/iPhone/.test(UA)) ? 'Tablet (iPad)' : 'Telefon (iPhone)') : isAndroid ? (/Mobile/.test(UA) ? 'Telefon (Android)' : 'Tablet (Android)') : 'Masaüstü';
  AUTO.os = detectOS(); AUTO.browser = detectBrowser();
  AUTO.screen = `${w}×${h} pt · ${Math.round(w * dpr)}×${Math.round(h * dpr)} px · @${dpr}x`;
  AUTO.w = Math.min(w, h); AUTO.h = Math.max(w, h); AUTO.dpr = dpr;
  AUTO.mem = navigator.deviceMemory ? `≥ ${navigator.deviceMemory} GB (tarayıcı yuvarlar)` : 'Tarayıcı vermiyor';
  AUTO.cores = navigator.hardwareConcurrency ? navigator.hardwareConcurrency + ' mantıksal çekirdek' : 'Tarayıcı vermiyor';
  AUTO.gpu = detectGPU();
  AUTO.standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const c = navigator.connection; AUTO.net = c ? [c.type, c.effectiveType && c.effectiveType.toUpperCase()].filter(Boolean).join(' / ') : 'Tarayıcı vermiyor';
}
async function readBattery() {
  if (!navigator.getBattery) { battery = null; return null; }
  try {
    const b = await navigator.getBattery(); battery = { level: Math.round(b.level * 100), charging: b.charging };
    b.onchargingchange = b.onlevelchange = () => { battery = { level: Math.round(b.level * 100), charging: b.charging }; renderDash(); renderThermal(); };
    return battery;
  } catch (e) { return null; }
}
function measureHz(ms = 2000) {
  return new Promise(res => {
    let n = 0, start = 0;
    const step = t => { if (!start) start = t; n++; if (t - start < ms) requestAnimationFrame(step); else res(n / ((t - start) / 1000)); };
    requestAnimationFrame(step);
  }).then(raw => {
    const common = [30, 48, 60, 72, 90, 120, 144, 165, 240];
    const near = common.reduce((a, b) => Math.abs(b - raw) < Math.abs(a - raw) ? b : a);
    return { raw: Math.round(raw), hz: Math.abs(near - raw) < near * 0.1 ? near : Math.round(raw) };
  });
}

/* ---------------- cihaz & FPS motoru ---------------- */
function device() {
  if (S.deviceId === 'custom' && S.custom) return S.custom;
  return DB.devices.find(d => d.id === S.deviceId) || null;
}
function version() { return VER.versions.find(v => v.id === S.version) || VER.versions[0]; }
function stepDown(fps) { const i = GAME_FPS_STEPS.indexOf(fps); return i > 0 ? GAME_FPS_STEPS[i - 1] : fps; }
function floorStep(fps) { let r = GAME_FPS_STEPS[0]; for (const s of GAME_FPS_STEPS) if (s <= fps) r = s; return r; }
function theoMax() { const d = device(); return d ? d.hz : (S.hz ? S.hz.hz : null); }
function gameMax() {
  const d = device(); if (!d) return null;
  const ov = S.fpsOverride[d.id]; const v = version();
  const raw = ov || (d.pubg ? (d.pubg[v.id] ?? d.pubg.global) : 60);
  return Math.min(raw, v.maxFps || 120);
}
function stableFps() {
  const d = device(); const g = gameMax(); if (!d || !g) return null;
  let f = g; const why = [];
  if (d.tier <= 2 && f >= 60) { f = stepDown(f); why.push('işlemci sınıfı uzun maçta en üst kademeyi sabit tutamayabilir'); }
  else if (d.tier === 3 && f >= 90) { f = stepDown(f); why.push('orta-üst işlemcide 90+ FPS ısınınca düşer'); }
  if (d.ram && d.ram < 4 && f > 40) { f = 40; why.push('düşük RAM'); }
  if (S.heat === 'hot' || S.heat === 'vhot') { f = stepDown(f); why.push('cihaz sıcak bildirildi'); }
  if (battery && battery.charging && d.tier < 5 && f > 40) { f = stepDown(f); why.push('şarjdayken ısı artar'); }
  stableFps.why = why;
  return f;
}
function maxQuality() { const d = device(); return d ? TIER_MAX_QUALITY[d.tier] || 'HD' : 'HD'; }
function qualityAllowed(q) { return QUALITIES.indexOf(q) <= QUALITIES.indexOf(maxQuality()); }
function perfScore() {
  const d = device(); if (!d) return null;
  return clamp(Math.round(d.tier * 15 + Math.min(d.ram || 4, 12) * 1.6 + (d.hz >= 120 ? 8 : d.hz >= 90 ? 4 : 0) + (gameMax() >= 120 ? 4 : gameMax() >= 90 ? 2 : 0)), 10, 100);
}
function presetFps(p) {
  const g = gameMax(), st = stableFps(), d = device(); if (!g) return 60;
  switch (p.fps) {
    case 'max': return g;
    case 'max-stable': return st;
    case 'balanced': return Math.min(st, d.tier >= 5 ? 90 : 60);
    case 'cool': return Math.min(st, d.tier <= 1 ? 30 : d.tier <= 2 ? 40 : 60);
    case 'stream': return Math.max(Math.min(stepDown(st), 90), Math.min(30, g));
    default: return st;
  }
}
function buildFromPreset(p) {
  let q = p.quality; if (!qualityAllowed(q)) q = maxQuality();
  let fps = presetFps(p);
  if (fps > QUALITY_FPS_CAP[q]) q = 'Smooth';
  return { source: 'preset', id: p.id, name: p.name, quality: q, fps, style: p.style, aa: p.aa, shadow: q === 'Smooth' ? false : p.shadow, autoAdjust: p.autoAdjust, brightness: p.brightness, priority: p.priority, at: Date.now() };
}
function activeProfile() {
  if (!device()) return null;
  if (S.active && S.active.source === 'custom') {
    const a = S.active; const g = gameMax();
    if (a.fps > g) a.fps = floorStep(g);
    return a;
  }
  const p = PRESETS.find(x => x.id === S.presetId) || PRESETS[0];
  S.active = buildFromPreset(p); return S.active;
}

/* ---------------- yönlendirme ---------------- */
function go(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.dataset.view === view));
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.go === view));
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  if (view === 'fps') renderFps();
  if (view === 'ping') drawPingChart();
  if (view === 'sens') renderSens();
}

/* ---------------- DASHBOARD ---------------- */
function renderDash() {
  const d = device(), ap = activeProfile(), v = version();
  $('tbVersion').textContent = v.name.split(' ')[0].toUpperCase();
  $('dashDevice').textContent = d ? d.model : 'Cihaz seçilmedi';
  $('dashDeviceSub').textContent = d ? `${d.soc} · ${d.ram} GB RAM · ${d.hz} Hz · PUBG ${v.name}` : "Device Center'dan modelini seç";
  $('dashFps').textContent = ap ? ap.fps : '--';
  $('dashProfile').textContent = ap ? ap.name : '—';
  $('dashGfx').textContent = ap ? `${ap.quality} · ${FPS_NAMES[ap.fps] || ap.fps}` : '—';
  $('statHz').textContent = S.hz ? S.hz.hz : '--';
  const lp = S.ping[S.ping.length - 1]; $('statPing').textContent = lp ? lp.ping + 'ms' : '--';
  $('statBat').textContent = battery ? battery.level + '%' : '—';
  $('statBatSub').textContent = battery ? (battery.charging ? 'şarjda' : 'pilde') : 'iOS vermiyor';
  // hazır profiller
  const list = $('presetList'); list.innerHTML = '';
  PRESETS.forEach(p => {
    const b = el('button', 'preset' + (S.active && S.active.source === 'preset' && S.presetId === p.id ? ' on' : ''));
    const built = d ? buildFromPreset(p) : null;
    b.innerHTML = `<b>${esc(p.name)}</b><span>${esc(p.desc)}</span><span class="pv">${built ? built.fps + ' FPS · ' + built.quality : 'Cihaz seç'}</span>`;
    b.onclick = () => {
      if (!d) { toast('Önce cihaz modelini seç'); go('device'); return; }
      S.presetId = p.id; S.active = buildFromPreset(p); save(); renderAll(); toast(p.name + ' etkin');
    };
    list.appendChild(b);
  });
}

/* ---------------- GFX TOOL ---------------- */
let draft = null;
function newDraft() {
  const a = activeProfile();
  draft = a ? { ...a, source: 'custom', name: a.source === 'custom' ? a.name : 'Profilim', render: 'Oyun varsayılanı', resolution: 'Oyun varsayılanı', effects: 'Grafik kalitesine bağlı' }
    : { source: 'custom', name: 'Profilim', quality: 'Balanced', fps: 60, style: 'Classic', aa: false, shadow: false, autoAdjust: false, brightness: '%50', priority: 'fps' };
}
function gfxIssue(q, fps) {
  const d = device(), g = gameMax();
  if (!d) return 'Cihaz seçilmedi';
  if (!qualityAllowed(q)) return `${q} bu cihaz sınıfında oyun menüsünde genelde açılmaz (en yüksek: ${maxQuality()}).`;
  if (fps > 120) return `${fps} FPS: PUBG Mobile menüsünde bu kademe yok (en yüksek 120).`;
  if (fps > d.hz) return `${fps} FPS: ekranın ${d.hz} Hz, fazlası ekrana yansımaz.`;
  if (fps > g) return `${fps} FPS: bu cihazda ${version().name} sürümünde görülen en yüksek seçenek ${g}.`;
  if (fps > QUALITY_FPS_CAP[q]) return `${q} kalitesinde oyun genelde en fazla ${QUALITY_FPS_CAP[q]} FPS'e izin verir. Daha yüksek FPS için Smooth seç.`;
  return null;
}
function renderGfx() {
  if (!draft) newDraft();
  $('gfxName').value = draft.name;
  const qs = $('gfxQuality'); qs.innerHTML = '';
  QUALITIES.forEach(q => {
    const b = el('button', (draft.quality === q ? 'on ' : '') + (qualityAllowed(q) ? '' : 'no'), q);
    b.onclick = () => { if (!qualityAllowed(q)) { toast(gfxIssue(q, 30)); return; } draft.quality = q; if (q === 'Smooth') draft.shadow = false; renderGfx(); };
    qs.appendChild(b);
  });
  const fs = $('gfxFps'); fs.innerHTML = '';
  FPS_TARGETS.forEach(f => {
    const issue = gfxIssue('Smooth', f);
    const b = el('button', (draft.fps === f ? 'on ' : '') + (issue ? 'no' : ''), f);
    b.onclick = () => { if (issue) { toast(issue); return; } draft.fps = f; if (f > QUALITY_FPS_CAP[draft.quality]) { draft.quality = 'Smooth'; draft.shadow = false; toast(`${f} FPS için kalite Smooth'a alındı`); } renderGfx(); };
    fs.appendChild(b);
  });
  const opts = [
    ['style', 'Görsel stil', 'Oyun içi: Stil', STYLES, true],
    ['aa', 'Anti-aliasing', 'Oyun içi: Kenar yumuşatma', [['false', 'Kapalı'], ['true', 'Açık']], true],
    ['shadow', 'Gölge', draft.quality === 'Smooth' ? 'Smooth kalitesinde oyun gölgeyi kapatır' : 'Oyun içi: Gölgeler', [['false', 'Kapalı'], ['true', 'Açık']], draft.quality !== 'Smooth'],
    ['autoAdjust', 'Otomatik grafik ayarı', 'Kapalı tutmak sabit FPS sağlar', [['false', 'Kapalı'], ['true', 'Açık']], true],
    ['brightness', 'Ekran parlaklığı', 'Oyun içi parlaklık', ['%40', '%50', '%50-60', '%55', '%60', '%70'], true],
    ['priority', 'Performans önceliği', 'DROP BOOST önerilerini etkiler', [['fps', 'FPS'], ['balanced', 'Denge'], ['thermal', 'Isı']], true],
    ['render', 'Render kalitesi', 'PUBG menüsünde ayrı ayar yok; dosya düzenleme gerekir', ['Oyun varsayılanı'], false],
    ['resolution', 'Çözünürlük profili', 'PUBG menüsünde ayrı ayar yok; dosya düzenleme gerekir', ['Oyun varsayılanı'], false],
    ['effects', 'Efekt kalitesi', 'Grafik kalitesi seçimine bağlıdır', ['Grafik kalitesine bağlı'], false]
  ];
  const box = $('gfxOpts'); box.innerHTML = '';
  opts.forEach(([k, label, sub, vals, ok]) => {
    const row = el('div', 'opt' + (ok ? '' : ' na'));
    const sel = el('select'); sel.disabled = !ok;
    vals.forEach(v => { const [val, txt] = Array.isArray(v) ? v : [v, v]; const o = el('option', null, esc(txt)); o.value = val; if (String(draft[k]) === val) o.selected = true; sel.appendChild(o); });
    sel.onchange = () => { draft[k] = sel.value === 'true' ? true : sel.value === 'false' ? false : sel.value; };
    row.append(el('div', 'ol', `<b>${label}</b><span>${sub}</span>`), sel); box.appendChild(row);
  });
  const issue = gfxIssue(draft.quality, draft.fps), w = $('gfxWarn');
  w.hidden = !issue && device(); w.className = issue || !device() ? 'warnbox' : 'okbox';
  w.textContent = !device() ? 'Önce Device Center\'dan cihazını seç.' : issue || '';
  if (!issue && device()) { w.hidden = false; w.textContent = `✓ ${draft.quality} + ${draft.fps} FPS (${FPS_NAMES[draft.fps] || ''}) bu cihazda oyun menüsünde seçilebilir görünüyor.`; }
  // kayıtlı
  const sv = $('gfxSaved'); sv.innerHTML = '';
  if (!S.saved.length) sv.innerHTML = '<p class="small muted">Henüz kayıtlı profil yok.</p>';
  S.saved.forEach((p, i) => {
    const it = el('div', 'item' + (S.active && S.active.at === p.at ? ' on' : ''));
    it.innerHTML = `<div class="it"><b>${esc(p.name)}</b><span>${p.quality} · ${p.fps} FPS · ${esc(p.style)} · ${fmtDate(p.at)}</span></div>`;
    const btns = el('div'); btns.style.display = 'flex'; btns.style.gap = '6px';
    const use = el('button', 'tag ok', 'Kullan'); use.onclick = () => { S.active = { ...p }; save(); draft = null; renderAll(); toast(p.name + ' etkin'); };
    const del = el('button', 'tag no', 'Sil'); del.onclick = () => { S.saved.splice(i, 1); save(); renderGfx(); };
    btns.append(use, del); it.appendChild(btns); sv.appendChild(it);
  });
}
function saveDraft() {
  if (!device()) { toast('Önce cihaz seç'); go('device'); return false; }
  const issue = gfxIssue(draft.quality, draft.fps); if (issue) { toast(issue); return false; }
  draft.name = ($('gfxName').value || 'Profilim').trim(); draft.at = Date.now(); draft.source = 'custom';
  S.saved.unshift({ ...draft }); S.saved = S.saved.slice(0, 20); S.active = { ...draft }; save(); renderAll(); toast('Profil kaydedildi ve etkinleştirildi'); return true;
}

/* ---------------- FPS ENGINE ---------------- */
function renderFps() {
  const d = device(), g = gameMax(), st = stableFps(), th = theoMax();
  $('fpsTheo').textContent = th || '--'; $('fpsGame').textContent = g || '--'; $('fpsStable').textContent = st || '--';
  $('fpsReason').innerHTML = !d ? 'Cihaz seçildiğinde üç değer hesaplanır.' :
    `Teorik değer ekranın yenileme hızıdır (${d.hz} Hz). Oyun değeri ${S.fpsOverride[d.id] ? '<b class="accent">senin doğruladığın</b>' : 'topluluk verisine dayanan'} ${version().name} menü sınırıdır. Önerilen stabil değer${stableFps.why && stableFps.why.length ? ': ' + stableFps.why.join(', ') : ' en üst kademeyle aynı; cihazın bunu taşıyabilir'}.`;
  const list = $('fpsTargets'); list.innerHTML = '';
  FPS_TARGETS.forEach(f => {
    let tag, cls, why;
    if (!d) { tag = '—'; cls = 'mid'; why = 'Cihaz seçilmedi'; }
    else if (f > 120) { tag = 'Oyunda yok'; cls = 'no'; why = 'PUBG Mobile menüsünde bu kademe bulunmuyor'; }
    else if (f > d.hz) { tag = 'Ekran yetmez'; cls = 'no'; why = `${d.hz} Hz ekranda fazlası görünmez`; }
    else if (f > g) { tag = 'Cihazda kapalı'; cls = 'no'; why = `Bu modelde menü ${g} FPS'te bitiyor`; }
    else if (f === st) { tag = 'Önerilen'; cls = 'ok'; why = 'Uzun maçta en dengeli hedef'; }
    else if (f > st) { tag = 'Isınabilir'; cls = 'w'; why = 'Açılır ama uzun maçta düşüş beklenir'; }
    else { tag = 'Rahat'; cls = 'mid'; why = 'Cihaz bunu rahat taşır'; }
    const it = el('div', 'item'); it.innerHTML = `<div class="it"><b>${f} FPS ${FPS_NAMES[f] ? '<span class="muted">· ' + FPS_NAMES[f] + '</span>' : ''}</b><span>${why}</span></div><span class="tag ${cls}">${tag}</span>`;
    list.appendChild(it);
  });
  const ov = $('fpsOverride'); ov.innerHTML = '';
  if (!d) { ov.innerHTML = '<span class="small muted">Cihaz seç</span>'; return; }
  [[0, 'Veritabanı'], [30], [40], [60], [90], [120]].forEach(([v, t]) => {
    const on = v === 0 ? !S.fpsOverride[d.id] : S.fpsOverride[d.id] === v;
    const b = el('button', on ? 'on' : '', t || v); b.onclick = () => { if (v) S.fpsOverride[d.id] = v; else delete S.fpsOverride[d.id]; if (S.active && S.active.source === 'preset') S.active = null; save(); renderAll(); renderFps(); };
    ov.appendChild(b);
  });
  if (S.hz) $('hzResult').innerHTML = `Son ölçüm: <b class="accent">${S.hz.hz} Hz</b> (ham ${S.hz.raw}) · ${fmtDate(S.hz.at)}`;
}

/* ---------------- PING OPTIMIZER ---------------- */
const PING_URL = 'https://speed.cloudflare.com/__down?bytes=0';
async function timed(url, opts = {}, timeout = 2500) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout); const t0 = performance.now();
  try { const r = await fetch(url, { cache: 'no-store', signal: ctl.signal, ...opts }); if (opts.read) await r.arrayBuffer(); return performance.now() - t0; }
  catch (e) { return null; } finally { clearTimeout(t); }
}
async function runPing(samples = 14, withSpeed = true, onProgress = () => { }) {
  const res = []; let lost = 0;
  const target = i => `${PING_URL}&r=${Date.now()}${i}`;
  await timed(target('w'), { mode: 'no-cors' }); // ısınma (DNS/TLS)
  for (let i = 0; i < samples; i++) {
    const t = await timed(target(i), { mode: 'no-cors' });
    if (t == null) lost++; else res.push(t);
    onProgress(i + 1, samples, t);
    await sleep(120);
  }
  let fallback = false;
  if (!res.length) { // ağ engeliyse kendi sunucumuza ölç
    fallback = true; lost = 0;
    for (let i = 0; i < samples; i++) { const t = await timed(`data/versions.json?r=${Date.now()}${i}`); if (t == null) lost++; else res.push(t); onProgress(i + 1, samples, t); }
  }
  const sorted = [...res].sort((a, b) => a - b);
  const ping = sorted.length ? Math.round(sorted[Math.floor(sorted.length / 2)]) : null;
  let jit = 0; for (let i = 1; i < res.length; i++) jit += Math.abs(res[i] - res[i - 1]); jit = res.length > 1 ? Math.round(jit / (res.length - 1)) : 0;
  const loss = Math.round(lost / samples * 100);
  let down = null, up = null;
  if (withSpeed) {
    onProgress(-1, 0, 'İndirme ölçülüyor…');
    const bytes = 8e6; const t = await timed(`https://speed.cloudflare.com/__down?bytes=${bytes}&r=${Date.now()}`, { read: true }, 15000);
    if (t) down = +(bytes * 8 / (t / 1000) / 1e6).toFixed(1);
    else { const t2 = await timed(`assets/logo.jpg?r=${Date.now()}`, { read: true }, 8000); if (t2) down = +((141356 * 8) / (t2 / 1000) / 1e6).toFixed(1); }
    onProgress(-1, 0, 'Yükleme ölçülüyor…');
    const ub = 2e6; const t3 = await timed(`https://speed.cloudflare.com/__up?r=${Date.now()}`, { method: 'POST', mode: 'no-cors', body: new Uint8Array(ub) }, 15000);
    if (t3) up = +(ub * 8 / (t3 / 1000) / 1e6).toFixed(1);
  }
  const stab = ping == null ? 0 : clamp(Math.round(100 - jit * 1.5 - loss * 4 - Math.max(0, ping - 40) * 0.35), 0, 100);
  const c = navigator.connection;
  return { at: Date.now(), ping, jitter: jit, loss, down, up, stab, net: c ? (c.type || c.effectiveType || '') : '', fallback };
}
function drawGauge(v) {
  const c = $('pingGauge'), x = c.getContext('2d'), dpr = window.devicePixelRatio || 1;
  c.width = 260 * dpr; c.height = 150 * dpr; x.scale(dpr, dpr);
  const cx = 130, cy = 135, r = 105, a0 = Math.PI, a1 = 2 * Math.PI;
  x.lineCap = 'round'; x.lineWidth = 14; x.strokeStyle = '#13201a'; x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke();
  if (v != null) {
    const p = clamp(v / 200, 0, 1); const g = x.createLinearGradient(25, 0, 235, 0);
    g.addColorStop(0, '#39ff88'); g.addColorStop(.45, '#a6ff2e'); g.addColorStop(.7, '#ffb020'); g.addColorStop(1, '#ff4d5e');
    x.strokeStyle = g; x.shadowColor = '#39ff88'; x.shadowBlur = 12; x.beginPath(); x.arc(cx, cy, r, a0, a0 + Math.PI * p); x.stroke(); x.shadowBlur = 0;
  }
  x.fillStyle = '#5b6b64'; x.font = '10px sans-serif'; x.fillText('0', 20, 145); x.fillText('200+', 222, 145);
}
function drawPingChart() {
  const c = $('pingChart'); const x = c.getContext('2d'); const W = c.width, H = c.height; x.clearRect(0, 0, W, H);
  const data = S.ping.slice(-20); x.font = '18px sans-serif'; x.fillStyle = '#5b6b64';
  if (data.length < 1) { x.fillText('Henüz test yok', 20, H / 2); return; }
  const max = Math.max(60, ...data.map(d => (d.ping || 0) + d.jitter)) * 1.15, pad = 34;
  x.strokeStyle = '#1f2a26'; x.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const y = pad / 2 + (H - pad) * i / 4; x.beginPath(); x.moveTo(pad, y); x.lineTo(W - 8, y); x.stroke(); x.fillText(Math.round(max * (1 - i / 4)), 0, y + 6); }
  const px = i => pad + (W - pad - 12) * (data.length === 1 ? .5 : i / (data.length - 1)), py = v => pad / 2 + (H - pad) * (1 - v / max);
  [['ping', '#39ff88'], ['jitter', '#1fb6ff']].forEach(([k, col]) => {
    x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); data.forEach((d, i) => { const y = py(d[k] || 0); i ? x.lineTo(px(i), y) : x.moveTo(px(i), y); }); x.stroke();
    x.fillStyle = col; data.forEach((d, i) => { x.beginPath(); x.arc(px(i), py(d[k] || 0), 4, 0, 7); x.fill(); });
  });
  x.fillStyle = '#39ff88'; x.fillText('● ping', W - 170, 20); x.fillStyle = '#1fb6ff'; x.fillText('● jitter', W - 90, 20);
}
function renderPing() {
  const l = S.ping[S.ping.length - 1];
  drawGauge(l ? l.ping : null);
  $('pingNow').textContent = l && l.ping != null ? l.ping : '--';
  $('pJit').textContent = l ? l.jitter + 'ms' : '--'; $('pLoss').textContent = l ? '%' + l.loss : '--';
  $('pStab').textContent = l ? l.stab + '/100' : '--'; $('pDown').textContent = l && l.down != null ? l.down + ' Mb' : '--';
  $('pUp').textContent = l && l.up != null ? l.up + ' Mb' : '--'; $('pType').textContent = l && l.net ? l.net.toUpperCase() : (navigator.connection ? '—' : 'gizli');
  const h = $('pingHist'); h.innerHTML = '';
  S.ping.slice(-6).reverse().forEach(p => { const it = el('div', 'item'); it.innerHTML = `<div class="it"><b>${p.ping ?? '—'} ms · jitter ${p.jitter} · kayıp %${p.loss}</b><span>${fmtDate(p.at)}${p.down != null ? ' · ↓' + p.down + ' Mb/s' : ''}${p.up != null ? ' · ↑' + p.up + ' Mb/s' : ''}</span></div><span class="tag ${p.stab >= 75 ? 'ok' : p.stab >= 50 ? 'w' : 'no'}">${p.stab}</span>`; h.appendChild(it); });
  drawPingChart();
  const tips = pingTips(l); $('pingTips').innerHTML = '<b>Bağlantı önerileri</b><ul class="tips">' + tips.map(t => `<li>${t}</li>`).join('') + '</ul>';
}
function pingTips(l) {
  const t = [];
  if (!l) return ['Önce bir test çalıştır; öneriler sonuca göre hazırlanır.'];
  if (l.ping > 80) t.push('Gecikme yüksek: Wi-Fi kullanıyorsan modeme yaklaş veya 5 GHz ağa bağlan.');
  if (l.jitter > 15) t.push('Jitter yüksek: aynı ağda video/indirme yapan cihazları durdur; mobil veride sinyal çekimini kontrol et.');
  if (l.loss > 0) t.push(`%${l.loss} paket kaybı ölçüldü: modemi yeniden başlatmak ve VPN kapatmak genelde yardımcı olur.`);
  t.push('PUBG lobisinde sunucu bölgesini sana en yakın bölge (Türkiye için genelde Avrupa veya Orta Doğu) olarak seç ve oyun içi ping göstergesiyle karşılaştır.');
  t.push('Arka planda güncelleme indiren uygulamaları ve iCloud/Google Fotoğraflar yedeklemesini oyun süresince durdur.');
  if (l.stab >= 80) t.push('Hattın şu an oyun için kararlı görünüyor.');
  return t;
}

/* ---------------- DEVICE CENTER ---------------- */
function renderAuto() {
  const rows = [['Tür', AUTO.type], ['İşletim sistemi', AUTO.os], ['Tarayıcı', AUTO.browser], ['Ekran', AUTO.screen], ['Yenileme (ölçülen)', S.hz ? S.hz.hz + ' Hz' : 'FPS Engine › ölç'], ['Bellek', AUTO.mem], ['İşlemci', AUTO.cores], ['GPU (WebGL)', AUTO.gpu], ['Pil', battery ? `%${battery.level} · ${battery.charging ? 'şarj oluyor' : 'şarjda değil'}` : 'Tarayıcı vermiyor (iOS)'], ['Ağ', AUTO.net], ['Ana ekran modu', AUTO.standalone ? 'Evet (PWA)' : 'Hayır']];
  $('autoInfo').innerHTML = rows.map(([k, v]) => `<span>${k}</span><b>${esc(v)}</b>`).join('');
}
function suggestFromScreen() {
  if (!isIOS) return [];
  return DB.devices.filter(d => d.screen && d.screen.w === AUTO.w && d.screen.h === AUTO.h && d.screen.dpr === AUTO.dpr);
}
function renderDevice() {
  if (!S.brand) S.brand = isIOS ? 'Apple' : 'Samsung';
  const bl = $('brandList'); bl.innerHTML = '';
  BRANDS.forEach(b => { const x = el('button', S.brand === b ? 'on' : '', b === 'Diğer' ? 'Diğer Android' : b); x.onclick = () => { S.brand = b; $('devSearch').value = ''; renderDevice(); }; bl.appendChild(x); });
  const sug = suggestFromScreen();
  $('devSuggest').innerHTML = sug.length ? `Ekran ölçüne göre olası modeller: ${sug.map(d => `<a href="#" data-pick="${d.id}">${esc(d.model)}</a>`).join(', ')}` : '';
  $('devSuggest').querySelectorAll('[data-pick]').forEach(a => a.onclick = e => { e.preventDefault(); pickDevice(a.dataset.pick); });
  const q = $('devSearch').value.trim().toLowerCase();
  const items = DB.devices.filter(d => q ? (d.brand + ' ' + d.model).toLowerCase().includes(q) : d.brand === S.brand);
  const list = $('devList'); list.innerHTML = '';
  if (!items.length) list.innerHTML = '<p class="small muted">Sonuç yok. Aşağıdan özel cihaz tanımlayabilirsin.</p>';
  items.forEach(d => {
    const b = el('button', 'item' + (S.deviceId === d.id ? ' on' : ''));
    b.innerHTML = `<div class="it"><b>${esc(d.model)}</b><span>${esc(d.soc)} · ${d.ram} GB · ${d.hz} Hz</span></div><span class="tag ${d.pubg.global >= 120 ? 'ok' : d.pubg.global >= 90 ? 'mid' : 'w'}">PUBG ${d.pubg.global}</span>`;
    b.onclick = () => pickDevice(d.id); list.appendChild(b);
  });
  if (S.deviceId === 'custom' && S.custom) {
    const b = el('div', 'item on'); b.innerHTML = `<div class="it"><b>${esc(S.custom.model)} (özel)</b><span>${TIER_NAMES[S.custom.tier]} · ${S.custom.ram} GB · ${S.custom.hz} Hz</span></div><span class="tag ok">Seçili</span>`; list.prepend(b);
  }
  // sürüm
  const vl = $('verList'); vl.innerHTML = '';
  VER.versions.forEach(v => { const b = el('button', S.version === v.id ? 'on' : '', esc(v.name)); b.onclick = () => { S.version = v.id; if (S.active && S.active.source === 'preset') S.active = null; save(); renderAll(); }; vl.appendChild(b); });
  const v = version(); const stale = staleDays();
  $('verInfo').innerHTML = `${esc(v.publisher || '')} · menü sınırı ${v.maxFps} FPS · iOS bağlantısı: ${v.ios && v.ios.verified ? 'App Store sayfası doğrulandı' : 'App Store araması'}${stale != null && stale > (VER.staleAfterDays || 120) ? `<br><span style="color:var(--warn)">⚠ Profil verisi ${stale} gün önce güncellendi; yeni PUBG sürümünde menü değişmiş olabilir. FPS Engine'den kendi değerini doğrula.</span>` : ''}`;
  renderThermal(); renderTests();
}
function pickDevice(id) {
  S.deviceId = id; if (S.active && S.active.source === 'preset') S.active = null; draft = null; sensDraft = null; save(); renderAll();
  toast((device() || {}).model + ' seçildi');
}
function staleDays() { const u = DB.updated || VER.updated; return u ? Math.floor((Date.now() - new Date(u).getTime()) / 864e5) : null; }

/* termal */
let sesStart = null, sesTimer = null;
function renderThermal() {
  const hf = $('heatFeel'); hf.innerHTML = '';
  HEAT.forEach(([k, t]) => { const b = el('button', S.heat === k ? 'on' : '', t); b.onclick = () => { S.heat = k; if (S.active && S.active.source === 'preset') S.active = null; save(); renderAll(); }; hf.appendChild(b); });
  const min = sesStart ? Math.floor((Date.now() - sesStart) / 60000) : 0;
  const tips = [];
  if (battery && battery.charging) tips.push('<b>Şarjdasın:</b> şarj ederken oynamak ısıyı belirgin artırır ve FPS düşmesine yol açar. Mümkünse şarjdan çıkar.');
  else if (!battery) tips.push('Şarj kablosu takılıyken oynamak ısıyı artırır; iPhone pil durumunu tarayıcıya vermediği için bunu sen kontrol et.');
  if (S.heat === 'vhot') tips.push('<b>Çok sıcak:</b> 10 dakika soğuma molası ver, kılıfı çıkar, LOW HEAT profiline geç.');
  else if (S.heat === 'hot') tips.push('<b>Sıcak:</b> FPS bir kademe düşürüldü. Kılıfı çıkarmak ve parlaklığı %40-50 tutmak yardımcı olur.');
  else if (S.heat === 'warm') tips.push('Ilık seviye normaldir; 90+ FPS profillerinde uzun seansta takip et.');
  if (min >= 45) tips.push(`<b>${min} dakikadır oynuyorsun:</b> 5-10 dakikalık mola hem cihazı hem gözlerini dinlendirir.`);
  tips.push('Ekran parlaklığı ısının önemli kaynağıdır; otomatik parlaklığı kapatıp %50 civarında sabitle.');
  tips.push('Oyundan önce arka plandaki kamera, harita ve video uygulamalarını kapat. (Bu tavsiyedir; DROP BOOST RAM temizlemez.)');
  tips.push('Telefonu doğrudan güneş altında veya yumuşak yüzeyde (yatak, yastık) oynama.');
  $('thermalTips').innerHTML = tips.map(t => `<li>${t}</li>`).join('');
}
function toggleSession() {
  if (sesStart) { clearInterval(sesTimer); sesStart = null; $('sesBtn').textContent = 'Seansı Başlat'; $('sesTime').textContent = '00:00'; renderThermal(); return; }
  sesStart = Date.now(); $('sesBtn').textContent = 'Bitir';
  sesTimer = setInterval(() => {
    const s = Math.floor((Date.now() - sesStart) / 1000); $('sesTime').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    if (s && s % 2700 === 0) { toast('45 dakika oldu — kısa bir soğuma molası ver'); renderThermal(); }
  }, 1000);
}

/* test merkezi */
let testPhase = 'before';
function renderTests() {
  const tp = $('testPhase'); tp.innerHTML = '';
  [['before', 'Oyun öncesi'], ['after', 'Oyun sonrası']].forEach(([k, t]) => { const b = el('button', testPhase === k ? 'on' : '', t); b.onclick = () => { testPhase = k; renderTests(); }; tp.appendChild(b); });
  const h = $('testHist'); h.innerHTML = '';
  S.tests.slice(0, 8).forEach((t, i) => {
    const prev = S.tests[i + 1];
    const dp = prev && t.ping != null && prev.ping != null ? t.ping - prev.ping : null;
    const df = prev && t.fps && prev.fps ? t.fps - prev.fps : null;
    const it = el('div', 'item');
    it.innerHTML = `<div class="it"><b>${t.phase === 'before' ? 'Öncesi' : 'Sonrası'} · ${t.ping ?? '—'} ms${t.fps ? ' · ' + t.fps + ' FPS' : ''}</b><span>${fmtDate(t.at)} · ${esc(t.device)} · ${HEAT.find(x => x[0] === t.heat)[1]}${t.bat != null ? ' · pil %' + t.bat : ''}${t.note ? ' · ' + esc(t.note) : ''}</span></div><span class="tag ${dp == null && df == null ? 'mid' : (dp || 0) <= 0 && (df || 0) >= 0 ? 'ok' : 'w'}">${dp != null ? (dp > 0 ? '+' : '') + dp + 'ms' : df != null ? (df > 0 ? '+' : '') + df + 'fps' : 'ilk'}</span>`;
    h.appendChild(it);
  });
}
async function runTest() {
  const btn = $('btnTest'); btn.disabled = true; const st = $('testStatus');
  st.textContent = 'Bağlantı ölçülüyor…';
  const p = await runPing(8, false, (i, n) => { if (i > 0) st.textContent = `Bağlantı ölçülüyor… ${i}/${n}`; });
  await readBattery();
  const fps = parseInt($('testFps').value, 10);
  const t = { at: Date.now(), phase: testPhase, ping: p.ping, jitter: p.jitter, loss: p.loss, fps: fps > 0 && fps <= 240 ? fps : null, heat: S.heat, bat: battery ? battery.level : null, charging: battery ? battery.charging : null, device: (device() || {}).model || 'Seçilmedi', profile: (activeProfile() || {}).name || '', note: $('testNote').value.trim() };
  S.tests.unshift(t); S.tests = S.tests.slice(0, 50); S.ping.push(p); S.ping = S.ping.slice(-30); save();
  st.textContent = `Kaydedildi: ${p.ping ?? '—'} ms, jitter ${p.jitter} ms, kayıp %${p.loss}.`;
  $('testFps').value = ''; $('testNote').value = ''; btn.disabled = false; renderTests(); renderDash(); renderPing();
}

/* ---------------- MODAL ---------------- */
function openModal(html) { $('modalBody').innerHTML = html; $('modal').hidden = false; document.body.style.overflow = 'hidden'; }
function closeModal() { $('modal').hidden = true; document.body.style.overflow = ''; }

/* ---------------- AKILLI OPTİMİZASYON ---------------- */
const SMART_STEPS = ['Cihaz bilgileri analiz ediliyor', 'Cihaz modeli belirleniyor', 'PUBG sürümü ve bölgesi doğrulanıyor', 'Ekran özellikleri ölçülüyor', 'Uygun FPS profili belirleniyor', 'Grafik ayarları hazırlanıyor', 'Termal ve bağlantı önerileri oluşturuluyor', 'Performans profili kaydediliyor', 'Sonuç ekranı hazırlanıyor'];
function waitChoice(html, bind) { return new Promise(res => { const box = $('smartAsk'); box.innerHTML = html; bind(box, v => { box.innerHTML = ''; res(v); }); }); }
async function smartOptimize() {
  openModal(`<h3>Akıllı Optimizasyon</h3><ul class="steps" id="smartSteps">${SMART_STEPS.map(s => `<li><i></i>${s}</li>`).join('')}</ul><div id="smartAsk"></div>`);
  const li = [...document.querySelectorAll('#smartSteps li')];
  const step = async (i, fn) => { li[i].className = 'run'; const r = await fn(); li[i].className = 'done'; li[i].querySelector('i').textContent = '✓'; return r; };
  await step(0, async () => { collectAuto(); await readBattery(); await sleep(350); });
  await step(1, async () => {
    if (device()) return;
    const sug = suggestFromScreen();
    const cands = sug.length ? sug : DB.devices.filter(d => d.brand === (isIOS ? 'Apple' : 'Diğer') && (isIOS || d.model.startsWith('Genel')));
    await waitChoice(`<p class="small">${sug.length ? 'Ekran ölçüne göre modelin bunlardan biri. Hangisi?' : 'Modelini otomatik bulamadım. En yakın seçeneği seç ya da Device Center\'dan tam modeli işaretle.'}</p><div class="list">${cands.map(d => `<button class="item" data-id="${d.id}"><div class="it"><b>${esc(d.model)}</b><span>${esc(d.soc)} · ${d.hz} Hz</span></div></button>`).join('')}</div>`,
      (box, done) => box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { S.deviceId = b.dataset.id; S.active = null; save(); done(); }));
  });
  await step(2, () => waitChoice(`<p class="small">Hangi PUBG Mobile sürümünü oynuyorsun?</p><div class="seg wrap">${VER.versions.map(v => `<button data-v="${v.id}" class="${S.version === v.id ? 'on' : ''}">${esc(v.name)}</button>`).join('')}</div>`,
    (box, done) => box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { S.version = b.dataset.v; save(); done(); })));
  await step(3, async () => { const m = await measureHz(1500); S.hz = { ...m, at: Date.now() }; });
  await step(4, async () => { S.active = null; activeProfile(); await sleep(300); });
  await step(5, async () => { await sleep(300); });
  const net = await step(6, () => runPing(6, false));
  S.ping.push(net); S.ping = S.ping.slice(-30);
  await step(7, async () => { S.last = { at: Date.now(), profile: activeProfile(), score: perfScore(), ping: net.ping }; save(); await sleep(250); });
  await step(8, async () => sleep(250));
  renderAll(); showResult(net);
}
function showResult(net) {
  const d = device(), a = activeProfile(), v = version(), sc = perfScore();
  const thermal = battery && battery.charging ? 'Şarjdayken oynama; FPS bir kademe düşük önerildi.' : S.heat === 'hot' || S.heat === 'vhot' ? 'Cihaz sıcak bildirildi; LOW HEAT önerilir.' : 'Termal durum uygun; 45 dakikada bir mola ver.';
  openModal(`<p class="eyebrow">SONUÇ</p><h3 style="font-size:22px;margin:4px 0">${esc(d.model)}</h3>
  <div style="display:flex;align-items:center;gap:16px;margin:10px 0"><div class="score">${sc}</div><div class="small muted">Cihaz performans puanı (100 üzerinden)<br>${TIER_NAMES[d.tier]} sınıf · ${esc(d.soc)}</div></div>
  <div class="res-grid">
   <div><span>Önerilen FPS</span><b class="accent">${a.fps} · ${FPS_NAMES[a.fps] || ''}</b></div>
   <div><span>Grafik kalitesi</span><b>${a.quality}</b></div>
   <div><span>Çözünürlük profili</span><b>Oyun varsayılanı</b></div>
   <div><span>Stil</span><b>${a.style}</b></div>
   <div><span>Gölge / AA</span><b>${a.shadow ? 'Açık' : 'Kapalı'} / ${a.aa ? 'Açık' : 'Kapalı'}</b></div>
   <div><span>PUBG sürümü</span><b>${esc(v.name)}</b></div>
   <div><span>Bağlantı (HTTP)</span><b>${net.ping ?? '—'} ms · %${net.loss} kayıp</b></div>
   <div><span>Profil</span><b>${esc(a.name)}</b></div>
  </div>
  <div class="okbox">${thermal}</div>
  <p class="tiny muted">Bağlantı değeri oyun sunucusu pingi değildir. Ayarlar oyuna otomatik yazılmaz; bir sonraki adımda nasıl uygulayacağını göstereceğim.</p>
  <button class="btn-primary" id="resApply">AYARLARI UYGULA</button>`);
  $('resApply').onclick = applyFlow;
}

/* ---------------- AYARLARI UYGULA AKIŞI ---------------- */
function guideItems(a) {
  const items = [
    ['q', `Grafik kalitesi: <b>${a.quality}</b>`],
    ['f', `Kare hızı: <b>${FPS_NAMES[a.fps] || a.fps}</b> (${FPS_NAMES_EN[a.fps] || ''} · ${a.fps} FPS)`],
    ['s', `Stil: <b>${a.style}</b>`],
    ['aa', `Anti-aliasing: <b>${a.aa ? 'Açık' : 'Kapalı'}</b>`]
  ];
  if (a.quality !== 'Smooth') items.push(['sh', `Gölgeler: <b>${a.shadow ? 'Açık' : 'Kapalı'}</b>`]);
  items.push(['au', `Otomatik grafik ayarı: <b>${a.autoAdjust ? 'Açık' : 'Kapalı'}</b>`]);
  items.push(['br', `Parlaklık: <b>${a.brightness || '%50'}</b>`]);
  if (isIOS) items.push(['lp', 'iPhone: Ayarlar › Pil › <b>Düşük Güç Modu kapalı</b> (açıkken FPS 30-60\'a kilitlenebilir)']);
  if (isAndroid) items.push(['gm', 'Android: üreticinin oyun modunu (Game Booster / Game Turbo) <b>Performans</b> olarak ayarla']);
  return items;
}
function applyFlow() {
  if (!device()) { closeModal(); toast('Önce cihazını seç'); go('device'); return; }
  const a = activeProfile(); a.appliedAt = Date.now(); S.active = a; save();
  const key = a.name + a.quality + a.fps; if (!S.guide[key]) S.guide = { [key]: {} }; const done = S.guide[key];
  const items = guideItems(a);
  openModal(`<p class="eyebrow">ADIM 1 · KAYDEDİLDİ</p><h3>${esc(a.name)}</h3>
   <p class="small muted">Profil bu cihaza kaydedildi. DROP BOOST oyun dosyalarına erişemez; aşağıdaki ayarları PUBG içinde kendin seçeceksin.</p>
   <p class="eyebrow" style="margin-top:14px">ADIM 2 · PUBG İÇİNDE UYGULA</p>
   <p class="small">PUBG › lobide sağ alttaki <b>▲</b> menü › <b>Ayarlar</b> › <b>Grafik ve Ses</b></p>
   <div id="chkList">${items.map(([k, t]) => `<label class="check ${done[k] ? 'done' : ''}"><input type="checkbox" data-k="${k}" ${done[k] ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
   <button class="btn-outline" id="gLaunchMid">Rehberi açık tut, PUBG'ye geç</button>
   <button class="btn-primary" id="gDone">AYARLARIMI TAMAMLADIM</button>
   <div id="gFinal"></div>`);
  document.querySelectorAll('#chkList input').forEach(c => c.onchange = () => { done[c.dataset.k] = c.checked; c.closest('.check').classList.toggle('done', c.checked); save(); });
  $('gLaunchMid').onclick = launchPubg;
  $('gDone').onclick = () => {
    const left = items.filter(([k]) => !done[k]).length;
    S.last = Object.assign(S.last || {}, { appliedAt: Date.now(), profile: a, checklistLeft: left }); save();
    $('gFinal').innerHTML = `<div class="${left ? 'warnbox' : 'okbox'}">${left ? left + ' madde işaretlenmedi; yine de devam edebilirsin.' : 'Tüm ayarlar işaretlendi. İyi oyunlar!'}</div><button class="btn-mega" id="gLaunch" style="margin-top:12px"><span class="pulse"></span>PUBG MOBILE'I BAŞLAT</button>`;
    $('gLaunch').onclick = launchPubg; $('gLaunch').scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
}

/* ---------------- PUBG BAĞLANTISI ---------------- */
const SHORTCUT_NAME = 'PUBG AC';
function runShortcut() {
  // Apple'ın belgelediği Kestirmeler URL şeması: shortcuts://run-shortcut?name=...
  window.location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(S.shortcutName || SHORTCUT_NAME);
}
function launchPubg() {
  const v = version(); const a = activeProfile();
  S.last = Object.assign(S.last || {}, { launchAt: Date.now(), profile: a }); save();
  const play = `https://play.google.com/store/apps/details?id=${v.android.package}`;
  if (isAndroid) {
    const intent = `intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${v.android.package};S.browser_fallback_url=${encodeURIComponent(play)};end`;
    let hidden = false; const onHide = () => { hidden = true; };
    document.addEventListener('visibilitychange', onHide, { once: true });
    window.location.href = intent;
    setTimeout(() => {
      if (hidden || document.hidden) return;
      openModal(`<h3>PUBG açılamadı</h3><p class="small muted">Tarayıcın uygulama geçişine izin vermemiş olabilir ya da ${esc(v.name)} yüklü değil.</p>
        <a class="btn-primary" style="text-align:center;text-decoration:none" href="${play}" target="_blank" rel="noopener">Google Play'de aç</a>`);
    }, 1800);
    return;
  }
  if (isIOS && S.shortcutReady) { runShortcut(); return; }
  if (isIOS) { shortcutSetup(); return; }
  const store = v.ios && v.ios.appStore;
  openModal(`<h3>PUBG MOBILE'a geçiş</h3><p class="small muted">Bu cihaz telefon gibi görünmüyor. Mağaza sayfaları:</p>
    ${store ? `<a class="btn-primary" style="text-align:center;text-decoration:none" href="${store}" target="_blank" rel="noopener">App Store'da ${esc(v.name)}</a>` : ''}
    <a class="btn-outline" style="text-align:center;text-decoration:none" href="${play}" target="_blank" rel="noopener">Google Play'de ${esc(v.name)}</a>`);
}
function shortcutSetup() {
  const v = version(); const store = v.ios && v.ios.appStore;
  openModal(`<p class="eyebrow">TEK SEFERLİK KURULUM · 1 DAKİKA</p><h3>PUBG'yi tek dokunuşla aç</h3>
   <p class="small muted">iPhone'da web uygulamaları başka bir oyunu doğrudan açamaz ve PUBG'nin resmî bir açılış bağlantısı yok. Ama Apple'ın <b>Kestirmeler</b> uygulaması bunu yapabiliyor. Bir kez kestirme oluşturursan bu düğme PUBG'yi her seferinde doğrudan açar.</p>
   <ol class="tips" style="font-size:14px">
    <li><b>Kestirmeler</b> uygulamasını aç (aşağıdaki düğme açar).</li>
    <li>Sağ üstteki <b>+</b> › <b>Eylem Ekle</b> › arama kutusuna <b>Uygulamayı Aç</b> yaz ve seç.</li>
    <li>Mavi <b>Uygulama</b> yazısına dokun › listeden <b>PUBG MOBILE</b>'ı seç.</li>
    <li>Üstteki kestirme adını tam olarak <b style="color:var(--neon)">${SHORTCUT_NAME}</b> yap (büyük harf, boşluklu, Türkçe karakter yok).</li>
    <li><b>Bitti</b>'ye bas, DROP BOOST'a geri dön ve aşağıdan <b>Kurdum, dene</b>'ye dokun.</li>
   </ol>
   <label class="lbl">Kestirmenin adı (farklı ad verdiysen düzelt)</label>
   <input id="scName" class="inp" value="${esc(S.shortcutName || SHORTCUT_NAME)}">
   <a class="btn-outline" style="text-align:center;text-decoration:none" href="shortcuts://create-shortcut">Kestirmeler'i aç</a>
   <button class="btn-primary" id="scTest">KURDUM, DENE</button>
   <p class="tiny muted" style="margin-top:10px">iPhone ilk seferde “Kestirmeler'de açılsın mı?” diye sorabilir; “Aç”a dokun. Kestirme bulunamazsa Kestirmeler uygulaması hata gösterir, adı kontrol et.</p>
   ${store ? `<a class="small" style="display:block;margin-top:10px;color:var(--blue)" href="${store}" target="_blank" rel="noopener">PUBG yüklü değil mi? App Store'da ${esc(v.name)}</a>` : ''}`);
  $('scTest').onclick = () => { S.shortcutName = ($('scName').value || SHORTCUT_NAME).trim(); S.shortcutReady = true; save(); closeModal(); renderProfile(); runShortcut(); };
}

/* ---------------- AI ASİSTAN (kural tabanlı) ---------------- */
function aiAnswer(q) {
  const t = q.toLocaleLowerCase('tr'); const d = device(), a = activeProfile(), g = gameMax(), st = stableFps(), l = S.ping[S.ping.length - 1];
  const need = 'Önce Device Center\'dan cihazını seçersen sana özel cevap verebilirim.';
  if (/240|165|144/.test(t)) return `PUBG Mobile'ın kare hızı menüsü en fazla 120 FPS'e (Ultra Ekstrem) çıkar. ${d ? `${d.model} ekranı ${d.hz} Hz olsa bile oyun 120 üstünü sunmaz.` : ''} 144/165/240 FPS'i “açtığını” söyleyen web araçları gerçek bir değişiklik yapamaz.`;
  if (/takıl|kas|lag|drop|düş|stutter|fps/.test(t)) {
    if (!d) return need;
    return `${d.model} için oyun menüsü sınırı ${g} FPS, uzun maçta stabil hedef ${st} FPS.\n\nTakılma için:\n• Kare hızını ${st} FPS'e (${FPS_NAMES[st]}) al, grafiği Smooth yap.\n• Otomatik grafik ayarını kapat.\n• ${isIOS ? 'Düşük Güç Modu\'nu kapat; açıkken FPS kilitlenir.' : 'Oyun modunu Performans\'a al.'}\n• Şarjda oynamayı bırak, kılıfı çıkar.\n• Isınma bildirdiysen LOW HEAT profiline geç.`;
  }
  if (/ısın|sıcak|termal|yanıyor/.test(t)) return `Sıcaklık sensörünü tarayıcı okuyamaz, bu yüzden derece veremem. Önerilerim:\n• Şarjdan çıkar, kılıfı çıkar.\n• Parlaklığı %40-50'ye sabitle.\n• ${d ? `FPS'i ${Math.min(st || 60, 60)} civarında tut (LOW HEAT).` : 'LOW HEAT profilini kullan.'}\n• 45 dakikada bir 5-10 dakika mola ver. Device Center'daki seans sayacı hatırlatır.`;
  if (/ping|gecikme|internet|bağlantı|wifi|wi-fi|kopma/.test(t)) return l ? `Son ölçüm: ${l.ping} ms HTTP gecikmesi, jitter ${l.jitter} ms, kayıp %${l.loss}, kararlılık ${l.stab}/100. (Oyun sunucusu pingi değildir.)\n\n• ${pingTips(l).slice(0, 3).join('\n• ')}` : 'Henüz bağlantı testi yapmadın. Ping Optimizer sekmesinden testi başlat; sonuca göre öneri vereyim.';
  if (/grafik|hdr|smooth|ayar|kalite|gölge|anti/.test(t)) return a ? `Aktif profilin ${a.name}:\n• Grafik: ${a.quality}\n• Kare hızı: ${FPS_NAMES[a.fps]} (${a.fps} FPS)\n• Stil: ${a.style}\n• Anti-aliasing: ${a.aa ? 'Açık' : 'Kapalı'} · Gölge: ${a.shadow ? 'Açık' : 'Kapalı'}\n\nBu cihazda en yüksek grafik kalitesi genelde ${maxQuality()}. Yüksek FPS istiyorsan Smooth şart.` : need;
  if (/pil|şarj|batarya/.test(t)) return `${battery ? `Pil %${battery.level}, ${battery.charging ? 'şarj oluyor' : 'şarjda değil'}.` : 'iPhone pil bilgisini tarayıcıya vermez.'}\nŞarjda oynamak ısıyı artırır ve FPS düşmesine yol açar. %20 altında iPhone'da Düşük Güç Modu otomatik önerilir; açarsan FPS sınırlanır.`;
  if (/profil|hangi|öner|competitive|rekabet|yayın|stream/.test(t)) return d ? `Cihazına göre profiller:\n${PRESETS.map(p => { const b = buildFromPreset(p); return `• ${p.name}: ${b.fps} FPS · ${b.quality}`; }).join('\n')}\n\nRekabetçi oynuyorsan ULTRA COMPETITIVE, uzun seanslar için LOW HEAT.` : need;
  if (/hassas|sensitivity|jiroskop|gyro/.test(t)) return 'Hassasiyet cihazdan çok el alışkanlığına bağlı. Eğitim alanında 4x ve 6x dürbünlerle sekmeyi test et, değerleri %5 adımlarla değiştir. Yüksek FPS\'te (90+) aynı hassasiyet daha hızlı hissettirebilir.';
  if (/ram|temizle|boost|hızlandır/.test(t)) return 'Web uygulamaları RAM temizleyemez ve bunu yaptığını iddia eden araçlar gerçek bir şey yapmaz. Yapabileceğin: arka plandaki ağır uygulamaları kapatmak ve telefonu günde bir yeniden başlatmak.';
  if (/merhaba|selam|hey/.test(t)) return `Selam${S.name ? ' ' + S.name : ''}! FPS, ısınma, ping, grafik ayarı ya da profil seçimi hakkında sorabilirsin.`;
  return 'Şu konularda yardımcı olabilirim: FPS takılması, 120+ FPS, ısınma, ping/bağlantı, grafik ayarları, pil, profil seçimi, hassasiyet. Sorunu biraz daha açık yazar mısın?';
}
function addMsg(txt, who) { const m = el('div', 'msg ' + who); m.textContent = txt; $('chatLog').appendChild(m); $('chatLog').scrollTop = 1e6; }
function initChat() {
  addMsg('Merhaba! Ben DROP BOOST yardımcısıyım. Cihazına ve kayıtlı profiline göre öneri veririm.', 'bot');
  const q = $('chatQuick');
  ['FPS neden düşüyor?', 'Telefon ısınıyor', '144 FPS açılır mı?', 'Hangi profil?', 'Ping nasıl?', 'Grafik ayarım'].forEach(s => { const b = el('button', null, s); b.onclick = () => ask(s); q.appendChild(b); });
  $('chatForm').onsubmit = e => { e.preventDefault(); const v = $('chatInput').value.trim(); if (v) ask(v); $('chatInput').value = ''; };
}
function ask(q) { addMsg(q, 'me'); setTimeout(() => addMsg(aiAnswer(q), 'bot'), 280); }

/* ---------------- PROFİL ---------------- */
function renderProfile() {
  $('pName').value = S.name || '';
  const d = device(), a = activeProfile();
  const rows = [['Cihaz', d ? d.model : '—'], ['PUBG sürümü', version().name], ['Aktif profil', a ? `${a.name} (${a.quality} · ${a.fps})` : '—'], ['Kayıtlı profiller', S.saved.length], ['Bağlantı testleri', S.ping.length], ['Performans testleri', S.tests.length], ['Son optimizasyon', S.last && S.last.at ? fmtDate(S.last.at) : '—'], ['PUBG kestirmesi', isIOS ? (S.shortcutReady ? 'Kurulu: ' + (S.shortcutName || SHORTCUT_NAME) : 'Kurulmadı') : 'Gerekmez']];
  $('profileKv').innerHTML = rows.map(([k, v]) => `<span>${k}</span><b>${esc(v)}</b>`).join('');
  const sd = staleDays();
  $('dbInfo').innerHTML = `${DB.devices.length} cihaz · ${VER.versions.length} PUBG sürümü · son güncelleme ${esc(DB.updated || '?')}${sd != null && sd > (VER.staleAfterDays || 120) ? ' · <span style="color:var(--warn)">güncel olmayabilir</span>' : ''}.<br>FPS değerleri topluluk verisidir; oyunda farklı görürsen FPS Engine'den düzelt.`;
}
function exportReport() {
  const data = { app: 'DROP BOOST', exportedAt: new Date().toISOString(), player: S.name, device: device(), auto: AUTO, version: version().name, activeProfile: activeProfile(), fps: { theoretical: theoMax(), game: gameMax(), stable: stableFps() }, savedProfiles: S.saved, connectionTests: S.ping, performanceTests: S.tests };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = el('a'); a.href = url; a.download = `drop-boost-rapor-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ---------------- genel ---------------- */
function renderAll() { renderDash(); renderGfx(); renderFps(); renderPing(); renderAuto(); renderDevice(); renderProfile(); renderSens(); renderBenchHist(); }

function bind() {
  document.querySelectorAll('#tabbar button').forEach(b => b.onclick = () => go(b.dataset.go));
  $('tbVersion').onclick = () => go('device');
  $('btnSmart').onclick = smartOptimize;
  $('btnApply').onclick = applyFlow;
  $('btnLaunch').onclick = launchPubg;
  $('modalX').onclick = closeModal; $('modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
  $('gfxSave').onclick = saveDraft;
  $('gfxApply').onclick = () => { if (saveDraft()) applyFlow(); };
  $('gfxName').oninput = e => { if (draft) draft.name = e.target.value; };
  $('btnMeasureHz').onclick = async () => { const b = $('btnMeasureHz'); b.disabled = true; $('hzResult').textContent = 'Ölçülüyor… ekrana dokunma'; const m = await measureHz(2000); S.hz = { ...m, at: Date.now() }; save(); b.disabled = false; renderFps(); renderDash(); renderAuto(); };
  $('btnPing').onclick = async () => {
    const b = $('btnPing'); b.disabled = true; const st = $('pingStatus');
    const r = await runPing(14, true, (i, n, t) => { if (i > 0) { st.textContent = `Gecikme ölçülüyor… ${i}/${n}`; if (t) { $('pingNow').textContent = Math.round(t); drawGauge(t); } } else st.textContent = t; });
    S.ping.push(r); S.ping = S.ping.slice(-30); save();
    st.textContent = r.ping == null ? 'Ölçüm yapılamadı: ağ bağlantını kontrol et.' : `Tamamlandı${r.fallback ? ' (yedek sunucu ile)' : ''}.`;
    b.disabled = false; renderPing(); renderDash();
  };
  $('devSearch').oninput = renderDevice;
  $('cSave').onclick = () => {
    const name = $('cName').value.trim() || 'Özel cihaz'; const tier = +$('cTier').value;
    S.custom = { id: 'custom', brand: 'Özel', model: name, soc: TIER_NAMES[tier] + ' sınıf işlemci', gpu: '—', ram: +$('cRam').value, hz: +$('cHz').value, tier, pubg: { global: +$('cGame').value, kr: +$('cGame').value, bgmi: +$('cGame').value, vn: +$('cGame').value, tw: +$('cGame').value }, fpsSource: 'kullanıcı', verified: true };
    pickDevice('custom');
  };
  $('sesBtn').onclick = toggleSession;
  $('btnTest').onclick = runTest;
  $('btnBench').onclick = runBench;
  $('pName').oninput = e => { S.name = e.target.value.trim(); save(); };
  $('btnExport').onclick = exportReport;
  $('btnShortcut').onclick = shortcutSetup;
  $('btnReset').onclick = () => { if (confirm('Tüm DROP BOOST verileri silinsin mi?')) { try { localStorage.removeItem(KEY); } catch (e) { } S = load(); draft = null; renderAll(); toast('Veriler sıfırlandı'); } };
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('btnInstall').hidden = false; });
  $('btnInstall').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('btnInstall').hidden = true; };
  window.addEventListener('resize', () => { if (document.querySelector('[data-view="ping"].active')) drawPingChart(); });
}

/* ---------------- HAREKETLİ AÇILIŞ ---------------- */
async function boot() {
  const bar = $('spBar'), status = $('spStatus'), sp = $('splash');
  const t0 = performance.now(); let skipped = false;
  const finish = () => {
    if (sp.classList.contains('out')) return;
    sp.classList.add('out'); $('app').hidden = false; setTimeout(() => sp.remove(), 650);
    if (S.firstRun && !device()) { S.firstRun = false; save(); setTimeout(() => { go('device'); toast('Hoş geldin! Önce cihaz modelini seç.'); }, 500); }
  };
  $('spSkip').onclick = () => { skipped = true; };
  const set = (p, txt) => { bar.style.width = p + '%'; status.textContent = txt; };
  set(12, 'Cihaz taranıyor…'); collectAuto(); await readBattery();
  set(35, 'Cihaz veritabanı yükleniyor…'); await loadData();
  set(58, 'Ekran yenileme hızı ölçülüyor…');
  if (!S.hz) { const m = await measureHz(700); S.hz = { ...m, at: Date.now() }; }
  set(80, 'Profil hazırlanıyor…'); bind(); initChat(); renderAll(); save();
  set(100, device() ? `${device().model} · ${(activeProfile() || {}).fps || '--'} FPS profili hazır` : 'Hazır');
  const wait = Math.max(0, (S.seenSplash ? 1500 : 2700) - (performance.now() - t0)); S.seenSplash = true; save();
  for (let i = 0; i < wait && !skipped; i += 100) await sleep(100);
  finish();
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').then(r => r.update()).catch(() => { }));
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && !$('app').hidden) { reloaded = true; toast('Yeni sürüm yüklendi'); setTimeout(() => location.reload(), 900); } });
}
boot();
