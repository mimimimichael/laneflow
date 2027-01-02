import { defineLaneFlow, type LaneFlowElement } from '@laneflow/core/element'

interface Print {
  id: string
  title: string
  width: number
  height: number
  thumbnail: string
  image: string
}

/** A picture wall with a lightbox that pages through the pictures and keeps the wall in step. */
export function gallery(root: HTMLElement, prints: readonly Print[]): () => void {
  defineLaneFlow()
  const flow = root.querySelector('lane-flow') as LaneFlowElement<Print>
  const lightbox = root.querySelector('#lightbox') as HTMLDialogElement
  const picture = lightbox.querySelector('img') as HTMLImageElement
  const caption = lightbox.querySelector('figcaption') as HTMLElement
  let current = 0

  flow.items = prints
  flow.getKey = (print) => print.id
  flow.getAspectRatio = (print) => print.width / print.height
  flow.getLabel = (print) => print.title
  flow.render = (cell, print, { index }) => {
    cell.innerHTML = `
      <button type="button" class="print" data-index="${index}">
        <img src="${print.thumbnail}" alt="${print.title}" />
      </button>`
  }

  function show(index: number): void {
    const print = prints[index]
    if (!print) return
    current = index
    picture.src = print.image
    picture.alt = print.title
    // The size is known before the picture loads, so the dialog never jumps.
    picture.width = print.width
    picture.height = print.height
    picture.style.setProperty('--ratio', String(print.width / print.height))
    caption.textContent = `${print.title} (${index + 1} of ${prints.length})`
    // The wall follows behind the dialog, also to pictures that were never rendered.
    flow.scrollToItem({ index }, { align: 'nearest' })
  }
  const step = (by: number) => show((current + by + prints.length) % prints.length)
  const thumbnail = () => flow.querySelector<HTMLElement>(`[data-index="${current}"]`)

  function open(index: number): void {
    show(index)
    lightbox.showModal()
    const from = thumbnail()?.getBoundingClientRect()
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const to = picture.getBoundingClientRect()
    const x = from.left + from.width / 2 - (to.left + to.width / 2)
    const y = from.top + from.height / 2 - (to.top + to.height / 2)
    picture.animate(
      { transform: [`translate(${x}px, ${y}px) scale(${from.width / to.width})`, 'none'] },
      { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    )
  }

  const controller = new AbortController()
  const { signal } = controller
  flow.addEventListener(
    'click',
    (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-index]')
      if (button) open(Number(button.dataset.index))
    },
    { signal },
  )
  lightbox.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element
      const by = target.closest<HTMLElement>('[data-step]')?.dataset.step
      if (by) step(Number(by))
      // A click on the dialog itself is a click next to the picture.
      else if (target === lightbox || target.closest('[data-close]')) lightbox.close()
    },
    { signal },
  )
  lightbox.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'ArrowLeft') step(-1)
      if (event.key === 'ArrowRight') step(1)
    },
    { signal },
  )
  // Focus goes to the picture seen last, not to the one that opened the dialog.
  // Some browsers leave a half-visible element where it is, so the page scrolls explicitly.
  lightbox.addEventListener(
    'close',
    () => {
      const print = thumbnail()
      print?.focus({ preventScroll: true })
      print?.scrollIntoView({ block: 'nearest' })
    },
    { signal },
  )

  return () => {
    controller.abort()
    if (lightbox.open) lightbox.close()
  }
}
