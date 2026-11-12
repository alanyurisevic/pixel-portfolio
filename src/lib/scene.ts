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
}

export type Pt = { x: number; y: number }

export const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** 0..1 progress of v through [a, b], clamped. */
export const span = (a: number, b: number, v: number) => Math.max(0, Math.min(1, (v - a) / (b - a)))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
