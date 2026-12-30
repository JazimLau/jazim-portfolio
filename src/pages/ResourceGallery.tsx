import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { caseCoverPath, getProjectBySlug, orderCasesBySubFilter } from '../data/projects'
import type { ProjectCase } from '../data/types'
import { siteAsset } from '../lib/media'
import { useHlsVideo, warmHls } from '../hooks/useHlsVideo'
import { useUI } from '../context/UIContext'
import './resource-gallery.css'

const stillFiles = import.meta.glob('/public/assets/stills/*.jpg')
function still(src?: string) {
  const name = src?.split('/').pop()?.replace(/\.m3u8$/i, '.jpg')
  return name && ('/public/assets/stills/' + name in stillFiles)
    ? import.meta.env.BASE_URL + 'assets/stills/' + name : undefined
}

type Preview = { src: string; box: HTMLSpanElement }
type CoverProps = {
  video?: string
  image?: string
  title: string
  setPreview: Dispatch<SetStateAction<Preview | null>>
}

function Cover({ video, image, title, setPreview }: CoverProps) {
  const box=useRef<HTMLSpanElement>(null)
  const [failed,setFailed]=useState(false)
  const poster=still(video) || siteAsset(image)

  useEffect(()=>{
    const target=box.current
    const card=target?.closest('a,button')
    if(!target || !card || !video || !matchMedia('(hover:hover)').matches) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const enter=()=>{timer=setTimeout(()=>setPreview({src:video,box:target}),120)}
    const leave=()=>{
      clearTimeout(timer)
      setPreview(p => p?.box===target ? null : p)
    }
    card.addEventListener('mouseenter',enter)
    card.addEventListener('mouseleave',leave)
    return ()=>{
      leave()
      card.removeEventListener('mouseenter',enter)
      card.removeEventListener('mouseleave',leave)
    }
  },[video,setPreview])

  return <span ref={box} className="rg-cover">
    <span>{title}</span>
    {poster && !failed && <img src={poster} alt="" onError={()=>setFailed(true)}/>}
  </span>
}

