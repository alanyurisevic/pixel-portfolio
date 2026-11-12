import { describe, expect, it } from 'vitest'
import { transitionsAreSafe, type StoryLine } from '../lib/scene'
import * as space from './space/story'
import * as quest from './quest/story'
import { heroOnPath, DUEL } from './quest/interior'

// The story scripts are the single source of truth (plan: one source for copy).
for (const [name, mod] of [['space', space], ['quest', quest]] as const) {
  describe(`${name} story`, () => {
    const S: StoryLine[] = mod.SCRIPT
    it('has exactly one panel line per stop', () => {
      for (let k = 0; k < 5; k++) expect(S.filter((l) => l.stop === k).length).toBe(1)
    })
    it('captions are in order, never overlap, and each stays up long enough to read (≥ 0.08 stops)', () => {
      const caps = S.filter((l) => l.stop === undefined)
      for (let i = 0; i < caps.length; i++) {
        expect(caps[i].to - caps[i].from).toBeGreaterThanOrEqual(0.08 - 1e-9)
        if (i) expect(caps[i].from).toBeGreaterThanOrEqual(caps[i - 1].to - 1e-9)
      }
    })
    it('captions only fall where no panel is docked (they never cover content)', () => {
      for (const l of S.filter((x) => x.stop === undefined)) {
        const k = Math.floor(l.from)
        expect(l.from).toBeGreaterThanOrEqual(k + 0.55) // after the docked panel starts to leave
        expect(l.to).toBeLessThanOrEqual(k + 0.99)
      }
    })
    it('captions are short enough for two lines on a phone', () => {
      for (const l of S.filter((x) => x.stop === undefined)) expect(l.text.length).toBeLessThanOrEqual(60)
    })
    it('perspective switches stay clear of stops and panel enter windows', () => {
      expect(transitionsAreSafe(mod.SHOTS)).toBe(true)
    })
  })
}

describe('quest interior path', () => {
  it('holds still for the whole skeleton duel', () => {
    const a = heroOnPath(DUEL.from + 0.001), b = heroOnPath(DUEL.to - 0.001)
    expect(a.x).toBeCloseTo(b.x); expect(a.y).toBeCloseTo(b.y)
  })
  it('is at the chest at stop 2 and the lectern at stop 3', () => {
    expect(heroOnPath(2).x).toBeCloseTo(196); expect(heroOnPath(3).x).toBeCloseTo(352); expect(heroOnPath(3).y).toBeCloseTo(-160)
  })
})
