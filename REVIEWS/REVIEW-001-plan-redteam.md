<!-- Reviewer: OpenAI gpt-5.4-2026-03-05, 2026-11-12, cross-model red-team (PlanForge Phase 8 + 8.5) -->

# Pixel Portfolio Plan + Design Red-Team Findings
## Critical (must address before implementation)

- **C1 — Performance target is fantasy-land, and the plan understates the actual per-frame work.** Plan **Discovery/Riskiest part**, **D5**, **Step 4**, **Risks & Fallbacks** talk like this is a normal optimization pass. It isn’t. `renderSpace` does at least two full-screen passes every frame (sky + nebula) plus star layers plus up to 5 planet draws with `sqrt`, `atan2`, `sin`, `noise`, dithering, glow, and rings: `src/themes/space/spaceScene.ts::renderSpace`, `drawPlanet`, `drawRings`. At 320×180 that’s 57.6k pixels; the nebula alone does ~115k noise calls/frame. Add planet loops and you’re easily in the **200k+ expensive-pixel-ops/frame** range on desktop. On throttled mobile, D5’s “median ≤16.7ms, p95 ≤25ms” is very likely impossible without more drastic fallback modes. “One optimisation pass” (Stop #1) is not a real plan.

- **C2 — Reduced-motion is already broken in code.** D7 / Decision 15 says idle motion freezes. It does not. In `src/themes/space/spaceScene.ts::renderSpace`, ship bob uses `Math.sin(t * 2)` and flame flicker uses `((t * 20) | 0) % 2` even when `s.reduced` is true. You only freeze some motion by using `time = s.reduced ? 0 : t`; you then bypass it for the ship.

- **C3 — State leaks across theme switches / remounts.** `src/themes/space/spaceScene.ts` has module-level `let smoothVel = 0` and `let thrust = 0`. Those persist across mounts, theme switches, and StrictMode dev remounts. That means the Space scene can inherit stale motion state after switching away and back. This contradicts the plan’s confidence in **Risks & Fallbacks: “StrictMode double-mount catches leaks.”** It won’t catch module globals.

- **C4 — The “same section on theme switch” requirement is gameable and likely wrong in practice.** D3 says the switcher lands on the same section. The architecture only stores a section index (`App.tsx::section.current`) rather than exact scroll/story progress. `src/lib/hooks.ts::useStory` also sets active with `Math.round(story.current.pos)`, which flips section halfway through a segment, not at the anchor. You can “pass” D3 while visibly jumping to the wrong place within long 170vh sections.

- **C5 — iOS Safari and viewport-resize handling are mostly hand-waved.** The plan cites `100lvh` / `visualViewport` in **Risks & Fallbacks**, but `src/lib/hooks.ts::usePixelCanvas` uses only `window.innerWidth/innerHeight` and listens only to `resize`. No `visualViewport`, no `orientationchange`, no toolbar-collapse strategy, no `pageshow` handling for bfcache restore. This is exactly the failure mode you claimed to expect.

- **C6 — Accessibility claims are too shallow for a scroll-driven canvas site.** D7 is mostly “Lighthouse + tab pass,” which is weak. A screen-reader user gets real HTML, good — but the central “journey” is hidden because the canvas is `aria-hidden` and the HUD is planned as `aria-hidden` too. The site’s core metaphor becomes decorative noise for AT users. Also portrait mode introduces an internally scrolling panel (**DESIGN-MAP/Layout modes**) with no documented focus/landmark strategy.

- **C7 — Global CSS will break real project screenshots later.** `src/styles.css` applies `image-rendering: pixelated` to **all** `img, canvas`. Step 6 explicitly says real projects will get image paths. Those screenshots will be intentionally mangled unless every content image is exempted. This is a real shipped bug waiting to happen.

## Important (address during build)

- **I1 — Scope/time estimates are nonsense.** Step 2 “<2 hr”, Step 3 “<3 hr”, Step 4 “<2 hr” for custom renderers, layouts, responsiveness, accessibility, probes, and performance tuning is not realism; it’s self-deception. The plan says “no deadline” yet uses estimates that encourage rushing while claiming quality-first.

- **I2 — Acceptance criteria are easy to pass while broken.**  
  - D2: 20 screenshots can pass even if alignment is wrong between anchors or while scrolling.  
  - D4: `parseInt(canvas.style.width) === canvas.width * scale` proves almost nothing about actual crispness.  
  - D5: DevTools CPU throttle on desktop Chrome is not a phone.  
  - D6: `scrollWidth <= innerWidth` ignores clipped vertical content, focus-ring clipping, and switcher overlap.  
  - D7: Lighthouse 95 can coexist with miserable keyboard UX.

- **I3 — Browser coverage is missing where it matters.** The plan explicitly says “Testing in real Chrome, never Playwright” and never requires Safari/Firefox/Android Chrome. For a portfolio aimed at recruiters/clients, that’s reckless. “Real Chrome” is not a browser matrix.

- **I4 — `pixelScale()` creates resize cliffs.** `src/lib/pixel.ts::pixelScale` uses `Math.round(longEdge / 320)`. That creates sudden internal-resolution jumps near thresholds during resize/orientation changes. The visual can pop between scales with a 1px viewport change. D4 only checks integer scaling, not stability.

- **I5 — Design Map’s “single source of truth” claim is false.** `DESIGN-MAP.md` says each token has exactly one home. In reality, colors and sizing are duplicated across `src/styles.css`, `spaceScene.ts`, and inline values. `accent`/focus color is hard-coded in CSS, panel colors are separate literals, ship palette duplicates `ink`-ish colors, etc. There is no token system.

- **I6 — Contrast claims are unproven and partly invalidated by translucency.** `DESIGN-MAP/Tokens` claims the Space panel contrast is “well above AA,” but the panel fill is `rgba(5,8,22,0.85)` over an animated background. Effective contrast changes with whatever bright planet/nebula sits behind it. That is not a fixed AA-compliant pair.

- **I7 — Component/state coverage in the design map is incomplete.** `DESIGN-MAP/Components and states` omits loading, reduced-motion, internal-scroll focus state, long-title wrapping, external-link visited state, error/no-font fallback, and touch/no-hover behavior. “default/hover/focus” is not enough coverage for a production page.

- **I8 — The plan’s stop/autonomy rules are contradictory and too soft.** Stop #4 says stop after a check fails twice on the same cause; **Building without stopping to ask** says stop after one failed DoD check that one fix attempt didn’t clear. Which rule wins? Also “AI picks the fix” for performance cuts is too much autonomy when those cuts can materially alter the chosen aesthetic.

## Worth considering (defer or document)

- **W1 — `ThemeSwitcher` keyboard handler is under-filtered.** `src/components/ThemeSwitcher.tsx` ignores inputs/textareas only, not `select`, `contenteditable`, or assistive-tech shortcuts. Minor, but sloppy.

- **W2 — `usePixelCanvas` assumes `getContext('2d')` always succeeds.** `src/lib/hooks.ts::usePixelCanvas` non-null asserts both canvas and context. Rare failure, but crashy failure mode.

- **W3 — Big-endian and compositor assumptions are hidden.** `src/lib/pixel.ts::rgb` explicitly assumes little-endian `ImageData` packing. Probably fine on target devices, but it is still a hidden portability assumption.

- **W4 — The Design Map’s breakpoints are too one-dimensional.** Width checks at 360/390/768/1280/1920 ignore short heights, landscape phones, split-screen tablets, zoomed text, and ultrawide monitors. Aspect-ratio-only mode selection is not enough.

## Strengths the plan got right

- **S1** — Keeping content in real HTML and the canvas decorative is the correct baseline architecture.
- **S2** — Calling out performance as the core risk early is honest.
- **S3** — Using a pure function for story mapping and unit tests for framebuffer/math is sensible.
- **S4** — Removing prototype scaffolding after selection is good discipline.

## Plan elements to add or sharpen

- **P1** — Add a real browser/device matrix: iOS Safari, Android Chrome, Firefox, desktop Safari if available.
- **P2** — Add explicit fallback modes: lower render rate, static background, or canvas-off mode for reduced motion / low-end devices.
- **P3** — Replace screenshot-by-eye checks with deterministic probes for section alignment and visible panel overlap.
- **P4** — Define exact performance budgets per theme and per device class before building art details.
- **P5** — Create actual design tokens in code/CSS variables; stop pretending literals spread across files are a source of truth.
- **P6** — Add bfcache/pageshow, `visualViewport`, and orientation handling requirements.
- **P7** — Add accessibility acceptance for landmarks, skip link timing, nested scroll regions, and a non-animated usable mode — not just Lighthouse.
