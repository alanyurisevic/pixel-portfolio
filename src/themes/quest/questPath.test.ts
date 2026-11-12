import { describe, expect, it } from 'vitest'
import { trailAt, heroAt, TRAIL_Y0, TRAIL_Y1, WORLD_W, trailX, trailDistance } from './questPath'

describe('quest trail', () => {
  it('starts and ends where it should', () => {
    expect(trailAt(0).y).toBeCloseTo(TRAIL_Y0)
    expect(trailAt(1).y).toBeCloseTo(TRAIL_Y1, 0)
  })
  it('is monotonic in arc length and y', () => {
    let prev = trailAt(0)
    for (let u = 0.01; u <= 1; u += 0.01) {
      const p = trailAt(u)
      expect(p.y).toBeGreaterThan(prev.y)
      prev = p
    }
  })
  it('moves the hero an even distance per unit of story', () => {
    const d = (a: number, b: number) => Math.hypot(heroAt(b).x - heroAt(a).x, heroAt(b).y - heroAt(a).y)
    const steps = Array.from({ length: 40 }, (_, i) => d(i * 0.1, i * 0.1 + 0.1))
    const mean = steps.reduce((a, b) => a + b) / steps.length
    for (const s of steps) expect(Math.abs(s - mean) / mean).toBeLessThan(0.05)
  })
  it('stays inside the world with room for landmarks on its right', () => {
    for (let y = TRAIL_Y0; y <= TRAIL_Y1; y += 5) {
      expect(trailX(y)).toBeGreaterThan(40)
      expect(trailX(y) + 34 + 34).toBeLessThan(WORLD_W)
    }
  })
  it('distance is 0 on the trail', () => {
    for (let y = TRAIL_Y0; y <= TRAIL_Y1; y += 97) expect(trailDistance(trailX(y), y)).toBeCloseTo(0)
  })
})
