import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

type PopoverProps = {
  label: string
  trigger: ReactNode
  /** Content, or a function that gets `close` for menu items that open something else. */
  children: ReactNode | ((close: () => void) => ReactNode)
  panelClassName?: string
  triggerClassName?: string
  /** Open above the trigger, for popovers near the bottom of the screen. */
  placement?: 'below' | 'above'
}

export function Popover({ label, trigger, children, panelClassName = '', triggerClassName = 'chip', placement = 'below' }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="popover" ref={root}>
      <button ref={button} type="button" className={triggerClassName} aria-expanded={open} aria-haspopup="dialog" aria-label={label} onClick={() => setOpen((o) => !o)}>
        {trigger}
      </button>
      {open && (
        <div className={`popover__panel paper${placement === 'above' ? ' popover__panel--above' : ''} ${panelClassName}`} role="dialog" aria-label={label}>
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  )
}
