import { LaneFlow, type LaneFlowHandle } from '@laneflow/react'
import { useEffect, useRef, useState } from 'react'

interface Brand {
  name: string
  image: string
  width: number
  height: number
}

/** The scroller of the flow inside its positioned container. */
function scroller(container: HTMLElement): HTMLElement {
  return (
    container.querySelector<HTMLElement>('[data-laneflow-content]')?.parentElement ??
    container.querySelector<HTMLElement>(':scope > div') ??
    container
  )
}

/** Two endless rows of logos that run against each other. */
export function Marquee({ brands }: { brands: readonly Brand[] }) {
  const flowRef = useRef<LaneFlowHandle>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (container) scroller(container).id = 'brands'
  }, [])

  function toggle(): void {
    const flow = flowRef.current
    if (!flow) return
    if (flow.paused) flow.resume()
    else flow.pause()
    setPaused(flow.paused)
  }

  return (
    <>
      {/* Before the flow, so keyboard users reach it first (WCAG 2.2.2). */}
      <div className="marquee-controls">
        <button type="button" onClick={toggle}>
          {paused ? 'Resume motion' : 'Pause motion'}
        </button>
      </div>
      <div className="marquee" ref={containerRef}>
        <LaneFlow
          ref={flowRef}
          label="Brands"
          items={brands}
          getKey={(brand) => brand.name}
          getAspectRatio={(brand) => brand.width / brand.height}
          getLabel={(brand) => brand.name}
          direction="horizontal"
          lanes={2}
          gap={40}
          padding={16}
          // All logos are here, so the rows can repeat forever.
          exhausted
          loop
          // Rows at different speeds; a negative factor runs the other way.
          drift={{ speed: 45, lanes: [1, -0.7], idle: 1000, pauseControl: 'custom' }}
        >
          {(brand) => <img className="logo" src={brand.image} alt={brand.name} />}
        </LaneFlow>
      </div>
    </>
  )
}
