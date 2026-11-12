import { Frame, dissolve, zoomInto } from '../../lib/pixel'
import { viewAt, type Rect, type Scene, type SceneInput, type Pt } from '../../lib/scene'
import { createSpaceScene } from './spaceScene'
import { createCockpitView } from './cockpit'
import { SHOTS, STOP_VIEW } from './story'

const ZOOM = 3 // how far the camera pushes into the canopy before cutting inside

/**
 * "The Signal": the side-view scene for Acts I and III, the cockpit for Act II.
 * Going in, the camera pushes in on the ship's canopy, then dissolves into the
 * cockpit; coming out is the same in reverse. Under reduced motion both are a
 * single hard cut at the midpoint (D19).
 */
export function createSpaceStoryScene(): Scene {
  const ext = createSpaceScene()
  const cockpit = createCockpitView()
  // Scratch frames, reallocated only when the canvas size changes.
  let A = new Frame(1, 1), B = new Frame(1, 1), Z = new Frame(1, 1)
  let stop: Rect | null = null

  function render(f: Frame, t: number, dt: number, s: SceneInput) {
    if (A.w !== f.w || A.h !== f.h) { A = new Frame(f.w, f.h); B = new Frame(f.w, f.h); Z = new Frame(f.w, f.h) }
    const v = viewAt('ext', SHOTS, s.pos)
    if (!v.b) {
      if (v.a === 'ext') ext.render(f, t, dt, s)
      else cockpit.render(f, t, s.pos, s.reduced)
    } else {
      ext.render(A, t, dt, s)
      cockpit.render(B, t, s.pos, s.reduced)
      const c = ext.canopy()
      const p = s.reduced ? (v.p < 0.5 ? 0 : 1) : v.p
      if (v.a === 'ext') {
        // In: push in on the canopy, then dissolve the close shot into the cockpit.
        if (p < 0.5) zoomInto(f, A, c.x, c.y, 1 + (p / 0.5) * (ZOOM - 1))
        else { zoomInto(Z, A, c.x, c.y, ZOOM); dissolve(f, Z, B, (p - 0.5) / 0.5) }
      } else {
        // Out: dissolve the cockpit into a close shot of the canopy, then pull back.
        if (p < 0.5) { zoomInto(Z, A, c.x, c.y, ZOOM); dissolve(f, B, Z, p / 0.5) }
        else zoomInto(f, A, c.x, c.y, ZOOM - ((p - 0.5) / 0.5) * (ZOOM - 1))
      }
    }
    const k = Math.max(0, Math.min(4, Math.round(s.pos)))
    stop = STOP_VIEW[k] === 'ext' ? ext.stopRect() : cockpit.stopRect()
  }

  return {
    render,
    stopRect: () => stop,
    sourcePoint: (k: number): Pt | null => (STOP_VIEW[k] === 'ext' ? ext.sourcePoint(k) : cockpit.sourcePoint(k)),
  }
}
