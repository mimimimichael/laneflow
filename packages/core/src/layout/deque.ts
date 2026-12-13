/**
 * Growable double-ended queue of numbers backed by a Float64Array.
 * Index 0 is the front. Push and pop at both ends are amortized O(1).
 */
export class NumberDeque {
  #data = new Float64Array(16)
  #head = 8
  #size = 0

  get length(): number {
    return this.#size
  }

  at(index: number): number {
    return this.#data[this.#head + index] as number
  }

  set(index: number, value: number): void {
    this.#data[this.#head + index] = value
  }

  first(): number | undefined {
    return this.#size > 0 ? this.at(0) : undefined
  }

  last(): number | undefined {
    return this.#size > 0 ? this.at(this.#size - 1) : undefined
  }

  pushBack(value: number): void {
    if (this.#head + this.#size >= this.#data.length) this.#grow()
    this.#data[this.#head + this.#size] = value
    this.#size++
  }

  pushFront(value: number): void {
    if (this.#head === 0) this.#grow()
    this.#head--
    this.#data[this.#head] = value
    this.#size++
  }

  popBack(): number | undefined {
    if (this.#size === 0) return undefined
    this.#size--
    return this.#data[this.#head + this.#size]
  }

  popFront(): number | undefined {
    if (this.#size === 0) return undefined
    const value = this.#data[this.#head]
    this.#head++
    this.#size--
    return value
  }

  clear(): void {
    this.#head = this.#data.length >> 1
    this.#size = 0
  }

  /** Index of the first element for which `predicate` is true, assuming a monotonic predicate. */
  lowerBound(predicate: (value: number) => boolean): number {
    let lo = 0
    let hi = this.#size
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (predicate(this.at(mid))) hi = mid
      else lo = mid + 1
    }
    return lo
  }

  #grow(): void {
    const capacity = Math.max(16, this.#data.length * 2, this.#size * 4)
    const next = new Float64Array(capacity)
    const head = (capacity - this.#size) >> 1
    next.set(this.#data.subarray(this.#head, this.#head + this.#size), head)
    this.#data = next
    this.#head = head
  }
}
