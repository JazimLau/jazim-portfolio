import { lt } from './i18n'
import { getProjectBySlug } from './projects'
import type { CaseWork, ProjectCase } from './types'

export const leihuo = getProjectBySlug('leihuo-external-motion-system')!
const opera: CaseWork = {
  id: "sichuan-opera-event",
  date: lt("08.25—08.28", "Aug 25–28"),
  name: lt("川剧主题活动界面动效", "Sichuan Opera Event UI Motion"),
  videos: [
    "/assets/videos/game-ui/sichuan-opera-event.m3u8"
  ],
  description: lt("以春节戏台后台为氛围，通过镜面能量汇聚、角色显影和按钮提示建立清晰的观看与操作顺序。", "A festive backstage atmosphere guides attention through gathering mirror energy, character revelation and a confirmation cue."),
  meta: lt("After Effects", "After Effects"),
  role: lt("界面动效 / 镜面特效 / 合成", "UI animation / Mirror effects / Compositing"),
  tags: [
    "AE",
    "UI MOTION",
    "COMPOSITING"
  ],
  detail: {
    background: lt("围绕川剧主题活动界面中的脸谱、镜台、红布和金色纹样展开设计，以红、橙、暖金建立春节戏台后台的氛围。镜面承担主要叙事，角色和确认按钮依次承接视觉重点。", "The opera-themed screen combines masks, a dressing mirror, red fabric and gold ornament. Red, orange and warm gold establish a festive backstage scene, with the mirror leading attention to the character and confirmation button."),
    objectives: [
      lt("让镜面变化、角色内容和操作提示形成明确的先后关系。", "Establish a clear order between mirror effects, character content and the action cue."),
      lt("保留暗部和轮廓对比，控制辉光，避免角色与文字被光效覆盖。", "Preserve dark areas and silhouette contrast so glow does not obscure the character or text."),
      lt("脸谱流光和按钮呼吸保持克制，辅助状态识别。", "Keep mask reflections and button pulses restrained to support state recognition.")
    ],
    role: lt("整理并拆分 PSD 图层，在 AE 中完成场景入场、镜面能量、角色显影遮罩、脸谱流光、按钮反馈及整体合成。AI 用于前期预演、氛围素材和角色轻微动作，最终节奏、遮罩与合成由 AE 调整。", "Separated PSD layers and built the entrance, mirror energy, character-reveal matte, mask reflections, button cues and final composite in AE. AI assisted early previs, atmosphere assets and subtle character motion; timing, mattes and compositing were refined in AE."),
    process: [
      lt("拆分场景与角色图层，确定镜面、角色、按钮的视觉层级。", "Separate scene and character layers and define the mirror-character-button hierarchy."),
      lt("以轻微缩放、位置变化和模糊恢复配合顶部暖光，完成场景入场。", "Use subtle scale, position and blur transitions with overhead warm light for the entrance."),
      lt("结合分形杂色、湍流置换与 Element 3D 流线，先汇聚暗红能量，再以暖金能量斜向扫过。", "Combine fractal noise, turbulent displacement and Element 3D streams: gather dark-red energy before a diagonal gold sweep."),
      lt("用能量亮度遮罩带出角色，主体稳定后再出现名称与按钮提示。", "Reveal the character through an energy luminance matte, then introduce the name and button cue."),
      lt("调整脸谱局部反光、按钮呼吸和整体亮度，统一节奏。", "Refine local mask reflections, button pulses and overall brightness to unify pacing.")
    ],
    result: lt("完成以镜面为中心的界面动效预演，角色显影与能量运动形成因果关系。UE5 的材质、Niagara 与蓝图方案属于后续实现思路。", "Completed a mirror-centered UI previs with a causal relationship between energy motion and character revelation. The UE5 material, Niagara and Blueprint approach remains a proposed implementation."),
    tools: [
      "After Effects",
      "Photoshop",
      "Element 3D",
      "AI 辅助素材"
    ]
  }
}

function clip(id: string, cn: string, en: string, file: string): CaseWork {
  return { id, name: lt(cn, en), videos: ['/assets/videos/netease/' + file + '.m3u8'] }
}

const identityTitle = lt('网易第五人格项目动效', 'NetEase Identity V Motion')
const events: ProjectCase[] = [
  {
    id: 'coa10', name: lt('COA10 赛事', 'COA10 Tournament'),
    meta: identityTitle, tags: ['COA10'],
    description: lt('赛事入场、奖励展示与晋级反馈。', 'Tournament opening, rewards and advancement.'),
    works: [
      clip('coa10-entry', 'COA10 赛事入场界面动效', 'COA10 Tournament Opening', 'coa10-entry-fbbb3d48'),
      clip('coa10-rewards', '赛事奖励页', 'Tournament Rewards', 'coa10-rewards-adac51cb'),
      clip('coa10-advance', '晋级弹窗', 'Advancement Pop-up', 'coa10-advance-f20cb7e3'),
    ],
  },
  {
    id: 'nine-colored-deer', name: lt('九色鹿联动', 'A Deer of Nine Colors'),
    meta: identityTitle, tags: ['CROSSOVER'],
    description: lt('活动入口与签到流程。', 'Event entrance and check-in sequence.'),
    works: [
      clip('deer-intro', '九色鹿联动入场', 'Crossover Opening', 'deer-intro-9e2b38ae'),
      clip('deer-checkin', '九色鹿签到', 'A Deer of Nine Colors · Check-in', 'deer-checkin-50c8b9f7'),
    ],
  },
  {
    id: 'sichuan-opera', name: opera.name, meta: identityTitle, tags: ['EVENT'],
    description: opera.description!, works: [opera],
  },
]

export const identity = { slug: 'identity-v', titleZh: identityTitle, cases: events }
export const netease = {
  slug: 'netease', titleZh: lt('网易项目动效', 'NetEase Motion'),
  projects: [leihuo, identity],
}

const highlights = [
  [identity, 'coa10', 'coa10-entry'],
  [identity, 'nine-colored-deer', 'deer-checkin'],
  [leihuo, 'wow', 'wow-midsummer'],
  [leihuo, 'naraka', 'naraka-shangbo'],
  [leihuo, 'nsh', 'nsh-jiuzhou-mijing'],
  [leihuo, 'rd', 'rd-official-demo'],
] as const

// 作品库拼图和精选播放共用同一份顺序。多视频作品只取首条。
export const neteasePicks = highlights.map(([project, caseId, id]) => {
  const group = project.cases!.find(c => c.id === caseId)!
  const work = group.works!.find(w => w.id === id)!
  return { id, name: work.name, video: work.videos[0], to: '/projects/' + project.slug + '/case/' + caseId }
})
