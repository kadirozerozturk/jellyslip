import { JELLIES, renderJellySvg } from '../../data/jellies';
import { I18n } from '../../i18n/i18n';
import { AudioManager } from '../../services/audio';
import { SaveService } from '../../services/save';
import { createEl, icon } from '../dom';
import { Screen } from '../router';

export class CollectionScreen implements Screen {
  readonly root: HTMLElement;
  private selectedId = JELLIES[0].id;

  constructor(
    parent: HTMLElement,
    private readonly save: SaveService,
    private readonly i18n: I18n,
    private readonly audio: AudioManager,
    private readonly onBack: () => void,
  ) {
    this.root = createEl(
      'div',
      'fixed inset-0 z-20 bg-gradient-to-b from-surface via-lavender-tint/30 to-mint-tint/30 flex justify-center',
    );
    this.root.hidden = true;
    parent.appendChild(this.root);
  }

  show(): void {
    this.render();
    this.root.hidden = false;
  }

  private render(): void {
    const unlockedSet = new Set(this.save.state.unlockedJellies);
    const unlockedCount = unlockedSet.size;
    const total = JELLIES.length;
    const pct = Math.round((unlockedCount / total) * 100);

    const selected = JELLIES.find((j) => j.id === this.selectedId) ?? JELLIES[0];
    const selectedUnlocked = unlockedSet.has(selected.id);

    const gridHtml = JELLIES.map((j) => {
      const isUnlocked = unlockedSet.has(j.id);
      const isSelected = j.id === selected.id;
      const ring = isSelected ? 'ring-2 ring-primary ring-offset-2' : '';
      return `
        <button data-jelly="${j.id}" type="button"
          class="p-3 rounded-md ${isUnlocked ? 'bg-surface-container-low' : 'bg-surface-container-high/75 opacity-75'} border-2 border-outline-strong shadow-[0_4px_12px_rgba(59,42,77,0.08)] flex flex-col items-center gap-1 ${ring} active:scale-95 transition-transform">
          ${renderJellySvg(j.color, 52, { expression: isUnlocked ? 'happy' : 'locked' })}
          <span class="font-headline text-label-sm text-on-surface truncate w-full text-center">
            ${isUnlocked ? this.i18n.t(j.nameKey) : this.i18n.t('collection.locked', { n: j.unlockLevel })}
          </span>
        </button>
      `;
    }).join('');

    this.root.innerHTML = `
      <main class="safe-gameplay-shell h-full w-full max-w-[390px] mx-auto relative overflow-y-auto flex flex-col gap-4 px-page-margin">
        <header class="flex flex-col gap-3">
          <div class="flex items-center justify-between">
            <button data-action="back" type="button" aria-label="Back"
              class="w-11 h-11 rounded-full bg-surface-container-low border-2 border-outline-strong border-b-4 flex items-center justify-center shadow-[0_4px_10px_rgba(59,42,77,0.08)] active:translate-y-[2px]">
              ${icon('chevron_left', 'w-6 h-6')}
            </button>
            <h1 class="font-headline text-headline-lg-mobile text-on-surface">${this.i18n.t('collection.title')}</h1>
            <div class="px-3 py-1.5 rounded-full bg-surface-container-low border-2 border-outline-strong">
              <span class="font-mono text-mono-sm text-on-surface tabular-nums">${unlockedCount}/${total}</span>
            </div>
          </div>

          <div class="w-full h-3.5 rounded-full bg-surface-container-low border-2 border-outline-strong p-0.5">
            <div class="h-full rounded-full bg-gradient-to-r from-mint to-lavender transition-all duration-300" style="width:${pct}%"></div>
          </div>
        </header>

        <section class="p-4 rounded-xl bg-surface-container-low border-2 border-outline-strong shadow-[0_12px_28px_rgba(59,42,77,0.12),inset_0_2px_0_rgba(255,255,255,0.95)] flex items-center gap-4">
          <div class="w-24 h-24 shrink-0 rounded-lg bg-mint-tint/60 border-2 border-outline-strong flex items-center justify-center">
            ${renderJellySvg(selected.color, 72, { expression: selectedUnlocked ? 'happy' : 'locked' })}
          </div>
          <div class="flex-1 min-w-0">
            <span class="inline-block px-2 py-0.5 rounded-full bg-lavender-tint border border-outline-strong font-label text-label-sm text-on-surface mb-1">
              ${this.i18n.t(`rarity.${selected.rarity}`)}
            </span>
            <h2 class="font-headline text-headline-md text-on-surface truncate">
              ${selectedUnlocked ? this.i18n.t(selected.nameKey) : '???'}
            </h2>
            <p class="font-body text-body-md text-on-surface-variant">
              ${selectedUnlocked ? this.i18n.t(selected.bioKey) : this.i18n.t('collection.locked', { n: selected.unlockLevel })}
            </p>
          </div>
        </section>

        <section class="grid grid-cols-3 gap-3 pb-4">
          ${gridHtml}
        </section>
      </main>
    `;

    this.root.querySelector('[data-action="back"]')?.addEventListener('click', () => {
      this.audio.playButton();
      this.onBack();
    });

    this.root.querySelectorAll('[data-jelly]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playTap();
        this.selectedId = (btn as HTMLElement).dataset.jelly ?? this.selectedId;
        this.render();
      });
    });
  }

  hide(): void {
    this.root.hidden = true;
    this.root.innerHTML = '';
  }
}
