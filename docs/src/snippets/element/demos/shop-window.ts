import { createPauseButton } from '@laneflow/core'
import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'

interface Product {
  id: string
  name: string
  price: number
  text: string
  image: string
  ratio: number
}

/** Milliseconds without a touch until the screen puts the details away. */
const AWAY = 20_000

/** A screen that runs on its own until someone touches a product. */
export function shopWindow(root: HTMLElement, products: readonly Product[]): () => void {
  defineLaneFlow()
  const screen = (root.querySelector('.screen') ?? root) as HTMLElement
  const flow = root.querySelector('lane-flow') as LaneFlowElement<Product>
  const sheet = screen.querySelector('#sheet') as HTMLDialogElement
  const get = <E extends HTMLElement>(selector: string) => screen.querySelector(selector) as E

  flow.items = products
  flow.getKey = (product) => product.id
  flow.getAspectRatio = (product) => product.ratio
  flow.getLabel = (product) => product.name
  // The middle lane runs the other way. Two seconds after the last touch,
  // the lanes start again, even if a finger or a mouse rests on the screen.
  flow.drift = { speed: 36, lanes: [1, -0.8, 1.2], idle: 2000, maxHold: 4000 }
  flow.render = (cell, product) => {
    cell.innerHTML = `
      <button type="button" class="item" data-id="${product.id}" aria-label="${product.name}">
        <img src="${product.image}" alt="" />
      </button>`
  }
  const button = createPauseButton(flow)
  get('header').append(button)

  let away: ReturnType<typeof setTimeout> | undefined
  let resume = false

  function open(product: Product): void {
    get<HTMLImageElement>('#sheet img').src = product.image
    get('#sheet h2').textContent = product.name
    get('#sheet p').textContent = product.text
    get('#sheet div > strong').textContent = `€${product.price}`
    stay()
    if (sheet.open) return
    // Someone may have paused the lanes with the button: leave them paused then.
    resume = !flow.paused
    flow.pause()
    button.sync()
    sheet.show()
  }
  function stay(): void {
    clearTimeout(away)
    away = setTimeout(() => sheet.close(), AWAY)
  }

  const controller = new AbortController()
  const { signal } = controller
  flow.addEventListener(
    'click',
    (event) => {
      const id = (event.target as Element).closest<HTMLElement>('[data-id]')?.dataset.id
      const product = products.find((candidate) => candidate.id === id)
      if (product) open(product)
    },
    { signal },
  )
  sheet.addEventListener(
    'click',
    (event) => {
      if ((event.target as Element).closest('button')) sheet.close()
      else stay()
    },
    { signal },
  )
  sheet.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') sheet.close()
      else stay()
    },
    { signal },
  )
  sheet.addEventListener(
    'close',
    () => {
      clearTimeout(away)
      if (resume) flow.resume()
      button.sync()
    },
    { signal },
  )

  return () => {
    clearTimeout(away)
    controller.abort()
    if (sheet.open) sheet.close()
    button.remove()
  }
}
