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
| Ping Optimizer | HTTP latency, jitter, packet loss, download and upload speed, stability score, history chart |
| Device Center | Auto-detected info, an 80-model database, custom devices, version and region, thermal advice, session timer, test center |
| AI Assistant | Rule-based helper that runs on your device and sends no data |
| Profile | Player name, JSON report export, data reset, PWA install |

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
