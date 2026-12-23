<template>
  <n-card class="panel report-panel" :bordered="false">
    <template #header>
      <div>
        <h2 class="result-title">工作汇报</h2>
        <p class="report-tip">
          选择客服与班次，班次按今日排班自动匹配且可手动修改，自动填充服务量、参评率、满意度与不满意个数
        </p>
      </div>
    </template>
    <template #header-extra>
      <n-button type="primary" @click="copyReportText">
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
        复制文本
      </n-button>
    </template>
    <div class="report-controls">
      <n-select
        v-model:value="reportName"
        class="report-select"
        placeholder="选择客服"
        :options="nameOptions"
      />
      <n-select
        v-model:value="reportShift"
        class="report-select report-select--shift"
        :options="SHIFT_OPTIONS"
        :placeholder="shiftPlaceholder"
        :disabled="shiftSelectDisabled"
      />
      <span v-if="shiftHint" class="report-shift-hint">{{ shiftHint }}</span>
    </div>
    <pre class="report-preview">{{ reportText }}</pre>
  </n-card>
</template>

<script setup lang="ts">
  import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
  import { NButton, NCard, NSelect, useMessage } from 'naive-ui'
  import { buildReportText } from '../lib/report'
  import { formatScheduleDate, getScheduledShift, isWorkShift } from '../lib/schedule'
  import type { PersonStat } from '../lib/stats'

  const props = defineProps<{ people: PersonStat[] }>()

  const message = useMessage()
  const SHIFT_OPTIONS = [
    { label: 'A 班', value: 'A' },
    { label: 'C 班', value: 'C' },
    { label: 'D 班', value: 'D' },
  ]
  // 默认选中的客服，名单中不存在时回退到第一位
  const DEFAULT_NAME = '张横舟'
  const reportName = ref('')
  const reportShift = ref<string | null>('A')
  // 当前日期：跨天驻留页面时自动刷新，避免汇报标题停留在旧日期
  const today = ref(new Date())
  let todayTimer: ReturnType<typeof setInterval> | null = null

  const nameOptions = computed(() =>
    props.people.map(person => ({ label: person.name, value: person.name })),
  )
  const currentPerson = computed(
    () => props.people.find(person => person.name === reportName.value) ?? null,
  )
  const reportText = computed(() =>
    buildReportText(currentPerson.value, reportShift.value, today.value),
  )
  const todayKey = computed(() => formatScheduleDate(today.value))
  const scheduledShift = computed(() =>
    reportName.value ? getScheduledShift(reportName.value, today.value) : null,
  )
  const shiftAutoMatched = computed(
    () => isWorkShift(scheduledShift.value) && reportShift.value === scheduledShift.value,
  )
  // 休 / 节 / 年等非工作班次时清空并禁用班次选择，下拉框占位展示当日排班状态
  const shiftPlaceholder = computed(() => {
    const raw = scheduledShift.value
    return raw && !isWorkShift(raw) ? raw : '选择班次'
  })
  const shiftSelectDisabled = computed(
    () => !!scheduledShift.value && !isWorkShift(scheduledShift.value),
  )
  const shiftHint = computed(() => {
    if (!reportName.value) return ''
    const raw = scheduledShift.value
    if (!raw) return '今日未查到排班，保留手动选择'
    if (isWorkShift(raw)) {
      if (!reportShift.value) return '今日排班：' + raw + ' 班，请手动选择班次'
      return shiftAutoMatched.value
        ? '今日排班：' + raw + ' 班，已自动选择'
        : '今日排班：' + raw + ' 班，当前为手动选择'
    }
    return '今日排班：' + raw + '，无需选择班次'
  })

  // 切换客服或跨天时按班表重新匹配；同一客服同一天内的手动选择不会被覆盖
  watch(
    [reportName, todayKey],
    ([name]) => {
      if (!name) return
      const raw = getScheduledShift(name, today.value)
      if (isWorkShift(raw)) {
        reportShift.value = raw
      } else if (raw) {
        reportShift.value = null
      }
    },
    { immediate: true },
  )

  // 名单变化时保证当前选中的客服仍然存在，否则优先选中默认客服
  watch(
    () => props.people,
    people => {
      if (people.some(person => person.name === reportName.value)) return
      const preferred = people.find(person => person.name === DEFAULT_NAME)
      reportName.value = preferred?.name ?? people[0]?.name ?? ''
    },
    { immediate: true },
  )

  function refreshToday() {
    const now = new Date()
    if (today.value.toDateString() !== now.toDateString()) today.value = now
  }

  onMounted(() => {
    todayTimer = setInterval(refreshToday, 60_000)
  })

  onUnmounted(() => {
    if (todayTimer) clearInterval(todayTimer)
  })

  async function copyReportText() {
    try {
      // 复制前再校准一次日期，确保跨天瞬间复制到的也是当天
      refreshToday()
      if (!navigator.clipboard) throw new Error('浏览器不支持复制文本')
      await navigator.clipboard.writeText(reportText.value)
      message.success('汇报文本已复制，可直接粘贴使用')
    } catch (error) {
      console.error('复制汇报文本失败', error)
      message.error('复制失败，请手动选中文本复制')
    }
  }
</script>
