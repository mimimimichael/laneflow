// Only the public entry point, like any other binding.
import {
  type CellInfo,
  createLaneFlow,
  type EndReachedContext,
  type ExtraContext,
  type FlowAnchor,
  type FlowSnapshot,
  type Impression,
  type Key,
  type LaneFlow,
  type LaneFlowOptions,
  type Lanes,
  type LayoutWarning,
  type ScrollToItemOptions,
} from '../index.ts'

declare const process: { env: { NODE_ENV?: string } } | undefined
/** True unless a bundler replaced `process.env.NODE_ENV` with `'production'`. */
const isDev = (): boolean => typeof process === 'undefined' || process.env.NODE_ENV !== 'production'

/** Detail of `laneflow-end-reached`. */
export interface EndReachedDetail extends EndReachedContext {
  /**
   * Hands the request's promise to the flow: while it is pending no new
   * request fires for the same items, and a rejection allows the next one.
   */
  waitUntil(promise: PromiseLike<unknown>): void
}

/** Events of `LaneFlowElement`. They do not bubble: listen on the element. */
export interface LaneFlowElementEventMap<T = unknown> extends HTMLElementEventMap {
  'laneflow-end-reached': CustomEvent<EndReachedDetail>
  'laneflow-impression': CustomEvent<Impression<T>>
  /** Cancel it to keep the warning out of the console. */
  'laneflow-warning': CustomEvent<LayoutWarning>
}

type Options<T> = LaneFlowOptions<T>
type OptionKey = keyof Options<unknown>

const OPTION_KEYS: readonly OptionKey[] = [
  'items',
  'render',
  'release',
  'getKey',
  'getAspectRatio',
  'getExtra',
  'getLabel',
  'rem',
  'lanes',
  'gap',
  'padding',
  'direction',
  'loop',
  'placement',
  'overscan',
  'scroller',
  'wheel',
  'exhausted',
  'endThreshold',
  'onEndReached',
  'drift',
  'label',
  'announce',
  'onImpression',
  'impressions',
  'initialAnchor',
  'hydrate',
  'onWarning',
]

/** Options compared by value, so equal objects written inline cause no update. */
const VALUE_KEYS = new Set<OptionKey>([
  'lanes',
  'drift',
  'impressions',
  'announce',
  'initialAnchor',
])

/** Options read only when the flow starts. */
const START_KEYS = new Set<OptionKey>(['initialAnchor', 'hydrate'])

type Parse = (value: string | null) => unknown
const text: Parse = (value) => value ?? undefined
const number: Parse = (value) => (value === null ? undefined : Number(value))
const flag: Parse = (value) => (value === null ? undefined : true)
/** `"3"`, or breakpoints as `min:count` pairs: `"0:1 600:2 900:3"`. */
const lanes: Parse = (value) => {
  if (value === null) return undefined
  if (!value.includes(':')) return Number(value)
  const out: Record<number, number> = {}
  for (const pair of value.trim().split(/[\s,]+/)) {
    const [min, count] = pair.split(':')
    out[Number(min)] = Number(count)
  }
  return out as Lanes
}

/** Attributes for options that are strings, numbers or booleans. */
const ATTRIBUTES: Record<string, [OptionKey, Parse]> = {
  direction: ['direction', text],
  placement: ['placement', text],
  lanes: ['lanes', lanes],
  gap: ['gap', number],
  padding: ['padding', number],
  loop: ['loop', flag],
  exhausted: ['exhausted', flag],
  drift: ['drift', flag],
  label: ['label', text],
  overscan: ['overscan', number],
  scroller: ['scroller', text],
  wheel: ['wheel', text],
  'end-threshold': ['endThreshold', number],
  announce: ['announce', flag],
}

const same = (a: unknown, b: unknown): boolean =>
  a === b ||
  (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b))

/** `HTMLElement` where it exists; on the server the module loads without defining anything usable. */
const Base: typeof HTMLElement =
  typeof HTMLElement === 'undefined' ? (class {} as typeof HTMLElement) : HTMLElement

/**
 * A custom element that renders a flow into itself, in the light DOM. Every
 * `createLaneFlow` option is a property of the same name; scalar options are
 * also attributes. The flow starts once the element is connected and has
 * `items`, `getKey`, `getAspectRatio` and `render`. Register it with
 * `defineLaneFlow`.
 */
// biome-ignore lint/suspicious/noUnsafeDeclarationMerging: the merged interface types accessors defined in the static block
export class LaneFlowElement<T = unknown> extends Base {
  static readonly observedAttributes: string[] = Object.keys(ATTRIBUTES)

