import { createPauseButton } from '@laneflow/core'
import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'

interface Slide {
  id: string
  src: string
  width: number
  height: number
}

declare const slides: Slide[]

defineLaneFlow()

// In the page: <lane-flow label="New arrivals" lanes="4" loop exhausted></lane-flow>
const flow = document.querySelector('lane-flow') as LaneFlowElement<Slide>

flow.items = slides
flow.getKey = (slide) => slide.id
flow.getAspectRatio = (slide) => slide.width / slide.height
flow.drift = { speed: 40, lanes: [1, -1], idle: 3000 }
flow.render = (cell, slide) => {
  cell.innerHTML = `<img src="${slide.src}" alt="" width="${slide.width}" height="${slide.height}">`
}

// Motion that lasts longer than five seconds must be pausable (WCAG 2.2.2).
// Put the button before the flow, so keyboard users reach it first.
flow.parentElement?.before(createPauseButton(flow))
