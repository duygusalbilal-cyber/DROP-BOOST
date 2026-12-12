/* Yapay zekâ yardımcısının İngilizce cevapları (script.js aiAnswer ile aynı mantık) */
(function () {
  const NAMES = { 20: 'Low', 25: 'Medium', 30: 'High', 40: 'Ultra', 60: 'Extreme', 90: 'Extreme+', 120: 'Ultra Extreme' };
  function aiEn(q) {
    const t = q.toLocaleLowerCase('tr'); const d0 = device(), d = d0 && { ...d0, model: I18N.tr(d0.model) }, a = activeProfile(), g = gameMax(), st = stableFps(), l = S.ping[S.ping.length - 1];
    const need = 'Pick your device in Device Center first and I can give you tailored answers.';
    if (/240|165|144/.test(t)) return `PUBG Mobile's frame rate menu goes up to 120 FPS (Ultra Extreme). ${d ? `Even if the ${d.model} screen is ${d.hz} Hz, the game doesn't offer more than 120.` : ''} Web tools claiming to "unlock" 144/165/240 FPS can't make any real change.`;
    if (/stutter|lag|drop|fps|takıl|kas|düş/.test(t)) {
      if (!d) return need;
      return `On ${d.model} the game menu limit is ${g} FPS; the stable target for long matches is ${st} FPS.\n\nTo stop stutter:\n• Set frame rate to ${st} FPS (${NAMES[st] || st}) and graphics to Smooth.\n• Turn auto-adjust graphics off.\n• ${isIOS ? 'Turn Low Power Mode off; it locks FPS.' : 'Set game mode to Performance.'}\n• Don't play while charging; remove the case.\n• If you reported heat, switch to the LOW HEAT profile.`;
    }
    if (/hot|heat|therm|ısın|sıcak|termal/.test(t)) return `The browser can't read the temperature sensor, so I can't give degrees. My tips:\n• Unplug the charger and remove the case.\n• Keep brightness at 40-50%.\n• ${d ? `Keep FPS around ${Math.min(st || 60, 60)} (LOW HEAT).` : 'Use the LOW HEAT profile.'}\n• Take a 5-10 minute break every 45 minutes. The session timer in Device Center reminds you.`;
    if (/ping|latency|internet|connection|wifi|wi-fi|gecikme|bağlantı|kopma/.test(t)) return l ? `Last measurement: ${l.ping} ms HTTP latency, jitter ${l.jitter} ms, loss ${l.loss}%, stability ${l.stab}/100. (This is not the game server ping.)\n\n• ${pingTips(l).slice(0, 3).map(x => I18N.tr(x)).join('\n• ')}` : "You haven't run a connection test yet. Start one in Ping Optimizer and I'll advise based on the result.";
    if (/graphic|hdr|smooth|setting|quality|shadow|anti|grafik|ayar|kalite|gölge/.test(t)) return a ? `Your active profile is ${a.name === 'Profilim' ? 'My Profile' : a.name}:\n• Graphics: ${a.quality}\n• Frame rate: ${NAMES[a.fps] || a.fps} (${a.fps} FPS)\n• Style: ${a.style}\n• Anti-aliasing: ${a.aa ? 'On' : 'Off'} · Shadows: ${a.shadow ? 'On' : 'Off'}\n\nOn this device the highest graphics quality is usually ${maxQuality()}. For high FPS, Smooth is a must.` : need;
    if (/battery|charg|pil|şarj|batarya/.test(t)) return `${battery ? `Battery ${battery.level}%, ${battery.charging ? 'charging' : 'not charging'}.` : "iPhone doesn't share battery info with the browser."}\nPlaying while charging raises heat and lowers FPS. Below 20%, iPhone suggests Low Power Mode; turning it on limits FPS.`;
    if (/profile|which|recommend|competitive|stream|profil|hangi|öner|rekabet|yayın/.test(t)) return d ? `Profiles for your device:\n${PRESETS.map(p => { const b = buildFromPreset(p); return `• ${p.name}: ${b.fps} FPS · ${b.quality}`; }).join('\n')}\n\nFor competitive play use ULTRA COMPETITIVE; for long sessions LOW HEAT.` : need;
    if (/sensitiv|gyro|hassas|jiroskop/.test(t)) return 'Sensitivity depends more on your hands than the device. Open the Sensitivity tab: it calculates camera, ADS and gyro values for your device and FPS. Then test recoil with 4x and 6x in the Training Ground and change values in 5% steps.';
    if (/ram|clean|boost|speed|temizle|hızlandır/.test(t)) return "Web apps can't clear RAM, and tools claiming to do so don't do anything real. What you can do: close heavy background apps and restart your phone once a day.";
    if (/hello|hi\b|hey|merhaba|selam/.test(t)) return `Hi${S.name ? ' ' + S.name : ''}! Ask me about FPS, heat, ping, graphics settings or which profile to pick.`;
    return 'I can help with: FPS stutter, 120+ FPS, heat, ping/connection, graphics settings, battery, profile choice, sensitivity. Could you describe the problem a bit more?';
  }
  const _ai = aiAnswer;
  aiAnswer = q => (I18N.lang === 'en' ? aiEn(q) : _ai(q));
  // Hazır soru düğmeleri Türkçe metinle gelir; İngilizcede de doğru cevaba gitsin
})();
