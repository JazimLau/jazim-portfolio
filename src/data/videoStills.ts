const names = ['unity-signin-0a8b5d54', 'unity-transition-628922ae', 'anime-wish-f7a53acd', 'coa10-entry-fbbb3d48', 'coa10-rewards-adac51cb', 'coa10-advance-f20cb7e3', 'deer-intro-9e2b38ae', 'deer-checkin-50c8b9f7', 'anime-battle-entry-b3ae452a', 'medieval-magic-character', 'sichuan-opera-event', 'unity-chest-open', 'unity-mini-draw-5b9b45f6', 'wow-midsummer-slogan', 'wow-midsummer-product', 'naraka-shangbo-demo', 'nsh-jiuzhou-mijing', 'rd-official-demo', 'ae-sci-fi-win', 'gongxi-gacha', 'dialogue-wheel-previs', 'dialogue-wheel-whitebox']

/** Actual frames from the corresponding video; unknown videos have no borrowed cover. */
export function videoStill(src?: string): string | undefined {
  const name = src?.split('/').pop()?.replace(/\.m3u8$/, '')
  return name && names.includes(name) ? `/assets/stills/${name}.jpg` : undefined
}
