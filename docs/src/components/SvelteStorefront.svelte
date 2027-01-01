<script lang="ts">
import 'laneflow-example-vanilla/demo.css'
import { LaneFlow } from '@laneflow/svelte'
import { fetchPage } from 'laneflow-example-vanilla/demo'

type Product = ReturnType<typeof fetchPage>[number]

let products = $state<Product[]>(fetchPage(0))
let exhausted = $state(false)
let status = $state('')

async function loadMore(): Promise<void> {
  status = 'Loading more products…'
  await new Promise((resolve) => setTimeout(resolve, 400))
  const next = fetchPage(products.length)
  if (next.length === 0) {
    exhausted = true
    status = 'All products loaded.'
  } else {
    products = [...products, ...next]
    status = `${products.length} products loaded.`
  }
}
</script>

<div class="lf-svelte-demo">
  <div class="frame">
    <LaneFlow
      label="Products"
      items={products}
      getKey={(product) => product.id}
      getAspectRatio={(product) => product.ratio}
      getExtra={() => 56}
      lanes={{ 0: 2, 640: 3, 960: 4 }}
      gap={12}
      padding={12}
      serverCount={12}
      {exhausted}
      onEndReached={loadMore}
    >
      {#snippet item(product)}
        <article class="lf-tile">
          <div
            class="lf-image"
            style={`background: linear-gradient(135deg,hsl(${product.hue} 70% 55%),hsl(${product.hue + 40} 70% 40%))`}
          >
            {product.id + 1}
          </div>
          <div class="lf-caption">
            <strong>{product.name}</strong>
            <span class="lf-price">{product.price}</span>
          </div>
        </article>
      {/snippet}
    </LaneFlow>
  </div>
  <p class="lf-status" aria-live="polite">{status}</p>
</div>

<style>
  .lf-svelte-demo {
    margin-block: 1.5rem;
  }
  .frame {
    position: relative;
    height: 520px;
    border-radius: 12px;
    background: #ececf1;
    overflow: hidden;
  }
</style>
