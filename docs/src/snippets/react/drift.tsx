import { LaneFlow, type LaneFlowHandle } from '@laneflow/react'
import { useRef, useState } from 'react'

interface Slide {
  id: string
  src: string
  width: number
  height: number
}

export function Screen({ slides }: { slides: Slide[] }) {
  const flow = useRef<LaneFlowHandle>(null)
  const [paused, setPaused] = useState(false)

  function toggle() {
    if (paused) flow.current?.resume()
    else flow.current?.pause()
    setPaused(!paused)
  }

  return (
    <>
      {/* Before the flow, so keyboard users reach it first (WCAG 2.2.2). */}
      <button type="button" onClick={toggle}>
        {paused ? 'Resume motion' : 'Pause motion'}
      </button>
      <div style={{ position: 'relative', height: '80vh' }}>
        <LaneFlow
          ref={flow}
          label="New arrivals"
          items={slides}
          exhausted // all items are loaded
          loop // so the flow repeats them endlessly
          getKey={(slide) => slide.id}
          getAspectRatio={(slide) => slide.width / slide.height}
          lanes={4}
          drift={{ speed: 40, lanes: [1, -1], idle: 3000, pauseControl: 'custom' }}
        >
          {(slide) => <img src={slide.src} alt="" width={slide.width} height={slide.height} />}
        </LaneFlow>
      </div>
    </>
  )
}
