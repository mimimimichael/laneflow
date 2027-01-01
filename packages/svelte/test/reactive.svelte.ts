/** A reactive props object for tests, passed to `mount` and changed from the test. */
export function reactive<T extends object>(initial: T): T {
  const state = $state(initial)
  return state
}
