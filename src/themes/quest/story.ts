import type { StoryLine, Transition } from '../../lib/scene'

// "The Blank Codex": the single source of truth for every line of the Quest story.
// Lines with `stop` appear in that stop's panel; the rest are captions shown
// while travelling, and also form the hidden screen-reader log.

export const SCRIPT: StoryLine[] = [
  { from: 0, to: 0, stop: 0, text: 'A raven lands on the cottage sill. The Codex of Making has been stolen. Follow the trail.' },
  { from: 0.56, to: 0.7, text: 'Slimes on the road. Of course there are.' },
  { from: 0.7, to: 0.86, text: 'Steady... and the last one pops.' },
  { from: 0.86, to: 0.98, text: 'The villagers point toward the guild hall.' },
  { from: 1, to: 1, stop: 1, text: 'The village. Everyone saw something fly toward the mountains. First, gear up.' },
  { from: 1.56, to: 1.66, text: 'The guild hall. The old trophies might hold a clue.' },
  { from: 1.66, to: 1.78, text: 'Through the great oak doors...' },
  { from: 1.78, to: 1.88, text: 'Torches lit. A chest glows at the end of the hall.' },
  { from: 2, to: 2, stop: 2, text: 'The trophy wall: every quest finished so far. The chest holds the rest.' },
  { from: 2.56, to: 2.66, text: 'Bones rattle on the landing. A guardian.' },
  { from: 2.66, to: 2.78, text: 'Block. Strike. It crumbles.' },
  { from: 2.78, to: 2.88, text: 'The wizard\'s study, at the very top of the tower.' },
  { from: 3, to: 3, stop: 3, text: 'The old wizard opens a spellbook: "Take these. You will need them."' },
  { from: 3.56, to: 3.66, text: 'The dragon! Shield up.' },
  { from: 3.66, to: 3.76, text: 'A leap, a strike...' },
  { from: 3.76, to: 3.88, text: 'It lands. It bows. It is not fighting back.' },
  { from: 4, to: 4, stop: 4, text: 'THE DRAGON: "I did not steal the Codex. I was guarding it. Its pages are blank." Let\'s write the next chapter together.' },
]

export type QuestView = 'world' | 'interior'
/** Act I on the map → Act II inside the guild hall and the tower → Act III back on the map. */
export const SHOTS: Transition<QuestView>[] = [
  { from: 1.6, to: 1.8, a: 'world', b: 'interior' },
  { from: 3.15, to: 3.35, a: 'interior', b: 'world' },
]
export const STOP_VIEW: QuestView[] = ['world', 'world', 'interior', 'interior', 'world']
