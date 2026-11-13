import { useEffect, useMemo, useRef, type ReactNode, type MutableRefObject } from 'react'
import { SECTIONS, type SectionId } from '../content'
import { PROBES, usePixelCanvas, useReducedMotionRef, useStory } from '../lib/hooks'
import { captionAt, type Scene, type StoryLine } from '../lib/scene'
import { autoplayStart, autoplayStep, panelState, scrollForPos, storyPos, type AutoplayState } from '../lib/story'
import type { ThemeProps } from '../themes/types'
import { SectionContent } from './Content'

type Props = ThemeProps & {
  createScene: () => Scene
  /** Either a full story script (captions + hidden log + each stop's line) or one line per stop. */
  script?: StoryLine[]
  narration?: Record<SectionId, string>
  stopLabels: Record<SectionId, string>
  navLabel: string
  navClass: string
  /** Art pixels across the long edge (default 320). Smaller = chunkier pixels = a closer camera. */
  artLongEdge?: number
  /** Autoplay pace in stops per second (default AUTOPLAY.speed). */
  autoplaySpeed?: number
  overlay?: (story: MutableRefObject<{ pos: number }>, active: number) => ReactNode
}

/**
 * Shared skeleton for a scroll journey: fixed pixel canvas behind, real HTML
 * content in front, one section per stop. Themes supply the scene, the words
 * and the styling.
 */
const readMode = () => document.documentElement.classList.contains('read-mode')

export function Journey({ createScene, script, narration, stopLabels, navLabel, navClass, overlay, initialPos, onPosChange, artLongEdge, autoplay, onAutoplayEvent, autoplaySpeed }: Props) {
  const scene = useMemo(createScene, [createScene])
  const firstFactory = useRef(createScene)
  if (import.meta.env.DEV && firstFactory.current !== createScene) {
    console.warn('Journey: createScene changed identity; define it at module level so the scene keeps its state (RT I5).')
    firstFactory.current = createScene
  }
  const lineFor = (id: SectionId, k: number) => (script ? script.find((l) => l.stop === k)?.text ?? '' : narration?.[id] ?? '')
  const caption = useRef<HTMLDivElement>(null)
  const captionText = useRef('')
  const reduced = useReducedMotionRef()
  const { sections, story, active, goTo } = useStory(SECTIONS.length, initialPos, onPosChange)
  const input = useRef({ pos: 0, reduced: false })

  // ---- Autoplay: scroll the story ourselves, holding at each text box (see autoplayStep). ----
  const playing = !!autoplay?.on && !autoplay.paused
  const eventRef = useRef(onAutoplayEvent)
  eventRef.current = onAutoplayEvent
  useEffect(() => {
    if (!playing) return
    let state: AutoplayState = autoplayStart(story.current.pos)
    let raf = 0, prev = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.25, (now - prev) / 1000) // a backgrounded tab can't make it jump
      prev = now
      state = autoplayStep(state, dt, SECTIONS.length, autoplaySpeed)
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo(0, scrollForPos(state.pos, sections.current.map((el) => (el ? el.offsetTop : 0)), max))
      if (state.done) { eventRef.current?.('finished'); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    // The visitor taking over pauses autoplay: wheel, touch, or a scrolling key.
    const SCROLL_KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']
    const interrupt = (e: Event) => {
      if (e instanceof KeyboardEvent && !SCROLL_KEYS.includes(e.key)) return
      eventRef.current?.('interrupted')
    }
    window.addEventListener('wheel', interrupt, { passive: true })
    window.addEventListener('touchstart', interrupt, { passive: true })
    window.addEventListener('keydown', interrupt)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('wheel', interrupt)
      window.removeEventListener('touchstart', interrupt)
      window.removeEventListener('keydown', interrupt)
    }
  }, [playing])
  /** Nav jumps pause autoplay first, so the two never fight over the scroll position. */
  const navTo = (k: number) => {
    if (playing) eventRef.current?.('interrupted')
    goTo(k)
  }
  const panels = useRef<(HTMLDivElement | null)[]>([])
  const docks = useRef<{ x: number; y: number }[]>([])
  const applied = useRef<string[]>([])

  /** Place every panel for this story position: hidden, bursting out of its source, docked, or leaving. */
  const placePanels = (pos: number) => {
    const m = metrics.current
    const css = m.scale / m.dpr
    // Story caption: shown only while travelling (no panel docked), so the story never covers content.
    if (script && caption.current) {
      const docked = SECTIONS.some((_, k) => panelState(k, pos, SECTIONS.length).phase === 'docked')
      const line = docked ? null : captionAt(script, pos)
      const text = line?.text ?? ''
      if (text !== captionText.current) {
        captionText.current = text
        caption.current.textContent = text
        caption.current.dataset.show = text ? 'true' : 'false'
      }
    }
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

  /** Glide the canvas by the scene's sub-pixel camera remainder, snapped to whole device pixels. */
  const shift = useRef('')
  const applySubpixel = () => {
    const el = canvas.current
    if (!el) return
    const sp = scene.subpixel?.()
    const m = metrics.current
    const v = sp ? `translate(${-Math.round(sp.x * m.scale) / m.dpr}px, ${-Math.round(sp.y * m.scale) / m.dpr}px)` : ''
    if (v !== shift.current) { shift.current = v; el.style.transform = v }
  }

  const { canvas, frameRef, metrics, failed } = usePixelCanvas((f, t, dt) => {
    if (readMode()) return // "Read as a page": no scene, panels in normal flow
    input.current.pos = story.current.pos
    input.current.reduced = reduced.current
    scene.render(f, t, dt, input.current)
    applySubpixel()
    placePanels(story.current.pos)
  }, artLongEdge)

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
        const b = p.firstElementChild as HTMLElement | null // .panel__body scrolls; the panel itself carries decorations
        if (b && b.scrollHeight > b.clientHeight + 1) b.tabIndex = 0
        else b?.removeAttribute('tabindex')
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
        applySubpixel()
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
      {script && <div className="caption" ref={caption} aria-hidden="true" data-show="false" />}
      <header>
        <nav className={navClass} aria-label={navLabel}>
          <ol>
            {SECTIONS.map((id, k) => (
              <li key={id}>
                <button type="button" aria-current={active === k ? 'true' : undefined} onClick={() => navTo(k)}>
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
              onFocus={(e) => { if (!readMode() && e.currentTarget.dataset.phase !== 'docked') goTo(k) }}
            >
              <div className="panel__body"><SectionContent id={id} headingId={`${id}-title`} narration={lineFor(id, k)} /></div>
            </div>
            {script && (
              // The story between this stop and the next, in order, for screen readers (same lines as the captions).
              <ol className="visually-hidden story-log" aria-label={`Story, after ${stopLabels[id]}`}>
                {script.filter((l) => l.stop === undefined && l.from >= k && l.from < k + 1).map((l) => <li key={l.from}>{l.text}</li>)}
              </ol>
            )}
          </section>
        ))}
      </main>
    </div>
  )
}
