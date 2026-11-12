import { useEffect, useMemo, useRef, type ReactNode, type MutableRefObject } from 'react'
import { SECTIONS, type SectionId } from '../content'
import { PROBES, usePixelCanvas, useReducedMotionRef, useStory } from '../lib/hooks'
import type { Scene } from '../lib/scene'
import { panelState, storyPos } from '../lib/story'
import type { ThemeProps } from '../themes/types'
import { SectionContent } from './Content'

type Props = ThemeProps & {
  createScene: () => Scene
  narration: Record<SectionId, string>
  stopLabels: Record<SectionId, string>
  navLabel: string
  navClass: string
  overlay?: (story: MutableRefObject<{ pos: number }>, active: number) => ReactNode
}

/**
 * Shared skeleton for a scroll journey: fixed pixel canvas behind, real HTML
 * content in front, one section per stop. Themes supply the scene, the words
 * and the styling.
 */
export function Journey({ createScene, narration, stopLabels, navLabel, navClass, overlay, initialPos, onPosChange }: Props) {
  const scene = useMemo(createScene, [createScene])
  const reduced = useReducedMotionRef()
  const { sections, story, active, goTo } = useStory(SECTIONS.length, initialPos, onPosChange)
  const input = useRef({ pos: 0, reduced: false })
  const panels = useRef<(HTMLDivElement | null)[]>([])
  const docks = useRef<{ x: number; y: number }[]>([])
  const applied = useRef<string[]>([])

  /** Place every panel for this story position: hidden, bursting out of its source, docked, or leaving. */
  const placePanels = (pos: number) => {
    const m = metrics.current
    const css = m.scale / m.dpr
    panels.current.forEach((el, k) => {
      if (!el || !docks.current[k]) return
      const st = panelState(k, pos, SECTIONS.length)
      const src = scene.sourcePoint(k)
      const d = docks.current[k]
      const dx = src ? src.x * css - d.x : 0, dy = src ? src.y * css - d.y : 0
      let opacity = 1, transform = 'none'
      if (st.phase === 'hidden') {
        opacity = 0
        transform = `translate(${dx}px, ${dy}px) scale(0.06)`
      } else if (st.phase === 'enter') {
        opacity = Math.min(1, 0.35 + st.p)
        transform = `translate(${dx * (1 - st.p)}px, ${dy * (1 - st.p)}px) scale(${0.06 + 0.94 * st.p})`
      } else if (st.phase === 'exit') {
        opacity = 1 - st.p
        transform = `translate(0, ${-24 * st.p}px) scale(${1 - 0.15 * st.p})`
      }
      if (reduced.current) transform = 'none' // fade only
      const key = `${opacity.toFixed(3)}|${transform}|${st.phase}`
      if (applied.current[k] === key) return
      applied.current[k] = key
      el.style.opacity = String(opacity)
      el.style.transform = transform
      el.dataset.phase = st.phase
    })
  }

  const { canvas, frameRef, metrics, failed } = usePixelCanvas((f, t, dt) => {
    input.current.pos = story.current.pos
    input.current.reduced = reduced.current
    scene.render(f, t, dt, input.current)
    placePanels(story.current.pos)
  })

  // Docked centres: panels are position: fixed, so these only change on resize or content size changes.
  useEffect(() => {
    const measure = () => {
      panels.current.forEach((p, k) => {
        if (!p) return
        const prev = p.style.transform
        p.style.transform = 'none'
        const r = p.getBoundingClientRect()
        docks.current[k] = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        p.style.transform = prev
        // Panels that scroll internally become focusable, labelled regions.
        if (p.scrollHeight > p.clientHeight + 1) p.tabIndex = 0
        else p.removeAttribute('tabindex')
      })
      applied.current = []
    }
    measure()
    const ro = new ResizeObserver(measure)
    panels.current.forEach((p) => p && ro.observe(p))
    window.addEventListener('resize', measure)
    document.fonts?.ready.then(measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  // Dev / ?debug probes used by the plan's deterministic checks.
  useEffect(() => {
    if (!PROBES) return
    const toCss = (v: number) => (v * metrics.current.scale) / metrics.current.dpr
    ;(window as any).__scene = {
      get pos() { return story.current.pos },
      get active() { return SECTIONS[Math.round(story.current.pos)] },
      stopRect() {
        const r = scene.stopRect()
        return r && { x: toCss(r.x), y: toCss(r.y), w: toCss(r.w), h: toCss(r.h) }
      },
      panelRect(k = Math.round(story.current.pos)) {
        return panels.current[k]?.getBoundingClientRect().toJSON()
      },
      frameHash() {
        const d = frameRef.current?.data
        if (!d) return 0
        let h = 2166136261
        for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619)
        return h >>> 0
      },
      metrics: () => ({ ...metrics.current }),
      /** Override the reduced-motion preference (probes can't flip the OS setting). */
      setReduced(v: boolean) { reduced.current = v },
      /**
       * Scroll to y and render one frame synchronously. Probes use this so
       * they don't depend on rAF, which Chrome throttles in background tabs.
       */
      step(y: number, t = performance.now() / 1000) {
        window.scrollTo(0, y)
        const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
        story.current.pos = storyPos(window.scrollY, sections.current.map((el) => (el ? el.offsetTop : 0)), max)
        onPosChange(story.current.pos) // same report a real scroll makes
        const f = frameRef.current
        if (!f) return null
        const t0 = performance.now()
        scene.render(f, t, 1 / 60, { pos: story.current.pos, reduced: reduced.current })
        const ms = performance.now() - t0
        placePanels(story.current.pos)
        return { pos: story.current.pos, ms }
      },
    }
    return () => { delete (window as any).__scene }
  }, [scene])

  return (
    <div className={failed ? 'no-canvas' : undefined}>
      <div className="scene-stage" aria-hidden="true">
        <canvas ref={canvas} className="scene-canvas" />
      </div>
      {overlay?.(story, active)}
      <header>
        <nav className={navClass} aria-label={navLabel}>
          <ol>
            {SECTIONS.map((id, k) => (
              <li key={id}>
                <button type="button" aria-current={active === k ? 'true' : undefined} onClick={() => goTo(k)}>
                  <span className="nav__num" aria-hidden="true">{k + 1}</span>
                  <span className="nav__label">{stopLabels[id]}</span>
                  <span className="visually-hidden">: {id}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>
      <main className="journey">
        {SECTIONS.map((id, k) => (
          <section
            key={id}
            id={id}
            className="journey__section"
            aria-labelledby={`${id}-title`}
            ref={(el) => { sections.current[k] = el }}
          >
            <div
              className="panel"
              role="region"
              aria-labelledby={`${id}-title`}
              ref={(el) => { panels.current[k] = el }}
              // Keyboard / screen-reader users never land on an invisible panel: focusing into one travels to its stop.
              onFocus={(e) => { if (e.currentTarget.dataset.phase !== 'docked') goTo(k) }}
            >
              <SectionContent id={id} headingId={`${id}-title`} narration={narration[id]} />
            </div>
          </section>
        ))}
      </main>
    </div>
  )
}
