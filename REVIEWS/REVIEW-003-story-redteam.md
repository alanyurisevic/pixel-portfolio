<!-- Reviewer: OpenAI gpt-5.4-2026-03-05, 2026-11-12, cross-model red-team (PlanForge Phase 8 + 8.5) -->

# Story Chapters Plan Red-Team Findings
## Critical (must address before implementation)
- **C1 — The architecture is under-specified and likely brittle.** `PLANS/story-chapters.md` Step 1 bolts **views + shot lists + two-view compositing + caption scripts** onto an engine whose public contract is still just `Scene.render()`, `stopRect()`, `sourcePoint()` (`src/lib/scene.ts`, `Scene`). That API was fine for one linear camera; it is weak for “two views render at once” and for D16’s source-point guarantees during cockpit/interior transitions. Mid-dissolve, which view owns `sourcePoint(k)`? What does `stopRect()` mean when the subject is split across two views? This is exactly the kind of feature that turns into per-theme special cases.

- **C2 — The perf budget is gameable and probably not measuring the real cost.** D15 measures `__scene.step` (`src/components/Journey.tsx`, probe `step()`), which times `scene.render()` only. It excludes actual canvas upload/composite, browser paint, nav/panel DOM work, scroll handler cost, and ResizeObserver churn. A “pass” can still jank on real scrolling. Also, pixel math: at a modest 320×180 art buffer, transition mode is at least **two renders + one dissolve pass = ~172,800 pixel touches/frame**, or **~10.4M/sec at 60fps**, before sprite scaling, dither lookups, explosions, star streaks, and panel transforms. If backing resolution floats higher on tablets/high-DPR, this balloons fast.

- **C3 — Mobile Safari / resize behavior is basically unaddressed.** The plan raises sections to **200vh** and keeps scroll position as the sole source of truth (`src/lib/story.ts`, `storyPos`). On iOS Safari, URL bar collapse/expand changes `innerHeight` and `max` during scrolling, which can shift story position and flicker captions/panels/transitions. There is no acceptance criterion for: rotate mid-transition, dynamic viewport units (`svh/dvh`), pinch-zoom, or restoring from bfcache.

- **C4 — Accessibility is currently broken in the shipped pattern, and the plan adds more moving text without fixing it.** In `src/components/Journey.tsx`, panels are always in the accessibility tree even when visually hidden: `placePanels()` only changes `opacity/transform/data-phase`; it never sets `aria-hidden`/`inert`. Worse, `measure()` may set `tabIndex=0` on hidden scrollable panels. The comment “users never land on an invisible panel” is false. Screen readers can encounter all five regions out of sequence; keyboard users can tab into an opacity-0 panel. Adding caption bars and perspective dissolves on top of this is reckless.

- **C5 — The story feature is overfitted to the twist, not to recruiter behavior.** Both stories defer the real CTA to Contact: Space stop 4 (“client needs a builder”), Quest stop 4 (“write the next chapter”). Recruiters skim. Many will read About/Projects and bounce. So the narrative burden mostly becomes extra reading load between panels. “Distress call was a client” also risks reading as cheesy lead-gen, not a professional portfolio hook.

- **C6 — The schedule is fantasy.** Step 1 in “< 3 hr” includes engine view composition, a dither dissolve, scaled sprite helper, script data, caption UI, hidden logs, and tests. Step 2/3 in “< 1 day” each require substantial new art and animation: cockpit HUD, hands, rings, drone, explosion, aliens; plus quest hall, tower, wizard study, side-view knight walk/climb/attack/block. Then Step 5 claims a D1–D17 sweep at 7 sizes in < 2 hr. This is not a plan; it is wishful compression.

## Important (address during build)
- **I1 — D13/D14/D15 can all pass while the experience is bad.** D13 samples only 25/50/75% of transitions, so boundary popping at 0/100%, bad source anchoring, or one-frame flashes can slip through. D14 checks caption text set/order, not visibility duration, wrapping, contrast, clipping, or overlap. D15 benches synthetic single frames, not sustained real scroll on throttled mobile hardware.

