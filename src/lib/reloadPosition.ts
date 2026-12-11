type Place = { url: string; y: number; section: string; offset: number }

const key = '__jazimViewportV2'
const currentUrl = () => location.pathname + location.search + location.hash
const bootUrl = currentUrl()
const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
let pending = nav?.type === 'reload'
let restoredUrl: string | null = null

function readPlace(): Place | undefined {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null') ?? undefined
  } catch {
    return undefined
  }
}

const saved = readPlace()

export function restoreReloadPosition() {
  if (!pending || currentUrl() !== bootUrl) return false
  pending = false
  restoredUrl = bootUrl

  if (!saved || saved.url !== bootUrl) {
    window.scrollTo({ top: 0, behavior: 'instant' })
    return true
  }

  const apply = () => {
    if (currentUrl() !== saved.url) return
    const node = saved.section && document.getElementById(saved.section)
    const y = node
      ? window.scrollY + node.getBoundingClientRect().top + saved.offset
      : saved.y
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' })
  }

  apply()
  const frame = requestAnimationFrame(apply)
  const stop = () => cancelAnimationFrame(frame)
  window.addEventListener('wheel', stop, { once: true, passive: true })
  requestAnimationFrame(() => window.removeEventListener('wheel', stop))
  return true
}

export function restoredThisRender() {
  return restoredUrl === currentUrl()
}

export function clearReloadMarker() {
  restoredUrl = null
}

window.addEventListener('pagehide', () => {
  const y = window.scrollY
  const nodes = Array.from(document.querySelectorAll<HTMLElement>('main section[id]'))
  const section = nodes.filter(el => el.getBoundingClientRect().top <= 96).pop()
  const place: Place = {
    url: currentUrl(),
    y,
    section: section?.id ?? '',
    offset: section ? -section.getBoundingClientRect().top : 0,
  }
  try { sessionStorage.setItem(key, JSON.stringify(place)) } catch { /* Storage unavailable. */ }
})