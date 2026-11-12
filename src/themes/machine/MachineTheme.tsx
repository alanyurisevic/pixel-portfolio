import { Journey } from '../../components/Journey'
import { TickerHud } from '../../components/TickerHud'
import type { SectionId } from '../../content'
import type { ThemeProps } from '../types'
import { createMachineScene } from './machineScene'
import './machine.css'

const STOPS: Record<SectionId, string> = { home: 'desktop', about: 'browser', projects: 'dom', skills: 'cpu', contact: 'port' }
const NARRATION: Record<SectionId, string> = {
  home: 'Meet Bit. Click it and it dives into the machine.',
  about: 'Through the address bar, onto the page: the about text.',
  projects: 'Down the DOM tree to the <section> where the work lives.',
  skills: 'One bug zapped. Every core lit. Here is the toolkit.',
  contact: 'Out through the network port. Send a packet back.',
}
const LAYERS = ['desktop', 'browser', 'dom', 'cpu', 'port']
const hud = (pos: number) => `> depth ${Math.round(pos * 230)}px · ${LAYERS[Math.min(4, Math.floor(pos + 0.15))]}`

export default function MachineTheme(props: ThemeProps) {
  return (
    <Journey {...props} createScene={createMachineScene} narration={NARRATION} stopLabels={STOPS} navLabel="Call stack" navClass="nav-row"
      overlay={(story) => <TickerHud story={story} format={hud} />} />
  )
}
