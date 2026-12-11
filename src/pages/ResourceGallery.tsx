import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { caseCoverPath, getProjectBySlug, orderCasesBySubFilter } from '../data/projects'
import { siteAsset } from '../lib/media'
import { useHlsVideo } from '../hooks/useHlsVideo'
import { useUI } from '../context/UIContext'
import './resource-gallery.css'

const stillFiles = import.meta.glob('/public/assets/stills/*.jpg')
function still(src?: string) {
  const name = src?.split('/').pop()?.replace(/\.m3u8$/i, '.jpg')
  return name && ('/public/assets/stills/' + name in stillFiles)
    ? import.meta.env.BASE_URL + 'assets/stills/' + name : undefined
}

function Cover({ video, image, title }: { video?: string; image?: string; title: string }) {
  const box = useRef<HTMLSpanElement>(null)
  const ref = useRef<HTMLVideoElement>(null)
  const [visible, setVisible] = useState(false)
  const [badImage, setBadImage] = useState(false)
  const poster = image ? siteAsset(image) : still(video)
  useEffect(() => {
    if (!box.current) return
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    io.observe(box.current)
    return () => io.disconnect()
  }, [])
  const [hover,setHover]=useState(false)
  useEffect(()=>{
    const card=box.current?.closest('a,button')
    if(!card||!matchMedia('(hover:hover)').matches)return
    const enter=()=>setHover(true)
    const leave=()=>{ref.current?.pause();setHover(false)}
    card.addEventListener('mouseenter',enter)
    card.addEventListener('mouseleave',leave)
    return ()=>{
      card.removeEventListener('mouseenter',enter)
      card.removeEventListener('mouseleave',leave)
    }
  },[])
  const useFrame = visible && !!video && (hover || !poster || badImage)
  useHlsVideo(ref, useFrame ? video : undefined)
  return <span ref={box} className="rg-cover"><span>{title}</span>
    {!useFrame && poster && !badImage
      ? <img loading="lazy" src={poster} alt="" onError={() => setBadImage(true)} />
      : useFrame && <video ref={ref} autoPlay={hover} loop muted playsInline onCanPlay={e=>{if(hover)e.currentTarget.play().catch(()=>{})}} preload="metadata" aria-hidden="true"
          onLoadedMetadata={e => {
            const v = e.currentTarget
            if (!hover && Number.isFinite(v.duration) && v.duration > 0) v.currentTime = Math.min(1.5, v.duration / 3)
          }} />}
  </span>
}

function Film({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  useHlsVideo(ref, src)
  return <video ref={ref} className="rg-film" controls loop autoPlay muted playsInline
    poster={still(src)} aria-label={title} />
}

export function ResourceGallery() {
  const { slug, caseId } = useParams()
  const [q, setQ] = useSearchParams()
  const nav = useNavigate(), loc = useLocation(), { tx, t } = useUI()
  const dialog = useRef<HTMLDialogElement>(null)
  const project = getProjectBySlug(slug)
  const cases = orderCasesBySubFilter(project)
  const group = cases.find(c => c.id === caseId)
  const requested = q.get('work')
  const parent = group ?? (requested ? cases.find(c =>
    c.id === requested || c.works?.some(w => w.id === requested || c.id + ':' + w.id === requested)
  ) : undefined)

  const works = parent?.confidential ? [] : parent?.works?.length
    ? parent.works.map(w => ({
        id: w.id, title: tx(w.name), desc: tx(w.description ?? parent.description),
        files: w.videos, images: false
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
  function flip(n:number){
    const next=new URLSearchParams(q)
    next.set('page',String(n))
    setQ(next)
    window.scrollTo(0,0)
  }
  const title = work?.title ?? (parent ? tx(parent.name) : project ? tx(project.titleZh) : t('未找到项目','Project not found'))

  function selectClip(n: number, replace = false) {
    const next = new URLSearchParams(q)
    next.set('clip', String(n))
    setQ(next, { replace, state: { openedClip: true } })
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
        <Cover title={tx(c.name)} image={project ? caseCoverPath(project,c) : undefined}
          video={c.confidential ? undefined : c.works?.[0]?.videos[0] ?? c.videos?.[0] ?? c.video}/>
        <small>PROJECT / {String(offset+n+1).padStart(2,'0')}</small><strong>{tx(c.name)} ↗</strong>
      </Link>) : work ? work.files.slice(offset,offset+12).map((v,n) => <button key={v+n} onClick={() => selectClip(offset+n)}>
        <Cover title={work.title} video={work.images ? undefined : v} image={work.images ? v : undefined}/>
        <small>{work.images ? 'IMAGE' : 'VIDEO'} / {String(offset+n+1).padStart(2,'0')}</small>
        <strong>{t('查看','Open')} ↗</strong>
      </button>) : works.slice(offset,offset+12).map((w,n) => <Link key={w.id} state={{openedClip:w.files.length===1}} to={groupPath+'?work='+encodeURIComponent(w.id)+(w.files.length===1?'&clip=0':'')}>
        <Cover title={w.title} video={w.images ? undefined : w.files[0]} image={w.images ? w.files[0] : undefined}/>
        <small>WORK / {String(offset+n+1).padStart(2,'0')} · {w.files.length} {t('份素材','files')}</small>
        <strong>{w.title} ↗</strong>
      </Link>)}
    </section>
    {pages>1&&<nav className="rg-pages" aria-label={t('分页','Pagination')}>
      <button disabled={page===1} onClick={()=>flip(page-1)} aria-label={t('上一页','Previous page')}>←</button>
      {page} / {pages}
      <button disabled={page===pages} onClick={()=>flip(page+1)} aria-label={t('下一页','Next page')}>→</button>
    </nav>}
    {!top && (work ? !work.files.length : !works.length) && <p>{t('暂无公开素材','No public media')}</p>}
    {work?.desc && <p className="rg-desc">{work.desc}</p>}

    <dialog ref={dialog} aria-label={t('作品预览','Media preview')}
      onCancel={e => { e.preventDefault(); close() }}
      onKeyDown={e => {
        if (!work || !src || e.target instanceof HTMLVideoElement) return
        if (e.key === 'ArrowLeft' && i > 0) selectClip(i-1,true)
        if (e.key === 'ArrowRight' && i+1 < work.files.length) selectClip(i+1,true)
      }}>
      {src && work && <><header><span>{work.title} · {i+1}/{work.files.length}</span>
        <button className="rg-close" autoFocus onClick={close} aria-label={t('关闭','Close')}>×</button>
      </header>
      {work.images ? <img className="rg-film" src={siteAsset(src)} alt={work.title}/>
        : <Film key={src} src={src} title={work.title}/>}
      {work.files.length>1&&<footer>{work.files.map((v,n) => <button key={v+n} aria-current={n===i}
        aria-label={t('查看素材','Open media')+' '+(n+1)} onClick={() => selectClip(n,true)}>
        <Cover title={String(n+1)} video={work.images ? undefined : v} image={work.images ? v : undefined}/>
        <b>{n+1}</b>
      </button>)}</footer>}</>}
    </dialog>
  </main>
}