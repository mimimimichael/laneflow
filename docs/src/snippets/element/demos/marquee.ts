import { createPauseButton } from '@laneflow/core'
import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'

interface Brand {
  name: string
  image: string
  width: number
  height: number
}

/** Two endless rows of logos that run against each other. */
export function marquee(root: HTMLElement, brands: readonly Brand[]): () => void {
  defineLaneFlow()
  const flow = root.querySelector('lane-flow') as LaneFlowElement<Brand>
  const controls = root.querySelector('.marquee-controls') as HTMLElement

  flow.items = brands
  flow.getKey = (brand) => brand.name
  flow.getAspectRatio = (brand) => brand.width / brand.height
  flow.getLabel = (brand) => brand.name
  // Rows at different speeds; a negative factor runs the other way.
  flow.drift = { speed: 45, lanes: [1, -0.7], idle: 1000 }
  flow.render = (cell, brand) => {
    cell.innerHTML = `<img class="logo" src="${brand.image}" alt="${brand.name}" />`
  }

  const button = createPauseButton(flow)
  controls.append(button)
  return () => {
    button.remove()
  }
}
