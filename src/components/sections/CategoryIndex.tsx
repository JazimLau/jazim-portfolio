import { Link } from 'react-router-dom'
import { useUI } from '../../context/UIContext'
import { getProjectBySlug } from '../../data/projects'
import { siteAsset } from '../../lib/media'
import './category-index.css'

const cards = [
  ['leihuo-external-motion-system','网易雷火游戏动效','NetEase Leihuo'],
  ['game-ui-motion-studies','游戏 UI 动效练习','Game UI Motion Studies'],
  ['game-promotion-films','游戏宣发视频','Game Trailers'],
  ['game-ad-films','游戏广告视频','Game Ads'],
  ['game-social-videos','游戏社媒视频','Social Videos'],
] as const

export function CategoryIndex() {
  const { t, projectsState, setProjectsState } = useUI()
  return <section id="projects" className="shell category-index" aria-labelledby="category-title">
    <h2 id="category-title">{t('全部作品','All Works')}</h2>
    <div>{cards.map(([slug,cn,en]) => <Link key={slug} to={'/projects/'+slug}
      onClick={() => setProjectsState({...projectsState,scrollY:window.scrollY})}>
      <img src={siteAsset(getProjectBySlug(slug)?.cover)} loading="lazy" alt=""/>
      <strong>{t(cn,en)}</strong><span aria-hidden="true">↗</span>
    </Link>)}</div>
  </section>
}