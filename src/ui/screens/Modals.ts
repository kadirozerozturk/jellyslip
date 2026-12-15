import { renderJellySvg } from '../../data/jellies';
import { I18n } from '../../i18n/i18n';
import { AudioManager } from '../../services/audio';
import { HapticsManager } from '../../services/haptics';
import { SaveService } from '../../services/save';
import { icon } from '../dom';

export interface PauseModalCallbacks {
  onResume: () => void;
  onRestart?: () => void;
  onHome?: () => void;
  onLanguageChanged: () => void;
}

export function renderPauseModal(
  container: HTMLElement,
  save: SaveService,
  i18n: I18n,
  audio: AudioManager,
  haptics: HapticsManager,
  callbacks: PauseModalCallbacks,
  showGameplayActions: boolean,
): void {
  const { sound, haptics: hapticsOn, language } = save.state.settings;

  const toggleBtn = (active: boolean) =>
    active
      ? 'bg-secondary text-on-secondary border-outline-strong'
      : 'bg-surface-container-high text-on-surface-variant border-outline';

  container.innerHTML = `
    <div role="dialog" aria-modal="true" aria-labelledby="pause-title"
      class="p-6 rounded-xl bg-surface-container-low border-2 border-outline-strong shadow-[0_18px_40px_rgba(59,42,77,0.18)] max-w-[330px] w-full">
      <header class="flex items-center justify-between mb-4">
        <h2 id="pause-title" class="font-headline text-headline-md text-on-surface">${i18n.t('pause.title')}</h2>
        <button data-action="close" type="button" aria-label="Close"
          class="w-10 h-10 rounded-full bg-surface-container-high border-2 border-outline-strong flex items-center justify-center active:translate-y-[2px]">
          ${icon('close', 'w-5 h-5 text-on-surface')}
        </button>
      </header>

      <div class="flex flex-col gap-3 mb-5">
        <div class="flex items-center justify-between p-3 rounded-lg bg-surface-container border-2 border-outline">
          <div class="flex items-center gap-2.5">
            ${icon(sound ? 'volume_up' : 'volume_off', 'w-5 h-5 text-on-surface')}
            <span class="font-headline text-label-lg text-on-surface">${i18n.t('pause.sound')}</span>
          </div>
          <button data-toggle="sound" type="button"
            class="px-4 py-1.5 rounded-full border-2 font-headline text-label-sm ${toggleBtn(sound)}">
            ${sound ? 'ON' : 'OFF'}
          </button>
        </div>

        <div class="flex items-center justify-between p-3 rounded-lg bg-surface-container border-2 border-outline">
          <div class="flex items-center gap-2.5">
            ${icon('vibration', 'w-5 h-5 text-on-surface')}
            <span class="font-headline text-label-lg text-on-surface">${i18n.t('pause.haptics')}</span>
          </div>
          <button data-toggle="haptics" type="button"
            class="px-4 py-1.5 rounded-full border-2 font-headline text-label-sm ${toggleBtn(hapticsOn)}">
            ${hapticsOn ? 'ON' : 'OFF'}
          </button>
        </div>

        <div class="flex items-center justify-between p-3 rounded-lg bg-surface-container border-2 border-outline">
          <div class="flex items-center gap-2.5">
            ${icon('translate', 'w-5 h-5 text-on-surface')}
            <span class="font-headline text-label-lg text-on-surface">${i18n.t('pause.language')}</span>
          </div>
          <button data-toggle="lang" type="button"
            class="px-4 py-1.5 rounded-full border-2 border-outline-strong bg-lavender-tint font-headline text-label-sm text-on-surface">
            ${language.toUpperCase()}
          </button>
        </div>
      </div>

      <footer class="flex flex-col gap-2.5">
        <button data-action="resume" type="button"
          class="w-full py-3.5 rounded-full bg-primary text-on-primary border-2 border-outline-strong border-b-[5px] border-b-primary-edge shadow-[0_6px_16px_rgba(59,42,77,0.14),inset_0_2px_0_rgba(255,255,255,0.6)] active:translate-y-[3px] transition-transform duration-button-press">
          <span class="font-headline text-label-lg">${i18n.t('pause.resume')}</span>
        </button>
        ${
          showGameplayActions
            ? `<div class="flex gap-2.5">
                 <button data-action="restart" type="button"
                   class="flex-1 py-3 rounded-full bg-accent text-on-accent border-2 border-outline-strong border-b-4 border-b-accent-edge font-headline text-label-lg active:translate-y-[2px]">
                   ${i18n.t('pause.restart')}
                 </button>
                 <button data-action="home" type="button"
                   class="flex-1 py-3 rounded-full bg-surface-container-low text-on-surface border-2 border-outline-strong border-b-4 font-headline text-label-lg active:translate-y-[2px]">
                   ${i18n.t('pause.home')}
                 </button>
               </div>`
            : ''
        }
      </footer>
    </div>
  `;

  const rerender = () =>
    renderPauseModal(container, save, i18n, audio, haptics, callbacks, showGameplayActions);

  container.querySelector('[data-toggle="sound"]')?.addEventListener('click', () => {
    const next = !save.state.settings.sound;
    save.updateSettings({ sound: next });
    audio.setEnabled(next);
    if (next) audio.playButton();
    rerender();
  });

  container.querySelector('[data-toggle="haptics"]')?.addEventListener('click', () => {
    const next = !save.state.settings.haptics;
    save.updateSettings({ haptics: next });
    haptics.setEnabled(next);
    audio.playButton();
    rerender();
  });

  container.querySelector('[data-toggle="lang"]')?.addEventListener('click', () => {
    const next = save.state.settings.language === 'en' ? 'tr' : 'en';
    save.updateSettings({ language: next });
    i18n.setLanguage(next);
    audio.playButton();
    callbacks.onLanguageChanged();
    rerender();
  });

  container.querySelector('[data-action="close"]')?.addEventListener('click', () => {
    audio.playButton();
    callbacks.onResume();
  });
  container.querySelector('[data-action="resume"]')?.addEventListener('click', () => {
    audio.playButton();
    callbacks.onResume();
  });
  container.querySelector('[data-action="restart"]')?.addEventListener('click', () => {
    audio.playButton();
    callbacks.onRestart?.();
  });
  container.querySelector('[data-action="home"]')?.addEventListener('click', () => {
    audio.playButton();
    callbacks.onHome?.();
  });
}

