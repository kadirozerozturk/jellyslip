import './ui/styles.css';
import Phaser from 'phaser';
import { POWERUP_COSTS } from './config';
import { computeAdaptiveMultiplier } from './core/adaptiveDifficulty';
import { I18n } from './i18n/i18n';
import { GameScene } from './render/GameScene';
import { MockAds } from './services/ads/MockAds';
import { ConsoleAnalytics } from './services/analytics/ConsoleAnalytics';
import { AudioManager } from './services/audio';
import { HapticsManager } from './services/haptics';
import { MockIap } from './services/iap/MockIap';
import { PowerupType, SaveService } from './services/save';
import { CapacitorStorageAdapter } from './services/storage/CapacitorStorage';
import { ScreenRouter } from './ui/router';
import { CollectionScreen } from './ui/screens/Collection';
import { DailyRewardScreen } from './ui/screens/DailyReward';
import { GameplayHud } from './ui/screens/GameplayHud';
import { HomeScreen } from './ui/screens/Home';
import { LevelCompleteScreen } from './ui/screens/LevelComplete';
import { renderPauseModal } from './ui/screens/Modals';
import { ShopScreen } from './ui/screens/Shop';
import { SplashScreen } from './ui/screens/Splash';

function getUrlLevelParam(): number | null {
  const params = new URLSearchParams(window.location.search);
  const raw = Number(params.get('level'));
  if (Number.isInteger(raw) && raw >= 1) {
    return raw;
  }
  return null;
}

