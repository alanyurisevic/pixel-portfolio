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

/** Which nav item to highlight: switches as a section arrives, not halfway. */
export function activeSection(pos: number, n: number): number {
  return Math.max(0, Math.min(n - 1, Math.floor(pos + 0.15)))
}