  // Options as properties on the prototype, so they work like any element property.
  static {
    for (const key of OPTION_KEYS) {
      Object.defineProperty(LaneFlowElement.prototype, key, {
        configurable: true,
        enumerable: true,
        get(this: LaneFlowElement) {
          return (this.#options as Record<string, unknown>)[key]
        },
        set(this: LaneFlowElement, value: unknown) {
          this.#set(key, value)
        },
      })
    }
  }

  #options: Partial<Options<T>> = {}
  #patch: Partial<Options<T>> = {}
  #flow: LaneFlow<T> | undefined
  #scheduled = false
  #anchor: FlowAnchor | undefined
  #paused = false
  /** Listener counts for the events that turn runtime features on. */
  #listening = { end: 0, impression: 0 }

  // Each wrapper keeps one identity for the runtime and calls the latest option.
  #wrappers: Partial<Options<T>> = {
    getKey: (item: T, index: number) => (this.#options.getKey as Options<T>['getKey'])(item, index),
    getAspectRatio: (item: T, index: number) =>
      (this.#options.getAspectRatio as Options<T>['getAspectRatio'])(item, index),
    getExtra: (item: T, index: number, context: ExtraContext) =>
      this.#options.getExtra?.(item, index, context) ?? 0,
    getLabel: (item: T, index: number) => this.#options.getLabel?.(item, index),
    render: (cell: HTMLElement, item: T, info: CellInfo) =>
      this.#options.render?.(cell, item, info),
    release: (cell: HTMLElement, item: T) => this.#options.release?.(cell, item),
    onEndReached: (context: EndReachedContext) => this.#endReached(context),
    onImpression: (impression: Impression<T>) => {
      this.#options.onImpression?.(impression)
      this.dispatchEvent(new CustomEvent('laneflow-impression', { detail: impression }))
    },
    onWarning: (warning: LayoutWarning) => {
      const handled = this.#options.onWarning !== undefined
      this.#options.onWarning?.(warning)
      const event = new CustomEvent('laneflow-warning', { detail: warning, cancelable: true })
      if (this.dispatchEvent(event) && !handled && isDev()) {
        console.warn(`[laneflow] ${warning.message}`)
      }
    },
  }

  constructor() {
    super()
    // Properties set before the element was upgraded shadow the accessors: move them over.
    for (const key of OPTION_KEYS) {
      if (Object.hasOwn(this, key)) {
        const value = (this as Record<string, unknown>)[key]
        delete (this as Record<string, unknown>)[key]
        this.#set(key, value)
      }
    }
  }

  connectedCallback(): void {
    this.#schedule()
  }

  disconnectedCallback(): void {
    if (!this.#flow) return
    this.#paused = this.#flow.paused
    this.#anchor = this.#flow.getAnchor() ?? this.#anchor
    this.#flow.destroy()
    this.#flow = undefined
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    const entry = ATTRIBUTES[name]
    if (entry) this.#set(entry[0], entry[1](value))
  }

  override addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void {
    super.addEventListener(type, listener as EventListenerOrEventListenerObject, options)
    if (listener) this.#listen(type, 1)
  }

  override removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): void {
    super.removeEventListener(type, listener as EventListenerOrEventListenerObject, options)
    if (listener) this.#listen(type, -1)
  }

  /** Pauses drift until `resume` is called, also before the flow starts. */
  pause(): void {
    this.#paused = true
    this.#flow?.pause()
  }

  /** Resumes drift paused with `pause`. */
  resume(): void {
    this.#paused = false
    this.#flow?.resume()
  }

  /** True while drift is paused with `pause`. */
  get paused(): boolean {
    return this.#flow?.paused ?? this.#paused
  }

  /**
   * The runtime's `scrollTo`, renamed because elements already have a
   * native `scrollTo`. False if the flow has not started or no loaded item matches.
   */
  scrollToItem(target: { key: Key } | { index: number }, options?: ScrollToItemOptions): boolean {
    return this.#flow?.scrollTo(target, options) ?? false
  }

  /** The reading position; kept while the element is disconnected. */
  getAnchor(): FlowAnchor | undefined {
    return this.#flow?.getAnchor() ?? this.#anchor
  }

  /** Describes what the flow is showing. Throws before the flow starts. */
  inspect(): FlowSnapshot {
    if (!this.#flow) throw new Error('[laneflow] The flow has not started.')
    return this.#flow.inspect()
  }

  /** True while the flow runs: connected, with the required options set. */
  get running(): boolean {
    return this.#flow !== undefined
  }

  #listen(type: string, delta: number): void {
    const key =
      type === 'laneflow-end-reached' ? 'end' : type === 'laneflow-impression' ? 'impression' : ''
    if (!key) return
    const counts = this.#listening
    const before = counts[key] > 0
    counts[key] = Math.max(0, counts[key] + delta)
    if (before !== counts[key] > 0) this.#queue(key === 'end' ? 'onEndReached' : 'onImpression')
  }

  #set(key: OptionKey, value: unknown): void {
    const options = this.#options as Record<string, unknown>
    if (VALUE_KEYS.has(key) ? same(options[key], value) : options[key] === value) return
    const before = options[key]
    options[key] = value
    // Accessors and callbacks reach the runtime through their wrappers: only
    // their presence matters, never their identity.
    if (key in this.#wrappers && (before === undefined) === (value === undefined)) return
    this.#queue(key)
  }

  #queue(key: OptionKey): void {
    if (START_KEYS.has(key)) return
    ;(this.#patch as Record<string, unknown>)[key] = this.#resolve(key)
    this.#schedule()
  }

  /** The value the runtime gets for an option. */
  #resolve(key: OptionKey): unknown {
    const wrapper = (this.#wrappers as Record<string, unknown>)[key]
    if (!wrapper) return (this.#options as Record<string, unknown>)[key]
    const present =
      key === 'onWarning' ||
      key === 'getKey' ||
      key === 'getAspectRatio' ||
      key === 'render' ||
      key === 'release' ||
      (this.#options as Record<string, unknown>)[key] !== undefined ||
      (key === 'onEndReached' && this.#listening.end > 0) ||
      (key === 'onImpression' && this.#listening.impression > 0)
    return present ? wrapper : undefined
  }

  #schedule(): void {
    if (this.#scheduled) return
    this.#scheduled = true
    queueMicrotask(() => {
      this.#scheduled = false
      this.#flush()
    })
  }

  #flush(): void {
    if (this.#flow) {
      const patch = this.#patch
      this.#patch = {}
      if (Object.keys(patch).length > 0) this.#flow.update(patch)
      return
    }
    const o = this.#options
    if (!this.isConnected || !o.items || !o.getKey || !o.getAspectRatio || !o.render) return
    this.#patch = {}
    const options: Record<string, unknown> = {}
    for (const key of OPTION_KEYS) options[key] = this.#resolve(key)
    options.initialAnchor = this.#anchor ?? o.initialAnchor
    this.#flow = createLaneFlow<T>(this, options as unknown as Options<T>)
    if (this.#paused) this.#flow.pause()
  }

  #endReached(context: EndReachedContext): unknown {
    const result = this.#options.onEndReached?.(context)
    const waiting: PromiseLike<unknown>[] = []
    this.dispatchEvent(
      new CustomEvent<EndReachedDetail>('laneflow-end-reached', {
        detail: { signal: context.signal, waitUntil: (promise) => waiting.push(promise) },
      }),
    )
    return waiting.length > 0 ? Promise.all([result, ...waiting]) : result
  }
}

// The options are accessors defined in the class's static block; this types them.
export interface LaneFlowElement<T = unknown> extends Partial<Options<T>> {
  addEventListener<K extends keyof LaneFlowElementEventMap<T>>(
    type: K,
    listener: (this: LaneFlowElement<T>, event: LaneFlowElementEventMap<T>[K]) => unknown,
    options?: boolean | AddEventListenerOptions,
  ): void
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void
  removeEventListener<K extends keyof LaneFlowElementEventMap<T>>(
    type: K,
    listener: (this: LaneFlowElement<T>, event: LaneFlowElementEventMap<T>[K]) => unknown,
    options?: boolean | EventListenerOptions,
  ): void
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): void
}

/**
 * Registers `LaneFlowElement` under `name` (default `lane-flow`) and returns
 * the registered class. Calling it again with the same name returns that
 * class. Importing `@laneflow/core/element` registers nothing by itself.
 */
export function defineLaneFlow(name = 'lane-flow'): typeof LaneFlowElement {
  const existing = customElements.get(name)
  if (existing) return existing as typeof LaneFlowElement
  // Each name needs its own class: one constructor cannot be registered twice.
  const element = class extends LaneFlowElement {}
  customElements.define(name, element)
  // A block by default, without outranking any page CSS.
  if ('adoptedStyleSheets' in document) {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`:where(${name}){display:block}`)
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  }
  return element as unknown as typeof LaneFlowElement
}

declare global {
  interface HTMLElementTagNameMap {
    'lane-flow': LaneFlowElement
  }
}
