import { useMemo } from 'react'
import { H, W, delay, seeded, stars, useSvgIds } from './helpers'

const SPINES = ['#7a2e2e', '#2f4f6f', '#4f6b3a', '#8a6a2f', '#5a3b5e', '#2e5a5a', '#9a7b5a', '#6b3a2a', '#3d3f6b']
const SHELF_TOP = 70
const SHELF_GAP = 160

type Book = { x: number; y: number; w: number; h: number; color: string; tilt: number }

function shelfBooks(seed: number, x0: number, x1: number): Book[] {
  const r = seeded(seed)
  const books: Book[] = []
  for (let board = SHELF_TOP + SHELF_GAP; board < 760; board += SHELF_GAP) {
    let x = x0 + 18
    while (x < x1 - 40) {
      if (r() < 0.06) {
        x += 30
        continue
      }
      const w = 14 + r() * 20
      const h = 96 + r() * 44
      const tilt = r() < 0.05 ? -8 : 0
      books.push({ x, y: board - h, w, h, color: SPINES[Math.floor(r() * SPINES.length)], tilt })
      x += w + 1.5
    }
  }
  return books
}

function Shelf({ x0, x1, seed }: { x0: number; x1: number; seed: number }) {
  const books = useMemo(() => shelfBooks(seed, x0, x1), [seed, x0, x1])
  const boards: number[] = []
  for (let y = SHELF_TOP + SHELF_GAP; y < 760; y += SHELF_GAP) boards.push(y)
  return (
    <g>
      <rect x={x0} y={SHELF_TOP - 30} width={x1 - x0} height={760} fill="#3b2618" />
      <rect x={x0 + 14} y={SHELF_TOP - 16} width={x1 - x0 - 28} height={720} fill="#181220" />
      {books.map((b, i) => (
        <g key={i} transform={b.tilt ? `rotate(${b.tilt} ${b.x + b.w} ${b.y + b.h})` : undefined}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={b.color} />
          <rect x={b.x} y={b.y + 12} width={b.w} height="4" fill="#f0d9a8" opacity="0.35" />
          <rect x={b.x} y={b.y + b.h - 16} width={b.w} height="3" fill="#f0d9a8" opacity="0.25" />
        </g>
      ))}
      {boards.map((y) => (
        <rect key={y} x={x0} y={y} width={x1 - x0} height="14" fill="#5a3a26" />
      ))}
    </g>
  )
}

export function LibraryNight() {
  const id = useSvgIds('night', 'lamp', 'warm', 'moon')
  const starList = useMemo(() => stars(53, 40, 420, 610, 990), [])
  const windowPath = 'M600 640 L600 290 A200 200 0 0 1 1000 290 L1000 640 Z'

  return (
    <svg className="scene-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id.night} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f1533" />
          <stop offset="1" stopColor="#2b3767" />
        </linearGradient>
        <radialGradient id={id.moon}>
          <stop offset="0" stopColor="#f3eedb" stopOpacity="0.5" />
          <stop offset="1" stopColor="#f3eedb" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id.lamp} cx="1010" cy="690" r="520" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#ffb74d" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ffb74d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id.warm} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c1a2b" />
          <stop offset="1" stopColor="#2a2131" />
        </linearGradient>
      </defs>

      <rect width={W} height={H} fill={`url(#${id.warm})`} />

      {/* window */}
      <path d={windowPath} fill={`url(#${id.night})`} />
      <g fill="#fff8e8">
        {starList.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y + 100} r={s.r} opacity="0.75" className={s.twinkle ? 'twinkle' : undefined} style={delay(s.delay)} />
        ))}
      </g>
      <circle cx="880" cy="240" r="110" fill={`url(#${id.moon})`} />
      <circle cx="880" cy="240" r="36" fill="#f3eedb" />
      <path d="M600 640 L600 560 L660 560 L660 520 L720 520 L720 580 L800 580 L800 540 L860 500 L920 540 L920 570 L1000 570 L1000 640 Z" fill="#151a35" />
      <g fill="#f5c86e" opacity="0.65">
        <rect x="676" y="536" width="8" height="10" />
        <rect x="820" y="556" width="8" height="10" />
        <rect x="936" y="586" width="8" height="10" />
      </g>
      <g stroke="#3a2a22" fill="none">
        <path d={windowPath} strokeWidth="18" />
        <line x1="800" y1="92" x2="800" y2="640" strokeWidth="10" />
        <line x1="600" y1="390" x2="1000" y2="390" strokeWidth="10" />
        <line x1="600" y1="510" x2="1000" y2="510" strokeWidth="10" />
      </g>

      <Shelf x0={0} x1={520} seed={61} />
      <Shelf x0={1080} x1={W} seed={67} />

      {/* desk */}
      <rect x="360" y="728" width="880" height="18" rx="3" fill="#5c3b27" />
      <rect x="380" y="746" width="840" height="160" fill="#2e1d14" />
      <g>
        <path d="M600 724 L700 712 L700 728 L600 732 Z" fill="#e6dcc4" />
        <path d="M800 724 L700 712 L700 728 L800 732 Z" fill="#d8ccb0" />
        <path d="M612 722 L690 713 M612 726 L690 717 M710 713 L788 722 M710 717 L788 726" stroke="#9a8c70" strokeWidth="1" />
        <rect x="440" y="704" width="110" height="24" rx="3" fill="#2f4f6f" />
        <rect x="452" y="684" width="96" height="20" rx="3" fill="#7a2e2e" />
      </g>
      <g>
        <ellipse cx="1010" cy="726" rx="46" ry="8" fill="#6b5a2c" />
        <rect x="1004" y="640" width="12" height="86" fill="#8a7438" />
        <path d="M940 650 A70 40 0 0 1 1080 650 Z" fill="#2f5d46" />
        <path d="M940 650 L1080 650" stroke="#f7e3a8" strokeWidth="4" />
        <circle cx="1130" cy="712" r="16" fill="#e7ddc8" />
        <rect x="1114" y="690" width="32" height="38" rx="4" fill="#d9cfb8" />
      </g>

      <rect width={W} height={H} fill={`url(#${id.lamp})`} className="glow-pulse" />
    </svg>
  )
}
