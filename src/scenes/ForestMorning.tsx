import { useMemo } from 'react'
import { H, W, delay, seeded, useSvgIds } from './helpers'

type Ridge = { path: string; yAt: (x: number) => number }

function ridge(base: number, amp: number, seed: number): Ridge {
  const r = seeded(seed)
  const p1 = r() * 6
  const p2 = r() * 6
  const yAt = (x: number) => base + Math.sin(x / 260 + p1) * amp + Math.sin(x / 97 + p2) * amp * 0.35
  const points: string[] = []
  for (let x = 0; x <= W; x += 40) points.push(`${x} ${yAt(x).toFixed(1)}`)
  return { path: `M0 ${H} L${points.join(' L')} L${W} ${H} Z`, yAt }
}

function pine(x: number, base: number, h: number): string {
  const w = h * 0.42
  const t = base - h
  const p = (dx: number, dy: number) => `${(x + w * dx).toFixed(1)} ${(t + h * dy).toFixed(1)}`
  return `M${p(0, 0)} L${p(0.3, 0.3)} L${p(0.15, 0.3)} L${p(0.4, 0.6)} L${p(0.2, 0.6)} L${p(0.5, 1)} L${p(-0.5, 1)} L${p(-0.2, 0.6)} L${p(-0.4, 0.6)} L${p(-0.15, 0.3)} L${p(-0.3, 0.3)} Z`
}

function forestLayer(seed: number, base: number, amp: number, count: number, minH: number, maxH: number) {
  const r = seeded(seed * 31)
  const shape = ridge(base, amp, seed)
  const trees = Array.from({ length: count }, () => {
    const x = r() * W
    return pine(x, shape.yAt(x) + 6, minH + r() * (maxH - minH))
  })
  return { ground: shape.path, trees: trees.join(' ') }
}

export function ForestMorning() {
  const id = useSvgIds('sky', 'sun', 'blur')
  const layers = useMemo(
    () => [
      { fill: '#8aa89f', ...forestLayer(3, 560, 26, 46, 26, 52) },
      { fill: '#668b79', ...forestLayer(8, 640, 32, 34, 56, 98) },
      { fill: '#45695a', ...forestLayer(13, 745, 28, 20, 110, 170) },
    ],
    [],
  )
  const front = useMemo(
    () => [pine(70, 940, 720), pine(200, 940, 560), pine(1430, 940, 600), pine(1560, 940, 760)].join(' '),
    [],
  )

  return (
    <svg className="scene-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id.sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8db4d4" />
          <stop offset="0.45" stopColor="#cfe0e2" />
          <stop offset="0.7" stopColor="#f6dcae" />
        </linearGradient>
        <radialGradient id={id.sun}>
          <stop offset="0" stopColor="#fff6dc" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff6dc" stopOpacity="0" />
        </radialGradient>
        <filter id={id.blur} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>

      <rect width={W} height={H} fill={`url(#${id.sky})`} />
      <circle cx="1120" cy="340" r="240" fill={`url(#${id.sun})`} />
      <circle cx="1120" cy="340" r="62" fill="#fff5d8" />

      <g fill="#ffffff" opacity="0.7" className="drift">
        <ellipse cx="320" cy="170" rx="120" ry="26" />
        <ellipse cx="400" cy="150" rx="80" ry="28" />
        <ellipse cx="1350" cy="120" rx="140" ry="22" />
      </g>
      <g fill="none" stroke="#4d5a61" strokeWidth="2.5" strokeLinecap="round" className="drift-slow">
        <path d="M900 250 q8 -8 16 0 q8 -8 16 0" />
        <path d="M940 226 q6 -6 12 0 q6 -6 12 0" />
        <path d="M872 214 q5 -5 10 0 q5 -5 10 0" />
      </g>

      <path d="M0 560 L180 420 L300 500 L470 370 L640 520 L820 430 L980 520 L1180 400 L1380 510 L1600 420 L1600 600 L0 600 Z" fill="#a9bfcd" />

      {layers.map((layer, i) => (
        <g key={i} fill={layer.fill}>
          <path d={layer.ground} />
          <path d={layer.trees} />
          <g filter={`url(#${id.blur})`} className="drift" style={delay(i * -12)}>
            <ellipse cx={400 + i * 300} cy={600 + i * 90} rx="520" ry="34" fill="#ffffff" opacity="0.35" />
            <ellipse cx={1200 - i * 200} cy={590 + i * 90} rx="420" ry="28" fill="#ffffff" opacity="0.3" />
          </g>
        </g>
      ))}

      <path d={front} fill="#25423a" />
      <rect y="860" width={W} height="40" fill="#25423a" />
    </svg>
  )
}
