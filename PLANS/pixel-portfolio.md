# Plan: Pixel-Art Portfolio (two prototypes → one real site)

**Status:** In Progress (Steps 1–4c done; at the Step 5 checkpoint)
**Created:** 2026-11-12
**Author:** Owner + PlanForge
**Project:** pixel-portfolio (this repo)

---

## Discovery

**What:** A personal portfolio site for a front-end developer, in React, styled as pixel art, where scrolling moves a character on a journey and each stop on the journey is a section of the site.

**For whom:** Recruiters, agency leads and potential clients looking at the owner's work. Secondary audience: other developers, since the site itself is a code sample.

**Problem solved:** A standard template portfolio says nothing about front-end skill. A scroll-driven, hand-built pixel world shows animation, canvas, performance and accessibility craft before anyone reads a word.

**v0.1 wedge:** Two scrollable prototypes (Deep Space Voyage, Fantasy Quest Map) on placeholder content, with a one-click switcher, running locally. Enough to pick a direction by feel.

**Out of scope (v0.1 and the real-site build):**
- Real project content, screenshots and copy (owner supplies later; the site ships on placeholders until then)
- A CMS, blog, or case-study sub-pages
- Contact form backend (email link + socials only)
- Sound/music
- Analytics
- Custom domain (stays on the `*.vercel.app` subdomain until the owner asks)
- The other three concepts from the brainstorm (side-scroller, pixel city, inside-the-machine)
- Hand-drawn sprite sheets or an asset pipeline

**Constraints:**
- React 18 + Vite 5 + TypeScript, Bun for every install and script (never npm/npx)
- All pixel art is drawn in code (procedural or sprite grids in TS); no image assets for the scene
- Original art only. The inspiration site (ksds.design: pixel-art "frontier", mascot climbing from cave to summit, day/night sky, single scroll page with anchor nav) is a concept reference. No code, copy, art or layout is copied from it, and no characters, names or art from existing games
- Testing in real Chrome, never Playwright
- No deadline: quality over speed

**Interacts with:** Google Fonts (until self-hosted in Step 6), Vercel (deploy), GitHub (private repo, created at first deploy).

**Riskiest part:** Frame rate. The scene is a software-rendered framebuffer redrawn every animation frame. On a mid-range phone in portrait, with the planets' per-pixel lighting or the quest's map blit, it may drop below 60fps, which would make the scroll feel bad. That is the core of the whole idea.

### Definition of done (each row has a check)

