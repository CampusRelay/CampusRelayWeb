<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { listAuditLogs } from '../api/campusrelay'
import type { AuditLog } from '../api/campusrelay'

const logs = ref<AuditLog[]>([])
const query = ref('')
const category = ref('')
const loading = ref(false)
const loadError = ref('')
const categories = ['学校', '学校管理员', '服务器管理员', '账号', '审核', '班级', '设备', '消息']

async function load() {
  loading.value = true; loadError.value = ''
  try { logs.value = (await listAuditLogs(query.value.trim(), category.value)).logs }
  catch (error) { loadError.value = error instanceof Error ? error.message : '加载操作审计日志失败' }
  finally { loading.value = false }
}
onMounted(load)
function fmt(value: string) { return new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">OPERATION AUDIT</div><h1>操作审计日志</h1><p>记录管理员对学校、班级、设备、消息、账号与审核的操作。平台管理员可查看全部，学校管理员仅可查看当前学校。</p></div>
    </section>
    <section class="content-card management-card">
      <div class="list-heading">
        <div><h3>操作记录</h3><p>当前显示 {{ logs.length }} 条</p></div>
        <form class="inline-search" @submit.prevent="load">
          <select v-model="category" class="filter-select" aria-label="按操作类别筛选" @change="load"><option value="">全部类别</option><option v-for="item in categories" :key="item" :value="item">{{ item }}</option></select>
          <label class="search-box"><span>⌕</span><input v-model="query" placeholder="搜索操作人、详情或学校" /></label>
          <button class="ui-btn" type="submit" :disabled="loading">搜索</button>
        </form>
      </div>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>时间</th><th>操作人</th><th>类别</th><th>动作</th><th>详情</th><th>学校</th></tr></thead>
          <tbody>
            <tr v-if="loading && !logs.length"><td colspan="6"><div class="table-empty">正在加载操作审计日志…</div></td></tr>
            <tr v-else-if="!logs.length"><td colspan="6"><div class="table-empty">没有匹配的操作记录</div></td></tr>
            <tr v-for="item in logs" :key="item.id">
              <td>{{ fmt(item.created_at) }}</td>
              <td>{{ item.actor_name }}</td>
              <td><span class="status-chip info">{{ item.category }}</span></td>
              <td>{{ item.action }}</td>
              <td>{{ item.detail }}</td>
              <td>{{ item.school_name || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
