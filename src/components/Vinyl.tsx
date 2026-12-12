// A small vinyl record for the sound bar. The label prints what's playing;
// the record spins while it plays and stops where it is when it stops.

/** Longer titles are cut short so they stay on the top of the label. */
const MAX_TITLE = 18
const LONG_TITLE = 10

// A circle starting at the bottom, drawn clockwise, so 50% along it is the top of the label.
const LABEL_TEXT_RADIUS = 11.6
const LABEL_TEXT_PATH = `M 0 ${LABEL_TEXT_RADIUS} A ${LABEL_TEXT_RADIUS} ${LABEL_TEXT_RADIUS} 0 1 1 0 -${LABEL_TEXT_RADIUS} A ${LABEL_TEXT_RADIUS} ${LABEL_TEXT_RADIUS} 0 1 1 0 ${LABEL_TEXT_RADIUS}`
const GROOVES = [29, 27, 25, 23, 21, 19.4]

export function Vinyl({ title, labelColor, spinning }: { title: string; labelColor: string; spinning: boolean }) {
  const printed = title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 1).trimEnd()}…` : title
  return (
    <div className={`record${spinning ? ' is-playing' : ''}`} aria-hidden="true">
      <svg className="record__disc" viewBox="-32 -32 64 64">
        <defs>
          <path id="record-label-arc" d={LABEL_TEXT_PATH} />
        </defs>
        <circle r="31.5" fill="#1a1820" />
        {GROOVES.map((r) => (
          <circle key={r} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="0.5" />
        ))}
        <circle r="16.5" fill={labelColor} />
        <circle r="14.6" fill="none" stroke="rgba(30,42,71,0.25)" strokeWidth="0.35" />
        <text className={`record__title${printed.length > LONG_TITLE ? ' record__title--long' : ''}`}>
          <textPath href="#record-label-arc" startOffset="50%" textAnchor="middle">
            {printed}
          </textPath>
        </text>
        <text className="record__side" y="9.2" textAnchor="middle">
          side A
        </text>
        <circle r="1.4" fill="#1a1820" />
      </svg>
      {/* the lamp's reflection stays put while the record turns under it */}
      <span className="record__sheen" />
      <svg className="record__arm" viewBox="0 0 24 44">
        <circle cx="17" cy="6" r="4.2" fill="#c9c3b4" stroke="#8d8676" strokeWidth="0.8" />
        <path d="M17 6 L17 26 L9 38" fill="none" stroke="#b8b1a1" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="5.4" y="36" width="6" height="4.4" rx="1" transform="rotate(32 8.4 38.2)" fill="#5a5448" />
      </svg>
    </div>
  )
}
