import { JellyColor } from '../core/types';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface JellyDef {
  id: string;
  nameKey: string;
  color: JellyColor;
  rarity: Rarity;
  unlockLevel: number;
  bioKey: string;
}

export const JELLIES: readonly JellyDef[] = [
  {
    id: 'mochi',
    nameKey: 'jelly.mochi.name',
    color: 'mint',
    rarity: 'common',
    unlockLevel: 1,
    bioKey: 'jelly.mochi.bio',
  },
  {
    id: 'peachy',
    nameKey: 'jelly.peachy.name',
    color: 'peach',
    rarity: 'common',
    unlockLevel: 2,
    bioKey: 'jelly.peachy.bio',
  },
  {
    id: 'lavy',
    nameKey: 'jelly.lavy.name',
    color: 'lavender',
    rarity: 'common',
    unlockLevel: 4,
    bioKey: 'jelly.lavy.bio',
  },
  {
    id: 'sky',
    nameKey: 'jelly.sky.name',
    color: 'sky',
    rarity: 'rare',
    unlockLevel: 6,
    bioKey: 'jelly.sky.bio',
  },
  {
    id: 'zesty',
    nameKey: 'jelly.zesty.name',
    color: 'lemon',
    rarity: 'rare',
    unlockLevel: 9,
    bioKey: 'jelly.zesty.bio',
  },
  {
    id: 'coralina',
    nameKey: 'jelly.coralina.name',
    color: 'coral',
    rarity: 'rare',
    unlockLevel: 12,
    bioKey: 'jelly.coralina.bio',
  },
  {
    id: 'berry',
    nameKey: 'jelly.berry.name',
    color: 'lavender',
    rarity: 'epic',
    unlockLevel: 16,
    bioKey: 'jelly.berry.bio',
  },
  {
    id: 'matcha',
    nameKey: 'jelly.matcha.name',
    color: 'mint',
    rarity: 'epic',
    unlockLevel: 20,
    bioKey: 'jelly.matcha.bio',
  },
  {
    id: 'starlight',
    nameKey: 'jelly.starlight.name',
    color: 'lemon',
    rarity: 'legendary',
    unlockLevel: 25,
    bioKey: 'jelly.starlight.bio',
  },
];

const SVG_GRADIENTS: Record<JellyColor, [string, string, string]> = {
  mint: ['#B9FFE7', '#7FE0C3', '#3CA187'],
  peach: ['#FFDBC9', '#FFB48A', '#E29B73'],
  lavender: ['#E8DEFF', '#B9A4FF', '#7D6AC0'],
  sky: ['#CCE5FF', '#7CC4FF', '#4C97CF'],
  lemon: ['#FFF0C5', '#FFE27A', '#E0C560'],
  coral: ['#FFDADB', '#FF7F8E', '#E46A79'],
};

let gradSeq = 0;

export function renderJellySvg(
  color: JellyColor,
  sizePx: number,
  options: { expression?: 'happy' | 'worried' | 'locked'; gaze?: 'center' | 'right' | 'left' | 'down' } = {},
): string {
  const expr = options.expression ?? 'happy';
  const gaze = options.gaze ?? 'center';
  const [c0, c1, c2] = SVG_GRADIENTS[color];
  const gid = `jg_${color}_${++gradSeq}`;

  const dx = gaze === 'right' ? 2.2 : gaze === 'left' ? -2.2 : 0;
  const dy = gaze === 'down' ? 2 : 0;

  if (expr === 'locked') {
    return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="6" y="8" width="52" height="48" rx="22" fill="#E8DFEE" stroke="#9B89AD" stroke-width="3"/>
      <ellipse cx="24" cy="18" rx="10" ry="3.5" fill="#FFFFFF" fill-opacity="0.45"/>
    </svg>`;
  }

  const mouth =
    expr === 'worried'
      ? `<path d="M24 41 Q28 38 32 41 Q36 44 40 41" stroke="#3B2A4D" stroke-width="2.6" stroke-linecap="round" fill="none"/>`
      : `<path d="M26 39 Q32 44 38 39" stroke="#3B2A4D" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;

  const sweat =
    expr === 'worried'
      ? `<path d="M51 14 C54 18, 55 22, 51 24 C47 22, 48 18, 51 14 Z" fill="#7CC4FF" stroke="#3B2A4D" stroke-width="1.6"/>`
      : '';

  return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stop-color="${c0}"/>
        <stop offset="55%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </radialGradient>
    </defs>
    <rect x="6" y="8" width="52" height="48" rx="22" fill="url(#${gid})" stroke="#3B2A4D" stroke-width="3.2"/>
    <ellipse cx="24" cy="18" rx="11" ry="3.6" fill="#FFFFFF" fill-opacity="0.6"/>
    <ellipse cx="18" cy="36" rx="4" ry="2.2" fill="#FF7F8E" fill-opacity="0.35"/>
    <ellipse cx="46" cy="36" rx="4" ry="2.2" fill="#FF7F8E" fill-opacity="0.35"/>
    <circle cx="23" cy="29" r="6.2" fill="#FFFFFF"/>
    <circle cx="41" cy="29" r="6.2" fill="#FFFFFF"/>
    <circle cx="${23 + dx}" cy="${29 + dy}" r="3.4" fill="#3B2A4D"/>
    <circle cx="${41 + dx}" cy="${29 + dy}" r="3.4" fill="#3B2A4D"/>
    <circle cx="${21.8 + dx}" cy="${27.6 + dy}" r="1.3" fill="#FFFFFF"/>
    <circle cx="${39.8 + dx}" cy="${27.6 + dy}" r="1.3" fill="#FFFFFF"/>
    ${mouth}
    ${sweat}
  </svg>`;
}