export interface StuckModalCallbacks {
  onHint: () => void;
  onShuffle: () => void;
  onRestart: () => void;
  onKeepGoing: () => void;
}

export function renderStuckModal(
  container: HTMLElement,
  i18n: I18n,
  audio: AudioManager,
  callbacks: StuckModalCallbacks,
): void {
  container.innerHTML = `
    <div role="dialog" aria-modal="true" aria-labelledby="stuck-title"
      class="p-6 rounded-xl bg-surface-container-low border-2 border-outline-strong shadow-[0_18px_40px_rgba(59,42,77,0.18)] max-w-[330px] w-full text-center">
      <div class="flex justify-center mb-2">
        ${renderJellySvg('peach', 68, { expression: 'worried', gaze: 'right' })}
      </div>
      <h2 id="stuck-title" class="font-headline text-headline-md text-on-surface mb-1">${i18n.t('stuck.title')}</h2>
      <p class="font-body text-body-md text-on-surface-variant mb-5">${i18n.t('stuck.subtitle')}</p>

      <div class="grid grid-cols-2 gap-2.5 mb-3">
        <button data-action="hint" type="button"
          class="py-3 rounded-full bg-lemon-tint text-on-surface border-2 border-outline-strong border-b-4 border-b-accent-edge flex items-center justify-center gap-1.5 font-headline text-label-lg active:translate-y-[2px]">
          ${icon('lightbulb', 'w-5 h-5')}
          <span>${i18n.t('stuck.hint')}</span>
        </button>
        <button data-action="shuffle" type="button"
          class="py-3 rounded-full bg-lavender-tint text-on-surface border-2 border-outline-strong border-b-4 border-b-tertiary-edge flex items-center justify-center gap-1.5 font-headline text-label-lg active:translate-y-[2px]">
          ${icon('visibility', 'w-5 h-5')}
          <span>${i18n.t('stuck.shuffle')}</span>
        </button>
      </div>

      <footer class="flex flex-col gap-2.5">
        <button data-action="keep" type="button"
          class="w-full py-3.5 rounded-full bg-secondary text-on-secondary border-2 border-outline-strong border-b-[5px] border-b-secondary-edge font-headline text-label-lg active:translate-y-[3px]">
          ${i18n.t('stuck.keep')}
        </button>
        <button data-action="restart" type="button"
          class="w-full py-3 rounded-full bg-surface-container-high text-on-surface border-2 border-outline-strong font-headline text-label-lg active:translate-y-[2px]">
          ${i18n.t('stuck.restart')}
        </button>
      </footer>
    </div>
  `;

  container.querySelector('[data-action="hint"]')?.addEventListener('click', () => {
    audio.playButton();
    callbacks.onHint();
  });
  container.querySelector('[data-action="shuffle"]')?.addEventListener('click', () => {
    audio.playButton();
    callbacks.onShuffle();
  });
  container.querySelector('[data-action="keep"]')?.addEventListener('click', () => {
    audio.playButton();
    callbacks.onKeepGoing();
  });
  container.querySelector('[data-action="restart"]')?.addEventListener('click', () => {
    audio.playButton();
    callbacks.onRestart();
  });
}
