import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Dispatch, MouseEvent, RefObject, SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { caseCoverPath, getProjectBySlug, orderCasesBySubFilter } from '../data/projects'
import { identity, leihuo, netease } from '../data/netease'
import type { ProjectCase } from '../data/types'
import { siteAsset } from '../lib/media'
import { useHlsVideo, warmHls } from '../hooks/useHlsVideo'
import { usePlayback } from '../context/PlaybackContext'
import { claimPlayback, releasePlayback } from '../lib/videoMutex'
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
  const { t } = useUI()
  const { soundOn, setSoundOn, volume, setVolume } = usePlayback()
  const [playing,setPlaying]=useState(false)
  const [fallback, setFallback] = useState<'silent' | 'prompt' | null>(null)
  const muted = preview || !soundOn || !!fallback
  const wasPreview = useRef(preview)

  function start(video: HTMLVideoElement, hasAudio?: boolean) {
    void video.play().catch(error => {
      if (error?.name !== 'NotAllowedError' || ref.current !== video || video.muted) return
      // 直达链接可能没有用户手势。仅对本条静音重试，保留下一次点击的有声意图。
      setFallback(hasAudio === false ? 'silent' : 'prompt')
    })
  }
  useHlsVideo(ref, src, undefined, auto ? start : undefined)

  useLayoutEffect(() => {
    const video = ref.current!
    if (video.volume !== volume) video.volume = volume
    if (!soundOn || preview) setFallback(null)
  }, [volume, soundOn, preview])
  useEffect(() => {
    if (fallback && soundOn && !preview) void ref.current?.play().catch(() => {})
  }, [fallback, soundOn, preview])
  useEffect(() => {
    const video = ref.current!
    // 同一播放器从卡片转入弹窗，复用已缓存的视频并从片头开始。
    if (wasPreview.current && !preview && video.readyState >= 2) {
      video.currentTime = 0
      start(video)
    }
    wasPreview.current = preview
  }, [preview])
  useLayoutEffect(() => {
    const video = ref.current!
    return () => {
      video.pause()
      releasePlayback(video)
    }
  }, [])

  return <>
    <video ref={ref} className={preview ? undefined : "rg-film"} controls={!preview} loop preload="auto" muted={muted} playsInline
      style={preview ? {opacity:playing?1:0, pointerEvents:'none'} : undefined}
      onPlay={e => { if (!preview) claimPlayback(e.currentTarget) }}
      onPause={e => releasePlayback(e.currentTarget)}
      onVolumeChange={({ currentTarget: video }) => {
        if (preview) return
        if (video.volume !== volume) setVolume(video.volume)
        if (video.muted !== muted) {
          setFallback(null)
          setSoundOn(!video.muted)
        }
      }}
      onPlaying={()=>setPlaying(true)} aria-hidden={preview || undefined}
      poster={still(src)} aria-label={title} />
    {!preview && soundOn && fallback === 'prompt' && <button className="rg-sound" type="button"
      onClick={() => {
        const video = ref.current!
        video.muted = false
        setFallback(null)
        if (video.paused) start(video)
      }}>{t('开启声音', 'Enable sound')}</button>}
  </>
}

