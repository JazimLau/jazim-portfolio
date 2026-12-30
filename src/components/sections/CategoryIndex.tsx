import { Link } from 'react-router-dom'
import { useUI } from '../../context/UIContext'
import { netease, neteasePicks } from '../../data/netease'
import { caseCoverPath,getProjectBySlug } from '../../data/projects'
import { siteAsset } from '../../lib/media'
import './category-index.css'

const cards = [
  [netease.slug,netease.titleZh.cn,netease.titleZh.en],
  ['game-ui-motion-studies','游戏 UI 动效练习','Game UI Motion Studies'],
  ['game-promotion-films','游戏宣发视频','Game Promotional Videos'],
  ['game-ad-films','游戏广告视频','Game Ads'],
  ['game-social-videos','游戏社媒视频','Gaming Social Media Videos'],
] as const

const posterFiles=import.meta.glob('/public/assets/stills/*.jpg')
function mosaic(slug:string){
  if (slug === netease.slug) return neteasePicks.map(({ video }) =>
    '/assets/stills/' + video.split('/').pop()!.replace(/\.m3u8$/, '.jpg')
  )
  const p=getProjectBySlug(slug)
  if(!p)return []
  return (p.cases??[]).filter(c=>!c.confidential).slice(0,6).map(c=>{
    const w=c.id==='overwatch'?c.works?.find(x=>x.id==='overwatch-ranked-s2'):c.works?.[0]
    const v=w?.videos[0]??c.videos?.[0]??c.video
    const file=v?.split('/').pop()?.replace(/\.m3u8$/,'.jpg')
    return file && ('/public/assets/stills/'+file in posterFiles)
      ? '/assets/stills/'+file : caseCoverPath(p,c)
  })
}
export function CategoryIndex() {
  const { t, projectsState, setProjectsState } = useUI()
  return <section id="projects" className="shell category-index" aria-labelledby="category-title">
    <h2 id="category-title">{t('全部作品','All Works')}</h2>
    <div>{cards.map(([slug,cn,en]) => <Link key={slug} to={'/projects/'+slug}
      onClick={() => setProjectsState({...projectsState,scrollY:window.scrollY})}>
      <div className="ci-mosaic">{mosaic(slug).map(url=><img key={url} src={siteAsset(url)} loading="lazy" alt=""/>)}</div>
      <strong>{t(cn,en)}</strong><span aria-hidden="true">↗</span>
    </Link>)}</div>
  </section>
}