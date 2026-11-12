// The winding trail through the Quest world, as pure maths (unit tested).
// The trail always heads "down" the map, so it's a function x = trailX(y);
// position along it is by arc length, so the hero walks at an even pace.

export const WORLD_W = 480
export const WORLD_H = 1420 // room below the trail end so the camera never clamps at Dragon Peak
export const TRAIL_Y0 = 56
export const TRAIL_Y1 = 1170
export const STOP_COUNT = 5

export function trailX(y: number): number {
  return 300 + Math.sin(y / 110) * 55 + Math.sin(y / 37 + 1) * 15
}

/** dx/dy of the trail. */
export function trailSlope(y: number): number {
  return Math.cos(y / 110) * (55 / 110) + Math.cos(y / 37 + 1) * (15 / 37)
}

/** Approximate distance from (x, y) to the trail (exact enough for painting it). */
export function trailDistance(x: number, y: number): number {
  if (y < TRAIL_Y0) return Math.hypot(x - trailX(TRAIL_Y0), y - TRAIL_Y0)
  if (y > TRAIL_Y1) return Math.hypot(x - trailX(TRAIL_Y1), y - TRAIL_Y1)
  const s = trailSlope(y)
  return Math.abs(x - trailX(y)) / Math.sqrt(1 + s * s)
}

export type TrailPoint = { x: number; y: number; tx: number; ty: number }

/** Cumulative arc length sampled every 1px of y. */
const lengths: number[] = (() => {
  const out = [0]
  let prevX = trailX(TRAIL_Y0)
  for (let y = TRAIL_Y0 + 1; y <= TRAIL_Y1; y++) {
    const x = trailX(y)
    out.push(out[out.length - 1] + Math.hypot(x - prevX, 1))
    prevX = x
  }
  return out
})()

export const TRAIL_LENGTH = lengths[lengths.length - 1]

/** Point at fraction u (0..1) of the trail's length, with unit tangent. */
export function trailAt(u: number): TrailPoint {
  const target = Math.max(0, Math.min(1, u)) * TRAIL_LENGTH
  let lo = 0, hi = lengths.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (lengths[mid] < target) lo = mid
    else hi = mid
  }
  const seg = lengths[hi] - lengths[lo] || 1
  const y = TRAIL_Y0 + lo + (target - lengths[lo]) / seg
  const s = trailSlope(y)
  const m = Math.sqrt(1 + s * s)
  return { x: trailX(y), y, tx: s / m, ty: 1 / m }
}

/** Where the hero stands for a story position (0..STOP_COUNT-1). */
export function heroAt(pos: number): TrailPoint {
  return trailAt(pos / (STOP_COUNT - 1))
}
