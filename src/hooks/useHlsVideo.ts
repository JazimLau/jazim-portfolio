import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { mediaUrl } from '../lib/media'

/** 是否为 .m3u8（HLS）地址 */
export function isHlsSrc(src?: string): boolean {
  return !!src && /\.m3u8(\?.*)?$/i.test(src)
}

/** hls.js 动态导入：只在遇到 .m3u8 时加载，避免把 ~500KB 塞进主包 */
let hlsPromise: Promise<typeof import('hls.js')> | null = null
function loadHls(): Promise<typeof import('hls.js')> {
  if (!hlsPromise) {
    hlsPromise = import('hls.js').catch(error => {
      hlsPromise = null
      throw error
    })
  }
  return hlsPromise
}

/** 视频列表只预热连接及播放器，未选择的作品不请求清单或分片。 */
export function warmHls(src?: string): void {
  if (!src || !isHlsSrc(src) || document.hidden) return
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
  }).connection
  if (connection?.saveData || connection?.effectiveType?.endsWith('2g')) return
  const origin = new URL(mediaUrl(src) ?? src, document.baseURI).origin
  if (origin !== location.origin && !document.querySelector('link[data-hls-origin]')) {
    const hint = document.createElement('link')
    hint.rel = 'preconnect'
    hint.href = origin
    hint.crossOrigin = 'anonymous'
    hint.dataset.hlsOrigin = origin
    document.head.appendChild(hint)
  }
  if (!isRealSafari()) void loadHls().catch(() => {})
}

/**
 * 是否为真正的 Safari（原生支持 HLS）。
 * 注意：部分 Chromium（含某些桌面版 Chrome）的 canPlayType('application/vnd.apple.mpegurl')
 * 会返回 "maybe"，但其原生管线对 TS 内 AAC 等编码的支持并不可靠（实测会出现
 * DECODER_ERROR_NOT_SUPPORTED）。因此只对真正的 Safari 走原生 HLS，其余一律交给 hls.js
 * 统一解复用（TS → fMP4），保证各浏览器播放行为一致。
 */
function isRealSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return (
    /Safari/i.test(ua) &&
    !/Chrome|CriOS|Chromium|Edg\/|Edge|OPR|Opera|SamsungBrowser|Firefox|FxiOS/i.test(ua)
  )
}

/**
 * 把视频地址挂到 <video> 上：
 * - 非 .m3u8 → 原生 src；
 * - .m3u8 且为真正的 Safari → 原生 src（不加载 hls.js）；
 * - 其余 .m3u8 → 动态加载 hls.js 接管播放。
 *
 * src 变化 / 组件卸载时销毁旧 Hls 实例并清空，避免重复加载、解码器状态残留与泄漏。
 * 切换源时先释放旧 blob/MediaSource，再挂新源，保证每次 currentVideo 变化
 * duration/currentTime/loading 都重新开始。
 */
