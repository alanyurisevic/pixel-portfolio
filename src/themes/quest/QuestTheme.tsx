import { Journey } from '../../components/Journey'
import type { SectionId } from '../../content'
import type { ThemeProps } from '../types'
import { createQuestStoryScene } from './questStory'
import { SCRIPT } from './story'
import './quest.css'

const STOPS: Record<SectionId, string> = { home: 'Trailhead', about: 'Village', projects: 'Guild Hall', skills: 'Wizard Tower', contact: 'Dragon Peak' }

export default function QuestTheme(props: ThemeProps) {
  return (
    <Journey
      {...props}
      createScene={createQuestStoryScene}
      script={SCRIPT}
      stopLabels={STOPS}
      navLabel="Quest log"
      navClass="quest-log"
      artLongEdge={240}
    />
  )
}
