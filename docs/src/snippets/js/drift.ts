import { createLaneFlow, createPauseButton } from '@laneflow/core'

interface Slide {
  id: string
  src: string
  width: number
  height: number
}

declare const slides: Slide[]

const root = document.querySelector<HTMLElement>('#screen')
if (!root) throw new Error('#screen is missing')

const flow = createLaneFlow(root, {
  label: 'New arrivals',
  items: slides,
  exhausted: true, // all items are loaded
  loop: true, // so the flow repeats them endlessly
  getKey: (slide) => slide.id,
  getAspectRatio: (slide) => slide.width / slide.height,
  lanes: 4,
  drift: {
    speed: 40, // pixels per second
    lanes: [1, -1], // every second lane runs backward
    idle: 3000, // resume three seconds after the last input
  },
  render: (cell, slide) => {
    cell.innerHTML = `<img src="${slide.src}" alt="" width="${slide.width}" height="${slide.height}">`
  },
})

// Motion that lasts longer than five seconds must be pausable (WCAG 2.2.2).
// Put the button before the flow, so keyboard users reach it first.
root.parentElement?.before(createPauseButton(flow))
