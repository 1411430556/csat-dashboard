<template>
  <n-config-provider
    :locale="zhCN"
    :date-locale="dateZhCN"
    :theme="isDark ? darkTheme : null"
    :theme-overrides="themeOverrides"
  >
    <n-message-provider placement="top-right">
      <div class="app-shell">
        <!-- 斜向流星光束背景：隔离在内容之下，不参与布局与交互 -->
        <div class="meteor-layer" aria-hidden="true">
          <div class="meteor-sky">
            <i v-for="index in METEOR_COUNT" :key="index"></i>
          </div>
        </div>
        <!-- 白天 / 黑夜模式切换：点击触发圆形扩散换肤 -->
        <button
          ref="themeToggleRef"
          class="theme-toggle"
          type="button"
          aria-label="切换白天 / 黑夜模式"
          title="切换白天 / 黑夜模式"
        >
          <svg
            class="theme-toggle-icon theme-toggle-icon--sun"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4.2" />
            <path
              d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"
            />
          </svg>
          <svg
            class="theme-toggle-icon theme-toggle-icon--moon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z" />
          </svg>
        </button>
        <HomeView />
      </div>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup lang="ts">
  import { onMounted, onUnmounted, ref } from 'vue'
  import { NConfigProvider, NMessageProvider, darkTheme, zhCN, dateZhCN } from 'naive-ui'
  import type { GlobalThemeOverrides } from 'naive-ui'
  import HomeView from './views/HomeView.vue'
  import { themeCircleReveal } from './lib/themeReveal'
  import type { ThemeRevealController } from './lib/themeReveal'

  const THEME_STORAGE_KEY = 'csat-dashboard-theme'
  // 流星光束数量：具体位置与错峰延迟由样式里的 nth-child 规则决定
  const METEOR_COUNT = 10
  const htmlEl = document.documentElement
  const isDark = ref(htmlEl.dataset.theme === 'dark')
  const themeToggleRef = ref<HTMLButtonElement | null>(null)
  let themeReveal: ThemeRevealController | null = null
  let themeObserver: MutationObserver | null = null

  function readStoredTheme(): 'light' | 'dark' {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  }

  // index.html 已按本地存储预设主题（默认暗色）；若脚本被跳过，这里按同样的规则补上
  if (htmlEl.dataset.theme !== 'dark' && htmlEl.dataset.theme !== 'light') {
    htmlEl.dataset.theme = readStoredTheme()
    isDark.value = htmlEl.dataset.theme === 'dark'
  }

  const themeOverrides: GlobalThemeOverrides = {
    common: {
      primaryColor: '#70AD47',
      primaryColorHover: '#5B9438',
      primaryColorPressed: '#4E8030',
      primaryColorSuppl: '#70AD47',
      borderRadius: '9px',
      fontFamily:
        '"LXGW WenKai", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", "Source Han Sans SC", sans-serif',
    },
    Button: {
      borderRadiusMedium: '10px',
      borderRadiusSmall: '8px',
      fontWeight: '500',
    },
  }

  onMounted(() => {
    // 主题切换只改 html 的 data-theme，这里同步 naive-ui 主题并记住用户的选择
    themeObserver = new MutationObserver(() => {
      const dark = htmlEl.dataset.theme === 'dark'
      isDark.value = dark
      try {
        localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light')
      } catch {
        // 隐私模式等无法写入本地存储时忽略，不影响切换
      }
    })
    themeObserver.observe(htmlEl, { attributes: true, attributeFilter: ['data-theme'] })

    if (themeToggleRef.value) {
      themeReveal = themeCircleReveal(htmlEl, themeToggleRef.value, {
        duration: 600,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      })
    }
  })

  onUnmounted(() => {
    themeObserver?.disconnect()
    themeObserver = null
    themeReveal?.destroy()
    themeReveal = null
  })
</script>

