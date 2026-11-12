import { useEffect, useRef, type MutableRefObject } from 'react'

/** Decorative HUD line driven by story position (aria-hidden: the nav is the accessible control). */
export function TickerHud({ story, format, className = 'ticker' }: { story: MutableRefObject<{ pos: number }>; format: (pos: number) => string; className?: string }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0, last = ''
    const tick = () => {
      const text = format(story.current.pos)
      if (text !== last && el.current) { el.current.textContent = text; last = text }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [story, format])
  return <div ref={el} className={className} aria-hidden="true" />
}
