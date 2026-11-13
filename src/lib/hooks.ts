import { useEffect, useRef, useState } from 'react'
import { Frame, pickScale } from './pixel'
import { activeSection, scrollForPos, storyPos } from './story'

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia(REDUCED_QUERY).matches

/** Live reduced-motion preference, kept in a ref for render loops. */
export function useReducedMotionRef() {
  const ref = useRef(prefersReducedMotion())
  useEffect(() => {
    const mq = window.matchMedia(REDUCED_QUERY)
    const on = () => { ref.current = mq.matches }
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return ref
}

function measure(sections: (HTMLElement | null)[]) {
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  const tops = sections.map((el) => (el ? el.offsetTop : 0))
  return { tops, max }
}

/**
 * Scroll position mapped onto the story (see story.ts). `story.current.pos` is
 * read by render loops without causing React renders; `active` only changes
 * when the highlighted section changes.
 */
export function useStory(count: number, initialPos: number, onPos?: (pos: number) => void) {
  const sections = useRef<(HTMLElement | null)[]>([])
  const story = useRef({ pos: initialPos })
  const [active, setActive] = useState(activeSection(initialPos, count))
  const onPosRef = useRef(onPos)
  onPosRef.current = onPos

  useEffect(() => {
    // Land where the previous theme (or the previous page load) left off.
    if (initialPos > 0) {
      const { tops, max } = measure(sections.current)
      window.scrollTo({ top: scrollForPos(initialPos, tops, max), behavior: 'instant' as ScrollBehavior })
    }
    let frame = 0
    const update = () => {
      frame = 0
      const { tops, max } = measure(sections.current)
      const pos = storyPos(window.scrollY, tops, max)
      story.current.pos = pos
      onPosRef.current?.(pos)
      setActive(activeSection(pos, count))
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
    // initialPos is only meaningful on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])

  const goTo = (k: number) => {
    const { tops, max } = measure(sections.current)
    window.scrollTo({ top: scrollForPos(k, tops, max), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  return { sections, story, active, goTo }
}

export type CanvasMetrics = { scale: number; dpr: number; w: number; h: number; ok: boolean }

/** Height of the LARGE viewport (iOS toolbars collapsed), so toolbar show/hide never resizes the scene. */
function largeViewportHeight(): number {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;height:100lvh;width:0;visibility:hidden;pointer-events:none'
  document.body.appendChild(probe)
  const h = probe.getBoundingClientRect().height
  probe.remove()
  return Math.max(h || 0, window.innerHeight)
}

const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')
const PROBES = import.meta.env.DEV || DEBUG

/**
 * Full-viewport pixel canvas. Allocates a low-res Frame sized so each art pixel
 * covers a whole number of DEVICE pixels, and calls `render` every animation
 * frame. Pauses while the tab is hidden and restarts after a bfcache restore.
 */
export function usePixelCanvas(render: (f: Frame, t: number, dt: number) => void, artLongEdge?: number) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<Frame | null>(null)
  const metrics = useRef<CanvasMetrics>({ scale: 2, dpr: 1, w: 0, h: 0, ok: true })
  const [failed, setFailed] = useState(false)
  const renderRef = useRef(render)
  renderRef.current = render

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) { metrics.current.ok = false; setFailed(true); return }

    let image: ImageData
    let raf = 0
    let prev = 0
    let lastW = 0, lastH = 0, lastDpr = 0

    // Frame timing probes (dev and ?debug only).
    const N = 600
    const frameMs = new Float32Array(N), renderMs = new Float32Array(N)
    let ni = 0, count = 0
    let overlay: HTMLDivElement | null = null
    let overlayAt = 0
    if (PROBES) {
      const stats = (a: Float32Array) => {
        const v = Array.from(a.slice(0, Math.min(count, N))).sort((x, y) => x - y)
        const q = (p: number) => (v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : 0)
        return { median: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2) }
      }
      ;(window as any).__frameStats = () => ({ samples: Math.min(count, N), frame: stats(frameMs), render: stats(renderMs), ...metrics.current })
      ;(window as any).__frameStatsReset = () => { count = 0; ni = 0 }
    }
    if (DEBUG) {
      overlay = document.createElement('div')
      overlay.className = 'debug-overlay'
      overlay.setAttribute('aria-hidden', 'true')
      document.body.appendChild(overlay)
    }

    const resize = () => {
      const vw = window.innerWidth
      const vh = largeViewportHeight()
      const dpr = window.devicePixelRatio || 1
      // iOS toolbar: ignore height-only changes under 15%.
      if (frameRef.current && vw === lastW && dpr === lastDpr && Math.abs(vh - lastH) / lastH < 0.15) return
      lastW = vw; lastH = vh; lastDpr = dpr
      const scale = pickScale(Math.max(vw, vh) * dpr, metrics.current.w ? metrics.current.scale : undefined, artLongEdge)
      // One spare art pixel each way so a scene can glide by a fraction of a pixel (see Scene.subpixel).
      const w = Math.ceil((vw * dpr) / scale) + 1, h = Math.ceil((vh * dpr) / scale) + 1
      el.width = w
      el.height = h
      el.style.width = `${(w * scale) / dpr}px`
      el.style.height = `${(h * scale) / dpr}px`
      const f = new Frame(w, h)
      frameRef.current = f
      image = new ImageData(new Uint8ClampedArray(f.data.buffer), w, h)
      metrics.current = { scale, dpr, w, h, ok: true }
    }

    const loop = (now: number) => {
      const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 1 / 60
      if (PROBES && prev) frameMs[ni] = now - prev
      prev = now
      const t0 = performance.now()
      renderRef.current(frameRef.current!, now / 1000, dt)
      ctx.putImageData(image, 0, 0)
      if (PROBES) {
        renderMs[ni] = performance.now() - t0
        ni = (ni + 1) % N
        count++
        if (overlay && now - overlayAt > 500) {
          overlayAt = now
          const s = (window as any).__frameStats()
          overlay.textContent = `${Math.round(1000 / (s.frame.median || 16.7))} fps · render ${s.render.median}ms (p95 ${s.render.p95}) · ${metrics.current.w}×${metrics.current.h} @${metrics.current.scale}`
        }
      }
      raf = requestAnimationFrame(loop)
    }
    const start = () => { if (!raf && !document.hidden) { prev = 0; raf = requestAnimationFrame(loop) } }
    const stop = () => { cancelAnimationFrame(raf); raf = 0 }
    const onVisibility = () => (document.hidden ? stop() : start())

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('orientationchange', resize)
    window.visualViewport?.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', start)
    start()
    return () => {
      stop()
      window.removeEventListener('resize', resize)
      window.removeEventListener('orientationchange', resize)
      window.visualViewport?.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', start)
      overlay?.remove()
      if (PROBES) { delete (window as any).__frameStats; delete (window as any).__frameStatsReset }
    }
  }, [])

  return { canvas, frameRef, metrics, failed }
}

export { PROBES }
