# Pixel Portfolio

A personal portfolio for a front-end developer, told as a scroll-driven pixel-art journey. As you scroll, a character travels between five stops (Home, About, Projects, Skills, Contact) and each stop opens a panel with that section's content.

Every pixel is drawn in code. There are no sprite sheets, image assets or animation libraries: scenes render into a low-resolution framebuffer that is scaled up by a whole number, so the art stays crisp at any screen size.

## Two worlds

The site has two themes, switchable with the picker at the bottom of the page (or keys 1 and 2):

| Stop | Space | Quest |
|---|---|---|
| Home | Terra, a blue and green home planet | A cottage at the trailhead |
| About | A red cratered planet | A village |
| Projects | A ringed gas giant | The guild hall |
| Skills | An ice planet | The wizard tower |
| Contact | An alien world with an antenna | Dragon peak |

- **Space** flies a ship from planet to planet, with a cockpit act ("The Signal"), a star map, a HUD and an autoplay mode that pauses at each panel.
- **Quest** walks a hero through a fantasy map, with an interiors act ("The Blank Codex"), parchment-scroll panels drawn as pixel-art 9-slices, and a dragon encounter on the way to the peak.

The plan is to pick one as the portfolio at `/` and keep the other as its own showcase page at `/worlds/<name>/`.

## How it works

- **Real pixels only.** Scenes draw into a `Frame` (`src/lib/pixel.ts`), a low-res `Uint32Array` put to a canvas and scaled up by an integer with `image-rendering: pixelated`. Nothing is anti-aliased or scaled by a fraction.
- **Scroll drives the story.** Scroll position maps to a position along the journey (`src/lib/story.ts`). It lives in a ref and is read by one `requestAnimationFrame` loop, so React re-renders only when the active section changes.
- **Content is HTML; the canvas is decoration.** All copy lives in `src/content.ts` as real DOM, and the canvas is `aria-hidden`. Reduced motion holds the scenes still.
- **Layout by aspect ratio, not width.** Landscape puts the panel beside the scene; portrait docks it at the bottom. Checked from 360×740 phones to 3440×1440 ultrawide.

## Tech

React 18 · TypeScript · Vite 6 · Vitest · Bun · fonts: Press Start 2P and VT323.

## Run it

```bash
bun install
bun run dev        # http://localhost:5180   (?theme=space or ?theme=quest; ?debug for render timings)
bun run check      # type-check, unit tests and a production build
bun run build      # dist/
bun run preview    # serve the built dist/
```

## Deploy

Built for Vercel. `vercel.json` sets `bun install`, `bun run build` and the `dist` output, so importing the repo needs no other settings.

**The site is hidden from search engines until it's ready.** Every response carries `X-Robots-Tag: noindex`, `index.html` has a `robots` meta tag, and `public/robots.txt` disallows everything. Remove all three to go public.

## Project files

| File | What it holds |
|---|---|
| `DESIGN-MAP.md` | The design source of truth: layout modes, tokens, type, per-theme palettes |
| `PLANS/pixel-portfolio.md` | The build plan, its steps and decisions |
| `STATE/CURRENT.md` | Where the project stands and what's flagged |
| `AGENTS.md` | Conventions for AI agents working here |

## Status

Both themes are built and verified. The copy in `src/content.ts` (projects, links, email) is placeholder until the theme is picked.

All art and code are original; nothing is copied from the sites or games that inspired it.
