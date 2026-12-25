// 圆形扩散换肤：点击按钮时用原生 View Transitions 从按钮中心画圆换肤
// 只修改传入区域（root）的 data-theme；不支持 API、开启「减少动态」时直接换主题
// 裁剪动画由 styles.css 的 tcr-reveal-in / tcr-reveal-out 关键帧驱动，这里只设置方向与圆心、半径等自定义属性

export interface ThemeRevealOptions {
  duration?: number
  easing?: string
}

export interface ThemeRevealController {
  toggle: () => Promise<boolean>
  destroy: () => void
}

interface ViewTransitionLike {
  ready: Promise<void>
  finished: Promise<void>
  skipTransition: () => void
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => ViewTransitionLike
}

const instances = new WeakMap<HTMLElement, ThemeRevealController>()
let active: ThemeRevealController | null = null

export function themeCircleReveal(
  root: HTMLElement,
  button: HTMLButtonElement,
  { duration = 600, easing = 'cubic-bezier(0.4, 0, 0.2, 1)' }: ThemeRevealOptions = {},
): ThemeRevealController {
  instances.get(root)?.destroy()
  let dead = false
  let busy = false
  let transition: ViewTransitionLike | null = null

  const pressed = button.getAttribute('aria-pressed')
  button.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'))

  const commit = (dark: boolean) => {
    if (dead) return false
    root.dataset.theme = dark ? 'dark' : 'light'
    button.setAttribute('aria-pressed', String(dark))
    return true
  }

  const toggle = async (): Promise<boolean> => {
    if (dead || busy || active) return false
    const dark = root.dataset.theme !== 'dark'
    const doc = document as DocumentWithViewTransition
    // 原生方法必须绑定 document 调用，提取后直接调用会抛 Illegal invocation
    const startViewTransition = doc.startViewTransition?.bind(doc)
    if (!startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return commit(dark)
    }

    busy = true
    active = ctl
    const html = document.documentElement
    const oldDirection = html.getAttribute('data-tcr-direction')

    // 圆心取按钮中心，半径取到视口最远角的距离，保证圆正好盖满屏幕
    const rect = button.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))

    // 动画参数写入 html 的内联自定义属性，供 CSS 伪元素关键帧继承使用
    const style = html.style
    const themeVars: Record<string, string> = {
      '--tcr-x': `${x}px`,
      '--tcr-y': `${y}px`,
      '--tcr-radius': `${radius}px`,
      '--tcr-duration': `${duration}ms`,
      '--tcr-easing': easing,
    }
    const savedVars: Record<string, string> = {}
    for (const [name, value] of Object.entries(themeVars)) {
      savedVars[name] = style.getPropertyValue(name)
      style.setProperty(name, value)
    }
    html.setAttribute('data-tcr-direction', dark ? 'dark' : 'light')

    let changed = false
    try {
      const vt = startViewTransition(() => {
        changed = commit(dark)
      })
      transition = vt
      // 裁剪动画由 CSS 在伪元素创建时立即运行（fill: both），无需等待 ready 后再创建 WAAPI 动画，
      // 避免伪元素首帧以未裁剪状态画出的闪烁
      await vt.finished.catch(() => undefined)
      return changed
    } finally {
      busy = false
      transition = null
      if (active === ctl) {
        active = null
        if (oldDirection === null) html.removeAttribute('data-tcr-direction')
        else html.setAttribute('data-tcr-direction', oldDirection)
        for (const [name, value] of Object.entries(savedVars)) {
          if (value) style.setProperty(name, value)
          else style.removeProperty(name)
        }
      }
    }
  }

  const click = () => {
    toggle().catch(() => undefined)
  }

  const ctl: ThemeRevealController = {
    toggle,
    destroy() {
      if (dead) return
      dead = true
      button.removeEventListener('click', click)
      transition?.skipTransition()
      if (pressed === null) button.removeAttribute('aria-pressed')
      else button.setAttribute('aria-pressed', pressed)
      if (instances.get(root) === ctl) instances.delete(root)
    },
  }

  instances.set(root, ctl)
  button.addEventListener('click', click)
  return ctl
}
