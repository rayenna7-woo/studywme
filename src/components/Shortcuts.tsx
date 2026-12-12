import { useDesk } from '../state/desk'
import { Modal } from './Modal'

const GROUPS: { title: string; keys: [string[], string][] }[] = [
  {
    title: 'Anywhere on the desk',
    keys: [
      [['P'], 'Pomodoro'],
      [['F'], 'Flashcards'],
      [['N'], 'Feynman notes'],
      [['L'], 'Logbook'],
      [['B'], 'Open or close the study buddy'],
      [['Z'], 'Focus mode'],
      [[','], 'Settings'],
      [['?'], 'This list'],
    ],
  },
  {
    title: 'Timer',
    keys: [
      [['Space'], 'Start or pause'],
      [['Esc'], 'Leave focus mode'],
    ],
  },
  {
    title: 'Flashcards',
    keys: [
      [['Space'], 'Flip the card'],
      [['1'], 'Missed it'],
      [['2'], 'Got it'],
      [['Ctrl', 'Enter'], 'Add the card you’re writing'],
    ],
  },
  {
    title: 'Study buddy',
    keys: [
      [['Enter'], 'Send'],
      [['Shift', 'Enter'], 'New line'],
      [['Esc'], 'Close'],
    ],
  },
]

export function Shortcuts() {
  const { helpOpen, setHelpOpen } = useDesk()
  return (
    <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Keyboard shortcuts" className="modal--shortcuts">
      <div className="shortcuts">
        {GROUPS.map((g) => (
          <section key={g.title} className="shortcuts__group">
            <h3 className="shortcuts__title">{g.title}</h3>
            <dl className="shortcuts__list">
              {g.keys.map(([keys, what]) => (
                <div key={what} className="shortcuts__row">
                  <dt>
                    {keys.map((k) => (
                      <kbd key={k} className="key">
                        {k}
                      </kbd>
                    ))}
                  </dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  )
}
