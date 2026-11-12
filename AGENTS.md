# pixel-portfolio — Agent Guide

Authoritative conventions for any AI agent working here. Read `STATE/CURRENT.md` first, then the active plan in `PLANS/`.

## 1. What This Project Is

A personal portfolio for a front-end developer: React 18 + Vite 5 + TypeScript, pixel art drawn entirely in code on a low-res canvas, and scroll-driven navigation where a character travels between five stops (Home, About, Projects, Skills, Contact). Two prototype themes (Space, Quest) sit behind a one-click switcher until the owner picks a winner. Then the switcher is retired: the winner becomes the portfolio at `/`, and the other theme stays as its own showcase page at `/worlds/<name>/`. Neither theme is ever deleted.

## 2. Non-Negotiable Invariants

### 2.1 Real pixels only
Scenes draw into a `Frame` (`src/lib/pixel.ts`), a low-res `Uint32Array`, which is put to a canvas and scaled up by a whole number with `image-rendering: pixelated`. Never draw smooth shapes, never scale by a fraction, never anti-alias.

### 2.2 No React re-render per frame
Scroll position lives in a ref (`useStory().story`). The rAF loop in `usePixelCanvas` reads it. React state changes only when the active section changes.

### 2.3 Content is HTML, the canvas is decoration
Every word lives in real DOM from `src/content.ts`. The canvas is `aria-hidden` and `pointer-events: none`.

### 2.4 Original art only
Nothing copied from the inspiration site or from existing games: no code, copy, sprites, characters or names.

### 2.5 Bun, never npm
`bun add`, `bun run`, `bunx`. Never npm or npx.

## 3. Build and Test

```
bun install
bun run dev        # http://localhost:5180  (?theme=space | ?theme=quest)
bun run check      # tsc -b && vitest run && vite build  — must pass before closing a step
bun run dev --host # test on a phone on the same Wi-Fi
```

Browser verification runs in real Chrome (Interceptor / Claude in Chrome). Never Playwright.

## 4. Directory Layout

```
src/
  lib/          pixel.ts (framebuffer, colour, noise, sprites), hooks.ts (useStory, usePixelCanvas)
  components/   ThemeSwitcher (prototype-only)
  themes/       space/, quest/  — each: Theme.tsx, scene.ts, theme.css
  content.ts    single source of all copy
PLANS/  STATE/  REVIEWS/  DESIGN-MAP.md
```

## 5. Autonomy Ranges

Copied from the plan's "Building without stopping to ask"; keep both in sync.

### 5.1 Decide alone (note it in the commit)
- File structure, names, refactors inside `src/`
- Palette values, sprite layouts, animation speeds, parallax factors, section heights 140–200vh
- Placeholder copy in `content.ts`
- Tests, dev-only probes, dev dependencies
- Performance fixes that don't visibly change the scene

### 5.2 Flag in `STATE/CURRENT.md` and keep going
- Adding a runtime dependency
- A visual element the plan didn't name
- Cutting a scene detail to hit the frame-time target
- A choice between two reasonable UX behaviours

### 5.3 Stop and ask
- Changing any row in the plan's Decisions table
- Creating the GitHub repo, pushing, deploying, touching Vercel/GitHub/domain accounts
- Spending money or signing up for anything
- Using art, code, copy or characters from the inspiration site or an existing game
- A definition-of-done check still failing after one fix attempt
- The theme-pick checkpoint and the deploy checkpoint

### 5.4 Risk note
"Decide alone" still means run `bun run check` and the browser probes, then show the diff.

## 6. State Documents

- `STATE/CURRENT.md` — progress + flags, updated at the end of each session
- `STATE/DECISIONS.md` — non-blocking questions for batch review
- `STATE/BLOCKED.md` — items waiting on the owner
- `PLANS/` — implementation plans
- `REVIEWS/` — red-team requests and responses
