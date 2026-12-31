import { createLaneFlow, createPauseButton } from '@laneflow/core'

interface Brand {
  name: string
  image: string
  width: number
  height: number
}

/** Two endless rows of logos that run against each other. */
export function marquee(
  root: HTMLElement,
  controls: HTMLElement,
  brands: readonly Brand[],
): () => void {
  const flow = createLaneFlow(root, {
    label: 'Brands',
    items: brands,
    getKey: (brand) => brand.name,
    getAspectRatio: (brand) => brand.width / brand.height,
    getLabel: (brand) => brand.name,
    direction: 'horizontal',
    lanes: 2,
    gap: 40,
    padding: 16,
    // All logos are here, so the rows can repeat forever.
    exhausted: true,
    loop: true,
    // Rows at different speeds; a negative factor runs the other way.
    drift: { speed: 45, lanes: [1, -0.7], idle: 1000 },
    render(cell, brand) {
      cell.innerHTML = `<img class="logo" src="${brand.image}" alt="${brand.name}" />`
    },
  })
  const button = createPauseButton(flow)
  controls.append(button)
  return () => {
    button.remove()
    flow.destroy()
  }
}
