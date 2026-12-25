// 签名逐笔写出：SVG 里每一笔是一条 .sg-path（pathLength="1"，stroke-dasharray: 1）
// 脚本把每一笔的 stroke-dashoffset 从 1 拨到 0，第 i 笔晚 i × (duration + gap) 开始
// 平时 stroke-dashoffset 是 0（没有脚本、减少动态时签名就是写好的），fill: backwards 只在播放时改变元素

export interface SignatureDrawOptions {
  duration?: number
  gap?: number
  thickness?: number
  easing?: string
}

export interface SignatureDrawController {
  animations: () => Animation[]
  destroy: () => void
}

const controllers = new WeakMap<SVGSVGElement, SignatureDrawController>()

export function signatureDraw(
  svg: SVGSVGElement,
  {
    duration = 620,
    gap = 160,
    thickness = 3,
    easing = 'cubic-bezier(0.45, 0, 0.55, 1)',
  }: SignatureDrawOptions = {},
): SignatureDrawController {
  controllers.get(svg)?.destroy()
  const none: SignatureDrawController = { animations: () => [], destroy: () => {} }
  const paths = [...svg.querySelectorAll<SVGPathElement>('.sg-path')]
  if (!paths.length) return none

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const style = svg.getAttribute('style')
  svg.style.setProperty('--sg-thickness', `${thickness}px`)
  // 原来没有 style 属性就清掉：先读一次属性，避免 Chromium 刚改过 style 后 removeAttribute 又补回空的 style=""
  const restyle = () => {
    if (style === null) {
      void svg.getAttribute('style')
      svg.removeAttribute('style')
    } else {
      svg.setAttribute('style', style)
    }
  }

  const animations: Animation[] = []
  if (!reduce) {
    try {
      paths.forEach((path, index) => {
        if (!path.hasAttribute('pathLength')) path.setAttribute('pathLength', '1')
        animations.push(
          path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
            duration,
            delay: index * (duration + gap),
            easing,
            fill: 'backwards',
          }),
        )
      })
    } catch (error) {
      // 动画起不来（比如脚本出错）：签名直接是写好的
      animations.forEach(animation => animation.cancel())
      restyle()
      throw error
    }
  }

  const controller: SignatureDrawController = {
    animations: () => animations.filter(animation => animation.playState !== 'idle'),
    destroy() {
      animations.forEach(animation => animation.cancel())
      restyle()
      if (controllers.get(svg) === controller) controllers.delete(svg)
    },
  }
  controllers.set(svg, controller)
  return controller
}

// 签名整个露在屏幕里时才开始写（只写一次）；返回清理函数：停止观察并取消已开始的动画
export function signatureDrawInView(
  target: Element | Iterable<Element>,
  { root = document, ...options }: SignatureDrawOptions & { root?: Document | Element } = {},
): () => void {
  const list = target instanceof Element ? [target] : [...target]
  const drawn: SignatureDrawController[] = []
  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.98) return
        observer.unobserve(entry.target)
        drawn.push(signatureDraw(entry.target as SVGSVGElement, options))
      })
    },
    { root, threshold: [0, 0.98, 1] },
  )
  list.forEach(el => observer.observe(el))
  return () => {
    observer.disconnect()
    drawn.splice(0).forEach(controller => controller.destroy())
  }
}
