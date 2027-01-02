// Mounts a live demo in the framework the reader picked and remounts it when
// the choice changes. Only the selected framework's module is imported.
import { onFrameworkChange, selectedFramework } from './framework.ts'

/**
 * Mounts one framework's demo into `root`. May be async while its module loads;
 * returns a cleanup function that unmounts the demo.
 */
export type DemoMount = (
  root: HTMLElement,
) => Promise<(() => void) | undefined> | (() => void) | undefined

export function mountFrameworkDemo(root: HTMLElement, mounts: Record<string, DemoMount>): void {
  let cleanup: (() => void) | undefined
  let generation = 0

  async function show(id: string): Promise<void> {
    const mine = ++generation
    cleanup?.()
    cleanup = undefined
    root.replaceChildren()
    root.dataset.framework = id
    const mount = mounts[id]
    if (!mount) return
    const result = await mount(root)
    const stop = typeof result === 'function' ? result : undefined
    // A later choice won while this module loaded: clean up and stay out of its way.
    if (mine !== generation) {
      stop?.()
      return
    }
    cleanup = stop
  }

  onFrameworkChange((framework) => {
    void show(framework.id)
  })
  void show(selectedFramework().id)
}
