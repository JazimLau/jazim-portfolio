const names = ['ae-7day-signin', 'unity-signin-0a8b5d54', 'unity-transition-628922ae', 'anime-wish', 'anime-battle-entry-b3ae452a', 'medieval-magic-character', 'sichuan-opera-event', 'unity-chest-open', 'wow-midsummer-slogan', 'wow-midsummer-product', 'naraka-shangbo-demo', 'nsh-jiuzhou-mijing', 'rd-official-demo', 'ae-sci-fi-win', 'gongxi-gacha', 'dialogue-wheel-previs', 'dialogue-wheel-whitebox']

/** Actual frames from the corresponding video; unknown videos have no borrowed cover. */
export function videoStill(src?: string): string | undefined {
  const name = src?.split('/').pop()?.replace(/\.m3u8$/, '')
  return name && names.includes(name) ? `/assets/stills/${name}.jpg` : undefined
}
