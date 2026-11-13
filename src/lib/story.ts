// Pure scroll <-> story mapping, kept free of the DOM so it can be unit tested.
//
// `tops` are the sections' offsetTop values, `max` the largest scrollY the page
// allows. Story position k (0..n-1) is reached exactly when section k's top
// arrives at the top of the viewport; between two tops it moves linearly. Any
// top beyond `max` is clamped, so the last stop is always reachable.

function clampedTops(tops: number[], max: number): number[] {
  const out = tops.map((t) => Math.max(0, Math.min(t, max)))
  // Keep them non-decreasing even if layout is momentarily odd.
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1])
  return out
}

export function storyPos(scrollY: number, tops: number[], max: number): number {
  const n = tops.length
  if (n < 2) return 0
  const t = clampedTops(tops, max)
  if (scrollY <= t[0]) return 0
  for (let k = 0; k < n - 1; k++) {
    const a = t[k], b = t[k + 1]
    if (scrollY < b) return b > a ? k + (scrollY - a) / (b - a) : k + 1
  }
  return n - 1
}

export function scrollForPos(pos: number, tops: number[], max: number): number {
  const n = tops.length
  if (n < 2) return 0
  const t = clampedTops(tops, max)
  const p = Math.max(0, Math.min(n - 1, pos))
  const k = Math.min(n - 2, Math.floor(p))
  return t[k] + (t[k + 1] - t[k]) * (p - k)
}

/** Which nav item to highlight: switches once a section is 85% of the way in (pos + 0.15), not halfway. */
export function activeSection(pos: number, n: number): number {
  return Math.max(0, Math.min(n - 1, Math.floor(pos + 0.15)))
}

/** When a stop's panel emerges, sits docked, and leaves (story-position units). */
export const PANEL_TIMING = { enterFrom: 0.14, enterTo: 0.02, exitFrom: 0.55, exitTo: 0.68, steps: 6 }

export type PanelState = { phase: 'hidden' | 'enter' | 'docked' | 'exit'; p: number }

/**
 * Panel k's state at story position pos (n stops). Scroll-scrubbed: a pure
 * function, so scrolling back plays it in reverse. The first panel is docked
 * from the start; the last one never leaves. `p` is quantised into a few
 * steps so the motion reads as pixel-art frames rather than a smooth tween.
 */
export function panelState(k: number, pos: number, n: number): PanelState {
  const T = PANEL_TIMING
  const q = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * T.steps) / T.steps
  const a = k - T.enterFrom, b = k - T.enterTo
  if (k > 0 && pos < a) return { phase: 'hidden', p: 0 }
  if (k > 0 && pos < b) return { phase: 'enter', p: q((pos - a) / (b - a)) }
  if (k === n - 1 || pos < k + T.exitFrom) return { phase: 'docked', p: 1 }
  if (pos < k + T.exitTo) return { phase: 'exit', p: q((pos - (k + T.exitFrom)) / (T.exitTo - T.exitFrom)) }
  return { phase: 'hidden', p: 0 }
}

// ===================== Autoplay =====================
/** Autoplay pace: story stops per second while travelling, and seconds to hold at each text box. */
export const AUTOPLAY = { speed: 0.13, hold: 2.5 }
export type AutoplayState = { pos: number; hold: number; done: boolean }

/** Start (or resume) at a position: if we're sitting on a text box, hold there first. */
export function autoplayStart(pos: number): AutoplayState {
  const onStop = Math.abs(pos - Math.round(pos)) < 1e-3
  return { pos, hold: onStop ? AUTOPLAY.hold : 0, done: pos >= 4 - 1e-6 && onStop }
}

/**
 * Advance autoplay by dt seconds: travel at a steady pace, stop exactly on the
 * next text box, hold there, then carry on. Finishes after holding on the last.
 */
export function autoplayStep(s: AutoplayState, dt: number, n = 5, speed = AUTOPLAY.speed): AutoplayState {
  if (s.done) return s
  let { pos, hold } = s
  let t = dt
  while (t > 0) {
    if (hold > 0) {
      const used = Math.min(hold, t)
      hold -= used; t -= used
      if (hold <= 0 && pos >= n - 1 - 1e-6) return { pos: n - 1, hold: 0, done: true }
      continue
    }
    const next = Math.min(n - 1, Math.floor(pos + 1e-6) + 1)
    const need = (next - pos) / speed
    if (need > t) { pos += t * speed; t = 0 }
    else { pos = next; t -= need; hold = AUTOPLAY.hold }
  }
  return { pos, hold, done: false }
}
