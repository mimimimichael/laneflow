import {
  type CellInfo,
  createLaneFlow,
  type EndReachedContext,
  type ExtraContext,
  type LaneFlow as Flow,
  type FlowAnchor,
  type FlowSnapshot,
  type Key,
  type LaneFlowOptions,
  type ScrollToItemOptions,
} from '@laneflow/core'
import { renderServerLayout } from '@laneflow/core/server'
import {
  type CSSProperties,
  type ForwardedRef,
  forwardRef,
  memo,
  type ReactElement,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal, flushSync } from 'react-dom'

/** Props of `LaneFlow`: the runtime options, with React children instead of `render`. */
export interface LaneFlowProps<T>
  extends Omit<LaneFlowOptions<T>, 'render' | 'release' | 'hydrate'> {
  /** Renders an item into its cell. */
  children: (item: T, info: CellInfo) => ReactNode
  /** Number of items rendered on the server and in the first client render. Default 24; 0 turns it off. */
  serverCount?: number | undefined
  /** Identifies the flow in the page, to scope its server CSS. Default: generated per component. */
  id?: string | undefined
  className?: string | undefined
  style?: CSSProperties | undefined
}

/** Imperative handle of `LaneFlow`, through `ref`. */
export interface LaneFlowHandle {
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

/** Cells the runtime mounted, as an external store for React. */
function createCellStore<T>() {
  const cells = new Map<HTMLElement, Entry<T>>()
  const listeners = new Set<() => void>()
  let version = 0
  let scheduled = false
  const emit = (): void => {
    scheduled = false
    version++
    // Render portals before the browser paints, so new cells never show up empty.
    flushSync(() => {
      for (const listener of listeners) listener()
    })
  }
  const changed = (): void => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(emit)
  }
  return {
    set(el: HTMLElement, item: T, info: CellInfo): void {
      cells.set(el, { el, item, info })
      changed()
    },
    delete(el: HTMLElement): void {
      if (cells.delete(el)) changed()
    },
    clear(): void {
      cells.clear()
      changed()
    },
    entries: (): Entry<T>[] => [...cells.values()],
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    version: (): number => version,
  }
}

/** Runs before paint in the browser, and quietly not at all on the server. */
const useClientLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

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
/** Accessors and callbacks whose presence alone matters to the runtime. */
const OPTIONAL_KEYS = ['getExtra', 'getLabel', 'onEndReached', 'onImpression'] as const

