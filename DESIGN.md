---
name: "Jelly Slip Design System"
description: "Playful, soft 3D-clay and glossy pastel jelly UI system for the casual puzzle game Jelly Slip."
---

## Overview

Jelly Slip is a global, almost text-free casual puzzle game built around tactile softness, calm focus, and joyful micro-interactions. The visual language blends **Soft 3D-Clay / Glossy Jelly** surfaces with **Frosted Pastel Acrylic** containers. Every interactive element feels squishy, bouncy, and approachable—generous pill radii, thick rounded borders, subtle inner top-edge highlights, and warm plum-tinted drop shadows on a calm warm cream canvas.

Target audience: global mobile players of all ages seeking a relaxing, zero-pressure tactile puzzle experience. No timers, no harsh reds, no traffic/arrow/road metaphors anywhere.

## Colors

The palette pairs six signature pastel jelly hues—**Mint**, **Peach**, **Lavender**, **Sky Blue**, **Lemon**, and **Coral**—against a calm **Warm Cream** background (`#FFF6E9`) and **Deep Plum** (`#3B2A4D`) for crisp, friendly typography and outlines. Primary actions use **Coral** (`#FF7F8E`) or **Sunny Lemon** (`#FFE27A`) paired with Deep Plum text (`#3B2A4D`) to guarantee high legibility and >= 4.5:1 contrast.

```yaml
colors:
  primary: "#FF7F8E"
  on-primary: "#3B2A4D"
  primary-edge: "#E46A79"
  accent: "#FFE27A"
  on-accent: "#3B2A4D"
  accent-edge: "#E0C560"
  secondary: "#7FE0C3"
  on-secondary: "#3B2A4D"
  secondary-edge: "#5BBCA1"
  tertiary: "#B9A4FF"
  on-tertiary: "#3B2A4D"
  tertiary-edge: "#9883DC"
  surface: "#FFF6E9"
  surface-container-low: "#FFFBFF"
  surface-container: "#FFFDF9"
  surface-container-high: "#F8F0E3"
  on-surface: "#3B2A4D"
  on-surface-variant: "#513F64"
  outline: "#D5BEEA"
  outline-strong: "#3B2A4D"
  mint: "#7FE0C3"
  peach: "#FFB48A"
  lavender: "#B9A4FF"
  sky-blue: "#7CC4FF"
  lemon: "#FFE27A"
  coral: "#FF7F8E"
  cream: "#FFF6E9"
  plum: "#3B2A4D"
  mint-tint: "#B9FFE7"
  peach-tint: "#FFEDE5"
  lavender-tint: "#F5EEFF"
  sky-blue-tint: "#E7F2FF"
  lemon-tint: "#FFF0C5"
  coral-tint: "#FFECED"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
```

## Typography

**Fredoka** (weights 500–700) is used for chunky, rounded display titles, level numbers, and primary button labels. **Cabin** (weights 500–700) supports concise UI labels, prices, and short localization-friendly captions. **DM Mono** is reserved for tabular counters and timers where needed. Every display level above `32px` includes a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Fredoka"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Fredoka"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Fredoka"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Fredoka"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Fredoka"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Fredoka"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Cabin"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Fredoka"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Cabin"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "DM Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first portrait layout (`9:19.5`, `390px` base width) with generous iOS/Android safe-area insets (`pt-12` top status clearance, `pb-8` bottom gesture-bar clearance) and a strict `4px` / `8px` spacing rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 20px
```

## Elevation & Depth

Depth is achieved through **Tactile 3D-Clay Layering** and **Soft Plum-Tinted Ambient Shadows**:
- **Jelly Buttons & Toy Controls**: 3px solid bottom lip in the `-edge` shade (`#E46A79`, `#E0C560`, `#5BBCA1`, `#9883DC`) combined with a soft inner top specular highlight (`inset 0 2px 0 rgba(255,255,255,0.65)`) and a diffused plum shadow (`0 6px 14px rgba(59,42,77,0.12)`).
- **Frosted Pastel Acrylic Tray**: Translucent cream-white fill (`rgba(255,255,255,0.72)`) with `backdrop-filter: blur(12px)`, a thick `4px` rounded border, and recessed circular exit holes along the outer rim.
- **Modals & Cards**: Elevated `surface-container-low` (`#FFFBFF`) with `3px` soft plum-tinted borders (`#D5BEEA`) and warm drop shadows.

## Shapes

Every container, button, badge, and character uses ultra-rounded, pillowy geometry. Sharp corners are never used.

```yaml
rounded:
  sm: 12px
  DEFAULT: 16px
  md: 20px
  lg: 24px
  xl: 32px
  full: 9999px
```

## Motion & Micro-interaction

Motion is squishy, springy, and soothing—communicating elasticity without harsh snaps:
- **Tap Squash & Stretch**: Creatures compress slightly on press (`scale(1.12, 0.88)`) and spring forward (`scale(1.35, 0.72)`) when sliding out through a tray exit hole.
- **Tray Hole "Gulp"**: Exit holes expand briefly (`scale(1.18)`) as a creature slips through, followed by a gentle chain-clear ripple.
- **Blocked Wobble**: Blocked creatures do a soft horizontal jiggle (`±4deg` rotation) with a worried face—never a jarring shake or red flash.
- **Button Press**: Tactile `translateY(3px)` press-down that collapses the 3D bottom lip.

```yaml
motion:
  button-press:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.34, 1.56, 0.64, 1)
  jelly-squash:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.34, 1.56, 0.64, 1)
  jelly-slide:
    duration: 380ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-enter:
    duration: 300ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
```

## Voice & Content Strategy

- **Almost text-free & globally localizable**: Rely on universal icons, numbers, stars, and expressive jelly faces wherever possible. Keep any required text to 1–3 short words ("Play", "Next", "Try again", "Claim", "Shop").
- **Tone**: Warm, gentle, encouraging. Never punishing, never urgent.
- **Do's and Don'ts**:
  - **DO** communicate creature movement direction exclusively through eye gaze direction and subtle body lean.
  - **DON'T** use arrows, chevrons, cars, parking lots, traffic, or road imagery anywhere.
  - **DON'T** use generic Tailwind color classes or arbitrary hex values in screen HTML—use design system tokens.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
