import type { Frame } from './pixel'

export type SceneInput = {
  /** Story position, 0..n-1. */
  pos: number
  /** True when the user prefers reduced motion: freeze every time-driven effect. */
  reduced: boolean
}

export type Rect = { x: number; y: number; w: number; h: number }

/** A scene owns all of its mutable state. Create one per mount, never share. */
export interface Scene {
  render(f: Frame, t: number, dt: number, input: SceneInput): void
  /** Screen rect (art pixels) of the stop that matches the current story position. */
  stopRect(): Rect | null
  /**
   * Screen point (art pixels) the panel for stop k bursts out of: a docking
   * bay, a cargo cube, a chest, a defeated monster. Valid for the last render.
   */
  sourcePoint(k: number): Pt | null
  /**
   * Optional sub-pixel camera remainder (0..1 art px). The scene draws on whole
   * art pixels; the canvas is shifted by this fraction (in whole device pixels)
   * so a moving camera glides instead of jumping a full art pixel at a time.
   */
  subpixel?(): Pt
}

export type Pt = { x: number; y: number }

export const smooth = (a: number, b: number, v: number) => {
  if (b <= a) return v >= b ? 1 : 0 // guard zero-length ranges (RT I4)
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** 0..1 progress of v through [a, b], clamped. */
export const span = (a: number, b: number, v: number) => (b <= a ? (v >= b ? 1 : 0) : Math.max(0, Math.min(1, (v - a) / (b - a))))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// ===================== Views, shots and transitions =====================
/** A transition from view `a` to view `b` across story positions [from, to]. */
export type Transition<V extends string> = { from: number; to: number; a: V; b: V }

/**
 * Which view(s) to draw at pos. Outside every transition window one view is
 * live; inside a window both are, with `p` the 0..1 progress from a to b.
 */
export function viewAt<V extends string>(start: V, transitions: Transition<V>[], pos: number): { a: V; b: V | null; p: number } {
  let current = start
  for (const tr of transitions) {
    if (pos < tr.from) return { a: current, b: null, p: 0 }
    if (pos <= tr.to) return { a: tr.a, b: tr.b, p: span(tr.from, tr.to, pos) }
    current = tr.b
  }
  return { a: current, b: null, p: 0 }
}

/** Transitions must never touch a panel's enter window or the area around a stop (RT C1). */
export function transitionsAreSafe(transitions: { from: number; to: number }[]): boolean {
  return transitions.every((t) => {
    const k = Math.floor(t.from)
    return t.from >= k + 0.15 && t.to <= k + 0.8 && t.to > t.from
  })
}

// ===================== Story script =====================
/** One line of a world's story. `stop` marks the line shown in that stop's panel. */
export type StoryLine = { from: number; to: number; text: string; stop?: number }

/** The caption for a position (lines are sorted and don't overlap). */
export function captionAt(script: StoryLine[], pos: number): StoryLine | null {
  for (const l of script) if (pos >= l.from && pos < l.to) return l
  return null
}

/** Piecewise-linear keyframes [t, value]; clamps outside the first/last key. */
export type Keys = [number, number][]
export function keyed(keys: Keys, t: number): number {
  if (t <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [ta, va] = keys[i - 1], [tb, vb] = keys[i]
    if (t <= tb) return tb > ta ? va + (vb - va) * ((t - ta) / (tb - ta)) : vb
  }
  return keys[keys.length - 1][1]
}

/** A jump arc in local time: height goes h0 → h1 with a parabolic bump of `peak` on top. */
export type Jump = { t0: number; t1: number; h0: number; h1: number; peak: number }
/** Height above the floor at local time t, given a segment's jumps (sorted). Holds the last landing height between jumps. */
export function heightAt(jumps: Jump[], t: number, start = 0): number {
  let h = start
  for (const j of jumps) {
    if (t < j.t0) return h
    if (t <= j.t1) { const q = (t - j.t0) / (j.t1 - j.t0); return lerp(j.h0, j.h1, q) + j.peak * Math.sin(Math.PI * q) }
    h = j.h1
  }
  return h
}
/** True while a jump is in the air at local time t. */
export const airborne = (jumps: Jump[], t: number) => jumps.some((j) => t > j.t0 && t < j.t1)
