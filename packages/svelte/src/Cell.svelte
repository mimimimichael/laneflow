<script lang="ts">
import type { CellInfo } from '@laneflow/core'
import type { Snippet } from 'svelte'

interface Props {
  state: { item: unknown; info: CellInfo }
  render: Snippet<[unknown, CellInfo]>
}

let { state, render }: Props = $props()
</script>

{@render render(state.item, state.info)}
