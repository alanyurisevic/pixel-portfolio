// The Quest's story beats as pure functions of story position (unit tested).
// Within each segment k→k+1 (local time t in 0..1) the hero walks, stops to
// fight or loot, then walks on. Everything is scroll-scrubbed: no state.

import { span } from '../../lib/scene'
import { STOP_COUNT } from './questPath'

/** Keyframes [t, walkFraction] per segment; between keys walk is linear. A flat pair is a hold. */
export const WALK_KEYS: [number, number][][] = [
  [[0, 0], [0.55, 0.82], [0.86, 0.82], [0.94, 1], [1, 1]], // slime ambush before the village
  [[0, 0], [0.82, 1], [1, 1]], // chest at the guild hall
  [[0, 0], [0.5, 0.84], [0.88, 0.84], [0.94, 1], [1, 1]], // skeleton duel before the tower
  [[0, 0], [0.42, 1], [1, 1]], // dragon fight at the peak
]

/** Fight / loot windows per segment, in local time. */
export const EVENTS = {
  slimes: { seg: 0, t0: 0.55, t1: 0.86 },
  chest: { seg: 1, t0: 0.84, t1: 0.97 },
  skeleton: { seg: 2, t0: 0.5, t1: 0.88 },
  dragon: { seg: 3, t0: 0.45, t1: 0.97 },
} as const

export function segmentOf(pos: number): { k: number; t: number } {
  const p = Math.max(0, Math.min(STOP_COUNT - 1, pos))
  const k = Math.min(STOP_COUNT - 2, Math.floor(p))
  return { k, t: p - k }
}

export function walkFraction(k: number, t: number): number {
  const keys = WALK_KEYS[k]
  for (let i = 1; i < keys.length; i++) {
    const [ta, wa] = keys[i - 1], [tb, wb] = keys[i]
    if (t <= tb) return tb > ta ? wa + (wb - wa) * ((t - ta) / (tb - ta)) : wb
  }
  return 1
}

/** Hero's position along the whole trail, 0..1. Exactly k/(n-1) at every stop. */
export function heroTrailU(pos: number): number {
  const { k, t } = segmentOf(pos)
  return (k + walkFraction(k, t)) / (STOP_COUNT - 1)
}

/** Progress (0..1) through an event's window at this story position; <0 before it, >1 after. */
export function eventProgress(e: { seg: number; t0: number; t1: number }, pos: number): number {
  const local = pos - e.seg
  if (local < e.t0) return -1
  if (local > e.t1) return 2
  return span(e.t0, e.t1, local)
}

/** Is the hero standing still (holding) at this story position? */
export function isHolding(pos: number): boolean {
  const { k, t } = segmentOf(pos)
  const keys = WALK_KEYS[k]
  // Holding if ANY flat interval covers t (so the boundary between walking and holding counts as holding).
  return keys.some((kb, i) => i > 0 && t >= keys[i - 1][0] && t <= kb[0] && keys[i - 1][1] === kb[1])
}
