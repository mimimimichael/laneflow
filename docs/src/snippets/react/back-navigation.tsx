import { type FlowAnchor, LaneFlow, type LaneFlowHandle } from '@laneflow/react'
import { useEffect, useRef, useState } from 'react'

interface Product {
  sku: string
  name: string
  ratio: number
}

export function Catalog({ products }: { products: Product[] }) {
  const flow = useRef<LaneFlowHandle>(null)
  // Read once: initialAnchor is used when the component mounts.
  const [anchor] = useState<FlowAnchor | undefined>(
    () => (history.state as { anchor?: FlowAnchor } | null)?.anchor,
  )

  useEffect(() => {
    const save = () =>
      history.replaceState({ ...history.state, anchor: flow.current?.getAnchor() }, '')
    addEventListener('pagehide', save)
    return () => {
      save() // also when the app navigates away without leaving the page
      removeEventListener('pagehide', save)
    }
  }, [])

  return (
    <div style={{ position: 'relative', height: 600 }}>
      <LaneFlow
        ref={flow}
        initialAnchor={anchor}
        items={products}
        getKey={(product) => product.sku}
        getAspectRatio={(product) => product.ratio}
      >
        {(product) => <a href={`/p/${product.sku}`}>{product.name}</a>}
      </LaneFlow>
    </div>
  )
}
