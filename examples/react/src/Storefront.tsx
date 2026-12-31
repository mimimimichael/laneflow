import { LaneFlow } from '@laneflow/react'
import { useCallback, useRef, useState } from 'react'
import { CATEGORIES, type Category, fetchPage, firstPage, type Product, total } from './catalog.ts'

/** Height of the caption below each image, in pixels: the `extra` of every item. */
const CAPTION = 56

/**
 * A storefront category page: category tabs, a product flow that loads more
 * while you scroll, and an end once the category is exhausted. Rendered on
 * the server with the first products, then taken over in the browser.
 */
export function Storefront() {
  const [category, setCategory] = useState<Category>('All')
  const [items, setItems] = useState<Product[]>(() => firstPage('All'))
  // Ignores pages that arrive after the category changed.
  const current = useRef(category)

  const choose = (next: Category) => {
    current.current = next
    setCategory(next)
    setItems(firstPage(next))
  }

  const loadMore = useCallback(async () => {
    const requested = current.current
    const offset = items.length
    const page = await fetchPage(requested, offset)
    if (current.current !== requested) return
    setItems((loaded) => (loaded.length === offset ? [...loaded, ...page] : loaded))
  }, [items.length])

  const exhausted = items.length >= total(category)

  return (
    <div className="shop">
      <div className="shop-tabs" role="toolbar" aria-label="Categories">
        {CATEGORIES.map((name) => (
          <button
            key={name}
            type="button"
            className="shop-tab"
            aria-pressed={name === category}
            onClick={() => choose(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="shop-frame">
        <LaneFlow
          id={`shop-${category}`}
          key={category}
          label={`${category} products`}
          items={items}
          getKey={(product) => product.id}
          getAspectRatio={(product) => product.ratio}
          getExtra={() => CAPTION}
          lanes={{ 0: 2, 640: 3, 960: 4 }}
          gap={12}
          padding={12}
          exhausted={exhausted}
          onEndReached={loadMore}
          serverCount={12}
        >
          {(product) => <ProductTile product={product} />}
        </LaneFlow>
      </div>
      <p className="shop-status" aria-live="polite">
        {exhausted
          ? `All ${items.length} ${category === 'All' ? 'products' : category.toLowerCase()} shown.`
          : `${items.length} of ${total(category)} loaded, more load while you scroll.`}
      </p>
    </div>
  )
}

function ProductTile({ product }: { product: Product }) {
  return (
    <a className="shop-tile" href={`#product-${product.id}`}>
      <span
        className="shop-image"
        aria-hidden="true"
        style={{
          background: `linear-gradient(135deg,hsl(${product.hue} 70% 55%),hsl(${product.hue + 40} 70% 40%))`,
        }}
      />
      <span className="shop-caption">
        <strong>{product.name}</strong>
        <span className="shop-price">{product.price}</span>
      </span>
    </a>
  )
}
