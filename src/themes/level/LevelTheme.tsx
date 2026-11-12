import { Journey } from '../../components/Journey'
import { TickerHud } from '../../components/TickerHud'
import type { SectionId } from '../../content'
import type { ThemeProps } from '../types'
import { createLevelScene } from './levelScene'
import './level.css'

const STOPS: Record<SectionId, string> = { home: 'Start', about: 'About', projects: 'Blocks', skills: 'Power-up', contact: 'Goal' }
const NARRATION: Record<SectionId, string> = {
  home: 'Player one has entered the level.',
  about: 'Stomped a bug. Classic. Here is who you are playing as.',
  projects: 'Every block holds a shipped project. Bump them all.',
  skills: 'Power-ups collected. Abilities unlocked.',
  contact: 'Goal reached. The portal is open: say hello.',
}
const hud = (pos: number) => `SCORE ${String(Math.round(pos * 2500)).padStart(6, '0')}   WORLD 1-${Math.min(5, Math.floor(pos + 0.15) + 1)}`

export default function LevelTheme(props: ThemeProps) {
  return (
    <Journey {...props} createScene={createLevelScene} narration={NARRATION} stopLabels={STOPS} navLabel="Level select" navClass="nav-row"
      overlay={(story) => <TickerHud story={story} format={hud} />} />
  )
}
