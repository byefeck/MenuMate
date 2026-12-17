import {useEffect, useRef, type ReactNode} from 'react'
import {Icon} from './Icon'

interface Props {
  title: string
  close: () => void
  children: ReactNode
}

export function Overlay({title, close, children}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function dismiss() {
    const dialog = ref.current
    if (!dialog || dialog.classList.contains('closing')) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dialog.close()
      return
    }
    dialog.classList.add('closing')
    const fade = dialog.animate([{opacity: 1}, {opacity: 0, transform: 'translateY(12px) scale(.99)'}],
      {duration: 150, easing: 'ease-in', fill: 'forwards'})
    fade.finished.then(() => dialog.close(), () => dialog.close())
  }

  return <dialog ref={ref} aria-label={title} onClose={close}
    onCancel={event => {event.preventDefault(); dismiss()}}
    onClick={event => {
      if (event.target === event.currentTarget) dismiss()
    }}>
    <div className="sheet">
      <button className="close" aria-label="Закрыть" onClick={dismiss}>
        <Icon name="close"/>
      </button>
      {children}
    </div>
  </dialog>
}
