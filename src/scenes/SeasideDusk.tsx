import { useMemo } from 'react'
import { H, W, delay, seeded, stars, useSvgIds } from './helpers'

const HORIZON = 560

function waveLines() {
  const r = seeded(17)
  return Array.from({ length: 22 }, (_, i) => {
    const t = i / 22
    const y = HORIZON + 12 + Math.pow(t, 1.6) * 320
    const len = 60 + t * 260 + r() * 80
    return { x: r() * (W - len), y, len, delay: r() * 4, width: 1 + t * 2 }
  })
}

export function SeasideDusk() {
  const id = useSvgIds('sky', 'sea', 'sun', 'beam', 'clipSky')
  const starList = useMemo(() => stars(29, 46, 260), [])
  const waves = useMemo(() => waveLines(), [])
  const reflection = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ y: HORIZON + 8 + i * 13, w: 190 - i * 9, o: 0.75 - i * 0.04 })), [])

  return (
    <svg className="scene-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id.sky} x1="0" y1="0" x2="0" y2={HORIZON} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2b2858" />
          <stop offset="0.45" stopColor="#77508a" />
          <stop offset="0.78" stopColor="#e48a74" />
          <stop offset="1" stopColor="#f6c48c" />
        </linearGradient>
        <linearGradient id={id.sea} x1="0" y1={HORIZON} x2="0" y2={H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5d4a7c" />
          <stop offset="0.3" stopColor="#3a3768" />
          <stop offset="1" stopColor="#1c1d44" />
        </linearGradient>
        <radialGradient id={id.sun}>
          <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffb98a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id.beam} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#fff1bf" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff1bf" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id.clipSky}>
          <rect width={W} height={HORIZON} />
        </clipPath>
      </defs>

      <rect width={W} height={HORIZON} fill={`url(#${id.sky})`} />
      <g fill="#fff8e8">
        {starList.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity="0.8" className={s.twinkle ? 'twinkle' : undefined} style={delay(s.delay)} />
        ))}
      </g>
      <g clipPath={`url(#${id.clipSky})`}>
        <circle cx="520" cy={HORIZON} r="300" fill={`url(#${id.sun})`} />
        <circle cx="520" cy={HORIZON + 10} r="104" fill="#ffd49a" />
      </g>
      <g fill="#ffffff" opacity="0.18" className="drift">
        <ellipse cx="300" cy="380" rx="200" ry="10" />
        <ellipse cx="760" cy="430" rx="260" ry="8" />
        <ellipse cx="1150" cy="330" rx="180" ry="9" />
      </g>

      <rect y={HORIZON} width={W} height={H - HORIZON} fill={`url(#${id.sea})`} />
      <g fill="#ffcf9a">
        {reflection.map((s, i) => (
          <rect key={i} x={520 - s.w / 2} y={s.y} width={s.w} height="4" rx="2" opacity={s.o} className="shimmer" style={delay(i * 0.23)} />
        ))}
      </g>
      <g stroke="#d6c4ee" strokeLinecap="round">
        {waves.map((w, i) => (
          <line key={i} x1={w.x} y1={w.y} x2={w.x + w.len} y2={w.y} strokeWidth={w.width} strokeOpacity="0.22" className="shimmer" style={delay(w.delay)} />
        ))}
      </g>

      {/* sailboat */}
      <g fill="#2a2350">
        <path d="M800 598 h64 l-10 12 h-44 z" />
        <path d="M832 596 V530 L866 596 Z" />
        <path d="M828 596 V544 L806 596 Z" opacity="0.8" />
      </g>

      {/* cliff, lighthouse, cottage */}
      <polygon className="beam" points="1440,381 860,320 860,440" fill={`url(#${id.beam})`} />
      <path d="M1060 900 L1130 720 L1190 650 L1250 572 L1330 542 L1600 530 L1600 900 Z" fill="#1d1731" />
      <path d="M1250 572 L1330 542 L1600 530 L1600 546 L1336 556 L1262 584 Z" fill="#2c2445" />
      <g>
        <polygon points="1420,535 1460,535 1452,400 1428,400" fill="#efe4ea" />
        <polygon points="1426.7,455 1453.3,455 1452.5,440 1427.5,440" fill="#b4465a" />
        <polygon points="1423.7,505 1456.3,505 1455.3,490 1424.7,490" fill="#b4465a" />
        <rect x="1418" y="392" width="44" height="8" fill="#2a2240" />
        <rect x="1428" y="370" width="24" height="22" fill="#ffe7a0" className="glow-pulse" />
        <polygon points="1424,370 1456,370 1440,350" fill="#2a2240" />
      </g>
      <g>
        <rect x="1500" y="500" width="64" height="36" fill="#3a3158" />
        <polygon points="1494,502 1532,474 1570,502" fill="#2a2240" />
        <rect x="1514" y="512" width="12" height="12" fill="#f5c86e" />
        <rect x="1540" y="512" width="12" height="12" fill="#f5c86e" opacity="0.7" />
      </g>
    </svg>
  )
}
