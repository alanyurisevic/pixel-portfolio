# Current State — pixel-portfolio

*Last updated: 2026-11-12 by Aria*

## Where we are

Steps 1–4 and 4b (interactive beats) are built and verified. Both prototypes run on `bun run dev` (http://localhost:5180, `?theme=space` / `?theme=quest`, switcher bottom-centre or keys 1/2). **Waiting on the owner for Step 5: pick the winner.**

## Active plan

[PLANS/pixel-portfolio.md](../PLANS/pixel-portfolio.md) (v5)

## Verification results (2026-11-12, real Chrome, DPR 1.5)

- D1: `bun run check` passes (tsc clean, 19/19 unit tests, build ~61 KB JS gzipped). No console errors or warnings across load, full scroll and theme switches.
- D2: stop on screen (≥ 90% visible), not under the panel, nav or switcher. 14/14 theme × size runs pass at 360×740, 390×844, 844×390, 768×1024, 1280×800, 1920×1080, 3440×1440.
- D3: switch at story position 2.403 lands at 2.403 in the other theme; reload keeps theme and position.
- D4: device pixels per art pixel is a whole number at every size above (DPR 1.5). Hysteresis unit-tested. DPR 1/2/3 not emulated (see below).
- D5: scene render time p95 0.4–4.1 ms across sizes (budget ≤ 4 ms desktop): Space at 1280×800 sits right at the line (3.6–4.1 ms). Frame time NOT measured: Chrome throttles the automation tab to 1 fps, so it needs the owner's `?debug` overlay on real hardware.
- D6: no horizontal overflow; at every stop the panel is fully on screen and clear of the switcher; HUD clear of the star map.
- D7: landmarks (header/nav/main), headings in order (no jumps), every section labelled, 5 narration lines, canvas `aria-hidden`, 10 tab stops in a sensible order. Reduced motion: 1 distinct frame out of 60 at 3 positions in both themes (22–60 without it). Contrast: 22/22 token pairs pass AA (lowest 7.12:1).

## Flagged (went with the default; review in a batch)

- **Vite 5.4 → 6.4.6, Vitest 2.1 → 4.1.12, plugin-react 4.3 → 4.7** for known security flaws; Vite 5 has no fixed release. This moves off "Vite 5.4" in the plan's decision 1. 2026-12-28
- **Security headers added in `vercel.json`** (content security policy, no framing, nosniff, referrer and permissions policies). Google Fonts is the only outside source allowed; anything else needs a CSP change there. 2026-12-28
- **Step 4b decisions I made (decide-alone / flag tier):** panels stay docked until +0.55 of a stop, then clear the stage for the next beat; the Skills panel in Space comes out of the cargo cube (the ship still docks at Glacia); the dragon fight ends with the dragon fleeing (not killed); Atlas → Glacia is the only battle, Ember → Atlas is a plain cruise. → alternatives: shorter docked time, a second battle, a defeated dragon.
- **Render spikes:** Space has occasional ~10 ms single frames when a planet re-renders its spin (p95 stays 2.4–3.9 ms). → default: accepted; alternative: re-render spin in slices.

- **Commit identity.** The first commit used the Windows git identity (work account + work email). For a personal portfolio you may want your personal identity; easy to rewrite before the first push. → default: left as is; alternative: set `user.email` in this repo and amend.
- **D2 check sharpened.** "Every scroll position" was impossible by design (the next planet flies in from off-screen). The probe now checks within ±0.05 of each stop, needing ≥ 90% of the stop visible and none of it under the panel, nav or switcher. → alternative: a stricter window with less travel between stops.
- **Quest world bake: ~400 ms one-off block** when the Quest theme loads (first frame only; scrolling afterwards renders in ~0.5 ms). → default: accepted for the prototype; alternative: bake in a Web Worker or in idle chunks in Step 6.
- **Space ringed planet** is cropped at the right edge on very wide screens (the rings run past the viewport; the sphere is fully visible). → default: accepted; alternative: shrink it on ultrawide.
- **Layout tweaks made by me** (decide-alone tier): star map moved from mid-right to a top-right row; switcher moves bottom-right on short landscape screens; Quest hero sits lower on screen (68% landscape, 36% portrait); portrait HUD hides distance and fuel; parchment stain circles removed.

## Not yet verified (needs tools or hardware I don't have here)

- Frame time / fps on real devices → owner's phone with `?debug` at the checkpoint
- DPR 1, 2, 3 emulation (needs DevTools device mode); iOS Safari / Android Chrome → owner's phone
- Lighthouse accessibility score; Edge and Firefox smoke pass; NVDA read-through → couldn't drive these from this session. Moved to Step 6, not claimed.

## Known broken / incomplete

- None blocking the checkpoint.

## Next session: pick up here

Owner scrolls both themes (desktop, plus phone via `bun run dev --host` with `?debug`) and picks the portfolio theme. Then Step 6.

## Step 4b verification (2026-11-12)

- `bun run check`: 28/28 unit tests (adds panel timing + quest beat timeline), types clean, build OK.
- D2 + D6 + D10 at 7 sizes × 2 themes: 14/14. Each panel is docked at its stop (opacity 1, no transform), hidden 0.3 before, starts at its source point, ends docked within 2px, never doubles back > 20%.
- D12: 39/39 scroll positions render identical frames from either direction, both themes.
- D11: contact sheets of every beat, in `C:\Users\alany\AppData\Local\Temp\claude-chrome-screenshots-UScS4d\` (screenshot-1794521533984-3, -1794521553412-4, -1794521584574-5, -1794521660638-7, -1794521679291-8). Owner reviews at the checkpoint.
- Keyboard: focusing a link inside a hidden panel travels to its stop and docks it.
- Console: no errors across load, full scrub both directions, and theme switch.
- Render: p95 0.5–3.9 ms; max single frame 11.4 ms (Space 1920×1080).

## Step 4c verification (2026-11-12): five worlds

- New themes: Level (key 3), City (key 4), Machine (key 5). Switcher now 1–5; under 900px wide it shows numbers plus the active theme's name.
- `bun run check`: 28/28 tests, types clean, build OK.
- D2 + D6 + D10 at 7 sizes × 5 themes: 35/35 (re-run for Space and Quest after the switcher got wider).
- D12: 39/39 positions identical from either scroll direction, in every theme.
- Render p95 at 1280×800: Space 3.7–4.5 ms (flag: just over the 4 ms budget on one run), Quest 0.6, Level 1.3, City 3.4, Machine 0.7.
- Contrast: 29 new token pairs pass AA after making the Level HUD dark-on-sky (was 2.52:1).
- Landmarks, heading order, labelled sections, narration lines: correct in all five. No console errors across key switching 1–5 and full scrubs.
- Contact sheets of every new beat: screenshot-1794523877908-9 through screenshot-1794523954094-15 in `C:\Users\alany\AppData\Local\Temp\claude-chrome-screenshots-UScS4d\`.
- Flags: Level/City portrait ground line raised to 38% height (a 360px phone put landmarks under the panel); Level hero framed at 70% across on landscape. The Space render p95 is over budget on one run; trim planet re-renders in Step 6 if the phone check agrees.

## Story chapters (PLANS/story-chapters.md), built 2026-11-12

- Space "The Signal": side view → cockpit (stops 2–3: hyperspace, asteroid storm, Atlas, drone fight, Glacia) → side view at Verdant with the aliens. Quest "The Blank Codex": map → side-view guild hall and tower (chest, skeleton duel, wizard's study) → map; the dragon yields and the blank Codex sits on its hoard.
- Switcher shows Space and Quest only (keys 1–2). Level/City/Machine still load via `?theme=level|city|machine`.
- New: caption bar while travelling, hidden story log per section, "Read as a page" toggle (bottom-left), 200vh sections for these two.
- Checks: `bun run check` 46/46 tests. D2+D6+D10 at 7 sizes × 2 worlds: 14/14. D12 39/39 both. D13 transitions reverse exactly 14/14 per world. D14 every caption reachable on screen and identical to the DOM log (11 Space, 12 Quest). D15 transition-window render p95 2.2 ms (Space) / 2.7 ms (Quest), elsewhere ≤ 2 ms. D18 read mode on/persist/off. D19 reduced motion = clean hard cut (screenshots). No console errors.
- Flags (decide-alone tier): cockpit dashboard screens sit on the right third so the yoke doesn't overlap them; cockpit planets arrive slightly lower than planned so they clear the nav on short landscape screens; the side-view ext battle and the map's chest/skeleton beats still exist but are now hidden behind Act II (kept, not deleted).
- Open: D17 (owner reads both stories end to end). Real-device fps via `?debug` still pending from before.

## Revision 2026-11-12: cockpit redesign, Quest zoom, paper scrolls

- Space cockpit: windshield now runs to ~90% height; angled side consoles; control stick (with gloves, fire/thumb buttons) in the middle; overhead light strip; amber corner beacons during hazards. Left console: radar, status lights, upgrade bay (Skills comes out of it). Right console: light grid, holo-projector (Projects comes out of its cyan cone), hazard-striped warning panel (WARN / JUMP / OK). The CARGO and crosshair screens are gone.
- Quest: rendered at 240 art pixels across (was 320), so everything is ~33% closer; portrait camera framing moved to 40% across. Text boxes are paper scrolls (parchment, wooden rollers, brass caps, styled scrollbar).
- Engine: panel content now scrolls in `.panel__body` so themes can decorate the panel box (all five worlds re-checked).
- Checks: 46/46 tests; D2+D6+D10 14/14 Space and 14/14 Quest; D12 39/39 both; D13 14/14 both; D14 all captions; D18 ok; hidden worlds 2 sizes each ok; no console errors. Render p95 at 1280×800: cockpit 3.3–3.8 ms (budget 4 ms, close), transitions 5 ms (budget 6 ms).
- Flags: the D2 probe now measures where a panel docks (transform cleared) rather than mid-burst; Quest stop 4's rect is now the hoard scene (Codex, gold, dragon) instead of the whole mountain, which at the closer zoom reaches under the quest log.

## Revision 2026-11-12: autoplay + curled paper scrolls

- Autoplay (Space and Quest): toolbar toggle (⟳ Autoplay); travels at 0.13 stops/s, holds 2.5 s on every text box (including the first), finishes on the last box and switches itself off. Pause/Resume button appears while it's on. Wheel, touch, scroll keys or a nav click pause it (the visitor takes over). Pure stepper `autoplayStep` in `lib/story.ts`, unit-tested (holds at all 5 boxes, never skips, frame-rate independent). Turning on Read-as-a-page stops autoplay.
- Toolbar: the design switcher, autoplay, pause and read-mode buttons now share one bottom bar (icons only under 1100px wide).
- Quest text boxes: parchment sheet with its top edge curled back and bottom edge curled up (spiral ends), replacing the wooden rollers.
- Checks: 50/50 tests; live autoplay run (holds at box, travels, pause holds, resume moves, wheel pauses, finishes at 4 and turns off); D2+D6+D10 14/14 both worlds; D12 39/39; D13 14/14; D14 all captions; D18 ok; no console errors.
- Flag: Space render p95 at 1280×800 measured 3.3–4.2 ms across runs (budget 4 ms). Real-device check with `?debug` will tell if it needs trimming.

## Revision 2026-11-12: Quest autoplay blur fix + pixel-art scrolls

- Cause of the "blur" (measured): at autoplay speed the Quest camera moved ~1 art px per frame; at Quest's 240-art zoom that is a whole-screen 8-device-px jump almost every frame (198 of 207), with occasional skipped frames, ~460 px/s. Space doesn't show it because its background drifts at fractional parallax speeds.
- Fix: sub-pixel camera (scenes draw on whole art pixels; `Scene.subpixel()` reports the remainder and Journey shifts the canvas by it in whole device pixels; canvas has a 1-art-px margin). Quest autoplay slowed to 0.09 stops/s (Space stays 0.13). Re-measured: an even 5–6 device px per frame, no 8 px jumps. Live check: canvas offsets move in 1-device-px steps.
- Quest text boxes: pixel-art parchment scroll drawn in code (`themes/quest/scrollArt.ts`) used as a CSS 9-slice border-image at 3 CSS px per art pixel: mottled tan paper, ragged dark outline, rolled cylinders top and bottom with hand-drawn curl caps (reference: owner's Pinterest pin "8 bit pixel art medieval paper scroll"). Paper colour now #f1c27e; 12/12 text contrast pairs pass AA.
- Checks: 50/50 tests; Quest 7/7 sizes, Space spot check 3/3; D12 39/39 both; no console errors.

## Revision 2026-11-12: Quest autoplay removed; scrolls redrawn to the reference

- Autoplay is Space-only (owner: Quest still looked blurry in motion even with the sub-pixel camera). Switching to Quest turns autoplay off; Quest's toolbar shows only Read-as-a-page. The sub-pixel camera stays (it smooths manual scrolling too).
- Scroll art redrawn after studying the reference at 5x: crisp single dark outline with notches and an aged band inside; cylinder rolls shaded light-top/dark-bottom with speckles; left end capped and sticking out past the paper, right end with the paper's edge curling up into the roll. Fixed: tan fallback background no longer shows outside the outline; the aged band no longer repeats as stripes across the tiled middle (it lives in the edge slices).
- Checks: 50/50 tests; Quest 7/7 sizes; Space spot check 2/2; D12 39/39 both; no console errors.

## 2026-11-12: Space and Quest are the keepers

- Level, City and Machine deleted at the owner's request (`git rm`; still in git history before this commit). Design picker keeps Space and Quest.
- Not public yet: `<meta name="robots" content="noindex, nofollow, noarchive">`, `public/robots.txt` (Disallow: /) and an `X-Robots-Tag` header for every path in `vercel.json`. Verified in the built `dist/`.
- Hosting: not deployed. Waiting on the owner (deploy, repo creation and push are stop-and-ask). `gh` is logged in as the owner's GitHub account; the Vercel CLI is not installed; the repo's commit email is the work address.

## Hosting (2026-11-12)

- GitHub: private repo `alanyurisevic/pixel-portfolio` (owner's personal account), `main` pushed at fe6be05. All commits authored as the owner's personal identity.
- This repo authenticates to GitHub through a repo-local credential helper that asks gh for the personal account's token (`gh auth token -u alanyurisevic`), so pushes work while gh's active account stays on the work login. No token is stored in config.
- Vercel: not connected yet. Owner imports the repo at vercel.com (signing in with the personal GitHub). `vercel.json` sets the build (bun) and the `X-Robots-Tag: noindex` header. After the first deploy: verify the header with `curl -I`, and the live page in Chrome.