| # | Done means | Check |
|---|---|---|
| D1 | Both prototypes build and run locally with zero type errors and zero console errors | `bun run check` (tsc + vitest + vite build) exits 0; Chrome console shows no errors or warnings after a full scroll of each theme |
| D2 | In each theme, scrolling top to bottom moves the character through all 5 stops in order (Home, About, Projects, Skills, Contact). At every scroll position, the stop for the current story position is on screen and not hidden behind the content panel | Deterministic probe: each scene exposes `window.__scene` (dev only) with the current stop's screen rect. A script steps through 50 evenly spaced scroll positions per theme at 1440×900, 390×844 and 844×390 and asserts the rect is inside the viewport and doesn't overlap the panel's `getBoundingClientRect()`. Plus 5 anchor screenshots per theme for the owner (RT I2, P3) |
| D3 | The switcher swaps themes in one click (or the 1/2 keys), lands at the same story position (not just the same section), and survives reload via `?theme=` | Real-Chrome probe: scroll to story position 2.4 in Space, switch → Quest's `__scene.pos` is within ±0.05 of 2.4; reload → still Quest at the same place (RT C4) |
| D4 | Pixels are crisp: each art pixel covers a whole number of **device** pixels, including on 125%/150% Windows scaling and 3× phones, and the scale doesn't flicker when you resize by 1px | Probe at DPR 1, 1.25, 1.5, 2 and 3 (DevTools device emulation): `canvas.getBoundingClientRect().width × devicePixelRatio ÷ canvas.width` is a whole number; resizing the window across a scale threshold one pixel at a time changes the scale at most once (hysteresis). 200% zoom screenshot shows hard edges (RT I2, I4) |
| D5 | Scroll stays smooth. **Budget: scene render ≤ 4ms per frame on desktop, ≤ 8ms on 4× throttle;** overall median frame time ≤ 16.7ms and 95th percentile ≤ 25ms while auto-scrolling | `window.__frameStats` (render time and frame time) at 1920×1080 and at 390×844 with 4× CPU throttle. On real hardware: a `?debug` overlay shows live fps and render ms, which the owner reads on their own phone at the checkpoint (no USB debugging needed) (RT C1, I2) |
| D6 | No layout breakage at phone, tablet, desktop and short-landscape sizes | At 360×740, 390×844, 844×390, 768×1024, 1280×800, 1920×1080 and 3440×1440: `scrollWidth <= innerWidth`; every panel's last line and every focus ring are visible (not clipped, not under the switcher, checked by rect intersection); browser zoom at 200% leaves all text readable (RT W4, I2) |
| D7 | Accessible: content in landmarks (`header`, `nav`, `main`, one `section` per stop with `aria-labelledby`) in heading order. The journey is narrated in real text (one short line per stop, e.g. "You land on the red planet"), so screen-reader users get the story too. Canvas is `aria-hidden`. Every nav item, link and the portrait panel's scroll region (`tabindex="0"`, labelled) is keyboard-reachable with visible focus. Reduced motion freezes **all** time-driven animation (twinkle, bob, flicker, flap, smoke) and smooth scroll. Panels are opaque, so contrast is a fixed pair, AA ≥ 4.5:1 | Lighthouse accessibility ≥ 95; scripted check that `window.__scene` output is identical across 60 frames at a fixed scroll with reduced motion emulated; contrast computed from the CSS tokens; manual Tab pass; NVDA (free, Windows) read-through of one theme by me at Step 4 (RT C2, C6, I6) |
| D7b | Works beyond Chrome | Smoke pass (load, full scroll, switcher) in Edge and Firefox on Windows. The owner checks iOS Safari or Android Chrome on their own phone at the Step 5 checkpoint. Desktop Safari is out of reach (no Mac) and listed as a known gap (RT I3) |
| D8 | The owner has picked a winning theme after scrolling both on desktop and on their own phone | Decision written in `STATE/CURRENT.md` by the owner (or quoted from them) |
| D9 | The real site is live on Vercel from the winning theme at `/`, and the other theme is live on its own page at `/worlds/<name>/`, linked as a project from the Projects section. Lighthouse mobile performance ≥ 90 on both pages; the main page's JS ≤ 150 KB gzipped and contains none of the other theme's code; the switcher is removed | Lighthouse against both production URLs; `vite build` size report per entry; grep of the main entry's built JS chunks for the other theme's scene identifiers (e.g. `renderQuest`) returns nothing; both URLs load with no console errors |

### Stop or rethink if

1. A theme misses the D5 render budget after the performance ladder's first two rungs (see Risks: layer caching built in from the start, then reduced-rate planet/landmark re-render). The remaining rungs (lower pixel budget, static mode) visibly change the look, so **the owner decides** between them.
2. Neither prototype excites the owner at the D8 checkpoint. Go back to the concept list instead of polishing a theme nobody loves. **Owner decides.**
3. The owner finds the code-drawn character art too crude at the checkpoint. Reopen the art decision (hand-made sprite sheets). **Owner decides.**
4. Any `bun run check` gate or definition-of-done check is still failing after one fix attempt. Stop and report instead of hacking around it. This is the only failure rule; "Building without stopping to ask" uses the same wording. **AI stops; owner decides.** (RT I8)

---

## Implementation Order

### Step 1 — Foundation (mostly built)
- **Scope:** Project scaffold, the pixel framebuffer library, scroll→story hook, shared placeholder content, theme switcher, app shell, global CSS. Already written: `src/lib/pixel.ts`, `src/lib/hooks.ts`, `src/content.ts`, `src/components/ThemeSwitcher.tsx`, `src/App.tsx`, `src/styles.css`. Remaining:
  - Extract the story-position maths in `useStory` into a pure `storyPos(scrollY, tops, max)` and its inverse `scrollForPos(pos, tops, max)`, both unit tested. `App` carries the exact story position (not a section index) across theme switches. The nav highlight uses `floor(pos + 0.15)` so it changes as a section arrives, not halfway through the one before (RT C4)
  - `usePixelCanvas` hardening (RT C5, I4, W2, D4): pick an integer scale in **device** pixels (`dpr = devicePixelRatio`, CSS size = `w × scale ÷ dpr`) so 125%/150% displays stay crisp; add hysteresis so the scale only changes once a threshold is passed by 8%; listen to `visualViewport` resize and `orientationchange`; ignore height-only changes under 15% (iOS toolbar); restart the loop on `pageshow` (bfcache); pause the loop while `document.hidden`; if `getContext('2d')` fails, hide the canvas and keep the HTML content
  - Scene state lives in a per-mount object created by a `createSpaceScene()` factory, never in module-level `let`s (RT C3)
  - Reduced motion: scenes receive `time = 0` for **every** time-driven effect, including ship bob and flame flicker (RT C2)
  - Scope `image-rendering: pixelated` to `.scene-canvas` and `.pixel-art`, never to all `img` (RT C7)
  - Switcher's key handler ignores `input`, `textarea`, `select` and `contenteditable` targets and any key with a modifier (RT W1)
  - Tokens: one `src/tokens.css` holds every DOM colour, font and size as CSS custom properties, with a block per theme (`[data-theme=space]`, `[data-theme=quest]`). Canvas palettes stay in each scene file as that scene's single source; DESIGN-MAP points to both homes (RT I5)
  - Dev-only probes: `window.__scene` (pos, current stop rect, a hash of the last frame) and `window.__frameStats`; `?debug` overlay with fps and render ms
  - Add Vitest; add `bun run check`; `git init` with a first commit
