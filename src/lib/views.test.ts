import { describe, expect, it } from 'vitest'
import { viewAt, transitionsAreSafe, captionAt, smooth, span, type StoryLine } from './scene'
import { Frame, dissolve, drawSpriteScaled } from './pixel'

describe('views and transitions', () => {
  const T: { from: number; to: number; a: 'ext' | 'cockpit'; b: 'ext' | 'cockpit' }[] = [
    { from: 1.15, to: 1.4, a: 'ext', b: 'cockpit' },
    { from: 3.55, to: 3.8, a: 'cockpit', b: 'ext' },
  ]
  it('picks the live view and transition progress', () => {
    expect(viewAt('ext', T, 0.5)).toEqual({ a: 'ext', b: null, p: 0 })
    expect(viewAt('ext', T, 1.275).p).toBeCloseTo(0.5)
    expect(viewAt('ext', T, 2)).toEqual({ a: 'cockpit', b: null, p: 0 })
    expect(viewAt('ext', T, 4)).toEqual({ a: 'ext', b: null, p: 0 })
  })
  it('rejects transitions that touch a stop or a panel enter window', () => {
    expect(transitionsAreSafe(T)).toBe(true)
    expect(transitionsAreSafe([{ from: 1.9, to: 2.1 }])).toBe(false)
    expect(transitionsAreSafe([{ from: 1.05, to: 1.3 }])).toBe(false)
  })
  it('zero-length ranges never produce NaN', () => {
    expect(smooth(1, 1, 0.5)).toBe(0)
    expect(smooth(1, 1, 2)).toBe(1)
    expect(span(2, 2, 2)).toBe(1)
    expect(Number.isNaN(span(2, 2, 1))).toBe(false)
  })
})

describe('dissolve', () => {
  it('is monotonic: once a pixel flips to b it stays b as progress rises', () => {
    const a = new Frame(16, 16), b = new Frame(16, 16), out = new Frame(16, 16)
    a.clear(1); b.clear(2)
    let prev = new Uint32Array(256).fill(1)
    let prevCount = 0
    for (let p = 0; p <= 1.0001; p += 0.02) {
      dissolve(out, a, b, p)
      for (let i = 0; i < 256; i++) if (prev[i] === 2) expect(out.data[i]).toBe(2)
      const count = out.data.filter((v) => v === 2).length
      expect(count).toBeGreaterThanOrEqual(prevCount)
      prevCount = count
      prev = out.data.slice()
    }
    expect(prevCount).toBe(256)
  })
})

describe('scaled sprites', () => {
  it('stays inside its scaled bounds', () => {
    const f = new Frame(40, 40)
    drawSpriteScaled(f, ['xx', 'xx'], { x: 9 }, 20, 20, 3)
    let minX = 99, maxX = -1
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) if (f.get(x, y) === 9) { minX = Math.min(minX, x); maxX = Math.max(maxX, x) }
    expect(maxX - minX + 1).toBe(6)
  })
})

describe('captions', () => {
  const S: StoryLine[] = [{ from: 0, to: 0.3, text: 'a', stop: 0 }, { from: 0.3, to: 0.6, text: 'b' }]
  it('finds the line for a position', () => {
    expect(captionAt(S, 0.1)?.text).toBe('a')
    expect(captionAt(S, 0.45)?.text).toBe('b')
    expect(captionAt(S, 0.9)).toBeNull()
  })
})
