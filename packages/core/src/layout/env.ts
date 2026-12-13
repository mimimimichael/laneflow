declare const process: { env: { NODE_ENV?: string } } | undefined

/** True unless a bundler replaced `process.env.NODE_ENV` with `'production'`. */
export function isDev(): boolean {
  return typeof process === 'undefined' || process.env.NODE_ENV !== 'production'
}