- **Inputs:** This plan.
- **Outputs:** A running empty shell (`bun run dev` on port 5180), passing `bun run check`, first commit.
- **Dependencies:** none
- **Acceptance criteria:** `bun run check` exits 0 (D1). Unit tests cover `rgb`/`mix` packing, `Frame.rect` clipping, `storyPos` (start, mid-segment, section boundaries, past the end), `scrollForPos(storyPos(y)) ≈ y`, and `pixelScale` hysteresis (no flip-flop across a threshold). Supports D2, D3, D4.
- **Test approach:** Vitest unit tests for pure functions.
- **Estimated size:** < 3 hr
- **Parallelism note:** serial

### Step 2 — Deep Space Voyage prototype
- **Scope:** Scene renderer (written in `src/themes/space/spaceScene.ts`: dithered sky that shifts colour per planet, nebula, 3-layer parallax stars, 5 dithered planets, ringed gas giant, antenna on the contact planet, ship with thrust flame and speed streaks that flips when you scroll back up). **Rework for the render budget, built in from the start rather than saved for an optimisation pass (RT C1):** the sky gradient and nebula bake into one offscreen layer per planet-pair and are cross-faded, so no per-frame noise calls; each planet's sphere shading renders once per size into an offscreen Frame, and its spin re-renders at most every 4th frame. Remaining: `SpaceTheme.tsx` (5 sections, each 170vh with a sticky content panel), the HUD (sector name, distance travelled, progress bar), planet nav (jump to section), `space.css` (terminal-style panels with pixel borders), portrait layout (planet top, panel bottom).
- **Inputs:** Step 1, `content.ts`.
- **Outputs:** `?theme=space` fully scrollable.
- **Dependencies:** Step 1
- **Acceptance criteria:** D2 (space half), D4, D6, D7 for this theme.
- **Test approach:** Real-Chrome screenshots at the 5 anchors × 2 viewports; console check; the D4 and D6 probes.
- **Estimated size:** < 2 hr AI time
- **Parallelism note:** serial (see Parallelism)

### Step 3 — Fantasy Quest Map prototype
- **Scope:** `src/themes/quest/questScene.ts`. A top-down overworld 320 px wide, about 1400 px tall, baked once into an offscreen Frame at mount: value-noise terrain (water, sand, grass, forest with stamped trees, rocky snow toward the end), a winding dirt path, and 5 landmarks beside it (cottage = Home, village = About, guild hall = Projects, wizard tower = Skills, dragon peak = Contact). Per frame: blit the camera window, then draw the animated layer: the hero at arc-length position `pos/(n-1)` along the path, a walk cycle advanced by distance travelled (so stopping the scroll stops the walk), down- and side-facing frames picked from the path tangent, water sparkle, chimney smoke, tower glow, and the dragon flapping on the peak. The camera follows the hero, clamped to the world. Plus `QuestTheme.tsx` with parchment-scroll panels and a "Quest Log" nav, and `quest.css`.
- **Inputs:** Step 1, `content.ts`.
- **Outputs:** `?theme=quest` fully scrollable.
- **Dependencies:** Step 1
- **Acceptance criteria:** D2 (quest half), D4, D6, D7 for this theme. Unit test: path arc-length lookup is monotonic and returns the landmark anchor points at `pos = 0..4`.
- **Test approach:** Vitest for path maths; real-Chrome screenshots at the 5 anchors × 2 viewports; console check.
- **Estimated size:** < 4 hr AI time
- **Parallelism note:** serial

