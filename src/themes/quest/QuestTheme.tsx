import { Journey } from '../../components/Journey'
import type { SectionId } from '../../content'
import type { ThemeProps } from '../types'
import { createQuestScene } from './questScene'
import './quest.css'

const STOPS: Record<SectionId, string> = { home: 'Trailhead', about: 'Village', projects: 'Guild Hall', skills: 'Wizard Tower', contact: 'Dragon Peak' }

const NARRATION: Record<SectionId, string> = {
  home: 'The trail begins at a small cottage. Smoke curls from the chimney.',
  about: 'You reach the village. Folks here know a thing or two about the traveller.',
  projects: 'The guild hall, where finished quests are pinned to the wall.',
  skills: 'The wizard tower hums. Every spell inside was learned the hard way.',
  contact: 'Dragon Peak. The dragon is friendly. Say hello.',
}

export default function QuestTheme(props: ThemeProps) {
  return (
    <Journey
      {...props}
      createScene={createQuestScene}
      narration={NARRATION}
      stopLabels={STOPS}
      navLabel="Quest log"
      navClass="quest-log"
    />
  )
}
