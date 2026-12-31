import {
  type CellInfo,
  createLaneFlow,
  type EndReachedContext,
  type ExtraContext,
  type LaneFlow as Flow,
  type FlowAnchor,
  type FlowSnapshot,
  type Impression,
  type Key,
  type LaneFlowOptions,
  type LayoutWarning,
  type ScrollToItemOptions,
} from '@laneflow/core'
import { renderServerLayout } from '@laneflow/core/server'
import {
  type AllowedComponentProps,
  type ComponentObjectPropsOptions,
  defineComponent,
  Fragment,
  h,
  markRaw,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  type PropType,
  ref,
  shallowRef,
  Teleport,
  useId,
  type VNode,
  type VNodeProps,
  watch,
} from 'vue'

/** Props of `LaneFlow`: the runtime options, with the default slot instead of `render`. */
export interface LaneFlowProps<T>
  extends Omit<LaneFlowOptions<T>, 'render' | 'release' | 'hydrate'> {
  /** Number of items rendered on the server and in the first client render. Default 24; 0 turns it off. */
  serverCount?: number | undefined
  /** Identifies the flow in the page, to scope its server CSS. Default: generated per component. */
  id?: string | undefined
}

/** What the default slot receives for each item. */
export interface LaneFlowSlotProps<T> {
  item: T
  info: CellInfo
}

/** Methods exposed through a template ref. */
export interface LaneFlowExposed {
  pause(): void
  resume(): void
  readonly paused: boolean
  scrollTo(target: { key: Key } | { index: number }, options?: ScrollToItemOptions): boolean
  /** The reading position, for the `initialAnchor` prop of a later mount. */
  getAnchor(): FlowAnchor | undefined
  inspect(): FlowSnapshot
}

interface Entry<T> {
  el: HTMLElement
  item: T
  info: CellInfo
}

/** Options passed to the runtime only when they change by value, not by identity. */
const VALUE_KEYS = ['lanes', 'drift', 'impressions', 'announce'] as const
const PLAIN_KEYS = [
  'items',
  'gap',
  'padding',
  'direction',
  'loop',
  'placement',
  'exhausted',
  'overscan',
  'scroller',
  'wheel',
  'endThreshold',
  'label',
  'rem',
] as const
/** Accessors and listeners whose presence alone matters to the runtime. */
const OPTIONAL_KEYS = ['getExtra', 'getLabel', 'onEndReached', 'onImpression'] as const
const ACCESSOR_KEYS = [
  'getKey',
  'getAspectRatio',
  'getExtra',
  'getLabel',
  'onEndReached',
  'onImpression',
  'onWarning',
] as const

const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)

const any = { type: null as unknown as PropType<unknown>, default: undefined }
const props = Object.fromEntries(
  [...PLAIN_KEYS, ...VALUE_KEYS, ...ACCESSOR_KEYS, 'initialAnchor', 'serverCount', 'id'].map(
    (key) => [key, any],
  ),
) as ComponentObjectPropsOptions
// Boolean options: `<LaneFlow loop>` means true, as for any Vue boolean prop.
props.loop = { type: Boolean, default: undefined }
props.exhausted = { type: Boolean, default: undefined }
props.drift = { type: [Boolean, Object], default: undefined }
props.announce = { type: [Boolean, Object], default: undefined }

/** Approximate cell info for server rendering, where sizes are left to CSS. */
const serverInfo = (index: number, key: Key): CellInfo => ({
  key,
  index,
  slot: index,
  cycle: 0,
  lane: -1,
  width: 0,
  height: 0,
  hydrating: false,
})

type Slot = (props: LaneFlowSlotProps<unknown>) => VNode[]

/**
 * One cell's content. Renders again only when its item, its cell info or
 * the slot changes, so appending items does not re-render every visible cell.
 */
const Cell = defineComponent({
  props: ['item', 'info', 'slot'],
  setup: (p) => () => (p.slot as Slot | undefined)?.({ item: p.item, info: p.info }),
})

