import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const selector = [
  'main h1','main h2','.category-index a','.rg-grid>a','.rg-grid>button',
  '.rg-pages','.featured-clips','.portfolio-pdf',
  '#contact a','#timeline [class*="dutyGroupLabel"]'
].join(',')

export function PixelMotion() {
  const loc = useLocation()
  useEffect(() => {
    const pref = matchMedia('(prefers-reduced-motion: reduce)')
    if (pref.matches || !('IntersectionObserver' in window)) return
    const seen = new WeakSet<Element>()
    const animations = new Set<Animation>()
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        observer.unobserve(e.target)
        if (pref.matches || !e.target.animate) continue
        const a = e.target.animate([
          { opacity:.78, translate:'0 7px' },
          { opacity:1, translate:'0 0' }
        ], { duration:260, easing:'cubic-bezier(.2,.75,.3,1)' })
        animations.add(a)
        a.onfinish = a.oncancel = () => { animations.delete(a) }
      }
    },{threshold:.08})
    function watch(el:Element) {
      if (seen.has(el)) return
      seen.add(el)
      observer.observe(el)
    }
    function scan(el:Element) {
      if (el.matches(selector)) watch(el)
      el.querySelectorAll(selector).forEach(watch)
    }
    scan(document.body)
    const mutations = new MutationObserver(items => {
      for (const item of items) item.addedNodes.forEach(n => {
        if (n instanceof Element) scan(n)
      })
    })
    mutations.observe(document.body,{childList:true,subtree:true})
    const cancel = () => { if (pref.matches) animations.forEach(a=>a.cancel()) }
    pref.addEventListener('change',cancel)
    return () => {
      mutations.disconnect(); observer.disconnect()
      animations.forEach(a=>a.cancel())
      pref.removeEventListener('change',cancel)
    }
  },[loc.pathname])
  return null
}