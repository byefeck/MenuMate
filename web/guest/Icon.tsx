const paths = {
  dislike: 'M17 4h4v10h-4zM17 4H7a2 2 0 0 0-2 1.5l-2 7A2 2 0 0 0 5 15h5l-1 4c-.5 2 2 3 3 1l5-6',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
  menu: 'M3 17h18M2 21h20M4 17a8 8 0 1 1 16 0M12 9V5M10 5h4',
  star: 'M9 4Q10 13 17 14 10 15 9 23 8 15 1 14 8 13 9 4ZM19 1Q19 6 23 7 19 8 19 12 18 8 15 7 18 6 19 1Z',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M6 18 18 6',
  check: 'm4 12 5 5L20 6',
  bag: 'M4 7h16l1 14H3L4 7ZM8 10V6a4 4 0 0 1 8 0v4',
  settings: 'M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM18 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  table: 'M3 11 6 5h12l3 6v2H3zM6 13l-1 7m13-7 1 7M3 11h18',
  all: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  main: 'M2 17h20M4 20h16M3 16a9 9 0 0 1 18 0M12 7V4m-2 0h4',
  starter: 'M2 12h20q-1 8-10 8T2 12ZM6 12Q2 8 6 6t6 6m-2-4Q10 1 19 3q0 7-6 9m-1 0 4-5',
  side: 'M20 3C10 2 3 6 5 16c10 5 16-3 15-13ZM3 21 15 9',
  drink: 'M4 7h15l-2 15H6L4 7Zm8 5L16 2h5M5 12h13',
  dessert: 'M3 11 17 6q4 1 4 5H3v9h18v-9M4 15h16M14 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  wine: 'M6 3h12l1 6a7 7 0 0 1-14 0L6 3Zm0 5h12m-6 8v5m-4 0h8'
}

export function Icon({name}: {name: keyof typeof paths}) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill={name === 'star' ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]}/>
  </svg>
}
