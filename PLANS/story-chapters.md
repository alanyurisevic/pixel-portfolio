# Plan: Story Chapters for Space and Quest

**Status:** Done (built and verified 2026-11-12; D17 = owner read-through pending)
**Created:** 2026-11-12
**Author:** Owner + PlanForge (lightweight feature pass: Discovery, Draft, Decisions, Red-team)
**Parent plan:** `PLANS/pixel-portfolio.md` (this is Step 4d, before the Step 5 pick)

---

## Discovery

**What:** Give the two favourite worlds a real story with chapters, and break their straight-line feel with a change of perspective partway through: Space cuts into the ship's cockpit, Quest cuts into side-view interiors.

**For whom:** Same audience. The story is the hook that makes someone scroll to the end, and the end is the Contact panel.

**Problem:** Both worlds are one camera on one line. The beats are fun, but nothing ties them together, so it reads as a sequence of tricks rather than a journey.

**v0.1 wedge:** Each world gets a three-act story told in short log lines, one perspective switch out and back, and a payoff at Contact that turns the story into the call to action.

**Out of scope:** Sound, branching choices, playable controls, new stops (still exactly 5 sections), changes to the other three worlds beyond hiding them from the switcher.

**Constraints:** Everything stays scroll-scrubbed (a pure function of scroll position) and code-drawn. Original characters and story; nothing borrowed from existing games or films. Content stays real HTML. All existing checks (D1–D12) keep passing.

**Riskiest part:** The cockpit's pseudo-3D (stars, asteroids, planets and an enemy ship flying toward the camera) has to look good at ~320 art pixels wide and stay inside the frame budget, including during transitions, when two views render at once.

### Definition of done

| # | Done means | Check |
|---|---|---|
| D13 | Each world switches perspective and back exactly where the script says, and the switch is scrubbable (scroll back mid-transition and it reverses) | D12 probe extended across the transition windows: identical frames from both scroll directions; screenshots at 25/50/75% of each transition |
| D14 | The whole story is readable: every log line shows on screen at some scroll position, and every line also exists in the DOM (a visually hidden "log" per section, in story order) for screen readers and no-JS | Probe walks scroll positions and collects caption text; set equals the DOM log lines; DOM order matches script order |
| D15 | Transitions stay smooth: render p95 ≤ 6 ms during transition windows (two views drawn) and ≤ 4 ms elsewhere at 1280×800 | `__scene.step` bench restricted to each window |
| D16 | Panels still burst from in-world sources inside the cockpit and interiors (dashboard screens, chest, spellbook, hoard), and D10 passes at all 7 sizes | Existing D10 suite |
| D17 | The owner reads both stories end to end and they make sense without explanation | Owner, at the Step 5 checkpoint |
| D18 | The story never blocks a skimmer: a "Read as a page" toggle (in the header, keyboard reachable) shows all five panels in normal flow with no canvas or captions; the nav jumps to any stop; every panel stays content-first, with at most one story line on top | Probe: toggle on, all panels visible and static, no canvas; toggle state survives reload |
| D19 | Motion safety: under reduced motion every transition is a hard cut (no zoom, dissolve, tilt or streaks), and no effect flashes more than 3 times a second or covers more than a quarter of the screen in a bright flash (WCAG 2.3.1) | Reduced-motion probe across transition windows (frames switch in a single step); explosion frames checked for area and rate |

### Stop or rethink if
0. A caption line is on screen for less than 0.08 stops of scroll (too fast to read), or wraps past two lines at 360px. **AI stops and rewrites, flagged.**
1. The cockpit view looks muddy at phone width after one art pass (too little resolution for pseudo-3D). Owner decides: simplify the cockpit to a flat "windshield" parallax, or keep it desktop-only.
2. D15 misses after the perf ladder's first two rungs. Owner decides whether to shorten the transition windows.

---

## The stories

Both use the same skeleton: **Act I** (the world as it is now) → **Act II** (the new perspective) → **Act III** (back out, the payoff). A short caption bar shows the log lines while you travel between stops (when panels are hidden), so the story never stops.

### Space: "The Signal"

You're a pilot answering a faint call for help from the edge of the system. It turns out the "distress call" is a client who needs a builder.

| Stop | Act / view | What happens | Panel bursts from |
|---|---|---|---|
| 0 Home (Terra) | I · side view | Launch. *"Pilot, cleared for launch. And... we're picking up a faint signal from the outer system."* | Docking port (as now) |
| → | I · side view | Meteor field, one rock blasted (as now). *"Debris ahead. Hold steady."* | — |
| 1 About (Ember) | I · side view | Dock at the Ember outpost. *"Ember outpost: identify yourself, pilot."* | Docking port: the pilot's dossier |
| → | **transition in** | *"Signal locked. Engaging hyperdrive."* The camera pushes in on the canopy and dissolves into the cockpit. | — |
| → | II · cockpit | Hyperspace streaks, then an asteroid storm flying at the windshield. The pilot weaves (the horizon tilts) and blasts one rock. | — |
| 2 Projects (Atlas) | II · cockpit | Atlas fills the windshield, its rings sweep overhead. *"Passing Atlas. Cargo manifest: everything I've built."* | The dashboard's center screen (the manifest) |
| → | II · cockpit | A rogue drone swings in front: target lock, laser exchange, it explodes across the glass. *"Salvage recovered."* | — |
| 3 Skills (Glacia) | II · cockpit | Glacia glows in the windshield while the systems upgrade. | The targeting computer screen |
| → | **transition out** | *"Dropping out of hyperspace. Signal source: the Verdant relay."* Pull back out of the cockpit to the side view. | — |
| 4 Contact (Verdant) | III · side view | Dock at Verdant. Little green aliens wave from the relay. *"We've been calling for weeks. We need someone who builds things."* | The antenna, transmitting. Last line: *"Channel open. Your move."* |

