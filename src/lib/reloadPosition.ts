type Place = { url: string; y: number; section: string; offset: number }
const key = '__jazimViewportV2'
const currentUrl = () => location.pathname + location.search + location.hash
const reload = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'
const saved = history.state?.[key] as Place | undefined
let pending = !!(reload && saved && saved.url === currentUrl())
let restoredUrl: string | null = null

export function restoreReloadPosition() {
  if (!pending || !saved || saved.url !== currentUrl()) return false
  pending = false
  restoredUrl = saved.url
  const apply = () => {
    if (currentUrl() !== saved.url) return
    const node = saved.section && document.getElementById(saved.section)
    const y = node ? window.scrollY + node.getBoundingClientRect().top + saved.offset : saved.y
    window.scrollTo({ top: Math.max(0,y), behavior:'instant' })
  }
  apply()
  const frame = requestAnimationFrame(apply)
  const stop = () => cancelAnimationFrame(frame)
  window.addEventListener('wheel',stop,{once:true,passive:true})
  requestAnimationFrame(()=>window.removeEventListener('wheel',stop))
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
    url: currentUrl(), y, section: section?.id ?? '',
    offset: section ? -section.getBoundingClientRect().top : 0,
  }
  history.replaceState({ ...history.state, [key]: place }, '')
})