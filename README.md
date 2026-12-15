# Jelly Slip

A calm, tactile casual mobile puzzle game built with **TypeScript**, **Vite**, **Phaser 3**, **Tailwind CSS**, and **Capacitor**.

## Architecture

- `src/core/` — Pure TypeScript game logic (no Phaser or DOM imports): grid occupancy, swept path & blocker detection, greedy peel solver, seeded reverse-construction level generator, difficulty curve, and power-ups (`hint`, `undo`, `shuffleEyes`).
- `src/levels/` — 10 handmade starter levels (`handmade.ts`) plus `getLevel()` seamlessly transitioning to procedural levels from Level 11+.
- `src/render/` — Phaser 3 rendering (`GameScene`, `TrayView`, `CreatureView`, `tweens`, `fx`): procedural glossy jelly bodies, eye-gaze directionality (no arrows), squash/stretch slide-out, blocked wobble, exit-hole gulp, ripples, and confetti.
- `src/ui/` — HTML/CSS overlay matching [DESIGN.md](DESIGN.md) and `/design/*.html`: Splash, Home, Gameplay HUD, Level Complete, Stuck, Pause & Settings, Collection, Daily Reward, and Shop.
- `src/services/` — Swappable interfaces & mock/local implementations:
  - `storage/`: `IStorage` (`LocalStorageAdapter`, `CapacitorStorageAdapter`)
  - `ads/`: `IAdsService` (`MockAds`)
  - `iap/`: `IIapService` (`MockIap`)
  - `analytics/`: `IAnalyticsService` (`ConsoleAnalytics`)
  - `audio.ts`, `haptics.ts`, `save.ts`
- `src/i18n/` — JSON string tables for English (`en.json`) and Turkish (`tr.json`).

## Development

```bash
npm install
npm run dev       # Start Vite dev server at http://localhost:5173
npm test          # Run Vitest unit tests (grid, solver, generator, powerups, save, i18n)
npm run build     # Type-check (tsc --noEmit) and build production bundle to dist/
```

Add `?level=N` to the URL (e.g. `http://localhost:5173/?level=12`) to jump straight into any handmade or procedural level.

## Mobile Builds (Capacitor iOS & Android)

1. Build the web bundle:
   ```bash
   npm run build
   ```
2. Add native platforms (first time only):
   ```bash
   npx cap add ios
   npx cap add android
   ```
3. Sync web assets & plugins to native projects:
   ```bash
   npx cap sync
   ```
4. Open in Xcode / Android Studio:
   ```bash
   npx cap open ios
   npx cap open android
   ```

### Cloud APK Build (GitHub Actions — No Android Studio Required)

Push to `main` or `master` (or trigger **Build Android APK** manually from the GitHub **Actions** tab). The workflow in `.github/workflows/android-apk.yml` builds `app-debug.apk` in the cloud and uploads it as the `jelly-slip-debug-apk` artifact.

## Production Integration Checklist

- **Ads**: Implement `IAdsService` using an AdMob / AppLovin Capacitor plugin and swap `MockAds` in `src/main.ts`.
- **IAP**: Implement `IIapService` using RevenueCat / StoreKit / Play Billing and swap `MockIap` in `src/main.ts`.
- **Analytics**: Implement `IAnalyticsService` with Firebase / Amplitude and swap `ConsoleAnalytics`.
- **Storage**: `CapacitorStorageAdapter` already uses `@capacitor/preferences` on native platforms and falls back to `localStorage` on web.