### Quest: "The Blank Codex"

A raven brings news that the Codex of Making has been stolen. The trail leads through the village, the guild hall and the wizard's tower to the dragon. The twist: the dragon wasn't stealing the Codex, it was guarding it, and its pages are blank. Someone has to write the next chapter.

| Stop | Act / view | What happens | Panel bursts from |
|---|---|---|---|
| 0 Home (cottage) | I · top-down | A raven lands at the cottage. *"The Codex of Making is gone. Follow the trail."* | Cottage door |
| → | I · top-down | Slime ambush (as now). | — |
| 1 About (village) | I · top-down | Villagers point the way. | Last slime: the knight's character sheet |
| → | **transition in** | The knight walks through the guild hall door; the overworld dissolves into a side view of the hall. | — |
| 2 Projects (guild hall) | II · side view | A long hall of banners and a trophy wall; the chest opens. *"Every trophy, a finished quest."* | The chest |
| → | II · side view | Out the back door, straight into the tower. Climb the spiral stairs (zig-zag landings); a skeleton guardian blocks a landing (the duel, now side-on). | — |
| 3 Skills (tower top) | II · side view | The old wizard's study at the top. A spellbook flies open. *"Take these. You'll need them."* | The spellbook |
| → | **transition out** | Out onto the tower balcony; dissolve back to the top-down map, now at the mountains. | — |
| 4 Contact (dragon peak) | III · top-down | The dragon fight (as now), but the dragon yields: *"I didn't steal it. I was guarding it. Its pages are blank."* | The Codex on the hoard. Last line: *"Let's write the next chapter."* |

---

## Engine contract (red-team C1, I6)

