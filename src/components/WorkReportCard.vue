<template>
  <n-card class="panel report-panel" :bordered="false">
    <template #header>
      <div>
        <h2 class="result-title">工作汇报</h2>
        <p class="report-tip">
          固定 6 人，班次按今日排班自动匹配，每个人卡片右上角可单独复制汇报文本
        </p>
      </div>
    </template>
    <div ref="gridRef" class="report-grid">
      <article
        v-for="card in reportCards"
        :key="card.name"
        class="report-card"
        :class="{
          'report-card--off': card.isOffDuty && !card.isAnnualLeave,
          'report-card--annual': card.isAnnualLeave,
        }"
      >
        <div class="report-card-header">
          <div class="report-card-title">
            <span class="report-card-name">{{ card.name }}</span>
            <span class="report-card-meta">
              <span
                class="report-card-shift"
                :class="{
                  'report-card-shift--off': card.isOffDuty && !card.isAnnualLeave,
                  'report-card-shift--annual': card.isAnnualLeave,
                }"
                >{{ card.statusText }}</span
              >
              <span class="report-card-hint">{{ card.hint }}</span>
            </span>
          </div>
          <n-tooltip :disabled="card.canCopy">
            <template #trigger>
              <span
                class="report-copy-wrap"
                :class="{ 'report-copy-wrap--disabled': !card.canCopy }"
              >
                <n-button
                  class="report-copy-btn"
                  size="small"
                  secondary
                  type="primary"
                  :disabled="!card.canCopy"
                  :aria-label="'复制 ' + card.name + ' 的汇报文本'"
                  @click="copyReportText(card.person)"
                >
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
                  复制
                </n-button>
              </span>
            </template>
            {{ card.disabledReason }}
          </n-tooltip>
        </div>
        <pre class="report-preview report-preview--card">{{ card.reportText }}</pre>
      </article>
    </div>
  </n-card>
</template>

<script setup lang="ts">
  import { computed, onMounted, onUnmounted, ref } from 'vue'
  import { NButton, NCard, NTooltip, useMessage } from 'naive-ui'
  import { ROSTER } from '../lib/constants'
  import { buildReportText } from '../lib/report'
  import { getScheduledShift, isWorkShift } from '../lib/schedule'
  import type { WorkShift } from '../lib/schedule'
  import { tilt3d } from '../lib/tilt'
  import type { Tilt3dController } from '../lib/tilt'
  import type { PersonStat } from '../lib/stats'

  interface ShiftMatch {
    raw: string | null
    workShift: WorkShift | null
  }

  const props = defineProps<{ people: PersonStat[] }>()

  const message = useMessage()
  // 当前日期：跨天驻留页面时自动刷新，避免汇报标题停留在旧日期
  const today = ref(new Date())
  let todayTimer: ReturnType<typeof setInterval> | null = null
  const gridRef = ref<HTMLElement | null>(null)
  let tiltController: Tilt3dController | null = null

  function resolveScheduledShift(name: string, date: Date): ShiftMatch {
    const raw = getScheduledShift(name, date)
    return { raw, workShift: isWorkShift(raw) ? raw : null }
  }

  // 非 A / C / D 班（休息、年假、未排班等）不可复制，返回悬停提示文案
  function copyDisabledReason(rawShift: string | null, workShift: WorkShift | null): string {
    if (workShift) return ''
    if (rawShift === '年' || rawShift === '年假') return '今日年假，无需复制'
    if (rawShift === '节') return '今日节假日，无需复制'
    if (rawShift === '休') return '今日休息，无需复制'
    return rawShift ? '今日排班：' + rawShift + '，无需复制' : '今日未排班，无需复制'
  }

  const reportCards = computed(() =>
    props.people.slice(0, ROSTER.length).map(person => {
      const { raw: rawShift, workShift } = resolveScheduledShift(person.name, today.value)
      let hint = '今日未查到排班，汇报中不显示班次'
      let statusText = '未排班'
      if (workShift) {
        hint = '今日排班：' + workShift + ' 班，已自动匹配'
        statusText = workShift + ' 班'
      } else if (rawShift) {
        hint = '今日排班：' + rawShift + '，无需选择班次'
        statusText = rawShift
      }
      return {
        name: person.name,
        person,
        statusText,
        hint,
        isOffDuty: !!rawShift && !workShift,
        isAnnualLeave: rawShift === '年' || rawShift === '年假',
        canCopy: workShift !== null,
        disabledReason: copyDisabledReason(rawShift, workShift),
        reportText: buildReportText(person, workShift, today.value),
      }
    }),
  )

  function refreshToday(now: Date = new Date()) {
    if (today.value.toDateString() !== now.toDateString()) today.value = now
  }

  onMounted(() => {
    todayTimer = setInterval(() => refreshToday(), 60_000)
    // 卡片列表 3D 跟随倾斜：边上倾斜 8°，透视 1000px，跟随与回正 300ms
    if (gridRef.value) {
      tiltController = tilt3d(gridRef.value.querySelectorAll<HTMLElement>('.report-card'), {
        angle: 8,
        perspective: 1000,
        duration: 300,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      })
    }
  })

  onUnmounted(() => {
    if (todayTimer) clearInterval(todayTimer)
    tiltController?.destroy()
    tiltController = null
  })

  async function copyReportText(person: PersonStat) {
    try {
      // 复制前再校准一次日期与排班，确保跨天瞬间复制到的也是当日内容
      const now = new Date()
      refreshToday(now)
      const { workShift } = resolveScheduledShift(person.name, now)
      const text = buildReportText(person, workShift, now)
      if (!navigator.clipboard) throw new Error('浏览器不支持复制文本')
      await navigator.clipboard.writeText(text)
      message.success(person.name + ' 的汇报文本已复制，可直接粘贴使用')
    } catch (error) {
      console.error('复制汇报文本失败', error)
      message.error('复制失败，请手动选中文本复制')
    }
  }
