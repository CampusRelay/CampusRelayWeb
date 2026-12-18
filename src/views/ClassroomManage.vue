<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAuth } from '../stores/auth'
import { listClassrooms } from '../api/campusrelay'
import type { Classroom } from '../api/campusrelay'
import { notify } from '../composables/useToast'

const auth = useAuth()
const activeSchool = computed(() => auth.activeSchool.value)
const classrooms = ref<Classroom[]>([])
const loading = ref(false)
const loadError = ref('')
const searchText = ref('')
const showInactive = ref(true)
const visibleClassrooms = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return classrooms.value.filter((item) => (showInactive.value || item.status === 'active') && (!keyword || `${item.name} ${item.grade || ''} ${item.code}`.toLowerCase().includes(keyword)))
})
const activeCount = computed(() => classrooms.value.filter((item) => item.status === 'active').length)
const inactiveCount = computed(() => classrooms.value.length - activeCount.value)

async function load() {
  if (!activeSchool.value) { classrooms.value = []; loading.value = false; return }
  loading.value = true; loadError.value = ''
  try { classrooms.value = (await listClassrooms(true)).classrooms }
  catch (error) { loadError.value = error instanceof Error ? error.message : '加载班级失败'; classrooms.value = [] }
  finally { loading.value = false }
}
watch(() => activeSchool.value?.school_id, load, { immediate: true })
function fmt(value?: string | null) { return value ? new Date(value).toLocaleDateString('zh-CN') : '—' }
async function copyCode(code: string) {
  try { await navigator.clipboard.writeText(code); notify('班级代码已复制') }
  catch { notify('复制失败，请手动选中复制', 'error') }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">CLASSROOMS</div><h1>班级管理</h1><p>查看班级列表和班级代码。班级由教室客户端在设置中提交学校和班级名称后自动添加。</p></div>
    </section>
    <div v-if="!activeSchool" class="context-notice"><div><strong>还没有进入学校</strong><p>请在页面顶部的「学校工作台」下拉框选择一所学校。</p></div></div>
    <template v-else>
      <div class="ui-alert info"><span>班级管理为只读模式：客户端提交配置后会自动添加到对应学校的班级列表，网页端不再提供新增、编辑或停用操作。</span></div>
      <section class="mini-stats"><div><span>班级总数</span><strong>{{ classrooms.length }}</strong></div><div><span>启用中</span><strong>{{ activeCount }}</strong></div><div><span>已停用</span><strong>{{ inactiveCount }}</strong></div></section>
      <section class="content-card management-card">
        <div class="list-heading">
          <div><h3>{{ activeSchool.school_name }} · 班级列表</h3><p>显示 {{ visibleClassrooms.length }} 个班级 · 只读</p></div>
          <div class="list-tools"><label class="search-box"><span>⌕</span><input v-model="searchText" placeholder="搜索班级名称、年级或代码" /></label><label class="check-label"><input v-model="showInactive" type="checkbox" /> 显示已停用</label></div>
        </div>
        <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
        <div class="table-scroll"><table class="data-table">
          <thead><tr><th>班级</th><th>班级代码</th><th>年级</th><th>状态</th><th>创建时间</th></tr></thead>
          <tbody>
            <tr v-if="loading && !classrooms.length"><td colspan="5"><div class="table-empty">正在加载班级…</div></td></tr>
            <tr v-else-if="!visibleClassrooms.length"><td colspan="5"><div class="table-empty">暂无符合条件的班级，请在教室客户端设置中提交学校和班级名称。</div></td></tr>
            <tr v-for="item in visibleClassrooms" :key="item.id">
              <td><div class="entity-cell"><span class="entity-avatar square">{{ item.name.slice(0, 1) }}</span><div><strong>{{ item.name }}</strong><small class="mono">{{ item.code }}</small></div></div></td>
              <td><button class="copy-code" type="button" title="复制班级代码" @click="copyCode(item.code)">{{ item.code.slice(0, 16) }}… <span>复制</span></button></td>
              <td>{{ item.grade || '—' }}</td><td><span class="status-chip" :class="item.status === 'active' ? 'approved' : 'muted'">{{ item.status === 'active' ? '启用中' : '已停用' }}</span></td><td>{{ fmt(item.created_at) }}</td>
            </tr>
          </tbody>
        </table></div>
      </section>
    </template>
  </div>
</template>
