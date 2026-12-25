<template>
  <main class="page">
    <header class="hero">
      <span class="badge">
        <i class="badge-dot" aria-hidden="true"></i>
        客服满意度自动统计
      </span>
      <h1 ref="titleRef">探探团队在线满意度</h1>
      <p class="subtitle">上传数据源 CSV，自动计算满意度并生成可一键复制的统计图</p>
    </header>

    <DailyQuote />

    <n-card v-if="!hasResult" class="panel" :bordered="false">
      <div class="upload-zone">
        <n-upload
          directory-dnd
          accept=".csv"
          :show-file-list="false"
          :custom-request="handleUpload"
        >
          <n-upload-dragger class="dropzone">
            <span class="dropzone-icon-wrap">
              <svg
                class="dropzone-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M12 16V4" />
                <path d="M7 9l5-5 5 5" />
                <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
              </svg>
            </span>
            <p class="dropzone-title">点击或拖拽 CSV 文件到此处</p>
            <p class="dropzone-tip">自动兼容 UTF-8 / GBK 编码，支持包含引号与换行的标准 CSV</p>
          </n-upload-dragger>
        </n-upload>

        <ul class="feature-chips">
          <li>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M20 6L9 17l-5-5" />
            </svg>
            自动识别编码
          </li>
          <li>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M20 6L9 17l-5-5" />
            </svg>
            计算满意度与推评率
          </li>
          <li>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M20 6L9 17l-5-5" />
            </svg>
            一键复制 / 下载统计图
          </li>
        </ul>
      </div>
    </n-card>

    <n-card v-else class="panel result-panel" :bordered="false">
      <template #header>
        <div>
          <h2 class="result-title">计算结果</h2>
          <div class="meta-chips">
            <span v-for="(part, index) in metaParts" :key="index" class="meta-chip">{{
              part
            }}</span>
          </div>
        </div>
      </template>
      <template #header-extra>
        <n-space>
          <n-button quaternary @click="reset">
            <template #icon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M3 12a9 9 0 1 0 3-6.7" />
                <path d="M3 4v5h5" />
              </svg>
            </template>
            重新上传
          </n-button>
          <n-button @click="downloadImage">
            <template #icon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M12 4v11" />
                <path d="M7 10l5 5 5-5" />
                <path d="M4 18v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1" />
              </svg>
            </template>
            下载 PNG
          </n-button>
          <n-button type="primary" @click="copyImage">
            <template #icon>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
              </svg>
            </template>
            复制图片
          </n-button>
        </n-space>
      </template>
      <div class="canvas-toolbar">
        <div class="roster-toggle">
          <n-switch v-model:value="dynamicRoster" size="small" />
          <span>跟随 CSV 名单生成</span>
        </div>
        <span class="roster-hint">{{ rosterHint }}</span>
      </div>
      <div class="canvas-wrap">
        <canvas ref="canvasRef"></canvas>
      </div>
    </n-card>

    <WorkReportCard v-if="hasResult" :people="reportPeople" />

    <footer class="signature-foot">
      <svg
        ref="signatureRef"
        class="sg"
        viewBox="0 0 310 130"
        role="img"
        aria-label="Faker 手写签名"
      >
        <!-- 笔锋遮罩：每笔一条中线，脚本沿中线推进 stroke-dashoffset 逐步显露下方墨迹 -->
        <defs>
          <mask id="sg-reveal-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="310" height="130">
            <path
              class="sg-path"
              pathLength="1"
              d="M40 52 C42.5 50.7 49.7 47.2 55 44 C60.3 40.8 66.3 36.3 72 33 C77.7 29.7 83.8 26.7 89 24 C94.2 21.3 98.3 19.2 103 17 C107.7 14.8 114.7 12 117 11.0"
            />
            <path
              class="sg-path"
              pathLength="1"
              d="M87 24 C86.8 26.2 88 32.7 86 37 C84 41.3 79.2 45.7 75 50 C70.8 54.3 65.7 58.7 61 63 C56.3 67.3 51.3 71.7 47 76 C42.7 80.3 38.7 84.7 35 89 C31.3 93.3 27.5 97.7 25 102 C22.5 106.3 20.8 112.2 20 115 C19.2 117.8 19.3 118.2 20 119 C20.7 119.8 22.5 120.2 24 120 C25.5 119.8 26.3 119.3 29 118 C31.7 116.7 36.8 114.3 40 112 C43.2 109.7 45.5 106.7 48 104 C50.5 101.3 52.7 98.7 55 96 C57.3 93.3 59.8 90.7 62 88 C64.2 85.3 66.2 82.7 68 80 C69.8 77.3 71.5 74.7 73 72 C74.5 69.3 75.7 66.7 77 64 C78.3 61.3 80 58.7 81 56 C82 53.3 82.7 49.3 83 48.0"
            />
            <path
              class="sg-path"
              pathLength="1"
              d="M112 26 C110.5 28 105.7 34.5 103 38 C100.3 41.5 98.3 44 96 47 C93.7 50 91.2 53 89 56 C86.8 59 84.8 62 83 65 C81.2 68 79.7 71 78 74 C76.3 77 74.2 80 73 83 C71.8 86 71.7 89 71 92 C70.3 95 69.2 98.7 69 101 C68.8 103.3 69.2 104.7 70 106 C70.8 107.3 72.7 108.8 74 109 C75.3 109.2 76.7 108 78 107 C79.3 106 80.7 104.7 82 103 C83.3 101.3 84.8 99 86 97 C87.2 95 88.2 93 89 91 C89.8 89 90.2 87 91 85 C91.8 83 93 81 94 79 C95 77 96.2 75 97 73 C97.8 71 98.3 69 99 67 C99.7 65 100.3 63 101 61 C101.7 59 102.3 57.2 103 55 C103.7 52.8 104.2 50.5 105 48 C105.8 45.5 107.2 42.5 108 40 C108.8 37.5 109.3 35.2 110 33 C110.7 30.8 111.7 28 112 27.0"
            />
            <path
              class="sg-path"
              pathLength="1"
              d="M112 26 C111.2 27.3 107.8 31.2 107 34 C106.2 36.8 107.3 40 107 43 C106.7 46 105.3 49 105 52 C104.7 55 105 58 105 61 C105 64 105 67 105 70 C105 73 105 76 105 79 C105 82 104.7 85 105 88 C105.3 91 106.2 94.8 107 97 C107.8 99.2 108.8 100.3 110 101 C111.2 101.7 112.8 101.3 114 101 C115.2 100.7 116 100.2 117 99 C118 97.8 118.8 96 120 94 C121.2 92 122.8 89.3 124 87 C125.2 84.7 125.8 82.3 127 80 C128.2 77.7 130 75.3 131 73 C132 70.7 132 68.3 133 66 C134 63.7 135.8 61.3 137 59 C138.2 56.7 139 54.3 140 52 C141 49.7 141.8 47.2 143 45 C144.2 42.8 146.5 38.8 147 39 C147.5 39.2 146.2 44.2 146 46 C145.8 47.8 146.2 48.2 146 50 C145.8 51.8 145.3 54.7 145 57 C144.7 59.3 144.3 61.7 144 64 C143.7 66.3 143.2 68.7 143 71 C142.8 73.3 143.3 75.7 143 78 C142.7 80.3 141.3 82.7 141 85 C140.7 87.3 140.8 89.8 141 92 C141.2 94.2 141.3 96.7 142 98 C142.7 99.3 144 99.7 145 100 C146 100.3 147 100.7 148 100 C149 99.3 149.8 97.3 151 96 C152.2 94.7 153.8 93.3 155 92 C156.2 90.7 157 89.3 158 88 C159 86.7 160.2 85.3 161 84 C161.8 82.7 162.2 81.3 163 80 C163.8 78.7 165 77.3 166 76 C167 74.7 168.2 73.3 169 72 C169.8 70.7 170.2 69.3 171 68 C171.8 66.7 172.8 65.5 174 64 C175.2 62.5 176.8 59.2 178 59 C179.2 58.8 180.3 61.7 181 63 C181.7 64.3 181.7 65.7 182 67 C182.3 68.3 182.8 69 183 71 C183.2 73 183 76.3 183 79 C183 81.7 183 84.3 183 87 C183 89.7 182.7 92.8 183 95 C183.3 97.2 184.2 99 185 100 C185.8 101 187.3 101.2 188 101 C188.7 100.8 188.5 99.8 189 99 C189.5 98.2 190.3 96.8 191 96 C191.7 95.2 192.5 94.7 193 94 C193.5 93.3 193.7 92.7 194 92 C194.3 91.3 194.5 90.7 195 90 C195.5 89.3 196.3 88.8 197 88 C197.7 87.2 198.3 86 199 85 C199.7 84 200.3 82.2 201 82 C201.7 81.8 202.3 83.2 203 84 C203.7 84.8 204.3 86.2 205 87 C205.7 87.8 206.7 88.3 207 89 C207.3 89.7 206.8 90.3 207 91 C207.2 91.7 207.7 92.3 208 93 C208.3 93.7 208.5 94.3 209 95 C209.5 95.7 210.3 96.3 211 97 C211.7 97.7 212.3 98.3 213 99 C213.7 99.7 213.3 101.3 215 101 C216.7 100.7 220.7 98.3 223 97 C225.3 95.7 227.2 94.3 229 93 C230.8 91.7 232.3 90.3 234 89 C235.7 87.7 236.5 86.3 239 85 C241.5 83.7 245 82.3 249 81 C253 79.7 259 78.3 263 77 C267 75.7 270.2 74.3 273 73 C275.8 71.7 277.3 69.8 280 69 C282.7 68.2 287.5 68.2 289 68.0"
            />
          </mask>
        </defs>
        <!-- 墨迹：按笔压生成的不等宽填充轮廓 -->
        <g class="sg-ink" mask="url(#sg-reveal-mask)">
          <path
            d="M40 52 L44.9 49.6 L52.9 46.7 L57.9 44.3 L61.6 42.2 L68.1 37.9 L72.7 35.1 L97 22.1 L103.4 18.8 L109.4 14.7 L111.5 13.5 L117 11 L111.4 13.2 L104.2 14.8 L101.3 15.7 L84.9 23.6 L78.4 26.8 L73.1 29.8 L68.4 32.7 L59.4 38.9 L46.3 48.4 L43.7 50 Z"
          />
          <path
            d="M87 24 L86.7 27 L85.9 32.3 L85.3 34.5 L84.7 36 L84 37.4 L81.7 40.5 L79 43.5 L70.9 51.5 L51.3 69.1 L44.7 75.4 L39.6 80.7 L35.2 85.6 L28.5 93.4 L25.1 97.8 L23 101 L21.1 105 L19.4 109 L18.3 112.7 L17.6 116.6 L17.6 118.4 L17.9 119.4 L18.5 120.3 L19.3 121.1 L21.1 121.8 L22.7 122.1 L25 122 L26.5 121.6 L35.4 117.3 L38.7 115.5 L41.4 113.7 L45.2 110.2 L51.3 103.5 L62.7 90.3 L67.9 83.5 L71.2 78.3 L73.9 73.5 L80.9 58.1 L81.8 55.8 L82.3 54 L82.7 49.8 L83 48 L82.3 50.3 L80.5 55.4 L79.5 57.5 L72.8 69.5 L70.3 73.5 L65.8 79.8 L60.4 86.8 L47.4 101.6 L41.7 107.7 L38.3 110.5 L34.4 112.9 L25.1 117.6 L23.8 117.9 L21.6 117.8 L22.1 115.4 L22.7 113.2 L25.3 106.3 L26.6 103.7 L28 101.2 L31.8 96.1 L39.5 87 L44.7 81.3 L50.1 75.8 L73.9 53.7 L82.4 45.1 L85.3 41.8 L86.3 40.1 L87.2 38.3 L87.6 37 L88 35.1 L88 31.2 L87.1 26.4 Z"
          />
          <path
            d="M112 26 L110.9 27.4 L108.2 29.9 L101 38 L87.2 55.5 L84.1 60 L81.1 64.6 L71.8 80.9 L71 82.7 L70.3 85.2 L69 91.7 L67.4 98.2 L67.1 100.2 L67 101.6 L67.3 104.4 L68.1 106.5 L69 107.8 L70 108.9 L71.9 110.3 L73.7 110.9 L74.6 110.9 L75.5 110.7 L77.7 109.7 L80.8 107.3 L83.1 104.9 L85.4 101.9 L87.7 98.2 L89.8 94.4 L91.3 90.8 L93.1 85.3 L97.8 75.7 L99.3 72.1 L104.6 55.5 L106.6 48 L108.8 41.1 L111.2 29.9 L112 27 L111.1 29.2 L109.3 33.1 L106.9 39.9 L103.5 47.6 L100.8 56.2 L95.4 72 L89.4 83.7 L87.4 89.4 L86 92.5 L84.4 95.6 L82.3 99.1 L80.6 101.4 L78.5 103.9 L76.9 105.4 L74.6 107 L74.1 107.1 L73.2 106.7 L72.2 105.8 L71.5 104.8 L71 103.1 L71.1 100 L72.9 92.6 L74 86.7 L74.5 84.6 L76.1 81.1 L79.4 75.4 L84 67 L86.7 62.4 L91.8 55.1 L103.8 39.4 L109.3 30.7 L111 27.5 Z"
          />
          <path
            d="M112 26 L110.9 27.4 L108.7 29.6 L107.9 30.5 L106.9 32.1 L106 33.9 L105.5 36.5 L105.5 41.3 L105.4 42.9 L103.5 50.4 L103.1 54.2 L103.2 65.1 L102.8 85.5 L103.2 90.6 L104.1 94.9 L104.7 96.9 L105.5 98.7 L106.6 100.5 L107.6 101.8 L109.1 102.8 L109.9 103.1 L111.6 103.4 L114 103.1 L115.5 102.6 L117.5 101.4 L118.6 100.4 L119.9 98.7 L124.4 90.8 L126.1 87.4 L128.9 80.8 L131.8 75.7 L132.7 73.9 L133.4 72 L134.3 67.9 L134.8 66.4 L138.6 59.7 L144.2 46.4 L145.5 43.8 L147.2 41.1 L147.2 40.9 L145.5 40.2 L144.3 45.7 L144 51.1 L141.1 69.5 L141 72.1 L141.1 76.2 L141 77.8 L139.1 84 L138.7 88 L139.2 95.4 L139.4 96.9 L139.9 98.4 L140.9 99.8 L142.3 100.9 L143.7 101.6 L145.2 102.1 L146.9 102.2 L147.9 102.1 L148.8 101.8 L149.6 101.3 L150.8 100 L152.4 97.5 L157 92.9 L162.5 85.4 L164.4 81.5 L165.3 80.2 L170.4 73.4 L172.5 69 L175.6 64.8 L177.9 61.1 L178 60.7 L179.6 64.1 L181.2 71.4 L181.1 87.3 L180.9 92.2 L181.2 95.5 L182.2 98.7 L183.3 100.8 L183.9 101.4 L185.3 102.3 L186.3 102.7 L187.4 102.9 L188.5 102.7 L189.4 102.1 L190.6 99.9 L191.8 98.1 L194.7 95.1 L196.6 91.3 L198.5 89.3 L201 85.4 L201.5 84.2 L201.2 83.9 L200.9 84.2 L200.9 84.4 L203.1 87.7 L204 88.8 L205.1 89.8 L205 91.4 L205.2 92.1 L206.8 95.2 L207.5 96.4 L211.5 100.3 L212.9 102 L213.7 102.6 L214.7 102.9 L215.7 102.9 L217.5 102.4 L218.8 101.8 L226.1 97.2 L231 93.6 L238.8 87 L241.6 85.4 L244.9 84 L249.9 82.3 L260.8 79 L266.5 76.9 L273.7 73.6 L278.2 70.5 L280.8 69.3 L284.2 68.5 L289 68 L281.8 68.2 L279.3 68.6 L277.6 69.4 L272.9 72.1 L268 74.1 L261.2 76.3 L249.6 79.2 L240.9 82.3 L238.6 83.4 L237 84.5 L229.4 90.6 L225.6 93.3 L218 97.9 L215.5 99.1 L214.5 97.7 L210.5 93.6 L209 90.5 L209 88.5 L208.6 87.6 L206.5 85.7 L204.6 82.9 L202.9 80.9 L201.9 80.3 L200.6 80.1 L199.5 80.7 L198.7 81.6 L197.3 84 L195.8 86.3 L193.2 89 L191.4 92.8 L189.5 94.8 L188 97.1 L187.2 98.7 L187.1 99.4 L186.3 98.7 L185.6 97.8 L185.1 95.9 L184.7 93.8 L184.9 73.5 L184.9 71.6 L184.6 69.6 L182.8 63 L181.3 60 L180.4 58.7 L179.7 58 L178.7 57.4 L177.5 57.4 L176.5 57.8 L175.1 59.1 L172.7 62.7 L170.1 66 L169 67.7 L167.2 71.4 L162 77.9 L160.9 79.6 L159.1 83.2 L154.1 89.8 L149.6 94.5 L148.8 95.6 L147.3 98.1 L146.8 98.3 L145.9 98.2 L144.4 97.6 L143.9 97.2 L143.5 96.6 L143.2 94.4 L142.9 87.4 L143.3 84.3 L144.6 80.4 L145 78.4 L145.2 76.3 L145 72.1 L145.1 70.5 L147.8 50.2 L147.8 45.5 L148.6 39.7 L148.4 38.5 L147 37.5 L145.6 38.1 L144.9 38.8 L141.1 44.9 L135.7 57.6 L131.5 64.9 L130.7 66.8 L129.5 71.4 L128.9 72.8 L125.3 79 L122.1 86.1 L116.3 96.4 L115.5 97.6 L114.2 98.7 L112.6 99.2 L111.2 99.3 L110.6 99 L109.9 98.1 L108.6 95.4 L107.8 92.2 L107.1 87.7 L106.9 84.9 L107 78.9 L106.6 54.3 L106.9 51 L108.2 45.8 L108.6 43.3 L108.6 41.3 L107.8 36 L107.9 34.4 L108.6 32.3 Z"
          />
        </g>
      </svg>
      <span class="signature-caption">探探客服团队 · 满意度看板</span>
    </footer>
  </main>
