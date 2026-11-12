import { Journey } from '../../components/Journey'
import { TickerHud } from '../../components/TickerHud'
import type { SectionId } from '../../content'
import type { ThemeProps } from '../types'
import { createCityScene } from './cityScene'
import './city.css'

const STOPS: Record<SectionId, string> = { home: 'Home', about: 'Café', projects: 'Office', skills: 'Neon', contact: 'Booth' }
const NARRATION: Record<SectionId, string> = {
  home: '7:00 AM. Board under one arm, the city waking up.',
  about: 'First stop: coffee, and a little about the rider.',
  projects: 'The office lights up floor by floor. Each one is a project.',
  skills: 'Dusk. The neon flickers on: the tools of the trade.',
  contact: 'Midnight. The phone booth is ringing. Pick up.',
}
/** 7:00 AM at the first stop through to 12:00 AM at the last. */
const clock = (pos: number) => {
  const mins = Math.round(7 * 60 + (pos / 4) * 17 * 60)
  const h24 = Math.floor(mins / 60) % 24, m = mins % 60
  const h12 = ((h24 + 11) % 12) + 1
  return `${String(h12).padStart(2, '0')}:${String(m - (m % 5)).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`
}

export default function CityTheme(props: ThemeProps) {
  return (
    <Journey {...props} createScene={createCityScene} narration={NARRATION} stopLabels={STOPS} navLabel="City map" navClass="nav-row"
      overlay={(story) => <TickerHud story={story} format={clock} />} />
  )
}