</script>

<style scoped>
  .report-panel::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: var(--green);
  }

  .report-tip {
    margin: 6px 0 0;
    font-size: 12.5px;
    line-height: 1.6;
    color: var(--muted);
  }

  .report-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }

  .report-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    padding: 14px;
    border: 1px solid rgba(112, 173, 71, 0.22);
    border-radius: var(--radius-md);
    background: linear-gradient(180deg, #fcfdfb 0%, #f4f9ef 100%);
  }

  .report-card--off {
    border-color: rgba(156, 0, 6, 0.24);
    background: linear-gradient(180deg, #fff3f4 0%, #ffd9de 100%);
  }

  .report-card--annual {
    border-color: rgba(126, 87, 194, 0.26);
    background: linear-gradient(180deg, #faf6ff 0%, #eadfff 100%);
  }

  .report-card--off .report-preview,
  .report-card--annual .report-preview {
    background: rgba(255, 255, 255, 0.68);
  }

  .report-card--off .report-preview {
    border-color: rgba(156, 0, 6, 0.18);
  }

  .report-card--annual .report-preview {
    border-color: rgba(126, 87, 194, 0.18);
  }

  .report-card-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  .report-card-title {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }

  .report-card-name {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--ink);
  }

  .report-card-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 6px;
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--muted);
  }

  .report-card-shift {
    flex: none;
    padding: 1px 7px;
    border: 1px solid rgba(112, 173, 71, 0.28);
    border-radius: 999px;
    background: rgba(112, 173, 71, 0.1);
    color: var(--green-dark);
    font-weight: 500;
  }

  .report-card-shift--off {
    border-color: rgba(156, 0, 6, 0.24);
    background: #ffc7ce;
    color: #9c0006;
  }

  .report-card-shift--annual {
    border-color: rgba(91, 58, 138, 0.24);
    background: #e4d6ff;
    color: #5b3a8a;
  }

  .report-card-hint {
    min-width: 0;
  }

  .report-copy-wrap {
    display: inline-flex;
    flex: none;
  }

  /* 禁用时把鼠标事件交给外层包裹元素，保证悬停提示可以弹出 */
  .report-copy-wrap--disabled {
    cursor: not-allowed;
  }

  .report-copy-wrap--disabled .report-copy-btn {
    pointer-events: none;
  }

  .report-preview {
    margin: 14px 0 0;
    padding: 16px 18px;
    border: 1px solid rgba(112, 173, 71, 0.22);
    border-radius: var(--radius-md);
    background: linear-gradient(180deg, #fcfdfb 0%, #f4f9ef 100%);
    color: var(--ink);
    font-family: inherit;
    font-size: 13.5px;
    line-height: 1.9;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .report-preview--card {
    margin: 0;
    padding: 12px 13px;
    background: rgba(255, 255, 255, 0.72);
    font-size: 12.5px;
    line-height: 1.8;
  }

  @media (max-width: 900px) {
    .report-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 640px) {
    .report-grid {
      grid-template-columns: 1fr;
    }
  }

  /* 3D 跟随倾斜：由 src/lib/tilt.ts 给卡片加上 .tilt 并设置 CSS 变量，只动 transform 不引起重排 */
  .tilt {
    transform: perspective(var(--tilt-perspective, 1000px)) rotateX(var(--tilt-x, 0deg))
      rotateY(var(--tilt-y, 0deg));
    transition: transform var(--tilt-duration, 300ms) var(--tilt-easing, ease-out);
  }

  /* 系统开启「减少动态」时直接显示平的最终状态 */
  @media (prefers-reduced-motion: reduce) {
    .tilt {
      transform: none;
      transition: none;
    }
  }
</style>
