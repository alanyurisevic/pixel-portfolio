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
