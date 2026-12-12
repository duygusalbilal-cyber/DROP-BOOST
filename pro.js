/* DROP BOOST — Hassasiyet Merkezi ve Gerçek Performans Testi
 * script.js'ten sonra yüklenir; onun yardımcılarını (S, save, device, toast…) kullanır.
 * İlke aynı: yapamadığı hiçbir şeyi yapıyormuş gibi göstermez.
 */
'use strict';

/* =====================================================================
   HASSASİYET MERKEZİ
   ===================================================================== */
const SCOPES = [['tpp', 'Dürbünsüz (TPP)'], ['fpp', 'Dürbünsüz (FPP)'], ['red', 'Kırmızı nokta / Holo'], ['x2', '2x'], ['x3', '3x'], ['x4', '4x / VSS'], ['x6', '6x'], ['x8', '8x']];
const SENS_GROUPS = [['cam', 'Kamera hassasiyeti', 'Ateş etmeden ekranı kaydırırken', 300], ['ads', 'ADS hassasiyeti', 'Ateş ederken (sekme kontrolü)', 300], ['gyro', 'Jiroskop', 'Telefonu eğerek nişan', 400]];
// Pek çok rekabetçi oyuncunun başladığı yerden türetilmiş başlangıç noktası (yüzde)
const SENS_BASE = {
  cam: { tpp: 120, fpp: 110, red: 55, x2: 35, x3: 25, x4: 20, x6: 15, x8: 11 },
  ads: { tpp: 105, fpp: 100, red: 52, x2: 36, x3: 26, x4: 21, x6: 14, x8: 10 },
  gyro: { tpp: 300, fpp: 300, red: 300, x2: 290, x3: 200, x4: 175, x6: 80, x8: 65 }
};
const SENS_STYLES = {
  gyro: [['off', 'Kapalı'], ['scope', 'Sadece dürbünde'], ['always', 'Her zaman']],
  fingers: [['2', '2 parmak'], ['3', '3 parmak'], ['4', '4+ parmak (claw)']],
  feel: [['slow', 'Yavaş ve kontrollü'], ['mid', 'Dengeli'], ['fast', 'Hızlı dönüş']]
};
const sensCfg = () => (S.sensCfg = Object.assign({ gyro: 'scope', fingers: '3', feel: 'mid' }, S.sensCfg || {}));

/** Cihaz, FPS ve oyun tarzına göre önerilen değerler */
function sensRecommend() {
  const c = sensCfg(), d = device(), ap = activeProfile();
  const why = [];
  // Ekran: büyük ekranda parmak daha uzun yol gider → biraz daha yüksek kamera
  const h = d && d.screen ? Math.max(d.screen.w, d.screen.h) : AUTO.h || 844;
  const screenF = clamp(h / 860, 0.92, 1.1);
  if (Math.abs(screenF - 1) > 0.02) why.push(screenF > 1 ? 'büyük ekran: kamera biraz yüksek' : 'küçük ekran: kamera biraz düşük');
  // Yüksek FPS: aynı hassasiyet daha hızlı hissettirir
  const fps = ap ? ap.fps : 60, fpsF = fps >= 120 ? 0.92 : fps >= 90 ? 0.95 : fps <= 40 ? 1.04 : 1;
  if (fpsF !== 1) why.push(`${fps} FPS: ${fpsF < 1 ? 'değerler hafif düşürüldü' : 'değerler hafif artırıldı'}`);
  const fingerF = c.fingers === '4' ? 1.08 : c.fingers === '2' ? 0.94 : 1;
  if (fingerF !== 1) why.push(c.fingers === '4' ? 'claw: daha hızlı kamera' : '2 parmak: daha kontrollü kamera');
  const feelF = c.feel === 'fast' ? 1.12 : c.feel === 'slow' ? 0.88 : 1;
  const out = { cam: {}, ads: {}, gyro: {} };
  for (const [k] of SCOPES) {
    out.cam[k] = Math.round(SENS_BASE.cam[k] * screenF * fpsF * fingerF * feelF);
    // Jiroskop açıkken ADS'nin işini jiroskop üstlenir → ADS düşer
    const adsGyro = c.gyro === 'always' ? 0.82 : c.gyro === 'scope' && k !== 'tpp' && k !== 'fpp' ? 0.88 : 1;
    out.ads[k] = Math.round(SENS_BASE.ads[k] * screenF * fpsF * feelF * adsGyro);
    out.gyro[k] = c.gyro === 'off' || (c.gyro === 'scope' && (k === 'tpp' || k === 'fpp')) ? 0 : Math.round(SENS_BASE.gyro[k] * fpsF * feelF);
  }
  if (c.gyro !== 'off') why.push('jiroskop açık: ADS değerleri düşürüldü');
  return { vals: out, why };
}

