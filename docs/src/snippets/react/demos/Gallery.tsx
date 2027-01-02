import { LaneFlow, type LaneFlowHandle } from '@laneflow/react'
import { type KeyboardEvent, type MouseEvent, useEffect, useRef } from 'react'

interface Print {
  id: string
  title: string
  width: number
  height: number
  thumbnail: string
  image: string
}

/** The scroller of the flow inside its positioned container. */
function scroller(container: HTMLElement): HTMLElement {
  return (
    container.querySelector<HTMLElement>('[data-laneflow-content]')?.parentElement ??
    container.querySelector<HTMLElement>(':scope > div') ??
    container
  )
}

/** A picture wall with a lightbox that pages through the pictures and keeps the wall in step. */
export function Gallery({ prints }: { prints: readonly Print[] }) {
  const flowRef = useRef<LaneFlowHandle>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pictureRef = useRef<HTMLImageElement>(null)
  const captionRef = useRef<HTMLElement>(null)
  const currentRef = useRef(0)

  function thumbnail(): HTMLElement | null {
    return (
      containerRef.current?.querySelector<HTMLElement>(`[data-index="${currentRef.current}"]`) ??
      null
    )
  }

  function show(index: number): void {
    const print = prints[index]
    if (!print) return
    currentRef.current = index
    const picture = pictureRef.current
    const caption = captionRef.current
    if (picture) {
      picture.src = print.image
      picture.alt = print.title
      // The size is known before the picture loads, so the dialog never jumps.
      picture.width = print.width
      picture.height = print.height
      picture.style.setProperty('--ratio', String(print.width / print.height))
    }
    if (caption) caption.textContent = `${print.title} (${index + 1} of ${prints.length})`
    // The wall follows behind the dialog, also to pictures that were never rendered.
    flowRef.current?.scrollTo({ index }, { align: 'nearest' })
  }

  function step(by: number): void {
    show((currentRef.current + by + prints.length) % prints.length)
  }

  function open(index: number): void {
    show(index)
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    const from = thumbnail()?.getBoundingClientRect()
    const picture = pictureRef.current
    if (!from || !picture || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const to = picture.getBoundingClientRect()
    const x = from.left + from.width / 2 - (to.left + to.width / 2)
    const y = from.top + from.height / 2 - (to.top + to.height / 2)
    picture.animate(
      { transform: [`translate(${x}px, ${y}px) scale(${from.width / to.width})`, 'none'] },
      { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    )
  }

  useEffect(() => {
    const container = containerRef.current
    const dialog = dialogRef.current
    if (!container || !dialog) return
    scroller(container).id = 'prints'
    // Focus goes to the picture seen last, not to the one that opened the dialog.
    // Some browsers leave a half-visible element where it is, so the page scrolls explicitly.
    const onClose = (): void => {
      const print = containerRef.current?.querySelector<HTMLElement>(
        `[data-index="${currentRef.current}"]`,
      )
      print?.focus({ preventScroll: true })
      print?.scrollIntoView({ block: 'nearest' })
    }
    dialog.addEventListener('close', onClose)
    return () => dialog.removeEventListener('close', onClose)
  }, [])

  function handleDialogClick(event: MouseEvent<HTMLDialogElement>): void {
    const target = event.target
    if (!(target instanceof Element)) return
    const by = target.closest<HTMLElement>('[data-step]')?.dataset.step
    if (by) step(Number(by))
    // A click on the dialog itself is a click next to the picture.
    else if (target === dialogRef.current || target.closest('[data-close]'))
      dialogRef.current?.close()
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLDialogElement>): void {
    if (event.key === 'ArrowLeft') step(-1)
    if (event.key === 'ArrowRight') step(1)
  }

  return (
    <>
      <div className="gallery" ref={containerRef}>
        <LaneFlow
          ref={flowRef}
          label="Prints"
          items={prints}
          exhausted
          getKey={(print) => print.id}
          getAspectRatio={(print) => print.width / print.height}
          getLabel={(print) => print.title}
          lanes={{ 0: 2, 480: 3, 760: 4 }}
          gap={10}
          padding={10}
        >
          {(print, { index }) => (
            <button type="button" className="print" data-index={index} onClick={() => open(index)}>
              <img src={print.thumbnail} alt={print.title} />
            </button>
          )}
        </LaneFlow>
      </div>
      <dialog
        id="lightbox"
        aria-label="Print viewer"
        ref={dialogRef}
        onClick={handleDialogClick}
        onKeyDown={handleDialogKeyDown}
      >
        <figure>
          <img alt="" ref={pictureRef} />
          <figcaption aria-live="polite" ref={captionRef}></figcaption>
        </figure>
        <button type="button" data-step="-1" aria-label="Previous print">
          ‹
        </button>
        <button type="button" data-step="1" aria-label="Next print">
          ›
        </button>
        <button type="button" data-close aria-label="Close">
          ×
        </button>
      </dialog>
    </>
  )
}
