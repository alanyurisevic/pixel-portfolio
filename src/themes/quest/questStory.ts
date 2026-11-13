import { Frame, dissolve, zoomInto } from '../../lib/pixel'
import { viewAt, type Pt, type Rect, type Scene, type SceneInput } from '../../lib/scene'
import { createQuestScene } from './questScene'
import { createInteriorView } from './interior'
import { SHOTS, STOP_VIEW } from './story'

const ZOOM = 2.5

/**
 * "The Blank Codex": the top-down map for Acts I and III, side-view interiors
 * for Act II. In: push in on the knight at the guild hall door, then dissolve
 * inside. Out: dissolve to a close shot of the knight on the map, then pull
 * back. Reduced motion: a hard cut at the midpoint (D19).
 */
export function createQuestStoryScene(): Scene {
  const world = createQuestScene()
  const inside = createInteriorView()
  let A = new Frame(1, 1), B = new Frame(1, 1), Z = new Frame(1, 1)
  let stop: Rect | null = null
  let glide: 'world' | 'interior' | null = 'world'

  function render(f: Frame, t: number, dt: number, s: SceneInput) {
    if (A.w !== f.w || A.h !== f.h) { A = new Frame(f.w, f.h); B = new Frame(f.w, f.h); Z = new Frame(f.w, f.h) }
    const v = viewAt('world', SHOTS, s.pos)
    glide = v.b ? null : v.a
    if (!v.b) {
      if (v.a === 'world') world.render(f, t, dt, s)
      else inside.render(f, t, s.pos, s.reduced)
    } else {
      world.render(A, t, dt, s)
      inside.render(B, t, s.pos, s.reduced)
      const c = world.heroPoint()
      const p = s.reduced ? (v.p < 0.5 ? 0 : 1) : v.p
      if (v.a === 'world') {
        if (p < 0.5) zoomInto(f, A, c.x, c.y, 1 + (p / 0.5) * (ZOOM - 1))
        else { zoomInto(Z, A, c.x, c.y, ZOOM); dissolve(f, Z, B, (p - 0.5) / 0.5) }
      } else {
        if (p < 0.5) { zoomInto(Z, A, c.x, c.y, ZOOM); dissolve(f, B, Z, p / 0.5) }
        else zoomInto(f, A, c.x, c.y, ZOOM - ((p - 0.5) / 0.5) * (ZOOM - 1))
      }
    }
    const k = Math.max(0, Math.min(4, Math.round(s.pos)))
    stop = STOP_VIEW[k] === 'world' ? world.stopRect() : inside.stopRect()
  }

  return {
    render,
    stopRect: () => stop,
    // Glide only while one view is live; zoom transitions are already moving every pixel.
    subpixel: () => (glide === null ? { x: 0, y: 0 } : glide === 'world' ? world.subpixel() : inside.subpixel()),
    sourcePoint: (k: number): Pt | null => (STOP_VIEW[k] === 'world' ? world.sourcePoint(k) : inside.sourcePoint(k)),
  }
}
