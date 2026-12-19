const DAY_START = 7
const DAY_END = 17

export function currentTheme(): 'light' | 'dark' {
  const hour = new Date().getHours()
  return hour >= DAY_START && hour < DAY_END ? 'light' : 'dark'
}

export function applyAutoTheme() {
  const theme = currentTheme()
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b111b' : '#5869d9')
}

export function startAutoTheme() {
  applyAutoTheme()
  window.setInterval(applyAutoTheme, 30_000)
  document.addEventListener('visibilitychange', applyAutoTheme)
}