const Component = defineComponent({
  name: 'LaneFlow',
  inheritAttrs: false,
  props,
  setup(rawProps, { slots, attrs, expose }) {
    const p = rawProps as unknown as LaneFlowProps<unknown>
    const root = ref<HTMLElement>()
    let flow: Flow<unknown> | undefined
    let anchor: FlowAnchor | undefined
    let paused = false
    const hydrated = ref(false)
    // The last end request, so a reactivation (KeepAlive) does not repeat it for the same items.
    let ended: { items: readonly unknown[]; result: unknown } | null = null

    // Cells the runtime mounted, published to the render once per microtask.
    const map = new Map<HTMLElement, Entry<unknown>>()
    const cells = shallowRef<Entry<unknown>[]>([])
    let scheduled = false
    const publish = (): void => {
      if (scheduled) return
      scheduled = true
      queueMicrotask(() => {
        scheduled = false
        cells.value = [...map.values()]
      })
    }

    // Accessors and callbacks keep one identity for the runtime and always call the latest prop.
    const stable = {
      getKey: (item: unknown, index: number) => p.getKey(item, index),
      getAspectRatio: (item: unknown, index: number) => p.getAspectRatio(item, index),
      getExtra: (item: unknown, index: number, context: ExtraContext) =>
        p.getExtra?.(item, index, context) ?? 0,
      getLabel: (item: unknown, index: number) => p.getLabel?.(item, index),
      onEndReached: (context: EndReachedContext) => {
        const items = p.items
        if (ended && ended.items === items) return ended.result
        const result = p.onEndReached?.(context)
        const entry = { items, result }
        ended = entry
        // A failed request may be repeated, as in the runtime.
        ;(result as Promise<unknown> | undefined)?.then?.(undefined, () => {
          if (ended === entry) ended = null
        })
        return result
      },
      onImpression: (impression: Impression<unknown>) => p.onImpression?.(impression),
      onWarning: (warning: LayoutWarning) => {
        if (p.onWarning) p.onWarning(warning)
        else if (typeof console !== 'undefined') console.warn(`[laneflow] ${warning.message}`)
      },
    }

    let applied: Record<string, unknown> = {}
    const snapshot = (): Record<string, unknown> => {
      const out: Record<string, unknown> = {}
      for (const key of [...PLAIN_KEYS, ...VALUE_KEYS]) out[key] = p[key]
      for (const key of OPTIONAL_KEYS) out[key] = p[key]
      return out
    }

    function start(): void {
      const element = root.value
      if (!element || flow) return
      flow = createLaneFlow<unknown>(element, {
        items: p.items,
        gap: p.gap,
        padding: p.padding,
        direction: p.direction,
        loop: p.loop,
        placement: p.placement,
        exhausted: p.exhausted,
        overscan: p.overscan,
        scroller: p.scroller,
        wheel: p.wheel,
        endThreshold: p.endThreshold,
        label: p.label,
        rem: p.rem,
        announce: p.announce,
        lanes: p.lanes,
        drift: p.drift,
        impressions: p.impressions,
        initialAnchor: anchor ?? p.initialAnchor,
        getKey: stable.getKey,
        getAspectRatio: stable.getAspectRatio,
        getExtra: p.getExtra ? stable.getExtra : undefined,
        getLabel: p.getLabel ? stable.getLabel : undefined,
        onEndReached: p.onEndReached ? stable.onEndReached : undefined,
        onImpression: p.onImpression ? stable.onImpression : undefined,
        onWarning: stable.onWarning,
        hydrate: false,
        render: (el, item, info) => {
          map.set(el, { el, item, info })
          publish()
        },
        release: (el) => {
          if (map.delete(el)) publish()
        },
      })
      applied = snapshot()
      if (paused) flow.pause()
      hydrated.value = true
    }

    function stop(): void {
      if (!flow) return
      paused = flow.paused
      anchor = flow.getAnchor() ?? anchor
      flow.destroy()
      flow = undefined
      map.clear()
      cells.value = []
    }

    onMounted(start)
    onActivated(start)
    onDeactivated(stop)
    onBeforeUnmount(stop)

    // Pass changed props to the runtime.
    watch(
      (): unknown[] => [...PLAIN_KEYS, ...VALUE_KEYS, ...OPTIONAL_KEYS].map((key) => p[key]),
      () => {
        if (!flow) return
        const next = snapshot()
        const changes: Record<string, unknown> = {}
        for (const key of PLAIN_KEYS) if (applied[key] !== next[key]) changes[key] = next[key]
        for (const key of VALUE_KEYS) if (!same(applied[key], next[key])) changes[key] = next[key]
        for (const key of OPTIONAL_KEYS)
          if (!applied[key] !== !next[key]) changes[key] = next[key] ? stable[key] : undefined
        applied = next
        if (Object.keys(changes).length > 0) flow.update(changes)
      },
    )

    expose(
      markRaw({
        pause: () => {
          paused = true
          flow?.pause()
        },
        resume: () => {
          paused = false
          flow?.resume()
        },
        get paused() {
          return flow?.paused ?? paused
        },
        scrollTo: (target: { key: Key } | { index: number }, options?: ScrollToItemOptions) =>
          flow?.scrollTo(target, options) ?? false,
        getAnchor: () => flow?.getAnchor() ?? anchor,
        inspect: () => {
          if (!flow) throw new Error('[laneflow] The flow is not mounted.')
          return flow.inspect()
        },
      } satisfies LaneFlowExposed),
    )

    // Server markup: the first items, laid out by CSS, until the runtime takes over.
    const serverCount = p.serverCount ?? 24
    const id = useId()
    const server =
      serverCount > 0
        ? renderServerLayout(p.items, {
            ...(p as LaneFlowProps<unknown>),
            id: p.id ?? id,
            count: serverCount,
          })
        : undefined

    return () => {
      const slot = slots.default as Slot | undefined
      const showServer = !hydrated.value && server !== undefined
      return h(Fragment, [
        // The CSS is generated from numbers and a sanitized id, never from user content.
        showServer ? h('style', { innerHTML: server.css }) : null,
        h(
          'div',
          { ...attrs, ref: root, ...(showServer ? server.rootAttributes : {}) },
          showServer
            ? [
                h(
                  'div',
                  { ...server.contentAttributes, key: 'server' },
                  server.cells.map((cell) =>
                    h(
                      'div',
                      { ...cell.attributes, key: String(cell.key) },
                      slot?.({ item: cell.item, info: serverInfo(cell.index, cell.key) }),
                    ),
                  ),
                ),
              ]
            : [],
        ),
        ...cells.value.map(({ el, item, info }) =>
          h(Teleport, { to: el, key: info.slot }, [h(Cell, { item, info, slot })]),
        ),
      ])
    }
  },
})

/**
 * Endless, drifting, virtualized lanes. Renders the default slot with
 * `{ item, info }` for each visible item; everything else is the
 * framework-free runtime.
 */
export const LaneFlow = Component as unknown as new <T>() => {
  $props: LaneFlowProps<T> & VNodeProps & AllowedComponentProps
  $slots: { default?: (props: LaneFlowSlotProps<T>) => VNode[] }
} & LaneFlowExposed
