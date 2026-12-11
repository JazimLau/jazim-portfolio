import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { caseCoverPath, getProjectBySlug, orderCasesBySubFilter } from '../data/projects'
import { siteAsset } from '../lib/media'
import { VideoPreview } from '../components/ui/VideoPreview'
import { useUI } from '../context/UIContext'
import './resource-gallery.css'

const posters = import.meta.glob('/public/assets/stills/*.jpg')
function still(src?: string) {
  const name = src?.split('/').pop()?.replace(/\.m3u8$/, '.jpg')
  return name && ('/public/assets/stills/' + name in posters)
    ? import.meta.env.BASE_URL + 'assets/stills/' + name : undefined
}

export function ResourceGallery() {
  const { slug, caseId } = useParams()
  const [q, setQ] = useSearchParams()
  const nav = useNavigate(), loc = useLocation(), { tx, t } = useUI()
  const p = getProjectBySlug(slug)
  const dialog = useRef<HTMLDialogElement>(null)
  const groups = orderCasesBySubFilter(p).filter(c => !caseId || c.id === caseId)
  const entries = groups.flatMap(c => {
    const base = { group: tx(c.name), desc: tx(c.description), cover: p ? caseCoverPath(p,c) : undefined }
    if (!c.confidential && c.works?.length) return c.works.map(w => ({
      ...base, id: c.id + ':' + w.id, legacy: w.id, name: tx(w.name),
      desc: tx(w.description ?? c.description), files: w.videos, images: false
    }))
    const videos = c.videos?.length ? c.videos : c.video ? [c.video] : []
    return [{ ...base, id:c.id, legacy:c.id, name:tx(c.name),
      files:c.confidential ? [] : videos.length ? videos : c.gallery ?? [], images:!videos.length }]
  })
  if (p && !p.cases?.length && !caseId) entries.push({
    group:tx(p.category), desc:tx(p.description), cover:p.cover, id:p.slug,
    legacy:p.slug, name:tx(p.titleZh), files:p.videos?.length ? p.videos : p.video ? [p.video] : [], images:false
  })
  const work = entries.find(e => e.id === q.get('work') || e.legacy === q.get('work'))
  const i = q.has('clip') ? Number(q.get('clip')) : -1
  const src = work?.files[i]
  const clip = (n:number, replace=false) => {
    const next = new URLSearchParams(q); next.set('clip', String(n))
    setQ(next, { replace, state:{ gallery:true } })
  }
  const back = () => {
    if (loc.state?.gallery) { nav(-1); return }
    const next = new URLSearchParams(q); next.delete(src ? 'clip' : 'work')
    setQ(next,{ replace:true })
  }
  useEffect(() => {
    if (src && !dialog.current?.open) dialog.current?.showModal()
    if (!src) dialog.current?.close()
  }, [src])
  const thumb = (e:typeof entries[number], n:number) => {
    const file = e.files[n]
    const url = (e.images ? siteAsset(file) : still(file)) || siteAsset(e.cover)
    return url ? <img loading="lazy" src={url} alt=""/> : <span className="rg-empty">{e.name}</span>
  }
  return <main id="main-content" className="rg">
    <nav>{work ? <button onClick={back}>← {t('返回项目列表','Back to projects')}</button>
      : <Link to="/" state={{scrollTo:'projects'}}>← {t('全部作品','All works')}</Link>}</nav>
    <p>{work?.group ?? 'PROJECT LIBRARY'}</p>
    <h1>{work?.name ?? (caseId && groups[0] ? tx(groups[0].name) : p ? tx(p.titleZh) : t('未找到项目','Project not found'))}</h1>
    {work ? <><section className="rg-grid">{work.files.map((_,n) =>
      <button key={n} onClick={() => clip(n)}>{thumb(work,n)}<strong>{work.images ? t('画面','Image') : t('视频','Video')} {n+1} ↗</strong></button>
    )}</section>{!work.files.length && <p>{t('暂无公开素材','No public media')}</p>}<p>{work.desc}</p></>
    : <section className="rg-grid">{entries.map(e =>
      <button key={e.id} onClick={() => setQ({work:e.id},{state:{gallery:true}})}>
        {thumb(e,0)}<strong>{e.name}</strong><small>{e.group !== e.name && e.group + ' · '}{e.files.length} {t('份素材','files')}</small>
      </button>)}</section>}
    <dialog ref={dialog} aria-label={t('作品预览','Media preview')} onCancel={e => { e.preventDefault(); back() }}
      onKeyDown={e => { if (!work || e.target instanceof HTMLInputElement) return
        if(e.key==='ArrowLeft' && i>0) clip(i-1,true)
        if(e.key==='ArrowRight' && i+1<work.files.length) clip(i+1,true)
      }}>
      {src && work && <><header><strong>{work.name} · {i+1}/{work.files.length}</strong>
        <button autoFocus onClick={back}>{t('关闭','Close')} ×</button></header>
        {work.images ? <img className="rg-large" src={siteAsset(src)} alt={work.name}/>
          : <VideoPreview key={src} video={src} mode="auto" alt={work.name} showMeta/>}
        <footer><button disabled={i===0} onClick={() => clip(i-1,true)}>‹</button>
          <div>{work.files.map((_,n) => <button key={n} aria-label={String(n+1)} aria-current={n===i}
            onClick={() => clip(n,true)}>{thumb(work,n)}<b>{n+1}</b></button>)}</div>
          <button disabled={i===work.files.length-1} onClick={() => clip(i+1,true)}>›</button></footer>
      </>}
    </dialog>
  </main>
}