let sensDraft = null;
function sensCurrent() { if (!sensDraft) sensDraft = S.sensActive ? JSON.parse(JSON.stringify(S.sensActive)) : { name: 'Önerilen', vals: sensRecommend().vals }; return sensDraft; }

function renderSens() {
  const box = $('sensBox'); if (!box) return;
  const c = sensCfg(), cur = sensCurrent(), rec = sensRecommend();
  const seg = (key, opts) => `<div class="seg wrap" data-sk="${key}">${opts.map(([v, t]) => `<button data-sv="${v}" class="${c[key] === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const d = device(), ap = activeProfile();
  let h = `<div class="card glow"><b>Oyun tarzın</b>
    <p class="tiny muted">${d ? esc(d.model) + ' · ' : ''}${ap ? ap.fps + ' FPS profili · ' : ''}öneriler cihazına, FPS'ine ve tarzına göre hesaplanır.</p>
    <label class="lbl">Jiroskop</label>${seg('gyro', SENS_STYLES.gyro)}
    <label class="lbl">Parmak düzeni</label>${seg('fingers', SENS_STYLES.fingers)}
    <label class="lbl">Nişan hissi</label>${seg('feel', SENS_STYLES.feel)}
    ${rec.why.length ? `<p class="small accent">• ${rec.why.join('<br>• ')}</p>` : ''}
    <button class="btn-outline" id="sensUseRec">Önerilen değerleri uygula</button></div>`;
  for (const [g, title, sub, max] of SENS_GROUPS) {
    if (g === 'gyro' && c.gyro === 'off') continue;
    h += `<div class="card"><b>${title}</b><p class="tiny muted">${sub} · PUBG aralığı %0–${max}</p><div class="sens-tbl">`;
    for (const [k, lbl] of SCOPES) {
      const v = cur.vals[g][k], r = rec.vals[g][k];
      h += `<div class="sens-row"><span>${lbl}</span><button class="sb" data-g="${g}" data-k="${k}" data-d="-5" aria-label="azalt">−</button>
        <input class="sens-in" type="number" inputmode="numeric" min="0" max="${max}" data-g="${g}" data-k="${k}" value="${v}">
        <button class="sb" data-g="${g}" data-k="${k}" data-d="5" aria-label="artır">+</button><i class="sens-bar"><b style="width:${(v / max * 100).toFixed(1)}%"></b></i>
        <em class="${v === r ? 'ok' : ''}">${v === r ? '✓' : 'öneri ' + r}</em></div>`;
    }
    h += '</div></div>';
  }
  h += `<div class="card"><label class="lbl">Profil adı</label><input id="sensName" class="inp" maxlength="24" value="${esc(cur.name || '')}">
    <div class="row2"><button class="btn-primary" id="sensSave">Kaydet ve etkinleştir</button><button class="btn-outline" id="sensGuide">Oyunda nasıl girilir?</button></div></div>`;
  h += `<div class="card"><b>Paylaş / içe aktar</b><p class="tiny muted">Bu kod yalnızca DROP BOOST içindir; arkadaşın kendi DROP BOOST'una yapıştırıp aynı değerleri görür. PUBG'nin kendi oyun içi hassasiyet kodları oyun sunucusunca üretilir, DROP BOOST onları oluşturamaz.</p>
    <div class="row2"><button class="btn-outline" id="sensCopy">Kodu kopyala</button><button class="btn-outline" id="sensImport">Kod yapıştır</button></div><p id="sensCode" class="tiny accent mono"></p></div>`;
  const saved = S.sensSaved || [];
  h += `<h3 class="sec-title">Kayıtlı hassasiyetlerim</h3><div class="list">${saved.length ? saved.map((p, i) => `<div class="item ${S.sensActive && S.sensActive.at === p.at ? 'on' : ''}"><div class="it"><b>${esc(p.name)}</b><span>Kamera ${p.vals.cam.tpp} · ADS ${p.vals.ads.tpp} · 4x ${p.vals.ads.x4}${p.vals.gyro.x4 ? ' · Jiro 4x ' + p.vals.gyro.x4 : ''}</span></div><div style="display:flex;gap:6px"><button class="tag ok" data-sl="${i}">Yükle</button><button class="tag no" data-sd="${i}">Sil</button></div></div>`).join('') : '<p class="small muted">Henüz kayıt yok.</p>'}</div>`;
  box.innerHTML = h;

  box.querySelectorAll('[data-sk]').forEach(sg => sg.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { S.sensCfg[sg.dataset.sk] = b.dataset.sv; save(); renderSens(); }));
  box.querySelectorAll('.sb').forEach(b => b.onclick = () => { const g = b.dataset.g, k = b.dataset.k, max = g === 'gyro' ? 400 : 300; cur.vals[g][k] = clamp(cur.vals[g][k] + +b.dataset.d, 0, max); renderSens(); });
  box.querySelectorAll('.sens-in').forEach(i => i.onchange = () => { const g = i.dataset.g, max = g === 'gyro' ? 400 : 300; cur.vals[g][i.dataset.k] = clamp(Math.round(+i.value || 0), 0, max); renderSens(); });
  $('sensUseRec').onclick = () => { sensDraft = { name: cur.name || 'Önerilen', vals: rec.vals }; renderSens(); toast('Önerilen değerler yüklendi'); };
  $('sensName').oninput = e => { cur.name = e.target.value; };
  $('sensSave').onclick = () => {
    const p = { name: ($('sensName').value || 'Hassasiyetim').trim(), vals: JSON.parse(JSON.stringify(cur.vals)), cfg: { ...c }, at: Date.now() };
    S.sensSaved = [p, ...(S.sensSaved || [])].slice(0, 15); S.sensActive = p; sensDraft = null; save(); renderSens(); toast('Hassasiyet kaydedildi');
  };
  $('sensGuide').onclick = sensGuide;
  $('sensCopy').onclick = async () => {
    const code = 'DBS1-' + btoa(unescape(encodeURIComponent(JSON.stringify({ n: cur.name, v: cur.vals }))));
    $('sensCode').textContent = code;
    try { await navigator.clipboard.writeText(code); toast('Kod kopyalandı'); } catch (e) { toast('Kodu aşağıdan elle kopyala'); }
  };
  $('sensImport').onclick = () => {
    const code = (prompt('DROP BOOST hassasiyet kodunu yapıştır (DBS1-…)') || '').trim(); if (!code) return;
    try {
      if (!code.startsWith('DBS1-')) throw 0;
      const o = JSON.parse(decodeURIComponent(escape(atob(code.slice(5)))));
      for (const [g, , , max] of SENS_GROUPS) for (const [k] of SCOPES) o.v[g][k] = clamp(Math.round(+o.v[g][k] || 0), 0, max);
      sensDraft = { name: String(o.n || 'İçe aktarılan').slice(0, 24), vals: o.v }; renderSens(); toast('Kod içe aktarıldı — kaydetmeyi unutma');
    } catch (e) { toast('Geçersiz kod'); }
  };
  box.querySelectorAll('[data-sl]').forEach(b => b.onclick = () => { const p = S.sensSaved[+b.dataset.sl]; S.sensActive = p; sensDraft = null; if (p.cfg) S.sensCfg = { ...p.cfg }; save(); renderSens(); toast(p.name + ' etkin'); });
  box.querySelectorAll('[data-sd]').forEach(b => b.onclick = () => { const p = S.sensSaved.splice(+b.dataset.sd, 1)[0]; if (S.sensActive && p && S.sensActive.at === p.at) S.sensActive = null; save(); renderSens(); });
}
function sensGuide() {
  const v = sensCurrent().vals, gy = sensCfg().gyro !== 'off';
  const row = g => SCOPES.map(([k, l]) => `<li>${l}: <b>%${v[g][k]}</b></li>`).join('');
  openModal(`<p class="eyebrow">PUBG İÇİNDE</p><h3>Hassasiyeti gir</h3>
    <p class="small">PUBG › lobide sağ alttaki <b>▲</b> › <b>Ayarlar</b> › <b>Hassasiyet</b></p>
    <p class="small"><b>Kamera hassasiyeti</b></p><ul class="tips">${row('cam')}</ul>
    <p class="small"><b>ADS hassasiyeti</b></p><ul class="tips">${row('ads')}</ul>
    ${gy ? `<p class="small"><b>Jiroskop</b> (önce “Jiroskop: ${sensCfg().gyro === 'always' ? 'Her zaman açık' : 'Dürbün açıkken'}” seç)</p><ul class="tips">${row('gyro')}</ul>` : ''}
    <p class="tiny muted">Eğitim alanında 4x ve 6x ile sekmeyi dene; çok kayıyorsa ilgili ADS değerini 5'er düşür. DROP BOOST değerleri oyuna kendisi yazamaz.</p>`);
}

