import { describe, expect, it } from 'vitest'
import { Frame, rgb, mix, pickScale, glow, GLOW_ALPHA } from './pixel'

describe('colour packing', () => {
  it('packs #rrggbb as little-endian ABGR with full alpha', () => {
    expect(rgb('#112233')).toBe(0xff332211)
  })
  it('mix hits both ends and the midpoint', () => {
    const a = rgb('#000000'), b = rgb('#ff8040')
    expect(mix(a, b, 0)).toBe(a)
    expect(mix(a, b, 1)).toBe(b)
    expect(mix(a, b, 0.5)).toBe(rgb('#804020'))
  })
  it('glow keeps the colour and marks the alpha', () => {
    const g = glow(rgb('#abcdef'))
    expect(g >>> 24).toBe(GLOW_ALPHA)
    expect(g & 0xffffff).toBe(rgb('#abcdef') & 0xffffff)
  })
})

describe('Frame', () => {
  it('rect clips to the frame on every side', () => {
    const f = new Frame(4, 3)
    f.rect(-2, -2, 10, 10, 7)
    expect(Array.from(f.data)).toEqual(new Array(12).fill(7))
    const g = new Frame(4, 3)
    g.rect(3, 2, 5, 5, 9)
    expect(g.get(3, 2)).toBe(9)
    expect(Array.from(g.data).filter((v) => v === 9).length).toBe(1)
  })
  it('set ignores out-of-bounds writes', () => {
    const f = new Frame(2, 2)
    f.set(-1, 0, 5); f.set(0, 2, 5); f.set(2, 0, 5)
    expect(Array.from(f.data)).toEqual([0, 0, 0, 0])
  })
  it('layer copies opaque, skips transparent, blends glow', () => {
    const dst = new Frame(3, 1)
    dst.clear(rgb('#000000'))
    const src = new Frame(3, 1)
    src.data[0] = rgb('#ffffff')
    src.data[1] = 0
    src.data[2] = glow(rgb('#ffffff'))
    dst.layer(src, 0, 0)
    expect(dst.get(0, 0)).toBe(rgb('#ffffff'))
    expect(dst.get(1, 0)).toBe(rgb('#000000'))
    expect(dst.get(2, 0)).toBe(mix(rgb('#000000'), rgb('#ffffff'), 0.55))
  })
})

describe('pickScale', () => {
  it('targets ~320 art pixels across, never below 2', () => {
    expect(pickScale(1920)).toBe(6)
    expect(pickScale(400)).toBe(2)
    expect(pickScale(2532)).toBe(8)
  })
  it('does not flip-flop across a threshold (hysteresis)', () => {
    // ideal 2.5 is the 2/3 midpoint. Sweep 1px at a time up and back down.
    let s = pickScale(780)
    const seen: number[] = [s]
    for (let px = 780; px <= 840; px++) { s = pickScale(px, s); if (s !== seen[seen.length - 1]) seen.push(s) }
    for (let px = 840; px >= 740; px--) { s = pickScale(px, s); if (s !== seen[seen.length - 1]) seen.push(s) }
    expect(seen).toEqual([2, 3, 2])
    // And a jiggle right at the midpoint never changes it.
    let j = pickScale(800)
    const start = j
    for (const px of [801, 799, 802, 798, 800]) j = pickScale(px, j)
    expect(j).toBe(start)
  })
})