/** 从悬停转到弹窗时，只移动挂载容器，保留同一视频的下载、解码器与缓冲。 */
function GalleryFilm({src, title, target, dialogSlot}: {
  src:string; title:string; target?:HTMLSpanElement; dialogSlot:RefObject<HTMLDivElement>
}) {
  const [host] = useState(() => document.createElement('span'))
  useLayoutEffect(() => {
    host.style.display = 'contents'
    const destination = target ?? dialogSlot.current
    destination?.appendChild(host)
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
  const featuredClip = loc.state?.featuredClip
  const dialog = useRef<HTMLDialogElement>(null)
  const dialogSlot = useRef<HTMLDivElement>(null)
  const [hover, setPreview] = useState<Preview | null>(null)
  const project = getProjectBySlug(slug)
  const hub = slug === netease.slug
  const isIdentity = slug === identity.slug
  const inNetease = isIdentity || slug === leihuo.slug
  const cases = isIdentity ? identity.cases : orderCasesBySubFilter(project)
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
  const top = !caseId && !requested && (hub || cases.length > 0)
  const i = q.has('clip') ? Number(q.get('clip')) : -1
  const src = work?.files[i]
  const base = '/projects/' + slug
  const groupPath = parent ? base + '/case/' + parent.id : base
  const total=hub?netease.projects.length:top?cases.length:work?work.files.length:works.length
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
    setQ(next, { state: loc.state, replace: !!featuredClip })
    window.scrollTo(0,0)
  }
  // 精选路径每层保留一条历史记录，站内返回与浏览器后退一致。
  function backFromFeatured(e: MouseEvent<HTMLAnchorElement>) {
    if (!featuredClip || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    nav(-1)
  }
  const level = (inNetease ? 1 : 0) + (work ? 3 : top ? 1 : 2)
  const section = work ? 'MEDIA' : !top ? 'WORK SELECT' : inNetease ? 'COLLECTIONS' : 'PROJECT SELECT'
  const currentProject = hub ? netease : isIdentity ? identity : project
  const title = work?.title ?? (parent ? tx(parent.name) : currentProject ? tx(currentProject.titleZh) : t('未找到项目','Project not found'))
  const clipTitle = work?.clipNames?.[i] ?? title

  function selectClip(n: number, replace = false) {
    const next = new URLSearchParams(q)
    next.set('clip', String(n))
    setQ(next, { replace, state: replace ? loc.state : { featuredClip, openedClip: true } })
  }
  function close() {
    if (loc.state?.openedClip) nav(-1)
    else {
      const next = new URLSearchParams(q)
      next.delete('clip')
      setQ(next, { replace: true, state: { featuredClip } })
    }
  }
  useEffect(() => {
    if (src && !dialog.current?.open) dialog.current?.showModal()
    if (!src) dialog.current?.close()
  }, [src])

  if (slug === 'game-ui-motion-studies' && (!caseId || caseId === 'ae-previs')) {
    const priorId = requested?.replace(/^ae-previs:/, '')
    if (priorId === 'sichuan-opera-event')
      return <Navigate replace to={'/projects/' + identity.slug + '/case/sichuan-opera?work=sichuan-opera-event&clip=0'}/>
    if (priorId === 'ae-7day-signin')
      return <Navigate replace to={base + '/case/ae-previs'}/>
  }
  return <main id="main-content" className="rg">
    <nav>{featuredClip && !work
      ? <Link to="/" onClick={backFromFeatured}>← {t('返回精选动效','Back to selected motion')}</Link>
      : isIdentity && parent?.works?.length === 1
      ? <Link to={base}>← {tx(identity.titleZh)}</Link>
      : work
      ? <Link to={groupPath} onClick={backFromFeatured}>← {t('返回作品列表','Back to works')}</Link>
      : caseId ? <Link to={base}>← {t('返回项目列表','Back to projects')}</Link>
      : inNetease ? <Link to={'/projects/' + netease.slug}>← {tx(netease.titleZh)}</Link>
      : <Link to="/" state={{ scrollTo: 'projects' }}>← {t('全部作品','All works')}</Link>}
    </nav>
    <p className="rg-kicker">0{level} / {section}</p>
    <h1>{title}</h1>

    <section className={'rg-grid' + (hub ? ' rg-hub' : '')}>
      {hub ? netease.projects.map((entry, n) => (
        <Link key={entry.slug} to={'/projects/' + entry.slug}>
          <Cover setPreview={setPreview} title={tx(entry.titleZh)}
            video={entry.slug === identity.slug ? identity.cases[0].works![0].videos[0] : leihuo.video}/>
          <small>PROJECT / 0{n+1}</small>
          <strong>{tx(entry.titleZh)} ↗</strong>
        </Link>
      )) : top ? cases.slice(offset,offset+12).map((c,n) => <Link key={c.id}
        state={{ openedClip: isIdentity && c.works?.length === 1 && c.works[0].videos.length === 1 }}
        to={base + '/case/' + c.id + (isIdentity && c.works?.length === 1 && c.works[0].videos.length === 1 ? '?work=' + c.works[0].id + '&clip=0' : '')}>
        <Cover setPreview={setPreview} title={c.confidential?t("保密，暂不公开","Confidential"):tx(c.name)} image={project && !c.confidential ? caseCoverPath(project,c) : undefined}
          video={c.confidential ? undefined : (c.id==='overwatch'?c.works?.find(w=>w.id==='overwatch-ranked-s2'):c.works?.[0])?.videos[0] ?? c.videos?.[0] ?? c.video}/>
        <small>PROJECT / {String(offset+n+1).padStart(2,'0')}</small><strong>{tx(c.name)} ↗</strong>
      </Link>) : work ? work.files.slice(offset,offset+12).map((v,n) => <button key={v+n} onClick={() => selectClip(offset+n)}>
        <Cover setPreview={setPreview} title={work.clipNames?.[offset+n] ?? work.title} video={work.images ? undefined : v} image={work.images ? v : undefined}/>
        <small>{work.images ? 'IMAGE' : 'VIDEO'} / {String(offset+n+1).padStart(2,'0')}</small>
        <strong>{work.clipNames?.[offset+n] ?? t('查看','Open')} ↗</strong>
      </button>) : works.slice(offset,offset+12).map((w,n) => <Link key={w.id} state={{featuredClip,openedClip:w.files.length===1}} to={groupPath+'?work='+encodeURIComponent(w.id)+(w.files.length===1?'&clip=0':'')}>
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
        : <div className="rg-screen" ref={dialogSlot}/>}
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
