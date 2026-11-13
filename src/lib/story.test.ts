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

import { autoplayStart, autoplayStep, AUTOPLAY } from './story'
describe('autoplay', () => {
  it('travels, stops exactly on every text box, holds, and finishes on the last one', () => {
    let s = autoplayStart(0)
    expect(s.hold).toBe(AUTOPLAY.hold) // starting on the first box: read it first
    const stopsHeld: number[] = []
    let prev = 0, t = 0
    while (!s.done && t < 200) {
      s = autoplayStep(s, 1 / 60); t += 1 / 60
      expect(s.pos).toBeGreaterThanOrEqual(prev - 1e-9)
      prev = s.pos
      if (Math.abs(s.pos - Math.round(s.pos)) < 1e-9 && s.hold > 0 && !stopsHeld.includes(Math.round(s.pos))) stopsHeld.push(Math.round(s.pos))
    }
    expect(s.done).toBe(true)
    expect(s.pos).toBe(4)
    expect(stopsHeld).toEqual([0, 1, 2, 3, 4])
    // Whole tour: 4 stops of travel + 5 holds.
    expect(t).toBeCloseTo(4 / AUTOPLAY.speed + 5 * AUTOPLAY.hold, 0)
  })
  it('a big time step never skips a text box', () => {
    const s = autoplayStep({ pos: 0.95, hold: 0, done: false }, 1)
    expect(s.pos).toBe(1)
    expect(s.hold).toBeGreaterThan(0)
  })
  it('resuming between boxes does not hold', () => {
    expect(autoplayStart(1.4).hold).toBe(0)
  })
})
describe('autoplay consistency', () => {
  it('one long step equals many short ones (frame rate does not change the tour)', () => {
    let a = autoplayStart(0.3), b = autoplayStart(0.3)
    a = autoplayStep(a, 9)
    for (let i = 0; i < 900; i++) b = autoplayStep(b, 0.01)
    expect(a.pos).toBeCloseTo(b.pos, 6); expect(a.hold).toBeCloseTo(b.hold, 6)
  })
})
