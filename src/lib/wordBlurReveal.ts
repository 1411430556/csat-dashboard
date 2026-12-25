// 逐词模糊浮现：把标题按浏览器分词拆成行内小段，每个词从透明、模糊变清楚
// 文字默认就是最终状态，动画只在播放时改变元素（fill: backwards）；减少动态时整句直接显示

export interface WordBlurRevealOptions {
  duration?: number
  stagger?: number
  delay?: number
  blur?: number
  easing?: string
}

interface WordSegment {
  segment: string
  isWordLike?: boolean
}

interface WordSegmenter {
  segment: (input: string) => Iterable<WordSegment>
}

type WordSegmenterCtor = new (
  locales?: string | string[],
  options?: { granularity: 'word' },
) => WordSegmenter

interface SegmentPart {
  text: string
  space: boolean
  word: boolean
}

// 把 root 里的文字按词拆成 <span class="wbr-word">；中文、英文都按浏览器的分词，词之间的空格原样保留，
// 标点跟着前一个词。已经拆过的不再拆。
export function splitWords(root: HTMLElement): HTMLElement[] {
  const done = root.querySelectorAll<HTMLElement>('.wbr-word')
  if (done.length) return [...done]

  const Segmenter = (Intl as unknown as { Segmenter?: WordSegmenterCtor }).Segmenter
  const segmenter = Segmenter ? new Segmenter(undefined, { granularity: 'word' }) : null

  const pieces = (text: string): SegmentPart[] =>
    segmenter
      ? [...segmenter.segment(text)].map(segment => ({
          text: segment.segment,
          space: /^\s+$/.test(segment.segment),
          word: segment.isWordLike === true,
        }))
      : text
          .split(/(\s+)/)
          .filter(Boolean)
          .map(part => ({ text: part, space: /^\s+$/.test(part), word: true }))

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: node =>
      node.parentElement?.closest('script, style')
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  })
  const nodes: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim()) nodes.push(node as Text)
  }

  const words: HTMLElement[] = []
  for (const node of nodes) {
    const fragment = document.createDocumentFragment()
    let last: HTMLElement | null = null
    for (const part of pieces(node.textContent ?? '')) {
      if (part.space) {
        fragment.append(part.text)
        last = null
        continue
      }
      if (!part.word && last) {
        last.textContent += part.text
        continue
      }
      last = document.createElement('span')
      last.className = 'wbr-word'
      last.textContent = part.text
      fragment.append(last)
      words.push(last)
    }
    node.replaceWith(fragment)
  }
  return words
}

// 播一次：每个词从透明、模糊变清楚，第 i 个词晚 delay + i * stagger 毫秒开始
// 返回清理函数：调用后停掉动画，文字回到最终状态
export function wordBlurReveal(
  root: HTMLElement,
  {
    duration = 700,
    stagger = 90,
    delay = 100,
    blur = 12,
    easing = 'cubic-bezier(0.22, 1, 0.36, 1)',
  }: WordBlurRevealOptions = {},
): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const words = splitWords(root)
  const animations = words.map((word, index) =>
    word.animate(
      [
        { opacity: 0, filter: `blur(${blur}px)` },
        { opacity: 1, filter: 'blur(0px)' },
      ],
      { duration, delay: delay + index * stagger, easing, fill: 'backwards' },
    ),
  )
  return () => animations.forEach(animation => animation.cancel())
}
