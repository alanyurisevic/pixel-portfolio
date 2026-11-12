import { describe, expect, it } from 'vitest'
import { storyPos, scrollForPos, activeSection } from './story'

const tops = [0, 1000, 2000, 3000, 4000]
const max = 4300

describe('storyPos', () => {
  it('is 0 at the top and each k exactly at section k top', () => {
    expect(storyPos(0, tops, max)).toBe(0)
    tops.forEach((t, k) => expect(storyPos(t, tops, max)).toBe(k))
  })
  it('is linear between tops', () => {
    expect(storyPos(1500, tops, max)).toBeCloseTo(1.5)
    expect(storyPos(250, tops, max)).toBeCloseTo(0.25)
  })
  it('clamps past the end and before the start', () => {
    expect(storyPos(99999, tops, max)).toBe(4)
    expect(storyPos(-50, tops, max)).toBe(0)
  })
  it('makes the last stop reachable when its top is beyond max scroll', () => {
    expect(storyPos(3500, [0, 1000, 2000, 3000, 9000], 3500)).toBe(4)
  })
})

describe('scrollForPos', () => {
  it('inverts storyPos', () => {
    for (let y = 0; y <= 4000; y += 137) expect(scrollForPos(storyPos(y, tops, max), tops, max)).toBeCloseTo(y, 6)
  })
})

describe('activeSection', () => {
  it('switches as a section arrives, not halfway', () => {
    expect(activeSection(0.5, 5)).toBe(0)
    expect(activeSection(0.84, 5)).toBe(0)
    expect(activeSection(0.86, 5)).toBe(1)
    expect(activeSection(4, 5)).toBe(4)
  })
})

import { panelState } from './story'
describe('panelState', () => {
  it('docks exactly at every stop and hides 0.3 stops before', () => {
    for (let k = 0; k < 5; k++) {
      expect(panelState(k, k, 5).phase).toBe('docked')
      if (k > 0) expect(panelState(k, k - 0.3, 5).phase).toBe('hidden')
    }
  })
  it('first panel is visible on load, last never leaves', () => {
    expect(panelState(0, 0, 5).phase).toBe('docked')
    expect(panelState(4, 4, 5).phase).toBe('docked')
  })
  it('only one panel is docked at any position', () => {
    for (let pos = 0; pos <= 4; pos += 0.01) {
      const docked = [0, 1, 2, 3, 4].filter((k) => panelState(k, pos, 5).phase === 'docked')
      expect(docked.length).toBeLessThanOrEqual(1)
    }
  })
  it('enter progress rises monotonically in steps', () => {
    let prev = -1
    for (let pos = 1.86; pos < 1.98; pos += 0.005) {
      const s = panelState(2, pos, 5)
      expect(s.phase).toBe('enter')
      expect(s.p).toBeGreaterThanOrEqual(prev)
      prev = s.p
    }
  })
})
