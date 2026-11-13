import { Journey } from '../../components/Journey'
import type { SectionId } from '../../content'
import type { ThemeProps } from '../types'
import { createQuestStoryScene } from './questStory'
import { SCRIPT } from './story'
import { makeScrollImage } from './scrollArt'
import './quest.css'

// Draw the pixel-art scroll once, when this world first loads, and hand it to the CSS 9-slice.
if (typeof document !== 'undefined') document.documentElement.style.setProperty('--scroll-img', `url("${makeScrollImage()}")`)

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
      autoplaySpeed={0.09}
      artLongEdge={240}
    />
  )
}
