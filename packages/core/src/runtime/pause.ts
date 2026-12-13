import { pauseControls } from './flow.ts'

/** Anything whose drift can be paused: a flow, or an element that wraps one. */
export interface Pausable {
  pause(): void
  resume(): void
  readonly paused: boolean
}

export interface PauseButtonOptions {
  /** Text while drift runs. Default "Pause motion". */
  pauseLabel?: string | undefined
  /** Text while drift is paused. Default "Resume motion". */
  resumeLabel?: string | undefined
}

/**
 * Creates a ready-made button that pauses and resumes a flow's drift, as
 * WCAG 2.2.2 requires for motion that lasts longer than five seconds. Place
 * it before the flow in document order, so keyboard and screen reader users
 * reach it before the moving content; style it like any button. Its label
 * says what it does next. It reflects `flow.paused` when clicked, and
 * `sync()` updates it after the app called `pause` or `resume`.
 */
export function createPauseButton(
  flow: Pausable,
  { pauseLabel = 'Pause motion', resumeLabel = 'Resume motion' }: PauseButtonOptions = {},
): HTMLButtonElement & { sync(): void } {
  const button = Object.assign(document.createElement('button'), {
    type: 'button',
    sync() {
      // A changing label, not aria-pressed: a toggle button keeps one label.
      button.textContent = flow.paused ? resumeLabel : pauseLabel
    },
  })
  // WCAG 2.5.8 target size; an app stylesheet can make it larger.
  button.style.minWidth = '24px'
  button.style.minHeight = '24px'
  pauseControls.set(flow, button)
  button.addEventListener('click', () => {
    if (flow.paused) flow.resume()
    else flow.pause()
    button.sync()
  })
  button.sync()
  return button
}
