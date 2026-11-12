import { useEffect, useRef, type MutableRefObject } from 'react'
import { Journey } from '../../components/Journey'
import { SECTIONS, type SectionId } from '../../content'
import type { ThemeProps } from '../types'
import { createSpaceStoryScene } from './spaceStory'
import { SCRIPT } from './story'
import './space.css'

const STOPS: Record<SectionId, string> = { home: 'TERRA', about: 'EMBER', projects: 'ATLAS', skills: 'GLACIA', contact: 'VERDANT' }

const KM_PER_STOP = 384_400

/** Decorative HUD: mirrors the nav (which is the accessible control), so it's aria-hidden. */
function Hud({ story, active }: { story: MutableRefObject<{ pos: number }>; active: number }) {
  const dist = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const p = story.current.pos
      if (dist.current) dist.current.textContent = Math.round(p * KM_PER_STOP).toLocaleString('en-US')
      if (bar.current) bar.current.style.width = `${(p / (SECTIONS.length - 1)) * 100}%`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [story])
  return (
    <div className="hud" aria-hidden="true">
      <span>SECTOR {active + 1}/{SECTIONS.length} · {STOPS[SECTIONS[active]]}</span>
      <span>DIST <span ref={dist}>0</span> KM</span>
      <span className="hud__fuel"><span ref={bar} /></span>
    </div>
  )
}

export default function SpaceTheme(props: ThemeProps) {
  return (
    <Journey
      {...props}
      createScene={createSpaceStoryScene}
      script={SCRIPT}
      stopLabels={STOPS}
      navLabel="Star map"
      navClass="star-map"
      overlay={(story, active) => <Hud story={story} active={active} />}
    />
  )
}
