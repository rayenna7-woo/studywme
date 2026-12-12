import { newId } from '../services/id'
import type { Card, CardDraft, LeitnerBox } from '../types'

export const DAY = 86_400_000

export const BOXES: { box: LeitnerBox; label: string; days: number }[] = [
  { box: 1, label: 'Daily', days: 1 },
  { box: 2, label: 'Every 2 days', days: 2 },
  { box: 3, label: 'Every 4 days', days: 4 },
  { box: 4, label: 'Weekly', days: 7 },
  { box: 5, label: 'Every 2 weeks', days: 14 },
]

const STARTER: [string, string][] = [
  ['What is active recall?', 'Pulling an answer out of memory before checking it, instead of re-reading your notes.'],
  ['Time complexity of binary search?', 'O(log n). Each step halves the range that is left to search.'],
  ["State Ohm's law.", 'V = I × R. Voltage equals current times resistance.'],
  ['TCP or UDP for a video call?', 'Usually UDP: a late packet is useless, so speed beats guaranteed delivery.'],
  ['Why do flashcards move between boxes?', 'Cards you know come back less often, so your time goes to the ones you keep missing.'],
]

export function starterCards(): Card[] {
  const now = Date.now()
  return STARTER.map(([front, back], i) => ({ id: newId(), front, back, box: 1, due: now - (STARTER.length - i) }))
}

export function newCard({ front, back }: CardDraft): Card {
  return { id: newId(), front: front.trim(), back: back.trim(), box: 1, due: Date.now() }
}

export function nextBox(box: LeitnerBox): LeitnerBox {
  return box === 5 ? 5 : ((box + 1) as LeitnerBox)
}

/**
 * Reads cards out of pasted text. Understands "Q: … / A: …" pairs (what the buddy writes)
 * and one card per line split by a tab, " | " or " :: " (spreadsheets, Anki, Quizlet exports).
 */
export function parseCards(text: string, { qaOnly = false } = {}): CardDraft[] {
  const drafts: CardDraft[] = []
  const lines = text.split(/\r?\n/)

  let question: string | null = null
  let answer: string[] = []
  const flush = () => {
    if (question && answer.length) drafts.push({ front: question, back: answer.join(' ').trim() })
    question = null
    answer = []
  }

  for (const raw of lines) {
    let line = raw.trim().replace(/^\*\*|\*\*$/g, '')
    if (/^\|?\s*:?-{2,}/.test(line)) continue // Markdown table divider row
    if (line.startsWith('|') && line.endsWith('|')) line = line.slice(1, -1).trim() // Markdown table row
    const q = line.match(/^(?:\d+[.)]\s*)?(?:\*\*)?(?:Q|Question)\s*(?:\d+)?\s*[:.)-]\s*(?:\*\*)?\s*(.+)$/i)
    const a = line.match(/^(?:\*\*)?(?:A|Answer)\s*(?:\d+)?\s*[:.)-]\s*(?:\*\*)?\s*(.+)$/i)
    const split = line.split(/\t| \| | :: /)
    const isPair = !qaOnly && split.length >= 2 && Boolean(split[0].trim()) && Boolean(split[1].trim())
    if (q) {
      flush()
      // "Q: … A: …" on one line
      const sameLine = q[1].match(/^(.+?)\s+(?:\*\*)?A(?:nswer)?\s*[:.)-]\s*(?:\*\*)?\s*(.+)$/)
      if (sameLine) {
        question = sameLine[1].trim()
        answer = [sameLine[2].trim()]
      } else {
        question = q[1].trim()
      }
    } else if (a && question) {
      answer = [a[1].trim()]
    } else if (isPair && !(question && answer.length === 0)) {
      // A one-line card ends any Q/A card above it.
      flush()
      drafts.push({ front: split[0].trim(), back: split.slice(1).join(' ').trim() })
    } else if (question && answer.length && line) {
      answer.push(line)
    }
    if (!line) flush()
  }
  flush()
  return drafts.filter((d) => d.front && d.back)
}

/** Tab-separated, one card per line: opens in any spreadsheet and imports into Anki or Quizlet. */
export function toTsv(cards: Card[]): string {
  const clean = (s: string) => s.replace(/[\t\r\n]+/g, ' ').trim()
  return cards.map((c) => `${clean(c.front)}\t${clean(c.back)}`).join('\n') + '\n'
}

export function downloadText(filename: string, text: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function relativeDue(due: number, now = Date.now()): string {
  const diff = due - now
  if (diff <= 0) return 'now'
  const hours = Math.round(diff / 3_600_000)
  if (hours < 1) return 'within the hour'
  if (hours < 24) return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}`
  const days = Math.round(diff / DAY)
  return days === 1 ? 'tomorrow' : `in ${days} days`
}
