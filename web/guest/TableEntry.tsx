import {useEffect, useRef, useState} from 'react'
import jsQR from 'jsqr'
import {Guest} from './Guest'
import {Icon} from './Icon'
import cover from './photos/salad.webp'
import './entry.css'

function decode(source: HTMLVideoElement | ImageBitmap, width: number, height: number) {
  const scale = Math.min(1, 960 / Math.max(width,height))
  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = height * scale
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(source,0,0,canvas.width,canvas.height)
  return jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)?.data
}

export function TableEntry() {
  const [name, setName] = useState(()=>{try{return localStorage.getItem('menumate:demo:name') || ''}catch{return ''}})
  const [registered, register] = useState(false)
  const [table, setTable] = useState('')
  const [scanning, setScanning] = useState(false)
  const [message, setMessage] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const brand = <div className="wordmark">По<em>Вкусу</em></div>

  function enter(code?:string) {
    if(code !== 'menumate:table:7:vektor26') {
      setMessage('Код не подходит. Используйте QR-код демостола №7.')
      return false
    }
    setScanning(false)
    setTable('7')
    return true
  }
  useEffect(()=>{
    if(!scanning) return
    let disposed = false, timer = 0
    let stream:MediaStream|undefined
    const stop=()=>stream?.getTracks().forEach(t=>t.stop())
    async function start(){
      try {
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
        const camera=video.current
        if(disposed||!camera) return stop()
        camera.srcObject=stream
        await camera.play()
        function tick(){
          if(disposed||!camera) return
          if(camera.readyState>=2 && camera.videoWidth){
            const code=decode(camera,camera.videoWidth,camera.videoHeight)
            if(code && enter(code)) return
          }
          timer=window.setTimeout(tick,250)
        }
        tick()
      }catch{
        if(!disposed){setScanning(false); setMessage('Камера недоступна. Разрешите доступ или загрузите фото QR-кода.')}
      }
    }
    start()
    return ()=>{disposed=true;clearTimeout(timer);stop()}
  },[scanning])

  if(!registered) return <section className="welcome">
    <div className="entry-photo"><img src={cover} alt="Томатный салат"/>{brand}</div>
    <form onSubmit={e=>{e.preventDefault();if(!name.trim())return
      try{localStorage.setItem('menumate:demo:name',name.trim())}catch{}
      register(true)}}>
      <small>Регистрация гостя</small>
      <h1>Как вас <em>зовут?</em></h1>
      <p>Создайте демо-профиль, чтобы подобрать блюда по своему вкусу.</p>
      <label htmlFor="nickname">Имя или псевдоним</label>
      <input id="nickname" autoComplete="nickname" maxLength={28} required placeholder="Например, Саша" value={name} onChange={e=>setName(e.target.value)}/>
      <button className="primary" disabled={!name.trim()}>Продолжить <Icon name="arrow"/></button>
      <small>Профиль сохраняется в этом браузере</small>
    </form>
  </section>
  if(table) return <Guest table={table} username={name.trim()}/>
  return <section className="table-entry">
    {brand}
    <div className="viewfinder">
      {scanning?<video ref={video} muted playsInline aria-label="Камера"/>:
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 13v4h3v4h4M21 13v4M13 21v-1M6.5 5.5v2M17.5 5.5v2M6.5 16.5v2"/>
      </svg>}
      <div className="scan-frame" aria-hidden="true"><i/><i/><i/><i/></div>
    </div>
    <h1>Ваш столик</h1>
    <p>{name.trim()}, отсканируйте QR-код на столе. После этого откроется меню ресторана.</p>
    <button className="primary" onClick={()=>{setMessage('');setScanning(!scanning)}}>{scanning?'Остановить камеру':'Сканировать QR-код'}</button>
    <input ref={file} type="file" accept="image/*" hidden onChange={async e=>{
      const image=e.target.files?.[0];e.target.value=''
      if(!image)return
      try{const bitmap=await createImageBitmap(image)
        try{enter(decode(bitmap,bitmap.width,bitmap.height))}finally{bitmap.close()}
      }catch{setMessage('Не удалось открыть фото. Попробуйте другое изображение.')}
    }}/>
    <button className="primary secondary" onClick={()=>{setScanning(false);file.current?.click()}}>Выбрать фото QR-кода</button>
    {message && <p role="status">{message}</p>}
    <button className="back" onClick={()=>{setScanning(false);register(false);setMessage('')}}>Изменить имя</button>
  </section>
}
