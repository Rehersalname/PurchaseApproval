const tails = new Map<string, Promise<unknown>>()

export function withExclusive<T>(key: string, work: () => Promise<T>): Promise<T> {
  const previous = tails.get(key) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(work)
  tails.set(key, next)
  return next.finally(() => {
    if (tails.get(key) === next) {
      tails.delete(key)
    }
  })
}
