import { useMemo } from 'react'
import { H, W, delay, seeded, useSvgIds, vars } from './helpers'

type Building = { x: number; w: number; h: number; lights: { x: number; y: number; twinkle: boolean; delay: number }[] }

function skyline(seed: number, base: number, minH: number, maxH: number, density: number): Building[] {
  const r = seeded(seed)
  const out: Building[] = []
  let x = -20
  while (x < W + 20) {
    const w = 50 + r() * 110
    const h = minH + r() * (maxH - minH)
    const lights: Building['lights'] = []
    for (let ly = base - h + 16; ly < base - 20; ly += 22) {
      for (let lx = x + 10; lx < x + w - 14; lx += 16) {
        if (r() < density) lights.push({ x: lx, y: ly, twinkle: r() < 0.08, delay: r() * 6 })
      }
    }
    out.push({ x, w, h, lights })
    x += w + r() * 8
  }
  return out
}

function rainTile(seed: number, w: number, h: number, count: number) {
  const r = seeded(seed)
  return Array.from({ length: count }, () => {
    const len = 16 + r() * 26
    const x = r() * w
    const y = r() * (h - len)
    return { x1: x, y1: y, x2: x - len * 0.12, y2: y + len }
  })
}

function droplets(seed: number) {
  const r = seeded(seed)
  return Array.from({ length: 46 }, () => ({ x: 60 + r() * (W - 120), y: 50 + r() * 700, r: 1.5 + r() * 4.5 }))
}