### Step 4 — Switcher integration, motion and performance pass
- **Scope:** Confirm the switcher keeps your section across themes (scroll to `initialSection` on mount, report section changes back up). Confirm reduced motion freezes both scenes (frame hash identical across 60 frames). Run the full D1–D7b probe suite. If D5 misses, climb the performance ladder (Risks table); rungs 3–4 need the owner. Smoke-test Edge and Firefox. NVDA read-through of one theme.
- **Inputs:** Steps 2–3.
- **Outputs:** Both prototypes meeting D1–D7.
- **Dependencies:** Steps 2, 3
- **Acceptance criteria:** D3, D5, D7 (reduced motion), plus the full D1–D7 sweep on both themes.
- **Test approach:** Real-Chrome flow test for the switcher; frame-timing probe at two viewports with throttling; Lighthouse accessibility per theme.
- **Estimated size:** < 2 hr
- **Parallelism note:** serial

### Step 4b — Interactive beats (owner request after the first checkpoint, v5)
- **Scope:** The characters act on their world, and each panel bursts out of the thing they interacted with. **Every beat is scroll-scrubbed** (owner's pick): a pure function of story position, so scrolling back rewinds it and there is no hidden state.
  - **Space:** the ship launches from Terra, weaves through a meteor field (blasting one) between Terra and Ember, and docks at each planet; the panel comes out of the docking point. Between Atlas and Glacia an enemy ship attacks, there's an exchange of fire, and it explodes, dropping a glowing cargo cube the ship tows to Glacia; Skills bursts out of the cube. Approaching Verdant, the antenna sends signal rings, a beam links it to the docked ship, and Contact transmits out of the antenna.
  - **Quest:** the hero is redrawn as a small knight (helmet with plume, cape, sword, shield) with walk, attack and block frames. Slime ambush before the village (three slimes, three slashes; About pops from the last slime). Treasure chest at the guild hall (lid opens, light rays; Projects flies out). Skeleton duel at the wizard tower (it rises from the ground, the hero blocks, then strikes; Skills rises from the bones). Dragon fight at the peak (the dragon swoops, breathes fire, the hero blocks with the shield, then leaps and strikes; the dragon flees; Contact pops out of its gold hoard). The hero stops walking while fighting.
  - **Panels:** each panel is hidden while the character travels, bursts from its source point as a small box, and grows in pixel-stepped frames to its docked spot over the last 0.14 stops before arrival. It stays docked through the stop and leaves at +0.55. The docked spots are the same as before (left column; bottom sheet in portrait). Under reduced motion it fades instead of flying. Focusing anything inside a hidden panel scrolls to its stop, so keyboard and screen-reader users never land on an invisible panel. No-canvas and no-JS show every panel in normal flow.
- **Dependencies:** Step 4
- **Acceptance criteria:** D1–D7 still pass. **D10:** at each stop the panel is fully docked (opacity 1, no transform), and 0.3 stops before each stop it's hidden. During each panel's emerge window its centre moves monotonically from the source point to the docked spot (probe at 8 samples). **D11:** each beat is visible in a screenshot at its key moment (meteor near miss, laser exchange, explosion, beam link; slime slash, chest open, skeleton crumble, dragon fire blocked), reviewed by the owner at the checkpoint. **D12:** scrubbing is deterministic: the same story position gives the same frame hash regardless of the direction you scrolled from (reduced-motion mode, so idle animation doesn't interfere).
- **Estimated size:** < 1 day AI time
- **Parallelism note:** serial

### Step 4c — Three more worlds (owner request, v6)
- **Scope:** The other three brainstorm concepts, built the same way as Step 4b (scroll-scrubbed beats, panels bursting from the world) and added to the switcher (keys 1–5).
  - **Level** (side-scroller): an original coder in a hoodie runs a level. He jumps a pit, stomps a bug (About), bumps three item blocks (Projects, from the last coin), lands on a platform of power-up crystals (Skills), jumps a spiky bot, and reaches a portal gate with fireworks (Contact).
  - **City** (sunrise to midnight): a skater ollies a hydrant, gets coffee at the café (About), watches an office tower light up floor by floor (Projects), and kickflips a puddle as a neon `</>` sign flickers on at dusk (Skills). Then he grinds a rail, and a phone booth rings at midnight (Contact). The sky, sun, moon, stars, window lights and streetlamps all follow the story position; the HUD is a clock.
  - **Machine** (vertical): Bit the robot is clicked by the cursor, dives through the address bar onto a page (About from the h1), and hops down the DOM tree to `<section>` (Projects). It zaps a bug on the event loop, rides the data bus into the CPU as the cores light up (Skills), then slides along the circuit traces to the network port, which streams packets (Contact).
- **Acceptance criteria:** D1–D7 and D10–D12 pass for all five themes; no regressions in Space or Quest.
- **Estimated size:** < 1 day AI time

### Step 5 — CHECKPOINT: owner picks the winner
- **Scope:** I present screenshots and a short summary of D1–D7 results. The owner scrolls both on desktop (`bun run dev`) and on their phone (`bun run dev --host`, same Wi-Fi). They pick a theme and list any changes. On the phone they open `?debug` and read the fps overlay (D5 on real hardware), and note anything broken in their phone's browser (D7b).
- **Inputs:** Step 4.
- **Outputs:** Decision and notes in `STATE/CURRENT.md` (D8).
- **Dependencies:** Step 4
- **Acceptance criteria:** D8.
- **Test approach:** Owner's judgment.
- **Estimated size:** owner's time
- **Parallelism note:** —

### Step 6 — Polish the winner into the real site
- **Scope:** Apply the owner's checkpoint notes. Add a pixel loading screen that waits for fonts, at most 1.5 s. Self-host the two fonts (`@fontsource/press-start-2p`, `@fontsource/vt323`) so there are no Google requests. Add favicon, page title, meta description, and an Open Graph image (a 1200×630 PNG rendered from the scene's own framebuffer by a small Bun script). Add a "skip the journey" link that jumps straight to the content. Add a `<noscript>` fallback that still shows all content. Expand `content.ts` so real projects drop in without code changes: image path, links and tags per project.
- **Inputs:** Step 5 decision.
- **Outputs:** Production-ready winning theme.
- **Dependencies:** Step 5
- **Acceptance criteria:** D1, D4–D7 still pass; Lighthouse mobile performance ≥ 90 locally on `vite preview`.
- **Test approach:** Re-run all browser probes; Lighthouse on `vite preview`.
- **Estimated size:** < 1 day
- **Parallelism note:** serial

### Step 7 — Split the two worlds (nothing gets deleted)
- **Scope:** Retire only the switcher, its CSS and the `?theme=` / localStorage logic. First, tag the two-theme prototype state as `prototype-v1`, so the switcher version can always be brought back. Then make the build a Vite multi-page app: `index.html` → the winning theme (the portfolio); `worlds/<other>/index.html` → the other theme as a standalone showcase page. It gets a small "← back to the portfolio" link and a short "how it's built" note (the framebuffer renderer, scroll-to-story mapping, no animation libraries), since it's now a portfolio piece in its own right. Both pages share `src/lib/` and `src/content.ts`. The showcase keeps the same five sections and placeholder content for now. Add a Projects card on the main site that links to it.
- **Inputs:** Step 6.
- **Outputs:** Two entries in one repo and one deploy: portfolio at `/`, showcase at `/worlds/<other>/`.
- **Dependencies:** Step 6. The showcase page gets Step 6's polish (fonts, meta, OG image, skip link, noscript) too, at its own size estimate.
- **Acceptance criteria:** D9 (both pages; main bundle free of the other scene); `bun run check` passes; switcher gone from both pages; the showcase's D2, D4, D6 and D7 probes still pass.
- **Test approach:** Per-entry build size report; grep of the main chunks; full browser scroll of both pages.
- **Estimated size:** < 2 hr
- **Parallelism note:** serial

### Step 8 — Deploy (CHECKPOINT: stop and ask before each push/deploy)
- **Scope:** With the owner's OK: create a private GitHub repo, push, connect to Vercel (framework preset Vite, build `bun run build`, output `dist`), deploy.
- **Inputs:** Step 7.
- **Outputs:** Live `*.vercel.app` URL.
- **Dependencies:** Step 7
- **Acceptance criteria:** D9: production URL loads in real Chrome with no console errors; Lighthouse mobile performance ≥ 90 and accessibility ≥ 95 on the live URL.
- **Test approach:** Real-Chrome check on the live URL; Lighthouse.
- **Estimated size:** < 1 hr
- **Parallelism note:** serial

---

## Decisions (frontloaded)

| # | Decision | Choice | Alternatives | Why |
|---|----------|--------|--------------|-----|
| 1 | Stack | React 18.3 + Vite 5.4 + TS 5.6, Bun | Next.js, Astro | Single page, no server rendering needed; Vite is the lightest React setup |
| 2 | Pixel art source | Code-drawn: procedural + sprite grids in TS | Aseprite sheets; Figma first | Owner's pick. Nothing to wait on, palettes are tweakable in code |
| 3 | Renderer | One low-res `Uint32Array` framebuffer per frame → `putImageData` → CSS scaled by a whole number with `image-rendering: pixelated` | Canvas 2D `fillRect` drawing; WebGL; DOM/CSS sprites | True pixels at any size, fast enough for ~60k pixels, no dependencies |
| 4 | Pixel budget | About 320 px across the long edge: scale = `max(2, round(longEdge / 320))` | Fixed 320×180 | Same pixel density in landscape and portrait |
| 5 | Scroll engine | Native scroll + own `useStory` hook + one rAF loop; story position kept in a ref (no React re-render per frame) | GSAP ScrollTrigger; Lenis; Framer Motion | Zero dependencies; the mapping is about 30 lines |
| 6 | Story mapping | `pos = k` exactly when section k's top reaches the viewport top, linear between | Progress over the whole page | Each stop lines up with its own panel |
| 7 | Section shape | 5 fixed sections, each `min-height: 170vh`, content panel `position: sticky` | Snap scrolling; one section per screen | Time on screen for each panel while the character travels |
| 8 | Portrait mode | Chosen by aspect ratio (`h > 1.1 × w`), not a width breakpoint. Scene on top, panel below | Width breakpoint at 768 | A rotated tablet behaves correctly |
| 9 | Mobile | Same journey in portrait | Static art under 768px | Owner's pick |
| 10 | Typography | Press Start 2P (headings, UI), VT323 (body); Google Fonts in the prototypes, self-hosted with @fontsource in Step 6 | Pixelify Sans, Silkscreen | Clear pixel look; VT323 stays readable at body sizes |
| 11 | Content | Single `src/content.ts` read by both themes; placeholder projects | Per-theme copy; MDX | Write once; owner swaps in real work later |
| 12 | Switcher | Fixed bottom-centre pill; click or press 1/2; `?theme=` URL param + localStorage; keeps your current section | Dropdown; separate URLs per theme | Owner asked for one-click switching |
| 13 | Switcher in production | Removed in Step 7. The other theme is **kept**, as its own showcase page at `/worlds/<name>/` in the same repo and deploy, linked from Projects; `prototype-v1` git tag preserves the switcher build | Delete the loser (v1–v2 plan); separate repo + separate Vercel project; keep the switcher | Owner, 2026-11-12: "I will probably add the loser to my portfolio as its own thing." Same repo shares `lib/` with no copying and needs one deploy; it can be split into its own repo later if it grows |
| 14 | Contact | `mailto:` link + GitHub/LinkedIn | Formspree form | Owner's pick; no backend |
| 15 | Reduced motion | Freeze idle animation (twinkle, bob, flap, smoke); keep scroll-driven travel, since the user controls it; no smooth-scroll | Disable the canvas entirely | Keeps the idea without motion the user didn't cause |
| 16 | Hosting | Vercel, `*.vercel.app` subdomain | Netlify; GitHub Pages | Owner's pick |
| 17 | Repo | Local git now; private GitHub repo created at the first deploy, with OK | Public repo; local only | Owner's pick |
| 18 | Unit tests | Vitest for pure maths (colour packing, framebuffer clipping, story mapping, quest path lookup) | No unit tests | Cheap insurance on the parts screenshots can't isolate |
| 19 | Browser tests | Real Chrome (Interceptor / Claude in Chrome), scripted probes + screenshots | Playwright | Owner's standing rule |
| 20 | Dev server port | 5180 | Vite default 5173 | Avoids clashing with other local Vite projects |
| 21 | Accessibility baseline | Canvas `aria-hidden`; all content in real HTML landmarks; one narration line per stop; nav is `<button>`s; skip link (Step 6) | Canvas-only text; `aria-live` HUD | Content and story stay readable to screen readers and search engines; a live region would chatter on every scroll |
| 22 | Panel backgrounds | Opaque fills | Translucent over the scene | Translucency makes contrast depend on whatever is behind the panel (RT I6) |
| 23 | Pixel scale | Integer in device pixels, with 8% hysteresis | Integer in CSS pixels | CSS-integer is uneven on 125%/150% Windows scaling (RT D4/I4) |
| 24 | Token homes | `src/tokens.css` for all DOM styling; each scene file's palette for its canvas | One JS token module feeding both | Two clear homes beat a bridge; canvas palettes are art, not UI tokens (RT I5) |
| 25 | Browser support | Chrome, Edge, Firefox (desktop); iOS Safari and Android Chrome via the owner's phone; desktop Safari = known gap | Full matrix with a cloud device lab | No Mac and no paid services in scope (RT I3) |

### Decisions deferred (with reason)

| # | Question | Trigger to revisit | Authority | Fallback |
|---|----------|--------------------|-----------|----------|
| 1 | Real project content, images and copy | Owner supplies it | Owner | Ship on placeholders |
| 2 | Custom domain | Owner asks | Owner | `*.vercel.app` |
| 3 | Performance ladder rungs 3–4 | D5 still fails after rungs 1–2 | Owner (they change the look) | Prototype ships to the checkpoint with the miss reported, not hidden |

---

## Building without stopping to ask

**Decide alone, noted in the commit:**
- File structure, names, refactors inside `src/`
- Palette hex values, sprite pixel layouts, animation speeds, parallax factors, section heights between 140–200vh
- Placeholder copy in `content.ts`
- Adding Vitest tests; dev-only probes
- Performance fixes that don't change how the scene looks at a glance

**Flag in `STATE/CURRENT.md` and keep going on the default:**
- Adding any runtime dependency (dev dependencies are decide-alone)
- A visual element the plan didn't name (e.g. adding a moon, a second NPC)
- Cutting a planned scene detail to hit D5 during the prototypes (record what was cut). After the Step 5 pick, any cut that changes the chosen look is stop-and-ask (RT I8)
- Any choice between two reasonable UX behaviours (e.g. what the HUD shows)

**Stop and ask:**
- Changing any row in the Decisions table
- Creating the GitHub repo, pushing, deploying, or anything touching the owner's accounts (Vercel, GitHub, domains)
- Spending money or signing up for a service
- Using any art, code, copy or character from the inspiration site or an existing game
- A `bun run check` gate or definition-of-done check still failing after one fix attempt (same rule as Stop #4)
- Performance ladder rungs 3–4
- The Step 5 checkpoint (theme pick) and Step 8 (deploy)

---

## Parallelism

Serial. AI time for Steps 1–4 is about 5–7 hours. Steps 2 and 3 are independent and could run in two worktrees, saving about 1.5 hours of wall clock, but setup, briefing and merging cost about 45 minutes, so net savings stay under 1 hour. Both themes also share `hooks.ts` and `pixel.ts`, which would invite merge conflicts.

---

## Test Plan

- **Unit testing framework:** Vitest (dev dependency), `src/**/*.test.ts`
- **Snapshot/visual:** Real-Chrome screenshots at the 5 section anchors × 2 viewports per theme, saved to `.notes/screenshots/` (gitignored), compared by eye at the checkpoint. No automated pixel diffing: the scene animates, so diffs would be noisy
- **End-to-end:** Real Chrome via scripted JS probes: section alignment (D2), switcher (D3), integer scale (D4), frame stats (D5), overflow (D6). Never Playwright
- **Accessibility/performance:** Lighthouse (Chrome DevTools) per theme at Step 4, on `vite preview` at Step 6, on the live URL at Step 8
- **CI/CD:** None in v0.1. `bun run check` = `tsc -b && vitest run && vite build`, run before every commit that closes a step and before every deploy. Vercel builds on push after Step 8

| Step | Tests added | Coverage level | When run |
|------|-------------|----------------|----------|
| 1 | `pixel.test.ts` (rgb, mix, rect clipping), `story.test.ts` (storyPos edges) | Comprehensive for these functions | Every step close |
| 2 | Space anchor screenshots, D4/D6 probes, console check | Spot check, 10 shots | Step close |
| 3 | `questPath.test.ts` (monotonic arc length, landmark anchors); quest screenshots, probes | Comprehensive for path; spot check visual | Step close |
| 4 | Switcher flow, frame stats, reduced motion, Lighthouse a11y | Full D1–D7 sweep | Step close |
| 6 | Re-run all probes; Lighthouse perf on preview | Full sweep | Step close |
| 7 | Size report, `rg` check | Spot | Step close |
| 8 | Live URL console + Lighthouse | Spot | After deploy |

---

## Risks & Fallbacks

| Risk | Likelihood | Impact | Mitigation | Trigger to abandon |
|------|------------|--------|------------|--------------------|
| Frame rate drops on phones. Unoptimised Space does ~115k noise calls per frame for the nebula alone, plus per-pixel planet maths (RT C1) | High | High | **Performance ladder**, rungs climbed in order: (1) bake static layers (sky+nebula per planet-pair, planet shading per size, quest world once), built in from the start; (2) re-render planet spin / animated landmarks every 4th frame; (3) lower pixel budget (~240 px long edge) on small screens; (4) static mode: one frame per section, no rAF loop. Rungs 1–2 are decide-alone; 3–4 need the owner | Stop #1 |
| iOS toolbar / orientation / bfcache restore break the canvas size or stop the loop (RT C5) | Med | Med | `visualViewport` + `orientationchange` listeners, 15% height-change dead zone, `pageshow` restart, pause while hidden (Step 1) | — |
| Real project screenshots get pixelated by global CSS (RT C7) | Was certain | Med | `image-rendering` scoped to `.scene-canvas` / `.pixel-art` (Step 1) | — |
| Sticky panels + 170vh sections feel like too much scrolling | Med | Med | Section height is a single CSS variable; tune at the checkpoint | — |
| Pixel fonts hurt readability for long text | Med | Med | VT323 for body at ≥ 20px; Press Start 2P only for headings and UI | Owner flags it at checkpoint → swap body font |
| Code-drawn hero/dragon looks crude | Med | Med | Spend sprite time on the characters; keep backgrounds procedural | Stop #3 |
| Theme switch leaks the old scene's rAF loop or listeners | Low | Med | Each theme owns its canvas hook with cleanup; `key` remounts; React StrictMode double-mount catches leaks in dev | — |
| Accidentally echoing the inspiration site or a real game | Low | High | Concept-only rule in Stop-and-ask; all sprites drawn fresh | — |

---

## User checkpoints

- [ ] Step 5: pick the winning theme on desktop and phone (D8)
- [ ] Step 8: approve repo creation, first push, and Vercel deploy

---

## Documentation update points

- After Step 1: `README.md` with run/check commands; `AGENTS.md` build section confirmed
- After Step 5: `STATE/CURRENT.md` records the winner; `DESIGN-MAP.md` labels which theme is the portfolio and which is the showcase (both stay)
- After Step 8: `README.md` gets the live URL and deploy notes

---

## Changelog

- v6 (2026-11-12): Step 4c, three more worlds (Level, City, Machine) built and verified; switcher now 1–5.
- v5 (2026-11-12): Step 4b added at the owner's request (interactive beats, panels burst from the world). Owner picks: scroll-scrubbed; all three Space beats; all four Quest beats incl. dragon fight; pop-out-then-dock panels. Built and verified (D10–D12 added).
- v1 (2026-11-12): created by PlanForge. Discovery and decisions from the owner's answers (code-drawn art, Vercel, placeholder projects, no deadline, prototype-only switcher, same journey on mobile, email + socials, private repo at first deploy).
- v2 (2026-11-12): cross-model red-team integrated (`REVIEWS/REVIEW-001-plan-redteam.md`, GPT-5.4). 7 critical, 8 important and 4 worth-considering findings, all adopted except as noted: C1 perf ladder + render budget, layer caching moved into Step 2; C2 reduced-motion bug fix; C3 per-mount scene state; C4 exact story-position restore; C5 viewport/bfcache handling; C6 landmarks + narration + labelled scroll region; C7 scoped `image-rendering`; I2/P3 deterministic D2–D6 probes; I3 browser support (decision 25); I4 device-pixel scale + hysteresis; I5 `tokens.css`; I6 opaque panels; I7 extra states in DESIGN-MAP; I8 one failure rule; W1/W2 hardening; W4 short-landscape + ultrawide sizes. **Partly rebutted:** I1. Estimates are AI-pace per PlanForge calibration; Steps 1 and 3 widened by 1 hr each, and the "no deadline" constraint means a slipped estimate costs nothing. **Rebutted:** W3. Every browser on every target device is little-endian; one `rgb()` comment documents it.
- v4 (2026-11-12): Steps 1–4 built. D2's probe sharpened (flagged in STATE): checked within ±0.05 of each stop, ≥ 90% visible. Probes run through a dev-only synchronous `__scene.step()` because Chrome throttles the automation tab to 1 fps. Edge/Firefox, NVDA, Lighthouse and DPR emulation moved to Step 6 (not claimed).
- v3 (2026-11-12): owner changed decision 13. The losing theme is kept as a standalone showcase page (`/worlds/<name>/`) instead of being deleted. Step 7 is now "split the two worlds"; D9 covers both pages; `prototype-v1` tag preserves the switcher build.
