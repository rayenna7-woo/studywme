import type { ReactNode } from 'react'

// The buddy is told to write plain text with "- " bullets and **bold** at most.
// This renders just that, building React nodes (never HTML strings), so nothing can be injected.

function inline(text: string, keyBase: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={`${keyBase}-${i}`}>{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={`${keyBase}-${i}`}>{part.slice(1, -1)}</code>
    return part
  })
}

export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null

  const flushList = () => {
    if (!list) return
    const key = `l${blocks.length}`
    const items = list.items.map((item, i) => <li key={i}>{inline(item, `${key}-${i}`)}</li>)
    blocks.push(list.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>)
    list = null
  }

  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    const heading = line.match(/^#{1,4}\s+(.*)$/)
    if (bullet || numbered) {
      const ordered = Boolean(numbered)
      if (list && list.ordered !== ordered) flushList()
      list ??= { ordered, items: [] }
      list.items.push((bullet ?? numbered)![1])
      continue
    }
    flushList()
    if (!line.trim()) continue
    const key = `p${blocks.length}`
    blocks.push(heading ? <p key={key} className="rich__heading">{inline(heading[1], key)}</p> : <p key={key}>{inline(line, key)}</p>)
  }
  flushList()

  return <div className="rich">{blocks}</div>
}