- **I2 — Stop/rethink rules are too soft in the wrong places.** “Stop or rethink” only covers muddy cockpit art and perf after two ladder rungs. Missing triggers: unreadable captions, D10 source failures after perspective switch, iOS Safari instability, motion-sickness complaints, reduced-motion noncompliance, or owner confusion in skim mode. Conversely, “Flag and continue” for “any change to a script line’s meaning” is absurd; story meaning is the feature.

- **I3 — Real bug: nav highlighting switches early, contrary to the comment.** `src/lib/story.ts`, `activeSection(pos, n)` uses `Math.floor(pos + 0.15)`. That advances the highlighted section before its top actually arrives, despite the comment “switches as a section arrives.” If acceptance or probes rely on the comment, they will lie about state.

- **I4 — Real robustness bug: zero-length ranges can produce bad math.** `src/lib/scene.ts`, `smooth()` and `span()` divide by `(b - a)` with no guard. The plan introduces multiple author-defined transition windows and shot ranges; a typo or collapsed range can yield `NaN` and poison the render path.

- **I5 — `Journey` assumes `createScene` is referentially stable.** `src/components/Journey.tsx` uses `useMemo(createScene, [createScene])`. If parent code passes a fresh function per render, the whole scene state resets unpredictably. With StrictMode double-mount and dev churn, this is a real fragility point for a stateful renderer.

- **I6 — Quest’s narrative geometry is shaky.** In “The Blank Codex,” the path logic in `src/themes/quest/questBeats.ts` assumes one clean event window per segment (“fight or loot, then walk on”). Step 3 asks the same segments to absorb door transition, hall traversal, chest beat, tower traversal, zig-zag climb, skeleton duel, wizard study, then dissolve back out. That is a lot of semantic weight inside the same 5-stop scaffold.

- **I7 — Reduced motion is only half-treated.** The existing input supports `reduced` (`src/lib/scene.ts`, `SceneInput`), but the plan still centers dissolves, zoom-ins, horizon tilt, streaks, explosions, torch flicker, blinking dashboard lights. “Freeze every time-driven effect” is not enough when the main animation is **scroll-driven motion**. Reduced motion needs alternate cuts, not just frozen sparkles.

## Worth considering (defer or document)
- **W1 — Hidden worlds left reachable by URL are a QA trap.** Step 4 hides Level/City/Machine from the switcher but keeps `?theme=` access. That preserves dead-end code paths and multiplies regression surface without product value.

- **W2 — No explicit non-canvas / no-JS reading mode.** D14’s hidden logs are not a real fallback. They are invisible, decontextualized text. If the canvas fails or JS is off, does the portfolio still communicate sequence, CTA, and project identity?

- **W3 — Flash/safety is unmentioned.** “Explosion across the glass,” blinking HUD lights, torch flicker, and hyperspace streaks need a luminance/flash cap. This is not optional.

- **W4 — The two twists are tonally inconsistent.** Space is meta-commercial; Quest is earnest-fantasy. If only one world survives the Step 5 checkpoint, fine. If both are shown during review, the portfolio voice may feel scattered.

## Strengths the plan got right
- **S1 — It keeps the experience deterministic.** Pure scroll position driving story state is the right foundation for reversibility and testing.
- **S2 — It limits structural sprawl.** Keeping 5 sections avoids the obvious trap of adding more HTML stops.
- **S3 — It at least remembers HTML accessibility and DOM presence.** D14 and the hidden log idea are directionally better than canvas-only captions.
- **S4 — It identifies the actual hard part.** The cockpit pseudo-3D perf risk is correctly called out as the riskiest technical piece.

## Plan elements to add or sharpen
- **P1 — Add browser-specific acceptance:** iPhone Safari rotate mid-transition, URL-bar collapse, bfcache restore, DPR 2/3, reduced-motion enabled, StrictMode dev mount.
- **P2 — Redefine D15:** measure sustained live scroll FPS/jank and total frame cost, not just `scene.render()`.
- **P3 — Add an accessibility contract:** hidden panels must be `inert`/`aria-hidden`; captions need a readable non-animated equivalent; provide a “skip story / jump to sections” mode.
- **P4 — Strengthen stop rules:** stop if captions are skim-hostile, if CTA comprehension drops in a 30-second recruiter test, or if source/dock geometry breaks at any viewport.
- **P5 — Freeze a single source of truth for story copy.** Right now copy will exist in script data, `narration`, panels, and hidden logs. That is drift waiting to happen.
