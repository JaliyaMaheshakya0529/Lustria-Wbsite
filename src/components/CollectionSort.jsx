import { useEffect, useId, useRef, useState } from 'react'

export default function CollectionSort({ options, value, onChange }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)
  const menu = useRef(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    menu.current.querySelector('[aria-checked="true"]')?.focus()
    const dismiss = event => {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  function close() {
    setOpen(false)
    trigger.current.focus()
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    const items = [...menu.current.querySelectorAll('button')]
    const index = items.indexOf(document.activeElement)
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!step && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + step + items.length) % items.length
    items[next].focus()
  }

  return (
    <div className="shop-sort" ref={root} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <span className="shop-sort-label" id={id + '-label'}>Sort by</span>
      <div className="shop-sort-select-wrap">
        <button type="button" className="shop-sort-select" ref={trigger} id={id + '-trigger'}
          aria-labelledby={id + '-label ' + id + '-trigger'} aria-haspopup="menu" aria-expanded={open}
          aria-controls={open ? id : undefined} onClick={() => setOpen(current => !current)}
          onKeyDown={event => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              setOpen(true)
            }
          }}>
          {options.find(option => option.value === value)?.label}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        {open && <div id={id} className="shop-sort-menu" ref={menu} role="menu" aria-labelledby={id + '-label'} onKeyDown={onKeyDown}>
          {options.map(option => <button key={option.value} type="button" role="menuitemradio" tabIndex={-1}
            aria-checked={option.value === value} onClick={() => { onChange(option.value); close() }}>
            {option.label}
            {option.value === value && <span aria-hidden="true">✓</span>}
          </button>)}
        </div>}
      </div>
    </div>
  )
}
