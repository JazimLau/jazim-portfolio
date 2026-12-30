import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { useUI } from '../../context/UIContext'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { Film } from '../../pages/ResourceGallery'
import { getProjectBySlug } from '../../data/projects'
import { netease, neteasePicks } from '../../data/netease'

import { siteAsset } from '../../lib/media'
import styles from './WorkFirst.module.css'

const ui = getProjectBySlug('game-ui-motion-studies')!
function modulePick(caseId: string, code: string, ids: string[]) {
  const group = ui.cases!.find(c => c.id === caseId)!
  const clips = group.works!.flatMap(work => work.videos.map((video, i) => ({
    id: work.clips?.[i]?.id ?? work.id, name: work.clips?.[i]?.name ?? work.name, video,
    to: '/projects/' + ui.slug + '/case/' + caseId,
  })))
  return { name: group.name, code, clips: ids.map(id => clips.find(clip => clip.id === id)!) }
}

const picks = [
  {
    name: netease.titleZh,
    code: 'NETEASE GAME MOTION',
    clips: neteasePicks,
  },
  modulePick('ae-previs', 'GAME UI MOTION', ['ae-sci-fi-win', 'gongxi-gacha', 'medieval-magic-character']),
  modulePick('ue5', 'REAL-TIME UE5', ['anime-battle-entry']),
  modulePick('unity', 'REAL-TIME UNITY', ['unity-transition', 'anime-wish']),
]

export function WorkFirst() {
  const { t, tx, projectsState, setProjectsState } = useUI()
  const reduced = useReducedMotion()
  const [active, setActive] = useState(0)
  const [clipIndex, setClipIndex] = useState(0)
  const playlist = picks[active].clips
  const clip = playlist[Math.min(clipIndex, playlist.length - 1)]
  const remember = () => setProjectsState({ ...projectsState, scrollY: window.scrollY })
  return <>
    <section id="home" className={`${styles.hero} shell`}>
      <div className={styles.intro}>
        <div><p className={styles.eyebrow}>JAZIM LAU / 刘俊熙</p><h1>GAME UI<br /><span>MOTION DESIGNER.</span></h1></div>
        <p className={styles.statement}>{t('用动效建立视觉层级，\n让每一次交互都有清晰反馈。', 'Motion that guides attention.\nFeedback that makes interaction clear.')}</p>
      </div>
      <div className={styles.stage}>
        <div className={styles.screen}>
          <Film key={clip.video} src={clip.video} title={tx(clip.name)} auto={!reduced}/>
          <div className="featured-clips">{playlist.map((v,i)=>
            <button type="button" key={v.id} aria-pressed={clipIndex===i}
              onClick={()=>setClipIndex(i)}>{tx(v.name)}</button>)}</div>
        </div>
        <aside className={styles.rail}>
          <p className={styles.eyebrow}>{t('精选动效 / SELECTED MOTION', 'SELECTED MOTION')}</p>
          <h2>{t('先看作品。', 'See the work.')}</h2>
          <p className={styles.note}>{t('从视觉预演到实时交互', 'From motion studies to real-time UI')}</p>
          <div className={styles.choices}>{picks.map((p, i) => <button key={p.code} type="button" className={`${styles.choice} ${i === active ? styles.active : ''}`} aria-pressed={i === active} onClick={() => { setActive(i); setClipIndex(0) }}><span className={styles.number}>0{i+1}</span><span><strong>{tx(p.name)}</strong><small>{p.code}</small></span><ArrowUpRight size={20}/></button>)}</div>
          <Link className={styles.primary} to={clip.to} onClick={remember}>{t('浏览本组作品', 'Explore this collection')}<ArrowRight size={18}/></Link>
          <p className={styles.note}>{t('有原声的作品支持有声播放 · 可全屏', 'Original sound where available · Fullscreen')}</p>
        </aside>
      </div>
    </section>
    <section className="shell">
      <div className="portfolio-pdf"><a href={siteAsset('/assets/files/Jazim-Lau-Portfolio.pdf')} download>{t('下载作品集 PDF ↓', 'PORTFOLIO PDF ↓')}</a></div>
    </section>
  </>
}
