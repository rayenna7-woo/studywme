import { useMemo } from 'react'
import { H, W, delay, seeded, useSvgIds } from './helpers'

function stones() {
  const r = seeded(19)
  const out: { x: number; y: number; w: number; h: number; tone: number }[] = []
  for (let y = 340; y < 830; y += 46) {
    let x = 760 + (Math.round(y / 46) % 2) * -30
    while (x < 1340) {
      const w = 58 + r() * 56
      out.push({ x, y, w: Math.min(w, 1340 - x), h: 42, tone: r() })
      x += w + 4
    }
  }
  return out
}

function planks() {
  const r = seeded(5)
  const out: { x: number; knots: { y: number; s: number }[] }[] = []
  for (let x = 0; x < W; x += 92) {
    out.push({ x, knots: r() < 0.5 ? [{ y: 80 + r() * 600, s: 4 + r() * 6 }] : [] })
  }
  return out
}

export function Fireside() {
  const id = useSvgIds('wall', 'glow', 'outer', 'inner', 'chair', 'opening')
  const stoneList = useMemo(() => stones(), [])
  const plankList = useMemo(() => planks(), [])

  return (
    <svg className="scene-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id.wall} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24130f" />
          <stop offset="1" stopColor="#3f2419" />
        </linearGradient>
        <radialGradient id={id.glow} cx="1050" cy="700" r="900" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffaa55" stopOpacity="0.5" />
          <stop offset="0.45" stopColor="#ff8a3d" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ff8a3d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id.outer} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#d9421f" />
          <stop offset="0.5" stopColor="#ff7b2b" />
          <stop offset="1" stopColor="#ffb547" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={id.inner} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffb13b" />
          <stop offset="1" stopColor="#fff0b0" />
        </linearGradient>
        <linearGradient id={id.chair} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2a1210" />
          <stop offset="1" stopColor="#7a3628" />
        </linearGradient>
        <radialGradient id={id.opening} cx="0.5" cy="0.9" r="0.8">
          <stop offset="0" stopColor="#3a160b" />
          <stop offset="1" stopColor="#100806" />
        </radialGradient>
      </defs>

      <rect width={W} height={H} fill={`url(#${id.wall})`} />
      <g stroke="#1d0f0b" strokeWidth="3">
        {plankList.map((p) => (
          <line key={p.x} x1={p.x} y1="0" x2={p.x} y2="840" />
        ))}
      </g>
      <g fill="#2a1610">
        {plankList.flatMap((p) => p.knots.map((k) => <ellipse key={`${p.x}-${k.y}`} cx={p.x + 46} cy={k.y} rx={k.s} ry={k.s * 1.6} />))}
      </g>

      {/* painting */}
      <g>
        <rect x="300" y="170" width="230" height="168" fill="#5b3a23" />
        <rect x="314" y="184" width="202" height="140" fill="#b9c6c7" />
        <path d="M314 290 L370 236 L408 268 L456 214 L516 280 L516 324 L314 324 Z" fill="#6c8a7a" />
        <path d="M314 324 L314 300 L400 286 L516 304 L516 324 Z" fill="#4c6656" />
        <circle cx="470" cy="214" r="14" fill="#efe1b8" />
      </g>

      {/* fireplace */}
      <rect x="760" y="340" width="580" height="490" fill="#4e3f39" />
      <g>
        {stoneList.map((s, i) => (
          <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx="10" fill={s.tone > 0.5 ? '#6b5950' : '#5a4840'} stroke="#3a2d27" strokeWidth="2" />
        ))}
      </g>
      <path d="M880 830 L880 560 Q880 480 960 480 L1140 480 Q1220 480 1220 560 L1220 830 Z" fill={`url(#${id.opening})`} />

      {/* fire */}
      <ellipse cx="1050" cy="806" rx="150" ry="16" fill="#ff7a2a" opacity="0.55" className="glow-pulse" />
      <rect x="940" y="784" width="220" height="26" rx="13" fill="#4a2a1a" transform="rotate(-6 1050 798)" />
      <rect x="940" y="784" width="220" height="26" rx="13" fill="#3b2014" transform="rotate(7 1050 798)" />
      <g className="flame">
        <path d="M970 795 C950 740 990 690 1010 630 C1020 680 1040 690 1045 650 C1050 600 1070 570 1060 520 C1110 580 1120 640 1100 680 C1120 670 1130 650 1130 630 C1160 690 1150 760 1120 795 Z" fill={`url(#${id.outer})`} />
      </g>
      <g className="flame" style={delay(0.35)}>
        <path d="M925 795 C915 765 935 738 952 716 C958 745 972 756 982 795 Z" fill={`url(#${id.outer})`} />
      </g>
      <g className="flame" style={delay(0.6)}>
        <path d="M1005 795 C995 750 1020 720 1035 680 C1045 710 1060 715 1062 690 C1085 720 1095 765 1085 795 Z" fill={`url(#${id.inner})`} />
      </g>

      {/* mantel */}
      <rect x="720" y="300" width="660" height="40" rx="4" fill="#4a2c1e" />
      <rect x="720" y="300" width="660" height="6" rx="3" fill="#7a4e36" />
      <g>
        <rect x="800" y="246" width="16" height="54" fill="#eadfc9" />
        <rect x="830" y="262" width="16" height="38" fill="#eadfc9" />
        <ellipse className="flame" cx="808" cy="236" rx="5" ry="10" fill="#ffd27a" />
        <ellipse className="flame" style={delay(0.4)} cx="838" cy="252" rx="5" ry="10" fill="#ffd27a" />
        <rect x="1240" y="236" width="70" height="64" rx="8" fill="#6b4630" />
        <circle cx="1275" cy="266" r="22" fill="#efe2c4" />
        <path d="M1275 266 V252 M1275 266 L1286 272" stroke="#3a2418" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* floor and rug */}
      <rect y="830" width={W} height="70" fill="#1d100b" />
      <ellipse cx="900" cy="886" rx="520" ry="46" fill="#5e2a26" />
      <ellipse cx="900" cy="886" rx="480" ry="36" fill="none" stroke="#8a4a3a" strokeWidth="3" strokeDasharray="10 8" />

      {/* armchair */}
      <g>
        <path d="M250 900 L250 560 C250 500 300 468 400 468 C500 468 550 500 550 560 L550 900 Z" fill={`url(#${id.chair})`} />
        <rect x="270" y="700" width="260" height="70" rx="22" fill="#6a2e23" />
        <rect x="200" y="640" width="96" height="260" rx="40" fill={`url(#${id.chair})`} />
        <rect x="504" y="640" width="96" height="260" rx="40" fill="#7d3829" />
        <rect x="320" y="600" width="140" height="110" rx="24" fill="#c9a77c" transform="rotate(-8 390 655)" />
        <path d="M330 620 h120 M330 650 h120 M330 680 h120" stroke="#a8834f" strokeWidth="4" transform="rotate(-8 390 655)" />
      </g>

      <rect width={W} height={H} fill={`url(#${id.glow})`} className="glow-pulse" />
    </svg>
  )
}
