import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ThemeSwitcher, THEMES, type ThemeId } from './components/ThemeSwitcher'

const SpaceTheme = lazy(() => import('./themes/space/SpaceTheme'))
const QuestTheme = lazy(() => import('./themes/quest/QuestTheme'))
const LevelTheme = lazy(() => import('./themes/level/LevelTheme'))
const CityTheme = lazy(() => import('./themes/city/CityTheme'))
const MachineTheme = lazy(() => import('./themes/machine/MachineTheme'))
const VIEWS: Record<ThemeId, typeof SpaceTheme> = { space: SpaceTheme, quest: QuestTheme, level: LevelTheme, city: CityTheme, machine: MachineTheme }

const POS_KEY = 'portfolio-pos'

function readTheme(): ThemeId {
  const fromUrl = new URLSearchParams(location.search).get('theme')
  if (THEMES.some((t) => t.id === fromUrl)) return fromUrl as ThemeId
  try {
    const saved = localStorage.getItem('portfolio-theme')
    if (THEMES.some((t) => t.id === saved)) return saved as ThemeId
  } catch { /* storage blocked: fall through */ }
  return 'space'
}

function readPos(): number {
  try {
    const v = parseFloat(sessionStorage.getItem(POS_KEY) ?? '')
    return Number.isFinite(v) ? v : 0
  } catch { return 0 }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(readTheme)
  // Exact story position, carried across theme switches and reloads (RT C4).
  const pos = useRef(readPos())
  const onPosChange = useCallback((p: number) => { pos.current = p }, [])

  useEffect(() => {
    history.scrollRestoration = 'manual'
    const save = () => { try { sessionStorage.setItem(POS_KEY, String(pos.current)) } catch { /* ignore */ } }
    window.addEventListener('pagehide', save)
    return () => window.removeEventListener('pagehide', save)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const url = new URL(location.href)
    url.searchParams.set('theme', theme)
    history.replaceState(null, '', url)
    try { localStorage.setItem('portfolio-theme', theme) } catch { /* ignore */ }
  }, [theme])

  // "Read as a page" (D18): the plain content, no scene, no story captions.
  const [reading, setReading] = useState(() => { try { return localStorage.getItem('portfolio-read') === '1' } catch { return false } })
  useEffect(() => {
    document.documentElement.classList.toggle('read-mode', reading)
    try { localStorage.setItem('portfolio-read', reading ? '1' : '0') } catch { /* ignore */ }
  }, [reading])

  // Autoplay: the story scrolls itself, holding at each text box; the visitor can pause, or take over by scrolling.
  const [auto, setAuto] = useState({ on: false, paused: false })
  // Autoplay is offered on Space only (owner, 2026-11-12: Quest's map reads as blurry in motion).
  const storyWorld = theme === 'space'
  useEffect(() => { if (theme !== 'space') setAuto({ on: false, paused: false }) }, [theme])
  const onAutoplayEvent = useCallback((e: 'finished' | 'interrupted') => {
    setAuto((a) => (e === 'finished' ? { on: false, paused: false } : { ...a, paused: true }))
  }, [])
  const toggleAuto = () => {
    if (auto.on) { setAuto({ on: false, paused: false }); return }
    if (pos.current >= 3.98) window.scrollTo(0, 0) // finished last time: start the tour again from the top
    setReading(false)
    setAuto({ on: true, paused: false })
  }

  const props = { initialPos: pos.current, onPosChange, autoplay: auto, onAutoplayEvent }

  return (
    <>
      <Suspense fallback={<div className="loading">LOADING…</div>}>
        {(() => { const View = VIEWS[theme]; return <View key={theme} {...props} /> })()}
      </Suspense>
      <div className="toolbar">
        <ThemeSwitcher current={theme} onChange={setTheme} />
        <div className="controls" role="group" aria-label="Story controls">
          {storyWorld && !reading && (
            <button type="button" className="tool-btn autoplay-toggle" aria-pressed={auto.on} onClick={toggleAuto} aria-label="Autoplay" title="Autoplay">
              <span aria-hidden="true">⟳</span><span className="tool-label"> Autoplay</span>
            </button>
          )}
          {storyWorld && !reading && auto.on && (
            <button type="button" className="tool-btn autoplay-pause" aria-pressed={auto.paused} onClick={() => setAuto((a) => ({ ...a, paused: !a.paused }))} aria-label={auto.paused ? 'Resume' : 'Pause'} title={auto.paused ? 'Resume' : 'Pause'}>
              <span aria-hidden="true">{auto.paused ? '▶' : '❚❚'}</span><span className="tool-label">{auto.paused ? ' Resume' : ' Pause'}</span>
            </button>
          )}
          <button type="button" className="tool-btn read-toggle" aria-pressed={reading} onClick={() => { setReading((r) => !r); setAuto({ on: false, paused: false }) }} aria-label={reading ? 'Play the story' : 'Read as a page'} title={reading ? 'Play the story' : 'Read as a page'}>
            <span aria-hidden="true">{reading ? '▶' : '☰'}</span><span className="tool-label">{reading ? ' Play the story' : ' Read as a page'}</span>
          </button>
        </div>
      </div>
    </>
  )
}
