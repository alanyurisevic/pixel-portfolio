# Design Map — pixel-portfolio

**There is no Figma file.** The owner chose code-drawn pixel art, so the code is the source of truth and this map records what the code commits to. Tokens have two homes and nothing is copied between them (plan decision 24): **`src/tokens.css`** holds every DOM colour, font and size as CSS custom properties, with one block per theme. **Each scene file's palette** holds that canvas's colours. Literal values anywhere else are a bug. (Step 1 creates `tokens.css`; until then the values below live in `styles.css`.) After the theme pick (plan Step 5), label which theme is the portfolio and which is the showcase. Both themes stay in this map.

## Pages / templates

One page, five sections in fixed order. Each theme renders all five.

| Section | Space stop | Quest stop | Content (from `content.ts`) |
|---|---|---|---|
| home | Terra (blue/green home planet) | Cottage at the trailhead | name, role, tagline, "scroll to start" hint |
| about | Rock (red cratered planet) | Village | `profile.about` paragraphs |
| projects | Gas giant with rings | Guild hall | `projects[]` cards |
| skills | Ice (violet crystalline) | Wizard tower | `skills[]` groups |
| contact | Alien (green, with antenna) | Dragon peak | email link + socials |

## Layout modes

Layout is chosen by **aspect ratio**, not width (plan decision 8).

| Mode | Rule | Scene | Content panel |
|---|---|---|---|
| Landscape | `h ≤ 1.1 × w` | Stop at ~70% across (space) / hero centred (quest); character left of centre | Sticky, left column, max-width 520px, 16px+ gutter |
| Portrait | `h > 1.1 × w` | Stop in the top ~45% | Sticky, bottom, full width minus 16px gutters, max-height 50vh, scrolls internally if needed |

Checked sizes (plan D6): 360×740, 390×844, 844×390 (short landscape phone), 768×1024, 1280×800, 1920×1080, 3440×1440 (ultrawide), plus 200% browser zoom. Short landscape (`h < 500px`): panel max-height `calc(100vh - 32px)`, scrolls internally. Ultrawide: scene content stays within a centred 1920px-wide stage, with sky/terrain extending to the edges.

## Tokens

### Pixel grid
- Scale = `max(2, round(longEdge / 320))` (`src/lib/pixel.ts` `pixelScale`)
- Section height: `--section-h: 170vh` (range 140–200vh, decide alone)

### Type (`src/styles.css`)
| Role | Family | Size | Line height |
|---|---|---|---|
| Display (name) | Press Start 2P | clamp(24px, 6vw, 56px) | 1.3 |
| H2 (section title) | Press Start 2P | clamp(14px, 2.4vw, 20px) | 1.5 |
| UI (HUD, nav, switcher) | Press Start 2P | 10px | 1.5 |
| Body | VT323 | 22px (20px ≤ 480px) | 1.3 |

Both fonts are SIL Open Font License, so they're fine to self-host (plan Step 6).

### Shared colours
| Token | Value | Use |
|---|---|---|
| ink | `#f4f1e8` | body text on dark |
| night | `#05060f` | page background behind canvas |
| accent | `#ffd23f` | focus ring, active switcher button |
| panel-shadow | `#000` | 4px hard drop shadow |

### Space palette (`spaceScene.ts` `PLANETS`)
Five planets, each with `base[4]`, `alt[4]`, `glow` and a two-colour sky; the sky blends between neighbours as you travel. Panels: opaque `#050816` fill, 3px `#7cc4ff` border, ink text `#f4f1e8`. Contrast is about 17:1, measured on the opaque pair (plan decision 22).

### Quest palette (`questScene.ts`, to be written)
Terrain: water, sand, grass, forest, rock, snow, path dirt, 2–3 tones each. Panels: parchment `#f1e2b8` fill, 3px `#5a3a1e` border, `#2a1a0c` text (AA ≥ 4.5:1 required).

## Components and states

| Component | States designed | Notes |
|---|---|---|
| Content panel | default | Not interactive itself |
| Section nav (Space planet list / Quest log) | default, hover, focus-visible, current (`aria-current`) | `<button>`s; current = filled |
| Project card | default, hover, focus-visible (whole card is a link) | |
| Text links | default, hover (underline), focus-visible | |
| Switcher button | default, hover, focus-visible, pressed (`aria-pressed`) | Prototype-only |
| HUD (space) | live text | `aria-hidden`; decorative mirror of the nav |

| Portrait panel scroll region | default, focus-visible | `tabindex="0"`, `role="region"`, labelled by the section heading |
| Page | loading (fonts, ≤ 1.5 s, Step 6), reduced-motion (frozen scene), no-canvas (2D context failed: HTML only), no-JS (`<noscript>` content) | |

Focus ring everywhere: `3px dashed accent`, 3px offset, never clipped by `overflow` (D6 checks it). **Touch / no hover** (`@media (hover: none)`): hover styles are not relied on for meaning; the current section is shown by the filled nav item. Text links use underline, plus a different colour when visited. Long project titles wrap and never truncate. Each stop has one narration line in real text (plan D7).

## Assets

None for the scene: every sprite is a string grid in TS. Fonts per above. The OG image (Step 6) is rendered from the scene's own framebuffer.

## Gaps (decided, not guessed)

| Gap | Resolution |
|---|---|
| No designed hover/focus art for the canvas | Canvas is not interactive (decision 21) |
| Long real copy in panels | Portrait panels scroll internally at max-height 50vh; landscape panels grow |
| More than 4 projects | Cards wrap in a 2-column grid (landscape) / 1 column (portrait) |
| Empty states | None possible: content is static and always present |
| JS disabled | `<noscript>` fallback lists all content (Step 6) |
