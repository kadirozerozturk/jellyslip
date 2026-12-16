import { I18n } from '../../i18n/i18n';
import { AudioManager } from '../../services/audio';
import { HapticsManager } from '../../services/haptics';
import { PowerupType, SaveService } from '../../services/save';
import { createEl, icon } from '../dom';
import { IconName } from '../icons';
import { Screen } from '../router';
import { renderPauseModal, renderStuckModal } from './Modals';

export interface GameplayHudCallbacks {
  onRestart: () => void;
  onHome: () => void;
  onHint: () => void;
  onUndo: () => void;
  onShuffle: () => void;
  onRewardedPowerup: () => void;
  onFitView: () => void;
}

export class GameplayHud implements Screen {
  readonly root: HTMLElement;
  private readonly levelLabelEl: HTMLElement;
  private readonly levelNumEl: HTMLElement;
  private readonly starPillEl: HTMLElement;
  private readonly progressBarEl: HTMLElement;
  private readonly starEls: HTMLElement[];
  private readonly traySlotEl: HTMLElement;
  private readonly modalOverlayEl: HTMLElement;
  private readonly plusOneLabelEl: HTMLElement;
  private readonly fitBtnEl: HTMLButtonElement;
  private readonly countEls: Record<PowerupType, HTMLElement>;
  private pillFlashTimer?: number;

