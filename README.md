# DROP BOOST — PUBG Mobile GFX & Game Optimizer

DROP BOOST is a mobile-first PWA that profiles your phone and builds a matching PUBG Mobile graphics and FPS profile. It then walks you through applying that profile inside the game.

**Live:** https://duygusalbilal-cyber.github.io/drop-boost/

## Modules
| Module | What it does |
|---|---|
| Animated launch screen | Plane, parachute and FPS ring animation. The status lines show the real detection steps as they run |
| Dashboard | Shows the device model, active profile and FPS badge, with buttons for smart optimization, applying settings and opening PUBG |
| Smart optimization | 9 steps: analyze, pick the model, confirm version and region, measure the screen, set FPS, build graphics settings, give thermal and connection advice, save, show results |
| Apply settings | Saves the profile, then shows an in-game checklist, "Ayarlarımı tamamladım" (I'm done with my settings) and "PUBG MOBILE'I BAŞLAT" (Launch PUBG Mobile) |
| GFX Tool | Custom profiles. Settings the device or game doesn't support stay locked, with the reason shown |
| FPS Engine | Theoretical max, game-supported max and recommended stable FPS, plus a refresh-rate measurement and a way to enter the FPS you actually saw in the game |
| Real Performance Test | ~15 s, 3-step WebGL load + CPU test: average FPS, worst 1% FPS and a 0–100 score with history. It measures the browser, not PUBG's in-game FPS |
| Sensitivity Center | Camera, ADS and gyroscope values for no-scope, red dot, 2x–8x, calculated from screen size, FPS profile, finger layout, gyro use and aim feel; ±5 fine-tuning, saved profiles, in-game entry guide, DROP BOOST share code (not a PUBG in-game code) |
| Ping Optimizer | HTTP latency, jitter, packet loss, download and upload speed, stability score, history chart |
| Device Center | Auto-detected info, an 86-model database (incl. Galaxy S26 series, OnePlus 15, Pixel 10), custom devices, version and region, thermal advice, session timer, test center |
| AI Assistant | Rule-based helper that runs on your device and sends no data |
| Profile | Player name, JSON report export, data reset, PWA install |
| Language | Türkçe / English switch in the top bar (auto-picked from the browser language) |

## What it does not do
- It is a web app, so it **cannot** reach PUBG Mobile's files, change the game's graphics settings directly or unlock FPS limits.
- It does not fake RAM cleaning or FPS boosts.
- It shows no temperature in degrees, because browsers don't expose temperature sensors.
- The connection test is **not** the in-game ping to PUBG's servers.
- **iOS:** I found no officially documented URL scheme for PUBG Mobile, so the button opens the App Store page. If the game is installed, tap **AÇ** (Open) there.
- **Android:** It tries a Chrome `intent://` link with the package name (`com.tencent.ig` and others). If that fails, it opens Google Play.

## File structure
```
index.html          main page + animated launch screen
style.css           black / neon green / electric blue theme
script.js           all modules
pro.js              Sensitivity Center + Real Performance Test
i18n.js             language layer (Türkçe ↔ English)
lang/en.js          English dictionary
lang/ai-en.js       English answers for the AI assistant
manifest.json       PWA
service-worker.js   offline app shell
icon.png            192×192 icon
icons/              icon.png (192), icon-512.png, apple-touch-icon.png
assets/logo.jpg     launch screen logo
data/devices.json   device database
data/versions.json  PUBG versions, store links, staleness limit
profiles/presets.json  5 ready-made profiles
```

## Adding a device
Add a new object to the `devices` array in `data/devices.json`:
```json
{"id":"brand-model","brand":"Samsung","model":"Galaxy S26","soc":"...","gpu":"...","ram":12,"hz":120,"tier":5,
 "pubg":{"global":120,"kr":120,"bgmi":120,"vn":120,"tw":120},"fpsSource":"topluluk","verified":false}
```
`tier` runs from 1 (entry level) to 5 (flagship). Update the `updated` date when you add devices, because the staleness warning is based on it.

## Native Android (future)
The profile calculations (`device`, `gameMax`, `stableFps`, `buildFromPreset`) don't depend on the interface. A native Android app could reuse the same JSON data and logic.