- A scene = **views** + a **shot list** `[{ view, from, to }]` with **transition windows** `[{ from, to, a, b }]`. Each view keeps its own camera and timeline (Quest's interior path is a separate timeline, so the 5-stop overworld walk is untouched).
- **Transitions only live in [k + 0.15, k + 0.8]**, never in a panel's enter window [k − 0.14, k] or near a stop. So `sourcePoint(k)` and `stopRect()` always come from exactly one view, and D2/D10 are unaffected. A unit test enforces this for every shot list.
- Inside a window both views render to their own frames; the dissolve composes them with an ordered-dither threshold. Outside a window only one view renders.
- `smooth()`/`span()` guard against zero-length ranges (I4). `createScene` must be module-level (I5; dev warning if it changes).
- **One source of truth for story copy** (P5): `story.ts` per world holds every line. It drives the caption bar, each panel's story line and the hidden log, so they can't drift.

## Implementation Order

### Step 1 — Engine: views, transitions, captions (shared)
- **Scope:** (a) A scene can be made of **views** (exterior, cockpit, interior…) with a **shot list** of position ranges. Inside a transition window both views render into their own frames, and a scrubbed **pixel-dissolve** composes them, using an ordered-dither threshold that rises with progress, so pixels flip in a stable pattern. (b) A nearest-neighbour **scaled sprite** helper with scale quantised to 0.25 steps, for things flying at the camera. (c) **Story script** data per world: `{ pos: [from, to], speaker?, text }[]`. (d) **Caption bar** in HTML (`aria-hidden`), shown only while no panel is docked, displaying the line for the current position. (e) Each section gets a visually hidden **log** list (`<ol class="visually-hidden">`) with its lines in order.
- **Acceptance:** unit tests for the shot list (`viewAt(pos)` and transition progress), the dissolve mask (monotonic: a pixel that has flipped never flips back as progress rises), scaled sprite bounds, and caption lookup. D14 for the script data.
- **Size:** < 1 day

### Step 2 — Space: "The Signal"
- **Scope:** Script lines. Exterior Act I stays as is (meteors stay exterior). **Cockpit view:** a frame with canopy struts, a dashboard across the bottom ~32% (three screens, gauges and blinking lights, the pilot's gloved hands on the yoke), and a windshield showing: a perspective starfield (stars streak when moving fast), hyperspace streaks, an asteroid storm (dithered rocks scaled by distance, one blasted), Atlas growing to fill the glass with rings sweeping past, the rogue drone (scaled enemy sprite with target lock brackets), lasers from the canopy corners, an explosion, and Glacia. A slight horizon tilt while dodging. Panel sources: the manifest and targeting screens. **Transitions:** in (zoom on the canopy, then dissolve) at stop 1 + 0.15 → +0.35; out at stop 3 + 0.55 → +0.8, landing back in the side view near Verdant. **Act III:** the aliens on the relay (small original sprites) and the beam (as now).
- **Layout:** the dashboard sits at the bottom in landscape. In portrait, the panel covers the bottom half, so the cockpit layout puts the dashboard screens at the top of the visible area. Stop rects for D2 are the windshield subject (the planet/drone) and the source screen.
- **Size:** 1–2 days

### Step 3 — Quest: "The Blank Codex"
- **Scope:** Script lines; the raven at the cottage; dragon-yields ending and the Codex on the hoard. **Side-view interiors:** the guild hall (stone walls, banners, trophy wall, torches with scrubbed flicker, the chest) and the tower (stacked floors joined by zig-zag stair landings, the skeleton duel on one landing, the wizard's study with a spellbook at the top). The camera scrolls along the hall, then up the tower. A new side-view knight set: walk, climb (stairs), attack, block. **Transitions:** door dissolve into the hall just after stop 1 (+0.7 → +0.9), and the balcony dissolve back to the map at stop 3 + 0.55 → +0.8. The overworld trail itself is unchanged; the camera simply jumps from the tower to the mountain foot during the dissolve.
- **Size:** 1–2 days

### Step 4 — Switcher, length, polish
- **Scope:** Add the "Read as a page" toggle (D18). Fix the `activeSection` comment (I3). The switcher shows only Space and Quest (keys 1–2). Level, City and Machine stay in the code and still load via `?theme=level|city|machine`. Section height for these two goes from 170vh to 200vh, so the extra acts have room. Narration lines are replaced by each stop's story line.
- **Size:** < 2 hr

### Step 5 — Verify
- **Scope:** D1–D17 sweep at the 7 sizes. Contact sheets: every script line plus 25/50/75% of each transition. Update `STATE/CURRENT.md`. Commit.
- **Size:** < 1 day

Then back to the parent plan's **Step 5 checkpoint**: pick the portfolio world (the other stays as a showcase).

---

## Decisions (frontloaded; owner can override)

| # | Decision | Default | Alternatives |
|---|---|---|---|
| 1 | Where the perspective switches | Space: cockpit for stops 2–3. Quest: interiors for stops 2–3 | Cockpit for the whole middle only in desktop; switch at different stops |
| 2 | Transition style | Scrubbed pixel dissolve (ordered dither), plus a short zoom on the canopy/door before it | Hard cut; iris wipe; scanline wipe |
| 3 | How the story is told | Short log lines in a caption bar while travelling, plus each stop's line in its panel | Speech bubbles in the scene; chapter title cards only |
| 4 | Story twist | Space: the signal is a client who needs a builder. Quest: the dragon guards a blank Codex | Straight hero story with no twist |
| 5 | Other three worlds | Hidden from the switcher, kept in code, reachable by URL | Delete; keep in the switcher |
| 6 | Scroll length | 200vh per section for these two | Keep 170vh |
| 7 | Pilot / knight identity | Uses the name from `content.ts` ("Alan") in a few lines | Nameless "Pilot" / "the Knight" |

## Building without stopping to ask
- **Decide alone:** sprite art, palettes, exact timing inside each act, camera framing, caption wording polish within the script's meaning.
- **Flag and continue:** any cut to a beat to meet D15, wording polish, or a small story element the plan didn't name (a prop, a background detail).
- **Stop and ask:** changing a line's meaning, the story outline, the twist, which stops switch perspective, or deleting anything.

## Parallelism
Serial. Steps 2 and 3 are independent, but both depend on Step 1's engine, and a review of the whole is cheaper than merging two worktrees. Estimated AI time ~3–5 days serial (red-team C6: the first estimate was too tight).

## Changelog
- v3 (2026-11-12): built. All steps done; D13–D16, D18, D19 verified (see STATE/CURRENT.md). D17 (owner reads both stories) open.
- v1 (2026-11-12): drafted by PlanForge from the owner's request ("change of setting or perspective… inside the cockpit… a cohesive narrative, perhaps even a story").
- v2 (2026-11-12): cross-model red-team integrated (`REVIEWS/REVIEW-003-story-redteam.md`). Adopted: C1 engine contract (transitions kept out of panel windows; one source of truth for copy), C5 skim-friendliness (D18 "Read as a page"), C6 honest estimates, I1 caption readability stop rule, I2 script meaning is stop-and-ask, I3/I4/I5 small fixes, I6 separate interior timelines, I7 + W3 motion safety (D19). Partly rebutted: C2 (render-only bench stays, but real-device fps from the owner's phone `?debug` is the D15 authority), C3 (lvh sizing, toolbar dead zone and bfcache restart already shipped in Step 1; a rotate-mid-transition probe is added to Step 5), C4 (focusing a hidden panel already travels to and docks it, verified 2026-11-12; D18 adds the plain reading mode). Open for the owner: the tone of the twists (C5, W4).
