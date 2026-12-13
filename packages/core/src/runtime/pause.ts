import type { LaneFlow } from './flow.ts'

export interface PauseButtonOptions {
  /** Text while drift runs. Default "Pause motion". */
  pauseLabel?: string | undefined
  /** Text while drift is paused. Default "Resume motion". */
  resumeLabel?: string | undefined
}

/**
 * Creates a ready-made button that pauses and resumes a flow's drift, as
 * WCAG 2.2.2 requires for motion that lasts longer than five seconds. Place
 * it anywhere; style it like any button. It reflects `flow.paused` when
 * clicked, and `sync()` updates it after the app called `pause` or `resume`.
 */
export function createPauseButton<T>(
  flow: LaneFlow<T>,
  { pauseLabel = 'Pause motion', resumeLabel = 'Resume motion' }: PauseButtonOptions = {},
): HTMLButtonElement & { sync(): void } {
  const button = Object.assign(document.createElement('button'), {
    type: 'button',
    sync() {
      button.textContent = flow.paused ? resumeLabel : pauseLabel
      button.setAttribute('aria-pressed', String(flow.paused))
    },
  })
  button.addEventListener('click', () => {
    if (flow.paused) flow.resume()
    else flow.pause()
    button.sync()
  })
  button.sync()
  return button
}