async function boot(): Promise<void> {
  await document.fonts.ready;

  const storage = new CapacitorStorageAdapter();
  await storage.init(['jelly_slip_save_v1']);

  const save = new SaveService(storage);
  const i18n = new I18n(save.state.settings.language);
  const audio = new AudioManager();
  audio.setEnabled(save.state.settings.sound);
  const unlockAudio = () => {
    audio.unlockAndStartMusic();
    window.removeEventListener('pointerdown', unlockAudio, true);
    window.removeEventListener('keydown', unlockAudio, true);
  };
  window.addEventListener('pointerdown', unlockAudio, true);
  window.addEventListener('keydown', unlockAudio, true);
  const haptics = new HapticsManager();
  haptics.setEnabled(save.state.settings.haptics);

  const ads = new MockAds();
  ads.setAdsRemoved(save.state.adsRemoved);
  const iap = new MockIap();
  const analytics = new ConsoleAnalytics();

  const app = document.getElementById('app');
  if (!app) throw new Error('Missing #app root');

  app.className =
    'relative w-full h-full overflow-hidden bg-gradient-to-b from-surface via-sky-blue-tint/25 to-mint-tint/30';

  const canvasHost = document.createElement('div');
  canvasHost.className = 'fixed inset-0 z-0';
  app.appendChild(canvasHost);

  const router = new ScreenRouter();
  let gameScene: GameScene | null = null;
  let activeLevel = getUrlLevelParam() ?? save.state.currentLevel;

  const startGameplay = (levelNum: number) => {
    activeLevel = Math.max(1, levelNum);
    save.setCurrentLevel(activeLevel);
    router.go('gameplay');
    window.requestAnimationFrame(() => {
      gameScene?.startLevel(activeLevel);
    });
  };

  const tryPowerup = (type: PowerupType, action: () => boolean) => {
    if (!gameScene) return;
    const cost = POWERUP_COSTS[type];
    const hasFree = save.state.powerups[type] > 0;
    if (!hasFree && save.state.coins < cost) {
      router.go('shop');
      return;
    }
    if (action()) {
      save.usePowerup(type, cost);
      hud.refreshCounts();
    }
  };

  const hud = new GameplayHud(app, save, i18n, audio, haptics, {
    onRestart: () => gameScene?.restartLevel(),
    onHome: () => router.go('home'),
    onHint: () => tryPowerup('hint', () => gameScene?.useHint() ?? false),
    onUndo: () => tryPowerup('undo', () => gameScene?.useUndo() ?? false),
    onShuffle: () => tryPowerup('shuffle', () => gameScene?.useShuffleEyes() ?? false),
    onRewardedPowerup: async () => {
      const ok = await ads.showRewarded('gameplay_plus_one');
      if (ok) {
        save.addPowerup('hint', 1);
        hud.refreshCounts();
        audio.playClaim();
      }
    },
    onFitView: () => gameScene?.resetView(),
  });

  // Home settings modal host
  const homeModalHost = document.createElement('div');
  homeModalHost.className =
    'fixed inset-0 z-40 bg-plum/35 backdrop-blur-sm flex items-center justify-center p-page-margin';
  homeModalHost.hidden = true;
  app.appendChild(homeModalHost);

  const openHomeSettings = () => {
    homeModalHost.hidden = false;
    renderPauseModal(
      homeModalHost,
      save,
      i18n,
      audio,
      haptics,
      {
        onResume: () => {
          homeModalHost.hidden = true;
        },
        onLanguageChanged: () => {
          if (router.current() === 'home') home.show();
        },
      },
      false,
    );
  };

  const splash = new SplashScreen(app, i18n, () => {
    router.go('home');
  });

  const home = new HomeScreen(app, save, i18n, audio, {
    onPlay: () => startGameplay(save.state.currentLevel),
    onOpenSettings: openHomeSettings,
    onOpenCollection: () => router.go('collection'),
    onOpenDaily: () => router.go('daily-reward'),
    onOpenShop: () => router.go('shop'),
  });

  const levelComplete = new LevelCompleteScreen(app, i18n, audio, {
    onNext: async () => {
      if (activeLevel % 3 === 0) {
        await ads.showInterstitial();
      }
      startGameplay(activeLevel + 1);
    },
    onReplay: () => startGameplay(activeLevel),
    onHome: () => router.go('home'),
  });

  const collection = new CollectionScreen(app, save, i18n, audio, () => router.go('home'));
  const daily = new DailyRewardScreen(app, save, i18n, audio, () => router.go('home'));
  const shop = new ShopScreen(app, save, iap, ads, i18n, audio, () => router.go('home'));

  router.register('splash', splash);
  router.register('home', home);
  router.register('gameplay', hud);
  router.register('level-complete', levelComplete);
  router.register('collection', collection);
  router.register('daily-reward', daily);
  router.register('shop', shop);

  // DPR capped at 2 for crisp mobile performance
  const getDpr = () => Math.min(window.devicePixelRatio || 1, 2);
  const dpr = getDpr();

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    transparent: true,
    parent: canvasHost,
    width: Math.round(window.innerWidth * dpr),
    height: Math.round(window.innerHeight * dpr),
    scale: {
      mode: Phaser.Scale.NONE,
    },
    scene: [],
  });

  const styleCanvas = () => {
    const canvas = game.canvas;
    if (!canvas) return;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    game.scale.updateBounds();
  };

  router.setOnRouteChange((next) => {
    const isGameplay = next === 'gameplay';
    canvasHost.style.visibility = isGameplay ? 'visible' : 'hidden';
    if (game.isRunning) {
      if (isGameplay) {
        game.loop.wake();
        window.requestAnimationFrame(() => game.scale.updateBounds());
      } else {
        game.loop.sleep();
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    audio.setPaused(document.hidden);
    if (!game.isRunning) return;
    if (document.hidden || router.current() !== 'gameplay') {
      game.loop.sleep();
    } else {
      game.loop.wake();
    }
  });

  const urlLevel = getUrlLevelParam();

  game.events.once(Phaser.Core.Events.READY, () => {
    styleCanvas();
    gameScene = game.scene.add(
      'GameScene',
      GameScene,
      true,
      {
        hud,
        dpr: getDpr(),
        initialLevelNumber: activeLevel,
        audio,
        haptics,
        analytics,
        getAdaptiveMultiplier: () => computeAdaptiveMultiplier(save.state.recentRuns),
        onWin: (
          wonLevel: number,
          stars: 1 | 2 | 3,
          perf: { blockedTaps: number; creatureCount: number; durationSec: number },
        ) => {
          const { coinsEarned, newlyUnlockedJelly } = save.recordLevelWin(wonLevel, stars, perf);
          router.go('level-complete', {
            levelNumber: wonLevel,
            stars,
            coinsEarned,
            unlockedJelly: newlyUnlockedJelly,
          });
        },
      },
    ) as GameScene;

    if (urlLevel !== null) {
      router.go('gameplay');
      window.requestAnimationFrame(() => gameScene?.relayout());
    } else {
      router.go('splash');
    }
  });

  let resizeTimer: number | undefined;
  const handleResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const nextDpr = getDpr();
      game.scale.resize(
        Math.round(window.innerWidth * nextDpr),
        Math.round(window.innerHeight * nextDpr),
      );
      styleCanvas();
      gameScene?.setDpr(nextDpr);
    }, 60);
  };

  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', handleResize);
}

void boot();
