// The reader's framework: remembered in the key Starlight's synced framework
// tabs use, so the picker, the framework tabs, the sidebar track and the live
// demos always agree.

import { frameworks } from '../../sidebar.mjs'

export const FRAMEWORK_CHANGE_EVENT = 'laneflow-framework-change'

export type Framework = (typeof frameworks)[number]

const STORAGE_KEY = 'starlight-synced-tabs__framework'
const TAB_SELECTOR = 'starlight-tabs[data-sync-key="framework"] [role="tab"]'
// Shared across bundles in case a page ends up with two copies of this module.
const CLICK_HANDLED = Symbol.for('laneflow-framework-click-handled')

export function selectedFramework(): Framework {
  let label: string | null = null
  try {
    label = localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage may be unavailable, for example in private mode.
  }
  return frameworks.find((framework) => framework.tab === label) ?? frameworks[0]
}

export function rememberFramework(framework: Framework): void {
  try {
    localStorage.setItem(STORAGE_KEY, framework.tab)
  } catch {
    // Storage may be unavailable, for example in private mode.
  }
}

function emit(framework: Framework): void {
  window.dispatchEvent(new CustomEvent(FRAMEWORK_CHANGE_EVENT, { detail: { framework } }))
}

function frameworkOfTab(tab: Element | null): Framework | undefined {
  const label = tab?.textContent?.trim()
  return frameworks.find((framework) => framework.tab === label)
}

function findTab(framework: Framework): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(TAB_SELECTOR)].find(
    (tab) => tab.textContent?.trim() === framework.tab,
  )
}

const listeners = new Set<(framework: Framework) => void>()
let listening = false

function startListening(): void {
  if (listening || typeof window === 'undefined') return
  listening = true

  window.addEventListener(FRAMEWORK_CHANGE_EVENT, (event) => {
    const framework = (event as CustomEvent<{ framework?: Framework }>).detail?.framework
    if (!framework) return
    for (const listener of listeners) listener(framework)
  })

  // Capture the click before Starlight's tab handler updates the tab and the
  // stored label, so "did anything change" compares against the old state.
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element | null
      const tab = target?.closest?.(TAB_SELECTOR)
      if (!tab) return
      const framework = frameworkOfTab(tab)
      if (!framework) return
      const handled = event as unknown as Record<symbol, boolean>
      if (handled[CLICK_HANDLED]) return
      handled[CLICK_HANDLED] = true
      const changed = selectedFramework().id !== framework.id
      rememberFramework(framework)
      // Emit once per change: a click on the already-selected tab does nothing.
      if (changed || tab.getAttribute('aria-selected') !== 'true') emit(framework)
    },
    true,
  )
}

export function onFrameworkChange(listener: (framework: Framework) => void): () => void {
  startListening()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function chooseFramework(framework: Framework): void {
  startListening()
  const tab = findTab(framework)
  if (!tab) {
    rememberFramework(framework)
    emit(framework)
    return
  }
  if (tab.getAttribute('aria-selected') === 'true') {
    // The tab is already selected, so Starlight would not sync anything; emit
    // only if the remembered framework differs from the tab's.
    const changed = selectedFramework().id !== framework.id
    rememberFramework(framework)
    if (changed) emit(framework)
    return
  }
  // Clicking the tab lets Starlight sync every synced tab set; the click
  // listener remembers the framework and emits the event.
  tab.click()
}

startListening()
