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
}
