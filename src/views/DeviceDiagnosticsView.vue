<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAuth } from '../stores/auth'
import { listDeviceDiagnostics } from '../api/campusrelay'
import type { DeviceDiagnosticReport } from '../api/campusrelay'

const auth = useAuth()
const activeSchool = computed(() => auth.activeSchool.value)
const reports = ref<DeviceDiagnosticReport[]>([])
const loading = ref(false)
const loadError = ref('')

async function load() {
  if (!activeSchool.value) { reports.value = []; loading.value = false; return }
  loading.value = true; loadError.value = ''
  try { reports.value = (await listDeviceDiagnostics()).reports }
  catch (error) { loadError.value = error instanceof Error ? error.message : '加载诊断日志失败'; reports.value = [] }
  finally { loading.value = false }
}
watch(() => activeSchool.value?.school_id, load, { immediate: true })
function fmt(value: string) { return new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">DEVICE DIAGNOSTICS</div><h1>诊断日志</h1><p>查看当前学校教室设备最近一次上报的运行版本与诊断日志；设备连接、配置提交和运行期间会自动上报。</p></div>
    </section>
    <div v-if="!activeSchool" class="context-notice"><div><strong>还没有进入学校</strong><p>请先在页面顶部选择一所学校。</p></div></div>
    <section v-else class="content-card management-card">
      <div class="list-heading"><div><h3>{{ activeSchool.school_name }} · 设备诊断</h3><p>已上报 {{ reports.length }} 台设备</p></div><button class="ui-btn ui-btn-sm" type="button" :disabled="loading" @click="load">{{ loading ? '加载中…' : '刷新' }}</button></div>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
      <div v-if="loading && !reports.length" class="table-empty">正在加载诊断日志…</div>
      <div v-else-if="!reports.length" class="table-empty">还没有设备上报诊断日志。客户端连接后会自动上传。</div>
      <div v-else class="diagnostic-list">
        <article v-for="report in reports" :key="report.id" class="diagnostic-report">
          <header>
            <div><h3>{{ report.device_name }}</h3><p>{{ report.classroom_name || '未绑定班级' }} · 客户端 v{{ report.app_version || '未知' }} · {{ fmt(report.reported_at) }}</p></div>
            <span class="status-chip" :class="!report.classroom_name ? 'muted' : report.online ? 'approved' : 'rejected'"><span class="device-state-dot" :class="!report.classroom_name ? 'unbound' : report.online ? 'online' : 'offline'"></span>{{ !report.classroom_name ? '未绑定' : report.online ? '在线' : '离线' }}</span>
          </header>
          <details><summary>查看诊断日志</summary><pre class="diagnostic-log">{{ report.logs }}</pre></details>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.device-state-dot { display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:5px; background:#a2adbc; }
.device-state-dot.online { background:#27ad74; }
.device-state-dot.offline { background:#e55b5b; }
.device-state-dot.unbound { background:#a2adbc; }
</style>