function same(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

function LaneFlowInner<T>(
  props: LaneFlowProps<T>,
  ref: ForwardedRef<LaneFlowHandle>,
): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  const flow = useRef<Flow<T> | null>(null)
  const latest = useRef(props)
  latest.current = props
  const [store] = useState(createCellStore<T>)
  const [hydrated, setHydrated] = useState(false)
  useSyncExternalStore(store.subscribe, store.version, store.version)
  const applied = useRef(props)
  // The last end request, so a remount (StrictMode, Fast Refresh) does not repeat it for the same items.
  const ended = useRef<{ items: readonly T[]; result: unknown } | null>(null)

  // Accessors and callbacks keep one identity for the runtime and always call the latest prop.
  const [stable] = useState(() => ({
    getKey: (item: T, index: number) => latest.current.getKey(item, index),
    getAspectRatio: (item: T, index: number) => latest.current.getAspectRatio(item, index),
    getExtra: (item: T, index: number, context: ExtraContext) =>
      latest.current.getExtra?.(item, index, context) ?? 0,
    getLabel: (item: T, index: number) => latest.current.getLabel?.(item, index),
    onEndReached: (context: EndReachedContext) => {
      const items = latest.current.items
      const prev = ended.current
      if (prev && prev.items === items) return prev.result as Promise<unknown> | undefined
      const result = latest.current.onEndReached?.(context)
      const entry = { items, result }
      ended.current = entry
      // A failed request may be repeated, as in the runtime.
      ;(result as Promise<unknown> | undefined)?.then?.(undefined, () => {
        if (ended.current === entry) ended.current = null
      })
      return result
    },
    onImpression: (...args: Parameters<NonNullable<LaneFlowProps<T>['onImpression']>>) =>
      latest.current.onImpression?.(...args),
    onWarning: (...args: Parameters<NonNullable<LaneFlowProps<T>['onWarning']>>) => {
      const onWarning = latest.current.onWarning
      if (onWarning) onWarning(...args)
      else if (typeof console !== 'undefined') console.warn(`[laneflow] ${args[0].message}`)
    },
  }))

  useClientLayoutEffect(() => {
    const element = root.current
    if (!element) return
    const p = latest.current
    const instance = createLaneFlow<T>(element, {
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
      getLabel: p.getLabel ? stable.getLabel : undefined,
      initialAnchor: p.initialAnchor,
      lanes: p.lanes,
      drift: p.drift,
      impressions: p.impressions,
      getKey: stable.getKey,
      getAspectRatio: stable.getAspectRatio,
      getExtra: p.getExtra ? stable.getExtra : undefined,
      onEndReached: p.onEndReached ? stable.onEndReached : undefined,
      onImpression: p.onImpression ? stable.onImpression : undefined,
      onWarning: stable.onWarning,
      hydrate: false,
      render: (cell, item, info) => store.set(cell, item, info),
      release: (cell) => store.delete(cell),
    })
    flow.current = instance
    applied.current = p
    setHydrated(true)
    return () => {
      flow.current = null
      instance.destroy()
      store.clear()
    }
  }, [store, stable])

  // Pass changed props to the runtime after each render.
  useClientLayoutEffect(() => {
    const instance = flow.current
    if (!instance) return
    const prev = applied.current
    const changes: Partial<LaneFlowOptions<T>> = {}
    for (const key of PLAIN_KEYS) {
      if (prev[key] !== props[key]) (changes as Record<string, unknown>)[key] = props[key]
    }
    for (const key of VALUE_KEYS) {
      if (!same(prev[key], props[key])) (changes as Record<string, unknown>)[key] = props[key]
    }
    for (const key of OPTIONAL_KEYS) {
      if (!prev[key] !== !props[key])
        (changes as Record<string, unknown>)[key] = props[key] ? stable[key] : undefined
    }
    applied.current = props
    if (Object.keys(changes).length > 0) instance.update(changes)
  })

  useImperativeHandle(
    ref,
    () => ({
      pause: () => flow.current?.pause(),
      resume: () => flow.current?.resume(),
      get paused() {
        return flow.current?.paused ?? false
      },
      scrollTo: (target, options) => flow.current?.scrollTo(target, options) ?? false,
      getAnchor: () => flow.current?.getAnchor(),
      inspect: () => {
        if (!flow.current) throw new Error('[laneflow] The flow is not mounted.')
        return flow.current.inspect()
      },
    }),
    [],
  )

  // Server markup: the first items, laid out by CSS, until the runtime takes over.
  const serverCount = props.serverCount ?? 24
  const id = useId()
  const [server] = useState(() =>
    serverCount > 0
      ? renderServerLayout(props.items, {
          ...props,
          id: props.id ?? id,
          count: serverCount,
        })
      : undefined,
  )
  const showServer = !hydrated && server !== undefined
  const { children } = props

  return (
    <>
      {showServer && (
        // As raw text: React 18 escapes the quotes and `>` of the selectors otherwise.
        // The CSS is generated from numbers and a sanitized id, never from user content.
        // biome-ignore lint/security/noDangerouslySetInnerHtml: see above
        <style dangerouslySetInnerHTML={{ __html: server.css }} />
      )}
      <div
        ref={root}
        className={props.className}
        style={props.style}
        {...(showServer ? server.rootAttributes : {})}
      >
        {showServer && (
          <div {...server.contentAttributes} key="server">
            {server.cells.map((cell) => (
              <div {...toProps(cell.attributes)} key={String(cell.key)}>
                {children(cell.item, serverInfo(cell.index, cell.key))}
              </div>
            ))}
          </div>
        )}
        {store
          .entries()
          .map(({ el, item, info }) =>
            createPortal(<Cell render={children} item={item} info={info} />, el, String(info.slot)),
          )}
      </div>
    </>
  )
}

interface CellProps {
  render: (item: never, info: CellInfo) => ReactNode
  item: unknown
  info: CellInfo
}

/**
 * One cell's content. Renders again only when its item, its cell info or the
 * `children` function changes, so appending items or a parent render with a
 * stable `children` does not re-render every visible cell.
 */
const Cell = memo(
  ({ render, item, info }: CellProps) => <>{render(item as never, info)}</>,
  (a, b) => a.render === b.render && a.item === b.item && a.info === b.info,
)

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

/** HTML attributes as React props. */
function toProps(attributes: Record<string, string>): Record<string, string | number> {
  const props: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(attributes)) {
    props[name === 'tabindex' ? 'tabIndex' : name] = name === 'tabindex' ? Number(value) : value
  }
  return props
}

/**
 * Endless, drifting, virtualized lanes. Renders `children(item, info)` for
 * each visible item; everything else is the framework-free runtime.
 */
export const LaneFlow = forwardRef(LaneFlowInner) as <T>(
  props: LaneFlowProps<T> & { ref?: Ref<LaneFlowHandle> | undefined },
) => ReactElement
