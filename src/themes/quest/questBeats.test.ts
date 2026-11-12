import { describe, expect, it } from 'vitest'
import { heroTrailU, isHolding, eventProgress, EVENTS, WALK_KEYS } from './questBeats'

describe('quest beats', () => {
  it('hero is exactly at each stop at integer positions', () => {
    for (let k = 0; k < 5; k++) expect(heroTrailU(k)).toBeCloseTo(k / 4, 9)
  })
  it('hero has arrived and stands still from 0.94 of every segment', () => {
    for (let k = 0; k < 4; k++) for (let t = 0.94; t < 1; t += 0.01) {
      expect(heroTrailU(k + t)).toBeCloseTo((k + 1) / 4, 9)
      expect(isHolding(k + t)).toBe(true)
    }
  })
  it('never walks backwards', () => {
    let prev = -1
    for (let p = 0; p <= 4; p += 0.002) { const u = heroTrailU(p); expect(u).toBeGreaterThanOrEqual(prev - 1e-12); prev = u }
  })
  it('the hero holds still for the whole of each fight', () => {
    for (const e of Object.values(EVENTS)) {
      for (let q = 0.02; q < 0.98; q += 0.05) {
        const pos = e.seg + e.t0 + (e.t1 - e.t0) * q
        expect(isHolding(pos)).toBe(true)
        expect(eventProgress(e, pos)).toBeGreaterThan(0)
      }
    }
  })
  it('walk keys start at 0 and end at 1', () => {
    for (const keys of WALK_KEYS) { expect(keys[0]).toEqual([0, 0]); expect(keys[keys.length - 1]).toEqual([1, 1]) }
  })
})
