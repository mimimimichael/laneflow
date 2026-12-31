import { createLaneFlow, createPauseButton } from '@laneflow/core'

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
export function shopWindow(screen: HTMLElement, products: readonly Product[]): () => void {
  const get = <E extends HTMLElement>(selector: string) => screen.querySelector(selector) as E
  const root = get('#window')
  const sheet = get<HTMLDialogElement>('#sheet')

  const flow = createLaneFlow(root, {
    label: 'New in store',
    items: products,
    getKey: (product) => product.id,
    getAspectRatio: (product) => product.ratio,
    getLabel: (product) => product.name,
    lanes: 3,
    gap: 10,
    padding: 10,
    exhausted: true,
    loop: true,
    // The middle lane runs the other way. Two seconds after the last touch,
    // the lanes start again, even if a finger or a mouse rests on the screen.
    drift: { speed: 36, lanes: [1, -0.8, 1.2], idle: 2000, maxHold: 4000 },
    render(cell, product) {
      cell.innerHTML = `
        <button type="button" class="item" data-id="${product.id}" aria-label="${product.name}">
          <img src="${product.image}" alt="" />
        </button>`
    },
  })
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

  root.addEventListener('click', (event) => {
    const id = (event.target as Element).closest<HTMLElement>('[data-id]')?.dataset.id
    const product = products.find((candidate) => candidate.id === id)
    if (product) open(product)
  })
  sheet.addEventListener('click', (event) => {
    if ((event.target as Element).closest('button')) sheet.close()
    else stay()
  })
  sheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') sheet.close()
    else stay()
  })
  sheet.addEventListener('close', () => {
    clearTimeout(away)
    if (resume) flow.resume()
    button.sync()
  })

  return () => {
    clearTimeout(away)
    button.remove()
    flow.destroy()
  }
}
