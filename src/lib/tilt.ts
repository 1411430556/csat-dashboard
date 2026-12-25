// 3D 跟随倾斜（3D tilt）· 原生实现，不依赖任何库。
// 按鼠标在卡片上的位置算出绕横轴、绕竖轴各转多少度，鼠标靠哪边哪边往里压，离开时回正。
// 角度写在 CSS 变量里，由样式中的 .tilt 规则完成 transform 与过渡；只动 transform，不引起重新排版。
// 开启「减少动态」时不做任何事，卡片保持平的；脚本未执行时卡片照常显示，只是不倾斜。
// 手机上没有悬停：手指按住时朝按的地方倾斜，松开或拖动滚动（pointercancel）时回正。

export type TiltCard = HTMLElement

export interface Tilt3dOptions {
  /** 鼠标在卡片边上时的倾斜角度（度） */
  angle?: number
  /** 透视距离（px） */
  perspective?: number
  /** 跟随和回正的时长（ms） */
  duration?: number
  /** 跟随和回正的缓动函数 */
  easing?: string
}

export interface Tilt3dController {
  /** 手动把卡片倾斜到相对位置 x、y（-0.5 到 0.5，分别对应左/上到右/下） */
  tilt(card: TiltCard, x: number, y: number): void
  /** 手动让卡片回正 */
  reset(card: TiltCard): void
  /** 移除监听与样式变量 */
  destroy(): void
}

export function tilt3d(
  cards: TiltCard | Iterable<TiltCard>,
  options: Tilt3dOptions = {},
): Tilt3dController {
  const {
    angle = 8,
    perspective = 1000,
    duration = 300,
    easing = 'cubic-bezier(0.16, 1, 0.3, 1)',
  } = options

  // 减少动态时什么都不做：卡片保持原样
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return { tilt() {}, reset() {}, destroy() {} }
  }

  const list = cards instanceof HTMLElement ? [cards] : Array.from(cards)
  const clamp = (value: number) => Math.max(-0.5, Math.min(0.5, value))

  // 鼠标靠哪边哪边往里压：在上边时绕横轴正转（上边往里），在右边时绕竖轴正转（右边往里）
  const tilt = (card: TiltCard, x: number, y: number) => {
    card.style.setProperty('--tilt-x', (-2 * clamp(y) * angle).toFixed(2) + 'deg')
    card.style.setProperty('--tilt-y', (2 * clamp(x) * angle).toFixed(2) + 'deg')
  }

  const reset = (card: TiltCard) => {
    card.style.setProperty('--tilt-x', '0deg')
    card.style.setProperty('--tilt-y', '0deg')
  }

  // 鼠标在卡片上的相对位置：-0.5（左 / 上）到 0.5（右 / 下）
  const local = (card: TiltCard, event: PointerEvent): [number, number] => {
    const rect = card.getBoundingClientRect()
    return [
      (event.clientX - rect.left) / rect.width - 0.5,
      (event.clientY - rect.top) / rect.height - 0.5,
    ]
  }

  const cleanups = new Map<TiltCard, Array<() => void>>()
  const styleProps = [
    '--tilt-x',
    '--tilt-y',
    '--tilt-perspective',
    '--tilt-duration',
    '--tilt-easing',
  ]

  list.forEach(card => {
    card.classList.add('tilt')
    card.style.setProperty('--tilt-perspective', perspective + 'px')
    card.style.setProperty('--tilt-duration', duration + 'ms')
    card.style.setProperty('--tilt-easing', easing)
    reset(card)

    let touching = false
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || touching) tilt(card, ...local(card, event))
    }
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') reset(card)
    }
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        touching = true
        tilt(card, ...local(card, event))
      }
    }
    const onUp = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        touching = false
        reset(card)
      }
    }
    const onCancel = () => {
      touching = false
      reset(card)
    }

    card.addEventListener('pointermove', onMove)
    card.addEventListener('pointerleave', onLeave)
    card.addEventListener('pointerdown', onDown)
    card.addEventListener('pointerup', onUp)
    card.addEventListener('pointercancel', onCancel)

    cleanups.set(card, [
      () => card.removeEventListener('pointermove', onMove),
      () => card.removeEventListener('pointerleave', onLeave),
      () => card.removeEventListener('pointerdown', onDown),
      () => card.removeEventListener('pointerup', onUp),
      () => card.removeEventListener('pointercancel', onCancel),
    ])
  })

  return {
    tilt,
    reset,
    destroy() {
      cleanups.forEach((events, card) => {
        events.forEach(cleanup => cleanup())
        card.classList.remove('tilt')
        styleProps.forEach(name => card.style.removeProperty(name))
      })
      cleanups.clear()
    },
  }
}
