import { bpmToSpeed } from '@laneflow/core'
import { LaneFlow } from '@laneflow/react'

interface Slide {
  id: string
  ratio: number
  src: string
}

const PIXELS_PER_BEAT = 240

// `bpm` comes from your player: a number per track, tap tempo or an audio analysis.
export function MusicScreen({ slides, bpm }: { slides: Slide[]; bpm: number }) {
  return (
    <LaneFlow
      items={slides}
      getKey={(slide) => slide.id}
      getAspectRatio={(slide) => slide.ratio}
      lanes={4}
      loop
      exhausted
      // A new tempo changes the speed at once; the lanes keep their place.
      drift={{ speed: bpmToSpeed(bpm, PIXELS_PER_BEAT), lanes: [1, -1], pauseControl: 'none' }}
    >
      {(slide) => <img src={slide.src} alt="" />}
    </LaneFlow>
  )
}
