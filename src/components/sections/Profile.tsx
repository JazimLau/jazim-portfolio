import { useUI } from '../../context/UIContext'
import styles from './Profile.module.css'

export function Profile() {
  const { t } = useUI()

  return (
    <section id="profile" className={'section ' + styles.root} aria-labelledby="profile-name">
      <div className="shell">
        <p className={styles.index}>
          {t('03 / 关于我', '03 / ABOUT')}
        </p>

        <h2 id="profile-name" className={styles.title}>
          {t('刘俊熙', 'Junxi Liu')}
          <span className={styles.role}>{t('游戏 UI 动效设计', 'Game UI Motion Designer')}</span>
        </h2>

        <p className={styles.meta}>
          {t(
            '澳门城市大学设计学硕士在读 · 网易互娱《第五人格》GUI 动效实习生',
            'Master’s student in Design at City University of Macau · GUI Motion Design Intern on Identity V at NetEase Games'
          )}
        </p>

        <p className={styles.bio}>
          {t(
            '擅长游戏界面动效设计，包括活动入场、界面转场、按钮反馈与场景氛围动效。熟悉 After Effects 动效预演与资源交付，具有游戏官网、H5 活动页的项目经验。',
            'I specialise in game UI motion design, including event intros, interface transitions, button feedback and ambient animation. My experience covers After Effects motion previews and asset delivery for official game websites and H5 event pages.'
          )}
        </p>
      </div>
    </section>
  )
}