<style scoped>
  .app-shell {
    position: relative;
    isolation: isolate;
  }

  /* 斜向流星光束：固定铺满视口置于内容之下，不影响原有布局 */
  .meteor-layer {
    --meteor-duration: 3200ms;
    --meteor-distance: 220px;
    --meteor-color: #9ba8ff;
    position: fixed;
    inset: 0;
    z-index: -1;
    overflow: hidden;
    pointer-events: none;
  }

  /* 斜放容器：固定旋转 -35deg，内部光束沿斜向滑行；与视口同大，旋转后 5 条光束仍分布在可见范围内 */
  .meteor-sky {
    position: absolute;
    inset: 0;
    transform: rotate(-35deg);
  }

  /* 光束只动 translate 与 opacity 两个合成层属性 */
  .meteor-sky > i {
    position: absolute;
    width: 78px;
    height: 1.5px;
    border-radius: 99px;
    background: linear-gradient(90deg, transparent, var(--meteor-color));
    animation: meteor-glide var(--meteor-duration) linear infinite;
  }

  .meteor-sky > i:nth-child(1) {
    left: 41.7%;
    top: 1.9%;
    animation-delay: 0s;
  }

  .meteor-sky > i:nth-child(2) {
    left: 76.4%;
    top: 29.7%;
    animation-delay: calc(var(--meteor-duration) * 0.18);
  }

  .meteor-sky > i:nth-child(3) {
    left: 21.4%;
    top: 26.8%;
    animation-delay: calc(var(--meteor-duration) * 0.36);
  }

  .meteor-sky > i:nth-child(4) {
    left: 69.9%;
    top: 82.6%;
    animation-delay: calc(var(--meteor-duration) * 0.54);
  }

  .meteor-sky > i:nth-child(5) {
    left: 38.6%;
    top: 82.6%;
    animation-delay: calc(var(--meteor-duration) * 0.72);
  }

  .meteor-sky > i:nth-child(6) {
    left: 63.9%;
    top: 12.3%;
    animation-delay: calc(var(--meteor-duration) * 0.09);
  }

  .meteor-sky > i:nth-child(7) {
    left: 86.1%;
    top: 53.3%;
    animation-delay: calc(var(--meteor-duration) * 0.27);
  }

  .meteor-sky > i:nth-child(8) {
    left: 18%;
    top: 44.8%;
    animation-delay: calc(var(--meteor-duration) * 0.45);
  }

  .meteor-sky > i:nth-child(9) {
    left: 55.7%;
    top: 92.5%;
    animation-delay: calc(var(--meteor-duration) * 0.63);
  }

  .meteor-sky > i:nth-child(10) {
    left: 36.7%;
    top: 21.1%;
    animation-delay: calc(var(--meteor-duration) * 0.81);
  }

  @keyframes meteor-glide {
    0% {
      translate: 0 0;
      opacity: 0;
    }

    20% {
      opacity: 1;
    }

    80% {
      opacity: 1;
    }

    100% {
      translate: var(--meteor-distance) 0;
      opacity: 0;
    }
  }

  /* 减少动态：停止滑行，保留静止的微弱斜向光迹 */
  @media (prefers-reduced-motion: reduce) {
    .meteor-sky > i {
      animation: none;
      translate: calc(var(--meteor-distance) * 0.35) 0;
      opacity: 0.35;
    }
  }

  /* 白天 / 黑夜模式切换按钮：固定在右上角，不参与文档流与布局 */
  .theme-toggle {
    position: fixed;
    top: 18px;
    right: 18px;
    z-index: 20;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 42px;
    height: 42px;
    padding: 0;
    border: 1px solid var(--theme-toggle-border);
    border-radius: 50%;
    background: var(--theme-toggle-bg);
    box-shadow: var(--theme-toggle-shadow);
    color: var(--ink);
    cursor: pointer;
    -webkit-backdrop-filter: blur(12px);
    backdrop-filter: blur(12px);
    transition:
      transform 0.2s ease,
      background-color 0.25s ease,
      border-color 0.25s ease,
      box-shadow 0.25s ease,
      color 0.25s ease;
  }

  .theme-toggle:hover {
    transform: translateY(-2px);
    box-shadow: var(--theme-toggle-hover-shadow);
  }

  .theme-toggle:active {
    transform: scale(0.94);
  }

  .theme-toggle:focus-visible {
    outline: 2px solid var(--green);
    outline-offset: 3px;
  }

  .theme-toggle-icon {
    display: block;
    width: 20px;
    height: 20px;
  }

  /* 图标只跟随 html 的 data-theme 切换，避免依赖异步渲染 */
  .theme-toggle-icon--moon,
  html[data-theme='dark'] .theme-toggle-icon--sun {
    display: none;
  }

  html[data-theme='dark'] .theme-toggle-icon--moon {
    display: block;
  }

  /* 暗色下流星光束稍微提亮 */
  html[data-theme='dark'] .meteor-layer {
    --meteor-color: #aab5ff;
  }

  @media (max-width: 640px) {
    .theme-toggle {
      top: 12px;
      right: 12px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .theme-toggle {
      transition: none;
    }

    .theme-toggle:hover {
      transform: none;
    }
  }
</style>
