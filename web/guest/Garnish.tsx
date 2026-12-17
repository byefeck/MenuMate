// Декоративные иллюстрации для учебного меню без фотографий.
function Illustration({id}: {id: string}) {
  switch (id) {
    case 'mors':
      return <>
        <g transform="rotate(8 50 50)">
          <path d="M56 44 66 8l17-4 1 4-15 4-8 32Z" fill="#fff9ee"/>
          <path d="M22 22q28-6 55 0l-6 65q-17 8-42 0Z" fill="#fff5e3"/>
          <path d="M26 35q23-7 47 0l-5 48q-15 6-36 0Z" fill="#f35f56"/>
          <ellipse cx="49.5" cy="35" rx="23.5" ry="5" fill="#ffb5a4"/>
          <ellipse cx="49.5" cy="22" rx="27.5" ry="4"/>
          <path d="m60 33 4-15M30 46l3 25" stroke="#fff9ed" strokeWidth="3"/>
          <path d="M58 34 64 13l4 1-6 21" fill="#fff9ee"/>
          <path d="m36 49 12-5 5 12-12 5zM51 67l12-3 3 12-12 3z" fill="#ffb5a4"/>
          <path d="M39 70v1m17-26v1m5 7v1m-15 24v1M28 34h-1" strokeWidth="3"/>
        </g>
        <path d="M40 30Q9 31 7 11 33 7 40 30ZM40 30Q22 10 38 3q11 7 2 27Z" fill="#77975b"/>
        <path d="M15 16q17 4 25 14m-3-20 3 20"/>
        {[[15,78],[31,73],[41,85]].map(([x,y]) =>
          <g key={x} transform={'translate('+x+' '+y+')'}>
            <circle r="9" fill="#e74334"/><path d="M-5-2q0-2 3-3" stroke="#fff4e3" strokeWidth="2.6"/>
            <path d="m2 1 3 3m0-3L2 4"/>
          </g>)}
      </>
    case 'salad':
      return <>
        <path fill="#f87b4d" d="M41 25C10 12-6 58 22 75 54 94 87 62 70 35Q62 19 41 25Z"/>
        <path d="M17 39q-6 8-3 18" stroke="#ffdfaa" strokeWidth="4"/>
        <path d="M28 34Q8 62 37 78m6-45q16 12 9 26M40 29Q39 13 54 6l3 3Q44 19 44 30"/>
        <path fill="#7fa053" d="m41 25-18-9 10 10-17 5 19 1-3 11 12-12 15 6-12-10 15-8-17 4Z"/>
        <g transform="rotate(-20 64 70)">
          <path d="M34 61h60a30 30 0 0 1-60 0Z" fill="#ee5430"/>
          <ellipse cx="64" cy="61" rx="30" ry="14" fill="#ffc28f"/>
          <path d="M58 52q-32 6-6 16l8-6ZM70 52q32 6 6 16l-8-6Z" fill="#ec603a"/>
          <path d="m48 59 3 1m1 4 2-1m24-4 3-1m-5 6 3 1" stroke="#fff0b2"/>
        </g>
      </>
    case 'fish':
      return <g transform="rotate(-15 50 50)">
        <path d="M5 51Q32 8 77 45l18-14-4 20 4 18-18-13Q34 92 5 51Z" fill="#ff9a76"/>
        <path d="M28 34q12 18-1 35m-20-15 10-1m25-21 7-10 10 13m-4 31-9 10-4-7m0-25q8 6 0 12m12-12q8 6 0 12m11-10q6 4 0 9"/>
        <circle cx="21" cy="46" r="2.8" fill="currentColor"/>
      </g>
    case 'rice':
    case 'veg':
      return <>
        <path d="M12 47q-1-11 9-12-1-8 11-9 7-12 19-5 16-6 20 8 10-2 10 9 9 0 8 10Z" fill={id === 'rice' ? '#fffbed' : '#f6ac65'}/>
        <path d="m27 40 3-2m8-5 3 2m7-8-1 3m15 8 5-2m-13 4-3-2m23 4 2 1"/>
        <path d="M8 46q43 5 84 0-3 29-29 34v6H37v-6Q12 73 8 46Z" fill="#99bc96"/>
        <path d="M11 55q40 5 78 0M37 80h26M20 60l9 8 6-6 9 9 8-9 10 8 7-9 3 4"/>
        <path d="M51 36Q44 9 83 6q-4 26-32 30Z" fill="#67965e"/><path d="M45 42 73 14"/>
      </>
    case 'water':
    case 'wine':
      return <>
        <path d="M19 18h61l-7 70H26Z" fill="#fffdf3"/>
        <path d="M22 39q13-8 27 0t29 0l-5 49H26Z" fill="#abd8e2"/>
        <path d="m30 47 3 30m11-22 1 25m13-30-2 30m13-34-3 31"/>
        <circle cx="74" cy="23" r="18" fill="#ffdf7b"/>
        <circle cx="74" cy="23" r="13"/><path d="M74 10v26M61 23h26m-22-9 18 18m0-18L65 32"/>
      </>
    case 'tea':
      return <>
        <path d="M70 44C102 33 100 74 66 72" strokeWidth="6"/>
        <path d="M12 39q2 43 33 43t33-43Z" fill="#b5d6a7"/>
        <ellipse cx="45" cy="39" rx="33" ry="7" fill="#ffcd7c"/>
        <path d="M6 85h78M36 28c10-9-10-10 1-21m14 21c10-9-8-10 2-20M22 53l4 10"/>
      </>
    default:
      return <>
        <path d="M13 53q39-29 65-19l10 44H13Z" fill="#ffb3a5"/>
        <path d="M13 53 73 24q15 9 15 29ZM13 62h75v8H13Z" fill="#fff0d6"/>
        <circle cx="63" cy="28" r="10" fill="#ee6757"/>
        <path d="M63 22Q66 9 81 8M35 41l28-13"/>
      </>
  }
}

export function Garnish({id}: {id: string}) {
  return <svg className="garnish" data-dish={id} width="100" height="100" viewBox="0 0 100 100"
    fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <Illustration id={id}/>
  </svg>
}
