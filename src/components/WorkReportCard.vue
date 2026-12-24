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
    <div class="report-grid">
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
          <n-button
            class="report-copy-btn"
            size="small"
            secondary
            type="primary"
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
        </div>
        <pre class="report-preview report-preview--card">{{ card.reportText }}</pre>
      </article>
    </div>
  </n-card>
</template>

<script setup lang="ts">
  import { computed, onMounted, onUnmounted, ref } from 'vue'
  import { NButton, NCard, useMessage } from 'naive-ui'
  import { ROSTER } from '../lib/constants'
  import { buildReportText } from '../lib/report'
  import { getScheduledShift, isWorkShift } from '../lib/schedule'
  import type { WorkShift } from '../lib/schedule'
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

  function resolveScheduledShift(name: string, date: Date): ShiftMatch {
    const raw = getScheduledShift(name, date)
    return { raw, workShift: isWorkShift(raw) ? raw : null }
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
        reportText: buildReportText(person, workShift, today.value),
      }
    }),
  )

  function refreshToday(now: Date = new Date()) {
    if (today.value.toDateString() !== now.toDateString()) today.value = now
  }

  onMounted(() => {
    todayTimer = setInterval(() => refreshToday(), 60_000)
  })

  onUnmounted(() => {
    if (todayTimer) clearInterval(todayTimer)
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