</template>

<script setup lang="ts">
  import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
  import { NButton, NCard, NSpace, NSwitch, NUpload, NUploadDragger, useMessage } from 'naive-ui'
  import type { UploadCustomRequestOptions } from 'naive-ui'
  import { decodeFileBuffer, readRecords } from '../lib/csv'
  import type { CsvRecord } from '../lib/csv'
  import { computeStats } from '../lib/stats'
  import { describePeriod } from '../lib/format'
  import { renderImage } from '../lib/render'
  import { signatureDrawInView } from '../lib/signatureDraw'
  import { wordBlurReveal } from '../lib/wordBlurReveal'
  import DailyQuote from '../components/DailyQuote.vue'
  import WorkReportCard from '../components/WorkReportCard.vue'

  const message = useMessage()
  const titleRef = ref<HTMLElement | null>(null)
  const signatureRef = ref<SVGSVGElement | null>(null)
  let cancelTitleReveal: (() => void) | null = null
  let stopSignatureInView: (() => void) | null = null
  const hasResult = ref(false)
  const metaParts = ref<string[]>([])
  const records = ref<CsvRecord[] | null>(null)
  // 开关状态：false 使用固定名单，true 按 CSV 中出现的客服追加名单
  const dynamicRoster = ref(false)
  const canvasRef = ref<HTMLCanvasElement | null>(null)

  const stats = computed(() =>
    records.value ? computeStats(records.value, { dynamicRoster: dynamicRoster.value }) : null,
  )

  const rosterHint = computed(() => {
    if (!dynamicRoster.value || !stats.value) return '固定 6 人名单'
    return '当前 ' + stats.value.people.length + ' 人'
  })

  // 工作汇报所需的当前名单，选择、文本生成与复制由 WorkReportCard 维护
  const reportPeople = computed(() => stats.value?.people ?? [])

  onMounted(() => {
    // 首屏标题逐词模糊浮现：每词 700ms、词间隔 90ms、首词延迟 100ms、起始模糊 12px
    if (titleRef.value) {
      cancelTitleReveal = wordBlurReveal(titleRef.value, {
        duration: 700,
        stagger: 90,
        delay: 100,
        blur: 12,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      })
    }
    // 页脚签名逐笔写出：每一笔 620ms、笔间隔 160ms、线宽 3px
    if (signatureRef.value) {
      stopSignatureInView = signatureDrawInView(signatureRef.value, {
        duration: 620,
        gap: 160,
        thickness: 3,
        easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
      })
    }
  })

  onUnmounted(() => {
    cancelTitleReveal?.()
    cancelTitleReveal = null
    stopSignatureInView?.()
    stopSignatureInView = null
  })

  watch(
    stats,
    async value => {
      if (!value) return
      await nextTick()
      if (canvasRef.value) {
        renderImage(canvasRef.value, value, { dynamicRoster: dynamicRoster.value })
      }
    },
    { flush: 'post' },
  )

  async function handleUpload({ file, onFinish }: UploadCustomRequestOptions) {
    if (file && file.file) await handleFile(file.file)
    onFinish()
  }

  async function handleFile(file: File) {
    try {
      if (!/\.csv$/i.test(file.name)) throw new Error('请上传 .csv 格式的文件')

      const buffer = await file.arrayBuffer()
      const decoded = decodeFileBuffer(buffer)
      const parsed = readRecords(decoded.text.replace(/^\uFEFF/, ''))
      if (parsed.length === 0) throw new Error('未解析到有效数据，请检查 CSV 内容')

      const parts = [file.name, parsed.length + ' 条记录']
      const period = describePeriod(parsed)
      if (period) parts.push(period)
      parts.push('编码 ' + decoded.encoding)

      metaParts.value = parts
      records.value = parsed
      hasResult.value = true
    } catch (error) {
      message.error(
        error instanceof Error && error.message ? error.message : '文件解析失败，请检查 CSV 内容',
      )
    }
  }

  async function copyImage() {
    if (!canvasRef.value) return

    try {
      const blob = await canvasToBlob(canvasRef.value)
      if (!blob) throw new Error('图片生成失败')
      if (!navigator.clipboard || !window.ClipboardItem) throw new Error('浏览器不支持复制图片')
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      message.success('图片已复制，可直接粘贴到聊天或文档')
    } catch (error) {
      console.error('复制图片失败', error)
      message.error('当前环境无法复制图片，请使用「下载 PNG」')
    }
  }

  async function downloadImage() {
    if (!canvasRef.value) return

    try {
      const blob = await canvasToBlob(canvasRef.value)
      if (!blob) throw new Error('图片生成失败')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = '探探团队在线满意度_' + timestamp() + '.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch (error) {
      message.error('图片下载失败，请重试')
    }
  }

  function reset() {
    hasResult.value = false
    records.value = null
    metaParts.value = []
    dynamicRoster.value = false
  }

  function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  }

  function timestamp() {
    const now = new Date()
    const pad = (value: number) => String(value).padStart(2, '0')
    return (
      '' +
      now.getFullYear() +
      pad(now.getMonth() + 1) +
      pad(now.getDate()) +
      '-' +
      pad(now.getHours()) +
      pad(now.getMinutes())
    )
  }
</script>
