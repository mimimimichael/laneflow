import { bpmToSpeed } from '@laneflow/core'
import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'

interface Slide {
  id: string
  ratio: number
}

defineLaneFlow()

// In the page: <lane-flow lanes="4" loop exhausted></lane-flow>
const flow = document.querySelector('lane-flow') as LaneFlowElement<Slide>
const PIXELS_PER_BEAT = 240

// Call it when the next track starts: the lanes keep their place and change speed at once.
export function setTempo(bpm: number): void {
  flow.drift = { speed: bpmToSpeed(bpm, PIXELS_PER_BEAT), lanes: [1, -1], pauseControl: 'none' }
}

setTempo(96)
