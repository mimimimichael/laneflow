// The React binding in the performance harness: `window.mountReact` mounts
// the same flow as `window.mount`, through `@laneflow/react`.
import { LaneFlow, type LaneFlowProps } from '@laneflow/react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'

interface Item {
  id: number
  ratio: number
}

interface Options {
  host: HTMLElement
  items: Item[]
  images: string[]
  tiles: 'text' | 'image'
  lanes: number
  drift?: LaneFlowProps<Item>['drift']
  loop: boolean
  exhausted: boolean
  placement?: LaneFlowProps<Item>['placement']
  onRender: () => void
}

interface Mounted {
  setItems(items: Item[]): void
  destroy(): void
}

function mountReact(options: Options): Mounted {
  const { host, images, tiles, onRender } = options
  let root: Root | undefined = createRoot(host)
  const tile = (item: Item) => {
    onRender()
    return tiles === 'image' ? (
      <>
        <img alt="" decoding="async" src={images[item.id % images.length]} />
        <span>Product {item.id + 1}</span>
      </>
    ) : (
      String(item.id)
    )
  }
  const render = (items: Item[]) =>
    flushSync(() =>
      root?.render(
        <LaneFlow<Item>
          items={items}
          getKey={(item) => item.id}
          getAspectRatio={(item) => item.ratio}
          getExtra={tiles === 'image' ? () => 24 : undefined}
          lanes={options.lanes}
          gap={8}
          loop={options.loop}
          exhausted={options.exhausted}
          placement={options.placement}
          drift={options.drift}
          serverCount={0}
          style={{ position: 'absolute', inset: 0 }}
        >
          {tile}
        </LaneFlow>,
      ),
    )
  render(options.items)
  return {
    setItems: render,
    destroy() {
      root?.unmount()
      root = undefined
    },
  }
}

;(window as unknown as { mountReact: typeof mountReact }).mountReact = mountReact
