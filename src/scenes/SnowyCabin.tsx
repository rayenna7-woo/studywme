import { useMemo } from 'react'
import { H, W, delay, seeded, stars, useSvgIds, vars } from './helpers'

type Flake = { x: number; y: number; r: number; o: number }

function flakes(seed: number, count: number, minR: number, maxR: number): Flake[] {
  const r = seeded(seed)
  return Array.from({ length: count }, () => ({ x: r() * W, y: r() * H, r: minR + r() * (maxR - minR), o: 0.55 + r() * 0.45 }))
}

function pines(seed: number, count: number, baseY: number, minH: number, maxH: number, minX = 0, maxX = W) {
  const r = seeded(seed)
  return Array.from({ length: count }, () => {
    const h = minH + r() * (maxH - minH)
    return { x: minX + r() * (maxX - minX), y: baseY + r() * 24, h, w: h * (0.36 + r() * 0.1) }
  }).sort((a, b) => a.y - b.y)
}

/** A pine as three stacked triangles with a snowy edge on each tier. */
function Pine({ x, y, h, w, fill, snow }: { x: number; y: number; h: number; w: number; fill: string; snow: string }) {
  const tiers = [0, 0.3, 0.58]
  return (
    <g>
      {tiers.map((t, i) => {
        const top = y - h + t * h
        const bottom = top + h * 0.48
        const half = (w / 2) * (0.6 + i * 0.22)
        return (
          <g key={i}>
            <polygon points={`${x},${top} ${x + half},${bottom} ${x - half},${bottom}`} fill={fill} />
            <polygon points={`${x - half},${bottom} ${x + half},${bottom} ${x + half * 0.8},${bottom - 5} ${x - half * 0.8},${bottom - 5}`} fill={snow} />
          </g>
        )
      })}
    </g>
  )
}

/** Snow that falls forever: two copies of the same flakes, one a screen above the other, slide down together. */
function Snowfall({ list, seconds, sway }: { list: Flake[]; seconds: number; sway: number }) {
  return (
    <g className="snowfall" style={{ ...vars({ '--fall': `${H}px`, '--sway': `${sway}px` }), animationDuration: `${seconds}s` }}>
      {[0, -H].map((offset) => (
        <g key={offset} transform={`translate(0 ${offset})`} fill="#ffffff">
          {list.map((f, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={f.r} opacity={f.o} />
          ))}
        </g>
      ))}
    </g>
  )
}

export function SnowyCabin() {
  const id = useSvgIds('sky', 'moon', 'glow', 'hill', 'window')
  const starList = useMemo(() => stars(53, 70, 380), [])
  const far = useMemo(() => pines(61, 26, 560, 90, 150), [])
  const near = useMemo(() => [...pines(67, 6, 700, 220, 320, 0, 520), ...pines(71, 3, 700, 220, 320, 1460, W)], [])
  const snowFar = useMemo(() => flakes(73, 110, 1, 2.2), [])
  const snowNear = useMemo(() => flakes(79, 46, 2.4, 4.2), [])

  return (
    <svg className="scene-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id.sky} x1="0" y1="0" x2="0" y2="620" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0e1633" />
          <stop offset="0.6" stopColor="#24325e" />
          <stop offset="1" stopColor="#4b5d8f" />
        </linearGradient>
        <radialGradient id={id.moon}>
          <stop offset="0" stopColor="#f4f1ff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#f4f1ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id.glow}>
          <stop offset="0" stopColor="#ffc56b" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffc56b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id.hill} x1="0" y1="560" x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#dfe6f5" />
          <stop offset="1" stopColor="#9aa9cc" />
        </linearGradient>
        <linearGradient id={id.window} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe29a" />
          <stop offset="1" stopColor="#f0a24a" />
        </linearGradient>
      </defs>

      <rect width={W} height={H} fill={`url(#${id.sky})`} />
      <g fill="#fff8e8">
        {starList.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity="0.85" className={s.twinkle ? 'twinkle' : undefined} style={delay(s.delay)} />
        ))}
      </g>
      <circle cx="1420" cy="150" r="190" fill={`url(#${id.moon})`} />
      <circle cx="1420" cy="150" r="58" fill="#eceaf8" />
      <circle cx="1440" cy="138" r="9" fill="#d9d6ec" />
      <circle cx="1404" cy="170" r="6" fill="#d9d6ec" />

      {/* far hills and forest */}
      <path d="M0 600 C 240 540, 460 560, 700 585 S 1180 540, 1600 575 V 900 H 0 Z" fill="#7d8db8" />
      <g>
        {far.map((p, i) => (
          <Pine key={i} {...p} fill="#2c3a63" snow="#b9c4df" />
        ))}
      </g>

      {/* snowy ground */}
      <path d="M0 660 C 300 610, 620 640, 860 650 S 1300 620, 1600 650 V 900 H 0 Z" fill={`url(#${id.hill})`} />

      {/* cabin, on the right so it shows beside the study folder */}
      <g transform="translate(380 0)">
        <ellipse cx="800" cy="650" rx="260" ry="90" fill={`url(#${id.glow})`} className="glow-pulse" />
        <rect x="690" y="540" width="220" height="120" fill="#5a3a2c" />
        {Array.from({ length: 6 }, (_, i) => (
          <line key={i} x1="690" x2="910" y1={556 + i * 19} y2={556 + i * 19} stroke="#4a2f23" strokeWidth="3" />
        ))}
        <rect x="868" y="470" width="24" height="60" fill="#4a3530" />
        <rect x="864" y="464" width="32" height="10" fill="#e9eef8" rx="4" />
        <polygon points="670,548 800,462 930,548" fill="#3b2a24" />
        <path d="M664 552 L800 456 L936 552 L926 556 L800 468 L674 556 Z" fill="#f1f4fb" />
        <rect x="716" y="580" width="44" height="40" fill={`url(#${id.window})`} className="glow-pulse" style={delay(0.8)} />
        <rect x="840" y="580" width="44" height="40" fill={`url(#${id.window})`} className="glow-pulse" />
        <path d="M738 580 V620 M716 600 H760 M862 580 V620 M840 600 H884" stroke="#5a3a2c" strokeWidth="3" />
        <rect x="783" y="592" width="34" height="68" fill="#3b2a24" />
        <circle cx="810" cy="628" r="2.5" fill="#e6b65c" />
        <path d="M690 660 H910" stroke="#e9eef8" strokeWidth="6" strokeLinecap="round" />
        {/* chimney smoke */}
        <g fill="#c9d1e6">
          <circle cx="880" cy="450" r="9" className="steam" />
          <circle cx="886" cy="436" r="12" className="steam" style={delay(1.5)} />
          <circle cx="878" cy="420" r="14" className="steam" style={delay(3)} />
        </g>
      </g>

      {/* path of footprints to the door */}
      <g fill="#9eaccd" opacity="0.7" transform="translate(380 0)">
        {Array.from({ length: 9 }, (_, i) => (
          <ellipse key={i} cx={800 + (i % 2 ? 10 : -10) - i * 14} cy={675 + i * 24} rx={5 + i * 0.6} ry={3 + i * 0.3} />
        ))}
      </g>

      <Snowfall list={snowFar} seconds={38} sway={18} />

      {/* near pines frame the view */}
      <g>
        {near.map((p, i) => (
          <Pine key={i} {...p} fill="#182343" snow="#dfe6f5" />
        ))}
      </g>
      <path d="M0 800 C 260 760, 520 790, 800 800 S 1340 770, 1600 790 V 900 H 0 Z" fill="#eef2fa" />

      <Snowfall list={snowNear} seconds={22} sway={34} />
    </svg>
  )
}