export function RainyWindow() {
  const id = useSvgIds('sky', 'sill', 'street', 'moon', 'rainA', 'rainB', 'mug')
  const far = useMemo(() => skyline(7, 770, 280, 540, 0.16), [])
  const near = useMemo(() => skyline(23, 790, 150, 340, 0.11), [])
  const tileA = useMemo(() => rainTile(3, 90, 180, 7), [])
  const tileB = useMemo(() => rainTile(11, 150, 260, 5), [])
  const drops = useMemo(() => droplets(41), [])

  return (
    <svg className="scene-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id.sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#121831" />
          <stop offset="0.55" stopColor="#27345a" />
          <stop offset="1" stopColor="#4a5781" />
        </linearGradient>
        <radialGradient id={id.moon}>
          <stop offset="0" stopColor="#e8ecf8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#e8ecf8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id.street} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2b544" stopOpacity="0" />
          <stop offset="1" stopColor="#f2b544" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id={id.sill} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d3427" />
          <stop offset="1" stopColor="#24170f" />
        </linearGradient>
        <linearGradient id={id.mug} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5f7ba3" />
          <stop offset="1" stopColor="#8fa9cb" />
        </linearGradient>
        <pattern id={id.rainA} width="90" height="180" patternUnits="userSpaceOnUse">
          {tileA.map((l, i) => (
            <line key={i} {...l} stroke="#c9d6f3" strokeOpacity="0.3" strokeWidth="1.2" strokeLinecap="round" />
          ))}
        </pattern>
        <pattern id={id.rainB} width="150" height="260" patternUnits="userSpaceOnUse">
          {tileB.map((l, i) => (
            <line key={i} {...l} stroke="#c9d6f3" strokeOpacity="0.2" strokeWidth="1" strokeLinecap="round" />
          ))}
        </pattern>
      </defs>

      <rect width={W} height={H} fill={`url(#${id.sky})`} />
      <circle cx="1230" cy="170" r="160" fill={`url(#${id.moon})`} />
      <circle cx="1230" cy="170" r="44" fill="#e9ecf6" opacity="0.85" />

      <g fill="#222b4f">
        {far.map((b, i) => (
          <rect key={i} x={b.x} y={770 - b.h} width={b.w} height={b.h} />
        ))}
      </g>
      <g fill="#f2c46d" opacity="0.55">
        {far.flatMap((b) => b.lights).map((l, i) => (
          <rect key={i} x={l.x} y={l.y} width="6" height="9" className={l.twinkle ? 'twinkle' : undefined} style={delay(l.delay)} />
        ))}
      </g>
      <g fill="#161c37">
        {near.map((b, i) => (
          <rect key={i} x={b.x} y={790 - b.h} width={b.w} height={b.h} />
        ))}
      </g>
      <g fill="#f5cc7a" opacity="0.7">
        {near.flatMap((b) => b.lights).map((l, i) => (
          <rect key={i} x={l.x} y={l.y} width="7" height="10" className={l.twinkle ? 'twinkle' : undefined} style={delay(l.delay)} />
        ))}
      </g>
      <rect y="600" width={W} height="170" fill={`url(#${id.street})`} />

      <g className="fall" style={vars({ '--tile': '260px', animationDuration: '0.9s' })}>
        <rect y="-260" width={W} height={H + 260} fill={`url(#${id.rainB})`} />
      </g>
      <g className="fall" style={vars({ '--tile': '180px', animationDuration: '0.45s' })}>
        <rect y="-180" width={W} height={H + 180} fill={`url(#${id.rainA})`} />
      </g>

      <g>
        {drops.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="#dbe4fb" fillOpacity="0.16" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="0.8" />
        ))}
      </g>

      {/* window frame */}
      <g fill="#1c1411">
        <rect width={W} height="44" />
        <rect width="56" height={H} />
        <rect x={W - 56} width="56" height={H} />
        <rect x="790" width="20" height="770" />
        <rect y="372" width={W} height="16" />
      </g>
      <g fill="#38281f">
        <rect x="56" y="40" width={W - 112} height="4" />
        <rect x="52" y="44" width="4" height="720" />
        <rect x={W - 56} y="44" width="4" height="720" />
      </g>

      {/* sill */}
      <rect y="760" width={W} height="140" fill={`url(#${id.sill})`} />
      <rect y="760" width={W} height="6" fill="#6e4c38" />

      {/* mug with steam */}
      <g>
        <path d="M232 688 h72 v58 a14 14 0 0 1 -14 14 h-44 a14 14 0 0 1 -14 -14 z" fill={`url(#${id.mug})`} />
        <path d="M304 702 a18 18 0 0 1 0 36" fill="none" stroke="#7e98bd" strokeWidth="9" />
        <ellipse cx="268" cy="689" rx="36" ry="5" fill="#3a2418" />
        <path className="steam" d="M256 674 c-10 -16 10 -24 0 -42 c-8 -14 6 -22 2 -34" fill="none" stroke="#e7ecf7" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
        <path className="steam" style={delay(1.6)} d="M280 674 c-10 -16 10 -24 0 -42 c-8 -14 6 -22 2 -34" fill="none" stroke="#e7ecf7" strokeOpacity="0.3" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* plant */}
      <g>
        <g fill="#4e7a51">
          <ellipse cx="1300" cy="640" rx="14" ry="44" transform="rotate(-28 1300 680)" />
          <ellipse cx="1330" cy="626" rx="14" ry="50" />
          <ellipse cx="1360" cy="640" rx="14" ry="44" transform="rotate(28 1360 680)" />
        </g>
        <g fill="#3c6141">
          <ellipse cx="1314" cy="652" rx="11" ry="34" transform="rotate(-12 1314 680)" />
          <ellipse cx="1346" cy="652" rx="11" ry="34" transform="rotate(14 1346 680)" />
        </g>
        <path d="M1290 690 h80 l-10 70 h-60 z" fill="#a8664e" />
        <rect x="1284" y="684" width="92" height="14" rx="3" fill="#bd775d" />
      </g>

      {/* books */}
      <g>
        <rect x="1410" y="732" width="130" height="28" rx="3" fill="#5a3b5e" />
        <rect x="1420" y="708" width="112" height="24" rx="3" fill="#2f4f6f" />
        <rect x="1402" y="688" width="124" height="20" rx="3" fill="#8a6a2f" />
      </g>
    </svg>
  )
}
