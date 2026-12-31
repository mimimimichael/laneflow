import { bpmToSpeed, createLaneFlow, type DriftOptions } from '@laneflow/core'

interface Slide {
  id: string
  ratio: number
}

declare const slides: Slide[]
declare const root: HTMLElement
declare function render(cell: HTMLElement, slide: Slide): void

const PIXELS_PER_BEAT = 240

const driftAt = (bpm: number): DriftOptions => ({
  speed: bpmToSpeed(bpm, PIXELS_PER_BEAT), // 96 BPM: 384 px/s
  lanes: [1, -1],
  pauseControl: 'none', // a screen in the shop window: nobody to pause it
})

const flow = createLaneFlow(root, {
  items: slides,
  getKey: (slide) => slide.id,
  getAspectRatio: (slide) => slide.ratio,
  render,
  lanes: 4,
  loop: true,
  exhausted: true,
  drift: driftAt(96),
})

// When the next track starts: the lanes keep their place and change speed at once.
export function onTrackChange(bpm: number): void {
  flow.update({ drift: driftAt(bpm) })
}
