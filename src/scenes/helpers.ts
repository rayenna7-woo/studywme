import { useId, type CSSProperties } from 'react'

export const W = 1600
export const H = 900

/** Deterministic random so every scene draws the same way on every load. */
export function seeded(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/** Unique, url()-safe ids so thumbnails and the full scene don't share gradients. */
export function useSvgIds<K extends string>(...names: K[]): Record<K, string> {
  const base = useId().replace(/[^a-zA-Z0-9]/g, '')
  return Object.fromEntries(names.map((n) => [n, `${n}${base}`])) as Record<K, string>
}

export function delay(seconds: number): CSSProperties {
  return { animationDelay: `${seconds}s` }
}

export function vars(values: Record<string, string>): CSSProperties {
  return values as CSSProperties
}

export function stars(seed: number, count: number, maxY: number, minX = 0, maxX = W) {
  const r = seeded(seed)
  return Array.from({ length: count }, () => ({
    x: minX + r() * (maxX - minX),
    y: r() * maxY,
    r: 0.6 + r() * 1.4,
    twinkle: r() < 0.35,
    delay: r() * 5,
  }))
}
