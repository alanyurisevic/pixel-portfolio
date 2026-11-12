import type { StoryLine } from '../../lib/scene'
import type { Transition } from '../../lib/scene'

// "The Signal": the single source of truth for every line of the Space story.
// Lines with `stop` appear in that stop's panel; the rest are captions shown
// while travelling, and also form the hidden screen-reader log.

export const SCRIPT: StoryLine[] = [
  { from: 0, to: 0, stop: 0, text: 'Launch pad, Terra. Cleared for launch, pilot. And we are picking up a faint signal from the outer system.' },
  { from: 0.56, to: 0.76, text: 'COMMS: Debris field ahead. Hold her steady.' },
  { from: 0.76, to: 0.98, text: 'The signal again. Faint, but it sounds like a call for help.' },
  { from: 1, to: 1, stop: 1, text: 'Ember outpost: identify yourself, pilot.' },
  { from: 1.56, to: 1.66, text: 'Signal locked. Hyperdrive engaged.' },
  { from: 1.66, to: 1.76, text: 'Asteroids! Shields forward.' },
  { from: 1.76, to: 1.86, text: 'Clear. Atlas, dead ahead.' },
  { from: 2, to: 2, stop: 2, text: 'Passing Atlas. Cargo manifest: everything I have built so far.' },
  { from: 2.56, to: 2.66, text: 'Unknown drone on intercept course. Locking on.' },
  { from: 2.66, to: 2.76, text: 'Direct hit. It is breaking apart.' },
  { from: 2.76, to: 2.86, text: 'Salvage recovered. Upgrading systems.' },
  { from: 3, to: 3, stop: 3, text: 'Glacia. New systems online: the full toolkit.' },
  { from: 3.56, to: 3.66, text: 'Dropping out of hyperspace.' },
  { from: 3.66, to: 3.76, text: 'Signal source: the Verdant relay.' },
  { from: 3.76, to: 3.86, text: 'Someone down there is waving.' },
  { from: 4, to: 4, stop: 4, text: 'VERDANT: "We have been calling for weeks. We need someone who builds things." Channel open. Your move.' },
]

export type SpaceView = 'ext' | 'cockpit'
/** Act I outside → Act II in the cockpit → Act III back outside. */
export const SHOTS: Transition<SpaceView>[] = [
  { from: 1.15, to: 1.4, a: 'ext', b: 'cockpit' },
  { from: 3.55, to: 3.8, a: 'cockpit', b: 'ext' },
]
/** Which view owns each stop (its panel source and stop rect). */
export const STOP_VIEW: SpaceView[] = ['ext', 'ext', 'cockpit', 'cockpit', 'ext']