/* =====================================================================
   GERÇEK PERFORMANS TESTİ (tarayıcıda WebGL + işlemci yük testi)
   ===================================================================== */
const BENCH_STAGES = [['Hafif', 4000], ['Orta', 16000], ['Ağır', 48000]];
function benchGL(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const vs = `attribute vec2 p;attribute vec2 o;uniform float tv;varying vec3 c;void main(){float a=tv+o.x*6.283;vec2 q=vec2(cos(a)*p.x-sin(a)*p.y,sin(a)*p.x+cos(a)*p.y)*.035+o*2.-1.;gl_Position=vec4(q,0,1);c=vec3(.2+.8*o.x,.9,.4+.6*o.y);}`;
  const fs = `precision mediump float;varying vec3 c;uniform float tf;void main(){float s=0.;for(int i=0;i<24;i++){s+=sin(gl_FragCoord.x*.05+float(i)*.7+tf)*cos(gl_FragCoord.y*.05-float(i)*.3);}gl_FragColor=vec4(c*(.6+.02*s),1);}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const ext = gl.getExtension('ANGLE_instanced_arrays');
  const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
  const b1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b1); gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
  const ap = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  const max = BENCH_STAGES[BENCH_STAGES.length - 1][1], offs = new Float32Array(max * 2);
  for (let i = 0; i < offs.length; i++) offs[i] = Math.random();
  const b2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b2); gl.bufferData(gl.ARRAY_BUFFER, offs, gl.STATIC_DRAW);
  const ao = gl.getAttribLocation(pr, 'o'); gl.enableVertexAttribArray(ao); gl.vertexAttribPointer(ao, 2, gl.FLOAT, false, 0, 0);
  const utv = gl.getUniformLocation(pr, 'tv'), utf = gl.getUniformLocation(pr, 'tf');
  if (ext) ext.vertexAttribDivisorANGLE(ao, 1);
  return n => {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.02, 0.03, 0.03, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const tt = performance.now() / 700; gl.uniform1f(utv, tt); gl.uniform1f(utf, tt);
    if (ext) ext.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, n);
    else for (let i = 0; i < Math.min(n, 3000); i++) { gl.vertexAttrib2f(ao, offs[i * 2], offs[i * 2 + 1]); gl.drawArrays(gl.TRIANGLES, 0, 6); }
  };
}
function cpuBench(ms = 900) {
  // Tek çekirdek tamsayı + kayan nokta + dizi işi; saniyedeki tur sayısı
  const t0 = performance.now(); let n = 0, acc = 0; const arr = new Float64Array(4096);
  while (performance.now() - t0 < ms) {
    for (let i = 0; i < 4096; i++) { arr[i] = Math.sqrt(i * 1.0001 + acc) * Math.sin(i); acc = (acc + arr[i]) % 1000; }
    arr.sort(); n++;
  }
  return Math.round(n / ((performance.now() - t0) / 1000));
}
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };

async function runBench() {
  const btn = $('btnBench'); if (btn.disabled) return;
  btn.disabled = true;
  openModal(`<h3>Performans testi</h3><p class="small muted">Yaklaşık 15 saniye sürer. Ekrana dokunma, uygulamadan çıkma.</p>
    <canvas id="benchCv" class="bench-cv"></canvas><p id="benchSt" class="small accent">Hazırlanıyor…</p>`);
  const cv = $('benchCv'), dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientWidth * 0.6 * dpr);
  const draw = benchGL(cv), st = $('benchSt'), stages = [];
  if (!draw) { st.textContent = 'Bu tarayıcıda WebGL yok; grafik testi yapılamadı.'; btn.disabled = false; return; }
  await sleep(300);
  for (const [name, n] of BENCH_STAGES) {
    const ft = []; let last = performance.now(); const end = last + 3800;
    st.textContent = `Grafik testi: ${name} yük (${n.toLocaleString('tr-TR')} nesne)…`;
    await new Promise(res => { const f = t => { draw(n); ft.push(t - last); last = t; if (t < end && !$('modal').hidden) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    if ($('modal').hidden) { btn.disabled = false; toast('Test iptal edildi'); return; }
    ft.splice(0, 5);
    const avg = 1000 / (ft.reduce((a, b) => a + b, 0) / ft.length), low = 1000 / pct(ft, 0.99);
    stages.push({ name, n, fps: Math.round(avg), low: Math.round(low) });
  }
  st.textContent = 'İşlemci testi…'; await sleep(60);
  const cpu = cpuBench();
  const hz = S.hz ? S.hz.hz : 60;
  // Puan: ağır yükteki FPS'in ekran hızına oranı + kararlılık + işlemci
  const heavy = stages[2], mid = stages[1];
  const gpuScore = clamp((heavy.fps / hz) * 55 + (mid.fps / hz) * 25, 0, 80);
  const stab = clamp(heavy.low / Math.max(1, heavy.fps), 0, 1) * 10;
  const cpuScore = clamp(cpu / 40, 0, 10);
  const score = Math.round(gpuScore + stab + cpuScore);
  const r = { at: Date.now(), score, stages, cpu, hz, device: (device() || {}).model || 'Seçilmedi', bat: battery ? battery.level : null, charging: battery ? battery.charging : null };
  S.bench = [r, ...(S.bench || [])].slice(0, 12); save();
  btn.disabled = false; showBench(r);
}
function benchVerdict(sc) { return sc >= 80 ? ['Çok güçlü', 'ok'] : sc >= 60 ? ['Güçlü', 'ok'] : sc >= 40 ? ['Orta', 'mid'] : ['Zayıf', 'w']; }
function showBench(r) {
  const prev = (S.bench || [])[1], [vt] = benchVerdict(r.score);
  openModal(`<p class="eyebrow">SONUÇ</p><h3>Performans puanı</h3>
    <div style="display:flex;align-items:center;gap:16px;margin:10px 0"><div class="score">${r.score}</div><div class="small muted">${vt}${prev ? `<br>Önceki test: ${prev.score} (${r.score - prev.score >= 0 ? '+' : ''}${r.score - prev.score})` : ''}<br>Ekran ${r.hz} Hz · İşlemci ${r.cpu} tur/sn</div></div>
    <div class="res-grid">${r.stages.map(s => `<div><span>${s.name} yük</span><b>${s.fps} FPS</b><span class="tiny muted">en kötü %1: ${s.low}</span></div>`).join('')}</div>
    ${r.charging ? '<div class="warnbox">Şarjdayken test edildi; ısınma sonucu düşürebilir.</div>' : ''}
    <p class="tiny muted">Bu, tarayıcının çizim ve işlem gücüdür; PUBG'nin oyun içi FPS'i değildir. iPhone Safari genelde 60 Hz'de çizer, bu yüzden 120 Hz cihazlarda puan tavanı düşük görünebilir. Isınmayı görmek için oyundan önce ve sonra tekrar test et.</p>`);
}
function renderBenchHist() {
  const h = $('benchHist'); if (!h) return;
  const list = S.bench || [];
  h.innerHTML = list.length ? list.slice(0, 6).map(r => { const [v, c] = benchVerdict(r.score); return `<div class="item"><div class="it"><b>${r.score} puan · ${v}</b><span>${fmtDate(r.at)} · ağır yük ${r.stages[2].fps} FPS · ${esc(r.device)}</span></div><span class="tag ${c}">${r.score}</span></div>`; }).join('') : '<p class="small muted">Henüz test yok.</p>';
}
