import { LaneFlow, type LaneFlowHandle } from '@laneflow/react'
import { type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from 'react'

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

/** The scroller of the flow inside its positioned container. */
function scroller(container: HTMLElement): HTMLElement {
  return (
    container.querySelector<HTMLElement>('[data-laneflow-content]')?.parentElement ??
    container.querySelector<HTMLElement>(':scope > div') ??
    container
  )
}

/** A screen that runs on its own until someone touches a product. */
export function ShopWindow({ products }: { products: readonly Product[] }) {
  const flowRef = useRef<LaneFlowHandle>(null)
  const lanesRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDialogElement>(null)
  const away = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const resume = useRef(false)
  const [paused, setPaused] = useState(false)
  const [selected, setSelected] = useState<Product | null>(null)

  function toggle(): void {
    const flow = flowRef.current
    if (!flow) return
    if (flow.paused) flow.resume()
    else flow.pause()
    setPaused(flow.paused)
  }

  function stay(): void {
    clearTimeout(away.current)
    away.current = setTimeout(() => sheetRef.current?.close(), AWAY)
  }

  function open(product: Product): void {
    setSelected(product)
    stay()
    const sheet = sheetRef.current
    if (!sheet || sheet.open) return
    // Someone may have paused the lanes with the button: leave them paused then.
    resume.current = !(flowRef.current?.paused ?? false)
    flowRef.current?.pause()
    setPaused(flowRef.current?.paused ?? false)
    sheet.show()
  }

  useEffect(() => {
    const lanes = lanesRef.current
    const sheet = sheetRef.current
    if (!lanes || !sheet) return
    scroller(lanes).id = 'window'
    const onClose = (): void => {
      clearTimeout(away.current)
      if (resume.current) flowRef.current?.resume()
      setPaused(flowRef.current?.paused ?? false)
    }
    sheet.addEventListener('close', onClose)
    return () => {
      sheet.removeEventListener('close', onClose)
      clearTimeout(away.current)
    }
  }, [])

  function handleSheetClick(event: MouseEvent<HTMLDialogElement>): void {
    const target = event.target
    if (target instanceof Element && target.closest('button')) sheetRef.current?.close()
    else stay()
  }

  function handleSheetKeyDown(event: KeyboardEvent<HTMLDialogElement>): void {
    if (event.key === 'Escape') sheetRef.current?.close()
    else stay()
  }

  return (
    <div className="screen">
      <header>
        <strong>New in store</strong>
        <span>Touch what you like</span>
        <button type="button" onClick={toggle}>
          {paused ? 'Resume motion' : 'Pause motion'}
        </button>
      </header>
      <div className="lanes" ref={lanesRef}>
        <LaneFlow
          ref={flowRef}
          label="New in store"
          items={products}
          getKey={(product) => product.id}
          getAspectRatio={(product) => product.ratio}
          getLabel={(product) => product.name}
          lanes={3}
          gap={10}
          padding={10}
          exhausted
          loop
          // The middle lane runs the other way. Two seconds after the last touch,
          // the lanes start again, even if a finger or a mouse rests on the screen.
          drift={{
            speed: 36,
            lanes: [1, -0.8, 1.2],
            idle: 2000,
            maxHold: 4000,
            pauseControl: 'custom',
          }}
        >
          {(product) => (
            <button
              type="button"
              className="item"
              data-id={product.id}
              aria-label={product.name}
              onClick={() => open(product)}
            >
              <img src={product.image} alt="" />
            </button>
          )}
        </LaneFlow>
      </div>
      <dialog
        id="sheet"
        aria-labelledby="sheet-name"
        ref={sheetRef}
        onClick={handleSheetClick}
        onKeyDown={handleSheetKeyDown}
      >
        <img src={selected?.image} alt="" />
        <div>
          <h2 id="sheet-name">{selected?.name ?? 'Product'}</h2>
          <p>{selected?.text ?? ''}</p>
          <strong>{selected ? `€${selected.price}` : ''}</strong>
          <button type="button">Back</button>
        </div>
      </dialog>
    </div>
  )
}