  constructor(
    parent: HTMLElement,
    private readonly save: SaveService,
    private readonly i18n: I18n,
    private readonly audio: AudioManager,
    private readonly haptics: HapticsManager,
    private readonly callbacks: GameplayHudCallbacks,
  ) {
    this.root = createEl(
      'div',
      'fixed inset-0 z-10 pointer-events-none flex justify-center',
    );
    this.root.hidden = true;

    const main = createEl(
      'main',
      'safe-gameplay-shell h-full w-full max-w-[390px] mx-auto relative flex flex-col justify-between px-page-margin pointer-events-none',
    );

    const header = createEl(
      'header',
      'flex items-center justify-between gap-2 w-full pointer-events-auto',
    );

    const levelBadge = createEl(
      'div',
      'inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low border-2 border-outline-strong shadow-[0_4px_10px_rgba(59,42,77,0.08)]',
      `<span data-role="lv-label" class="font-label text-label-sm text-on-surface-variant">${this.i18n.t('hud.lv')}</span>
       <span data-role="level-num" class="font-headline text-title-md text-on-surface tabular-nums">1</span>`,
    );

    const starPill = createEl(
      'div',
      'relative flex-1 max-w-[170px] px-3 py-2 rounded-full bg-surface-container-low border-2 border-outline-strong shadow-[0_4px_10px_rgba(59,42,77,0.08)] flex items-center gap-2 transition-colors duration-200',
      `<div class="flex-1 h-2.5 rounded-full bg-surface-container-high overflow-hidden">
         <div data-role="progress-bar" class="h-full w-0 rounded-full bg-gradient-to-r from-mint to-accent transition-all duration-300"></div>
       </div>
       <div class="flex items-center gap-0.5">
         <span data-star="0" class="inline-flex text-accent-edge">${icon('star', 'w-4 h-4')}</span>
         <span data-star="1" class="inline-flex text-accent-edge">${icon('star', 'w-4 h-4')}</span>
         <span data-star="2" class="inline-flex text-accent-edge">${icon('star', 'w-4 h-4')}</span>
       </div>`,
    );

    const settingsBtn = createEl(
      'button',
      'inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-low text-on-surface border-2 border-outline-strong border-b-4 shadow-[0_4px_10px_rgba(59,42,77,0.1),inset_0_2px_0_rgba(255,255,255,0.85)] active:translate-y-[2px] transition-transform duration-button-press ease-button-press',
      icon('settings', 'w-[22px] h-[22px]'),
    );
    settingsBtn.type = 'button';
    settingsBtn.setAttribute('aria-label', 'Pause and Settings');
    settingsBtn.addEventListener('click', () => {
      this.audio.playButton();
      this.showPauseModal();
    });

    header.append(levelBadge, starPill, settingsBtn);

    this.traySlotEl = createEl(
      'section',
      'relative flex-1 my-2 flex flex-col items-center justify-center pointer-events-none',
    );
    this.traySlotEl.id = 'tray-slot';

    this.fitBtnEl = createEl(
      'button',
      'pointer-events-auto absolute bottom-2 right-0 px-3.5 py-1.5 rounded-full bg-surface-container-low border-2 border-outline-strong border-b-4 shadow-[0_4px_10px_rgba(59,42,77,0.12)] font-headline text-label-sm text-on-surface active:translate-y-[2px]',
      this.i18n.t('hud.fit'),
    );
    this.fitBtnEl.type = 'button';
    this.fitBtnEl.hidden = true;
    this.fitBtnEl.addEventListener('click', () => {
      this.audio.playButton();
      this.callbacks.onFitView();
    });
    this.traySlotEl.appendChild(this.fitBtnEl);

    const footer = createEl(
      'footer',
      'flex items-center justify-between gap-3 w-full pointer-events-auto',
    );

    const defs: {
      type: PowerupType;
      label: string;
      iconName: IconName;
      bg: string;
      edge: string;
      onClick: () => void;
    }[] = [
      {
        type: 'hint',
        label: 'Hint',
        iconName: 'lightbulb',
        bg: 'bg-lemon-tint',
        edge: 'border-b-accent-edge',
        onClick: () => this.callbacks.onHint(),
      },
      {
        type: 'undo',
        label: 'Undo',
        iconName: 'undo',
        bg: 'bg-sky-blue-tint',
        edge: '',
        onClick: () => this.callbacks.onUndo(),
      },
      {
        type: 'shuffle',
        label: 'Shuffle eyes',
        iconName: 'visibility',
        bg: 'bg-lavender-tint',
        edge: 'border-b-tertiary-edge',
        onClick: () => this.callbacks.onShuffle(),
      },
    ];

    const countEls = {} as Record<PowerupType, HTMLElement>;
    for (const p of defs) {
      const btn = createEl(
        'button',
        `relative w-14 h-14 rounded-full ${p.bg} border-2 border-outline-strong border-b-4 ${p.edge} shadow-[0_6px_12px_rgba(59,42,77,0.1),inset_0_2px_0_rgba(255,255,255,0.65)] flex items-center justify-center active:translate-y-[2px] transition-transform duration-button-press ease-button-press`,
        `${icon(p.iconName, 'w-[26px] h-[26px] text-on-surface')}
         <span data-count="${p.type}" class="absolute -top-1.5 -right-1.5 min-w-6 h-6 px-1 rounded-full bg-surface-container-low border-2 border-outline-strong font-headline text-label-sm flex items-center justify-center tabular-nums">0</span>`,
      );
      btn.type = 'button';
      btn.setAttribute('aria-label', p.label);
      btn.addEventListener('click', () => {
        this.audio.playButton();
        p.onClick();
      });
      footer.appendChild(btn);
      countEls[p.type] = btn.querySelector(`[data-count="${p.type}"]`)!;
    }
    this.countEls = countEls;

    const rewardBtn = createEl(
      'button',
      'flex-1 h-14 rounded-full bg-secondary text-on-secondary border-2 border-outline-strong border-b-4 border-b-secondary-edge shadow-[0_6px_14px_rgba(59,42,77,0.12),inset_0_2px_0_rgba(255,255,255,0.65)] inline-flex items-center justify-center gap-1.5 active:translate-y-[2px] transition-transform duration-button-press ease-button-press',
      `${icon('play_circle', 'w-6 h-6')}
       <span data-role="plus-one" class="font-headline text-label-lg">${this.i18n.t('hud.plusOne')}</span>`,
    );
    rewardBtn.type = 'button';
    rewardBtn.setAttribute('aria-label', 'Watch video for +1 power-up');
    rewardBtn.addEventListener('click', () => {
      this.audio.playButton();
      this.callbacks.onRewardedPowerup();
    });
    footer.appendChild(rewardBtn);

    main.append(header, this.traySlotEl, footer);
    this.root.appendChild(main);

    this.modalOverlayEl = createEl(
      'div',
      'fixed inset-0 z-30 bg-plum/35 backdrop-blur-sm flex items-center justify-center p-page-margin pointer-events-auto',
    );
    this.modalOverlayEl.hidden = true;

    parent.append(this.root, this.modalOverlayEl);

    this.levelLabelEl = levelBadge.querySelector('[data-role="lv-label"]')!;
    this.levelNumEl = levelBadge.querySelector('[data-role="level-num"]')!;
    this.starPillEl = starPill;
    this.progressBarEl = starPill.querySelector('[data-role="progress-bar"]')!;
    this.starEls = Array.from(starPill.querySelectorAll('[data-star]'));
    this.plusOneLabelEl = rewardBtn.querySelector('[data-role="plus-one"]')!;
  }