export function useHlsVideo(
  videoRef: RefObject<HTMLVideoElement | null>,
  src: string | undefined,
  onFatalError?: () => void,
  onBufferedPlay?: (video: HTMLVideoElement, hasAudio?: boolean) => void
): void {
  /* 用 ref 持有错误回调，effect 不依赖它，避免父组件内联箭头导致重复重建 Hls */
  const onErrorRef = useRef(onFatalError)
  onErrorRef.current = onFatalError
  // 切换静音或从悬停预览进入正片时保留已有缓冲。
  const onPlayRef = useRef(onBufferedPlay)
  onPlayRef.current = onBufferedPlay
  const bufferedAutoPlay = !!onBufferedPlay

  useEffect(() => {
    const v = videoRef.current
    if (!v || !src) return
    const autoPlay = bufferedAutoPlay || v.autoplay
    let hasAudio: boolean | undefined
    const play = () => {
      if (onPlayRef.current) onPlayRef.current(v, hasAudio)
      else void v.play().catch(() => {})
    }

    /* 统一媒体解析：生产环境（VITE_MEDIA_BASE_URL）下 .m3u8 指向 Tencent COS，
       本地开发保持 /assets/videos/... 相对路径。这是全站视频加载的唯一出口。 */
    const resolved = mediaUrl(src) ?? src

    // 非 HLS 或真正的 Safari：交给原生
    if (!isHlsSrc(resolved) || isRealSafari()) {
      // 切换源时先清空旧源（旧 MediaSource/blob 残留可能触发解码器异常）
      try {
        if (v.currentSrc && v.currentSrc !== resolved) {
          v.removeAttribute('src')
          v.load()
        }
      } catch {
        /* 清空失败不影响后续挂源 */
      }
      v.src = resolved
      /* 带 autoPlay 属性（自动播放模式）时，同元素换源后主动拉起播放 */
      if (autoPlay) play()
      return
    }

    let cancelled = false
    let hls: import('hls.js').default | undefined
    let cancelStart: (() => void) | undefined

    loadHls()
      .then(({ default: Hls }) => {
        if (cancelled) return
        if (!Hls.isSupported()) {
          v.src = resolved
          if (autoPlay) play()
          return
        }
        hls = new Hls({
          /* 起播优化：COS 默认域名限速下，缩短目标缓冲 + 预取首分片，
             让首个画面更快出现、切换视频等待更短 */
          maxBufferLength: 10,
          maxMaxBufferLength: 20,
          backBufferLength: 30,
          startFragPrefetch: true,
          // 旧片首段长达十几秒。收到部分 TS 就送入解码器，无需等完整分片。
          progressive: true,
          enableWorker: true,
          lowLatencyMode: false,
        })
        hls.on(Hls.Events.BUFFER_CODECS, (_, tracks) => {
          hasAudio = hasAudio || !!(tracks.audio || tracks.audiovideo)
        })
        // 第一块数据可能只有几帧。先显示首帧，略留余量再自动播放。
        const deferStart = bufferedAutoPlay && hls.config.progressive
        if (deferStart) {
          const cleanup = () => {
            hls?.off(Hls.Events.BUFFER_APPENDED, ready)
            hls?.off(Hls.Events.FRAG_BUFFERED, start)
            v.removeEventListener('play', cleanup)
            v.removeEventListener('pause', cleanup)
          }
          const start = () => {
            cleanup()
            if (cancelled || !v.paused) return
            play()
          }
          const ready = () => {
            if (v.buffered.length && v.buffered.end(0) >= 0.35) start()
          }
          // 用户先操作播放控件时，后续缓冲完成不能覆盖其暂停意图。
          cancelStart = cleanup
          v.addEventListener('play', cleanup)
          v.addEventListener('pause', cleanup)
          hls.on(Hls.Events.BUFFER_APPENDED, ready)
          hls.once(Hls.Events.FRAG_BUFFERED, start)
        }
        hls.loadSource(resolved)
        hls.attachMedia(v)
        if (onErrorRef.current) {
          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal) onErrorRef.current?.()
          })
        }
        /* 带 autoPlay 属性（自动播放模式）时，切源后主动拉起播放；
           否则换条视频时同元素换源不会再次触发浏览器自动播放 */
        if (autoPlay && !deferStart) play()
      })
      .catch(() => {
        /* hls.js 加载失败：回落到原生 src（若浏览器不支持则走 onError 回落） */
        if (!cancelled) {
          v.src = resolved
          if (autoPlay) play()
        }
      })

    return () => {
      cancelled = true
      cancelStart?.()
      /* 关键：src 变化 / 卸载时销毁旧 Hls 实例并清掉 blob src，
         避免「旧 hls 还在拉流 + 新 hls 又 attach」的双实例竞态 */
      try {
        hls?.destroy()
      } catch {
        /* 销毁失败不影响新源挂载 */
      }
      if (hls) {
        try {
          v.removeAttribute('src')
          v.load()
        } catch {
          /* 忽略 */
        }
      }
    }
  }, [src, videoRef, bufferedAutoPlay])
}