export function Film({ src, title, auto=true, preview=false }: { src: string; title: string; auto?:boolean; preview?:boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [playing,setPlaying]=useState(false)
  useHlsVideo(ref, src, undefined, auto)
  return <video ref={ref} className={preview ? undefined : "rg-film"} controls={!preview} loop preload="auto" muted playsInline
    style={preview ? {opacity:playing?1:0, pointerEvents:'none'} : undefined}
    onPlaying={()=>setPlaying(true)} aria-hidden={preview || undefined}
    poster={still(src)} aria-label={title} />
}

/** 从悬停转到弹窗时，只移动挂载容器，保留同一视频的下载、解码器与缓冲。 */
function GalleryFilm({src, title, target, dialogSlot}: {
  src:string; title:string; target?:HTMLSpanElement; dialogSlot:RefObject<HTMLDivElement>
}) {
  const [host] = useState(() => document.createElement('span'))
  useLayoutEffect(() => {
    host.style.display = 'contents'
    const video = host.querySelector('video')
    const destination = target ?? dialogSlot.current
    destination?.appendChild(host)
    if (!target && video && video.currentTime > 0) {
      video.currentTime = 0
      void video.play().catch(() => {})
    }
    return () => { host.remove() }
  }, [target, host, dialogSlot])
  return createPortal(<Film src={src} title={title} preview={!!target}/>, host)
}

// 原单片链接中的 clip=0 指向原作品首条视频，合并后按单片 id 还原其在合集中的位置。
function resolveClipLink(cases: ProjectCase[], caseId: string | undefined, params: URLSearchParams) {
  const requested = params.get('work')
  if (!requested) return params
  for (const c of cases) {
    if (caseId && c.id !== caseId) continue
    for (const work of c.works ?? []) {
      if (!work.clips) continue
      const index = work.clips.findIndex(clip =>
        requested === clip.id || requested === c.id + ':' + clip.id
      )
      if (index < 0) continue
      const next = new URLSearchParams(params)
      next.set('work', work.id)
      next.set('clip', String(index))
      return next
    }
  }
  return params
}

type GalleryWork = {
  id: string
  title: string
  desc: string
  files: string[]
  images: boolean
  clipNames?: string[]
}

export function ResourceGallery() {
  const { slug, caseId } = useParams()
  const [params, setQ] = useSearchParams()
  const nav = useNavigate(), loc = useLocation(), { tx, t } = useUI()
  const dialog = useRef<HTMLDialogElement>(null)
  const dialogSlot = useRef<HTMLDivElement>(null)
  const [hover, setPreview] = useState<Preview | null>(null)
  const project = getProjectBySlug(slug)
  const cases = orderCasesBySubFilter(project)
  const q = resolveClipLink(cases, caseId, params)
  const group = cases.find(c => c.id === caseId)
  const requested = q.get('work')
  const parent = group ?? (requested ? cases.find(c =>
    c.id === requested || c.works?.some(w => w.id === requested || c.id + ':' + w.id === requested)
  ) : undefined)

  const works: GalleryWork[] = parent?.confidential ? [] : parent?.works?.length
    ? parent.works.map(w => ({
        id: w.id, title: tx(w.name), desc: tx(w.description ?? parent.description),
        files: w.videos, images: false, clipNames: w.clips?.map(clip => tx(clip.name))
      }))
    : parent ? (() => {
        const videos = parent.videos?.length ? parent.videos : parent.video ? [parent.video] : []
        return [{ id: parent.id, title: tx(parent.name), desc: tx(parent.description),
          files: videos.length ? videos : parent.gallery ?? [], images: !videos.length }]
      })()
    : !caseId && !cases.length && project ? [{
        id: project.slug, title: tx(project.titleZh), desc: tx(project.description),
        files: project.videos?.length ? project.videos : project.video ? [project.video] : [], images: false
      }] : []

  const work = works.find(w => w.id === requested || parent?.id + ':' + w.id === requested)
  const top = !caseId && !requested && cases.length > 0
  const i = q.has('clip') ? Number(q.get('clip')) : -1
  const src = work?.files[i]
  const base = '/projects/' + slug
  const groupPath = parent ? base + '/case/' + parent.id : base
  const total=top?cases.length:work?work.files.length:works.length
  const pages=Math.max(1,Math.ceil(total/12))
  const page=Math.max(1,Math.min(pages,Math.floor(Number(q.get('page')))||1))
  const offset=(page-1)*12
  const preview = top ? cases.find(c => !c.confidential && (c.video || c.videos?.length || c.works?.length)) : undefined
  const firstVideo = preview?.works?.[0]?.videos[0] ?? preview?.videos?.[0] ?? preview?.video
    ?? (work?.images ? undefined : work?.files[offset]) ?? works.find(w => !w.images)?.files[0]
  useEffect(() => { warmHls(firstVideo) }, [firstVideo])
  function flip(n:number){
    const next=new URLSearchParams(q)
    next.set('page',String(n))
    setQ(next)
    window.scrollTo(0,0)
  }
  const title = work?.title ?? (parent ? tx(parent.name) : project ? tx(project.titleZh) : t('未找到项目','Project not found'))
  const clipTitle = work?.clipNames?.[i] ?? title

  function selectClip(n: number, replace = false) {
    const next = new URLSearchParams(q)
    next.set('clip', String(n))
    setQ(next, { replace, state: replace ? loc.state : { openedClip: true } })
  }
  function close() {
    if (loc.state?.openedClip) nav(-1)
    else {
      const next = new URLSearchParams(q)
      next.delete('clip')
      setQ(next, { replace: true })
    }
  }
  useEffect(() => {
    if (src && !dialog.current?.open) dialog.current?.showModal()
    if (!src) dialog.current?.close()
  }, [src])

  return <main id="main-content" className="rg">
    <nav>{work
      ? <Link to={groupPath}>← {t('返回作品列表','Back to works')}</Link>
      : caseId ? <Link to={base}>← {t('返回项目列表','Back to projects')}</Link>
      : <Link to="/" state={{ scrollTo: 'projects' }}>← {t('全部作品','All works')}</Link>}
    </nav>
    <p className="rg-kicker">{work ? '03 / MEDIA' : top ? '01 / PROJECT SELECT' : '02 / WORK SELECT'}</p>
    <h1>{title}</h1>

    <section className="rg-grid">
      {top ? cases.slice(offset,offset+12).map((c,n) => <Link key={c.id} to={base + '/case/' + c.id}>
        <Cover setPreview={setPreview} title={c.confidential?t("保密，暂不公开","Confidential"):tx(c.name)} image={project && !c.confidential ? caseCoverPath(project,c) : undefined}
          video={c.confidential ? undefined : (c.id==='overwatch'?c.works?.find(w=>w.id==='overwatch-ranked-s2'):c.works?.[0])?.videos[0] ?? c.videos?.[0] ?? c.video}/>
        <small>PROJECT / {String(offset+n+1).padStart(2,'0')}</small><strong>{tx(c.name)} ↗</strong>
      </Link>) : work ? work.files.slice(offset,offset+12).map((v,n) => <button key={v+n} onClick={() => selectClip(offset+n)}>
        <Cover setPreview={setPreview} title={work.clipNames?.[offset+n] ?? work.title} video={work.images ? undefined : v} image={work.images ? v : undefined}/>
        <small>{work.images ? 'IMAGE' : 'VIDEO'} / {String(offset+n+1).padStart(2,'0')}</small>
        <strong>{work.clipNames?.[offset+n] ?? t('查看','Open')} ↗</strong>
      </button>) : works.slice(offset,offset+12).map((w,n) => <Link key={w.id} state={{openedClip:w.files.length===1}} to={groupPath+'?work='+encodeURIComponent(w.id)+(w.files.length===1?'&clip=0':'')}>
        <Cover setPreview={setPreview} title={w.title} video={w.images ? undefined : w.files[0]} image={w.images ? w.files[0] : undefined}/>
        <small>WORK / {String(offset+n+1).padStart(2,'0')} · {w.files.length} {t('份素材','files')}</small>
        <strong>{w.title} ↗</strong>
      </Link>)}
    </section>
    {pages>1&&<nav className="rg-pages" aria-label={t('分页','Pagination')}>
      <button disabled={page===1} onClick={()=>flip(page-1)} aria-label={t('上一页','Previous page')}>←</button>
      {page} / {pages}
      <button disabled={page===pages} onClick={()=>flip(page+1)} aria-label={t('下一页','Next page')}>→</button>
    </nav>}
    {!top && (work ? !work.files.length : !works.length) && <p>{(parent?.confidential?t('保密，暂不公开','Confidential — not public'):t('暂无公开素材','No public media'))}</p>}
    {work?.desc && <p className="rg-desc">{work.desc}</p>}

    <dialog ref={dialog} aria-label={t('作品预览','Media preview')}
      onCancel={e => { e.preventDefault(); close() }}
      onKeyDown={e => {
        if (!work || !src || e.target instanceof HTMLVideoElement) return
        if (e.key === 'ArrowLeft' && i > 0) selectClip(i-1,true)
        if (e.key === 'ArrowRight' && i+1 < work.files.length) selectClip(i+1,true)
      }}>
      {src && work && <><header><span>{clipTitle} · {i+1}/{work.files.length}</span>
        <button className="rg-close" autoFocus onClick={close} aria-label={t('关闭','Close')}>×</button>
      </header>
      {work.images ? <img className="rg-film" src={siteAsset(src)} alt={work.title}/>
        : <div ref={dialogSlot}/>}
      {work.files.length>1&&<footer>{work.files.map((v,n) => <button key={v+n} aria-current={n===i}
        aria-label={work.clipNames?.[n] ?? t('查看素材','Open media')+' '+(n+1)} onClick={() => selectClip(n,true)}>
        <Cover setPreview={setPreview} title={String(n+1)} video={work.images ? undefined : v} image={work.images ? v : undefined}/>
        <b>{n+1}</b>
      </button>)}</footer>}</>}
    </dialog>
    {src && work && !work.images && <GalleryFilm key={src} src={src} title={clipTitle} dialogSlot={dialogSlot}/>}
    {hover && hover.src!==src && <GalleryFilm key={hover.src} src={hover.src} title={title} target={hover.box} dialogSlot={dialogSlot}/>}
  </main>
}