  show(): void {
    this.root.hidden = false;
    this.refreshCounts();
    this.refreshLocale();
  }

  hide(): void {
    this.hideModal();
    this.root.hidden = true;
  }

  refreshLocale(): void {
    this.levelLabelEl.textContent = this.i18n.t('hud.lv');
    this.plusOneLabelEl.textContent = this.i18n.t('hud.plusOne');
    this.fitBtnEl.textContent = this.i18n.t('hud.fit');
  }

  setFitVisible(visible: boolean): void {
    this.fitBtnEl.hidden = !visible;
  }

  refreshCounts(): void {
    const p = this.save.state.powerups;
    this.countEls.hint.textContent = String(p.hint);
    this.countEls.undo.textContent = String(p.undo);
    this.countEls.shuffle.textContent = String(p.shuffle);
  }

  setLevel(levelNumber: number): void {
    this.levelNumEl.textContent = String(levelNumber);
  }

  setProgress(progress: number, stars: 1 | 2 | 3): void {
    const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
    this.progressBarEl.style.width = `${pct}%`;
    this.starEls.forEach((el, idx) => {
      if (idx < stars) {
        el.classList.remove('text-outline');
        el.classList.add('text-accent-edge');
      } else {
        el.classList.remove('text-accent-edge');
        el.classList.add('text-outline');
      }
    });
  }

  notifyBlockedTap(stars: 1 | 2 | 3, lostStar: boolean): void {
    window.clearTimeout(this.pillFlashTimer);
    this.starPillEl.classList.remove('bg-surface-container-low', 'animate-pill-bump');
    void this.starPillEl.offsetWidth;
    this.starPillEl.classList.add('bg-coral-tint', 'animate-pill-bump');

    if (lostStar) {
      const lostEl = this.starEls[stars];
      if (lostEl) {
        lostEl.classList.remove('animate-star-loss');
        void lostEl.offsetWidth;
        lostEl.classList.add('animate-star-loss');
      }
    }

    const badge = createEl(
      'div',
      'animate-float-badge pointer-events-none absolute left-1/2 top-full mt-1 px-2.5 py-0.5 rounded-full bg-primary text-on-primary border-2 border-outline-strong shadow-[0_4px_10px_rgba(59,42,77,0.16)] font-headline text-label-sm whitespace-nowrap inline-flex items-center gap-1 z-20',
      lostStar ? `-1 ${icon('star', 'w-3.5 h-3.5 text-on-primary')}` : '!',
    );
    this.starPillEl.appendChild(badge);

    this.pillFlashTimer = window.setTimeout(() => {
      this.starPillEl.classList.remove('bg-coral-tint', 'animate-pill-bump');
      this.starPillEl.classList.add('bg-surface-container-low');
    }, 380);

    window.setTimeout(() => {
      badge.remove();
    }, 660);
  }

  getTraySlotRect(): DOMRect {
    return this.traySlotEl.getBoundingClientRect();
  }

  isModalOpen(): boolean {
    return !this.modalOverlayEl.hidden;
  }

  hideModal(): void {
    this.modalOverlayEl.hidden = true;
    this.modalOverlayEl.innerHTML = '';
  }

  showPauseModal(showGameplayActions = true): void {
    this.modalOverlayEl.hidden = false;
    renderPauseModal(
      this.modalOverlayEl,
      this.save,
      this.i18n,
      this.audio,
      this.haptics,
      {
        onResume: () => this.hideModal(),
        onRestart: () => {
          this.hideModal();
          this.callbacks.onRestart();
        },
        onHome: () => {
          this.hideModal();
          this.callbacks.onHome();
        },
        onLanguageChanged: () => this.refreshLocale(),
      },
      showGameplayActions,
    );
  }

  showStuckModal(): void {
    this.modalOverlayEl.hidden = false;
    renderStuckModal(this.modalOverlayEl, this.i18n, this.audio, {
      onHint: () => {
        this.hideModal();
        this.callbacks.onHint();
      },
      onShuffle: () => {
        this.hideModal();
        this.callbacks.onShuffle();
      },
      onKeepGoing: () => this.hideModal(),
      onRestart: () => {
        this.hideModal();
        this.callbacks.onRestart();
      },
    });
  }
}
