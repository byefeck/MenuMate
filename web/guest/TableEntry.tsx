import {useEffect, useRef, useState} from 'react'
import {Guest} from './Guest'
import {Icon} from './Icon'
import './entry.css'

type Detector = new (options: {formats: string[]}) => {
  detect: (video: HTMLVideoElement) => Promise<{rawValue: string}[]>
}

function tableFromCode(raw: string) {
  const value = raw.trim()
  if (/^\d+$/.test(value)) return value
  try {
    const url = new URL(value, location.origin)
    const table = url.searchParams.get('table')?.trim()
    return /^https?:$/.test(url.protocol) && table ? table : ''
  } catch {
    return ''
  }
}

export function TableEntry() {
  const linked = new URLSearchParams(location.search).get('table')?.trim()
  const [table, setTable] = useState('')
  const [number, setNumber] = useState(linked || '7')
  const [scanning, setScanning] = useState(false)
  const [message, setMessage] = useState('')
  const video = useRef<HTMLVideoElement>(null)

  function enter(value: string) {
    if (!value.trim()) return
    setScanning(false)
    const url = new URL(location.href)
    url.searchParams.set('table', value.trim())
    history.replaceState(null, '', url)
    setTable(value.trim())
    window.scrollTo({top:0})
  }

  useEffect(() => {
    if (!scanning) return
    let cancelled = false
    let stream: MediaStream | undefined
    let timer: number
    const stop = () => stream?.getTracks().forEach(track => track.stop())

    async function scan() {
      const Barcode = (window as Window & {BarcodeDetector?: Detector}).BarcodeDetector
      try {
        if (!Barcode || !navigator.mediaDevices?.getUserMedia) {
          setMessage('Сканер недоступен. Откройте QR-код камерой телефона или введите номер столика.')
          setScanning(false)
          return
        }
        const detector = new Barcode({formats:['qr_code']})
        stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}, audio:false})
        const camera = video.current
        if (cancelled || !camera) return stop()
        camera.srcObject = stream
        await camera.play()
        async function readFrame() {
          if (cancelled) return
          try {
            const codes = await detector.detect(camera!)
            if (cancelled) return
            const match = codes.map(code => tableFromCode(code.rawValue)).find(Boolean)
            if (match) return enter(match)
            if (codes.length) setMessage('В QR-коде нет номера столика. Попробуйте другой код.')
            timer = window.setTimeout(readFrame, 220)
          } catch {
            if (cancelled) return
            setMessage('Не удалось распознать код. Введите номер столика.')
            setScanning(false)
          }
        }
        readFrame()
      } catch {
        if (cancelled) return
        setMessage('Камера недоступна. Разрешите доступ или введите номер столика.')
        setScanning(false)
      }
    }
    scan()
    return () => {cancelled = true; window.clearTimeout(timer); stop()}
  }, [scanning])

  if (table) return <Guest table={table}/>
  return <section className="table-entry">
    <div className="wordmark">Menu<em>Mate</em></div>
    <div className="viewfinder">
      {scanning ? <video ref={video} muted playsInline aria-label="Камера для QR-кода"/> :
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 13v4h3v4h4M21 13v4M13 21v-1M6.5 5.5v2M17.5 5.5v2M6.5 16.5v2"/>
        </svg>}
      <div className="scan-frame" aria-hidden="true"><i/><i/><i/><i/></div>
    </div>
    <h1>Ваш столик</h1>
    <p>Наведите камеру на QR-код на столе или укажите номер вручную.</p>
    <button className="primary" onClick={() => {setMessage(''); setScanning(!scanning)}}>
      {scanning ? 'Остановить камеру' : 'Сканировать QR-код'}
    </button>
    {message && <p role="status">{message}</p>}
    <form onSubmit={event => {event.preventDefault(); enter(number)}}>
      <label htmlFor="table-id">Номер столика</label>
      <input id="table-id" inputMode="numeric" value={number} onFocus={event => event.currentTarget.select()}
        onChange={event => setNumber(event.target.value)} required/>
      <button disabled={!number.trim()}>Войти <Icon name="arrow"/></button>
    </form>
  </section>
}
