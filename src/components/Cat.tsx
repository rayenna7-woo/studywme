import { useEffect, useRef, useState } from 'react'
import { purr } from '../services/sound'
import { useSession } from '../state/session'

/**
 * A ginger cat asleep on top of the folder, tail hanging over the edge.
 * It breathes slowly; petting it (click) makes it purr.
 */
export function Cat() {
  const { prefs } = useSession()
  const [purring, setPurring] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const pet = () => {
    if (purring) return
    purr(prefs.volume)
    setPurring(true)
    timer.current = window.setTimeout(() => setPurring(false), 2400)
  }

  return (
    <button type="button" className={`cat${purring ? ' is-purring' : ''}`} onClick={pet} aria-label="Pet the cat" title="Pet the cat">
      <svg viewBox="0 0 140 96" aria-hidden="true">
        {/* tail hanging over the folder's edge */}
        <path className="cat__tail" d="M112 52 C 124 58, 126 70, 120 82 C 117 88, 122 92, 127 90" />
        <g className="cat__body">
          <path d="M28 58 C 22 36, 50 24, 78 26 C 104 28, 120 40, 116 58 Z" fill="#d98a48" />
          {/* tabby stripes */}
          <path d="M64 28 q4 8 0 14 M78 27 q5 9 1 16 M92 30 q5 8 2 15 M104 36 q4 6 2 12" stroke="#b5672c" strokeWidth="3.4" strokeLinecap="round" fill="none" />
          {/* front paws tucked in */}
          <ellipse cx="44" cy="56" rx="11" ry="4.5" fill="#f3d5b0" />
        </g>
        <g className="cat__head">
          <path d="M14 34 L 15 16 L 27 26 Z" fill="#d98a48" />
          <path d="M17 31 L 17.5 21 L 24 27 Z" fill="#f0b9a0" />
          <path d="M36 25 L 47 15 L 47 33 Z" fill="#d98a48" />
          <circle cx="30" cy="41" r="16" fill="#d98a48" />
          <path d="M24 28 q1.5 3.5 0 7 M31 27 q1 3.5 0 7" stroke="#b5672c" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <ellipse cx="28" cy="49" rx="9" ry="6" fill="#f3d5b0" />
          {/* closed eyes */}
          <path d="M18 41 q3.5 3 7 0 M32 41 q3.5 3 7 0" stroke="#3a2416" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M27 46 l 2 1.6 l 2 -1.6 Z" fill="#c8606a" />
        </g>
      </svg>
      <span className="cat__purr" aria-hidden="true">
        prrr
      </span>
    </button>
  )
}
