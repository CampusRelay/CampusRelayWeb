<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { listPlatformUsers, updatePlatformUserStatus } from '../api/campusrelay'
import type { PlatformUser, PlatformUserCategory } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import ConfirmModal from '../components/ConfirmModal.vue'

const users = ref<PlatformUser[]>([])
const query = ref('')
const category = ref<PlatformUserCategory>('all')
const categoryOptions: { value: PlatformUserCategory; label: string }[] = [
  { value: 'all', label: '全部账号' },
  { value: 'server_admin', label: '服务器管理员' },
  { value: 'school_admin', label: '学校管理员' },
  { value: 'ordinary', label: '普通用户' },
]
const loading = ref(false)
const loadError = ref('')
const target = ref<PlatformUser | null>(null)
const acting = ref(false)
const roleLabels: Record<string, string> = { owner: '学校管理员', admin: '学校管理员', teacher: '教师', student: '学生' }

async function load() {
  loading.value = true; loadError.value = ''
  try { users.value = (await listPlatformUsers(query.value.trim(), category.value)).users }
  catch (error) { loadError.value = error instanceof Error ? error.message : '加载账号失败' }
  finally { loading.value = false }
}
onMounted(load)
function fmt(value: string) { return new Date(value).toLocaleDateString('zh-CN') }
function askToggle(user: PlatformUser) { target.value = user }
async function confirmToggle() {
  if (!target.value || acting.value) return
  acting.value = true
  const user = target.value
  const next = user.status === 'active' ? 'inactive' : 'active'
  try {
    await updatePlatformUserStatus(user.id, next)
    notify(next === 'active' ? '账号已启用' : '账号已停用，相关会话会失效')
    target.value = null; await load()
  } catch (error) { notify(error instanceof Error ? error.message : '更新账号状态失败', 'error') }
  finally { acting.value = false }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">ACCOUNTS</div><h1>账号管理</h1><p>查看平台账号、所属学校与身份。服务器管理员的添加和移除由最高管理员在「服务器管理员」页面管理。</p></div>
    </section>

    <section class="content-card management-card">
      <div class="list-heading">
        <div><h3>平台账号</h3><p>当前结果 {{ users.length }} 个账号</p></div>
        <form class="inline-search" @submit.prevent="load"><select v-model="category" class="filter-select" aria-label="按账号类别筛选" title="三个分类不含学校 owner 和最高管理员" @change="load"><option v-for="option in categoryOptions" :key="option.value" :value="option.value">{{ option.label }}</option></select><label class="search-box"><span>⌕</span><input v-model="query" placeholder="搜索姓名或登录账号" /></label><button class="ui-btn" type="submit" :disabled="loading">搜索</button></form>
      </div>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>账号</th><th>平台身份</th><th>所属学校与角色</th><th>状态</th><th>创建时间</th><th class="align-right">操作</th></tr></thead>
          <tbody>
            <tr v-if="loading && !users.length"><td colspan="6"><div class="table-empty">正在加载账号…</div></td></tr>
            <tr v-else-if="!users.length"><td colspan="6"><div class="table-empty">没有匹配的账号</div></td></tr>
            <tr v-for="user in users" :key="user.id">
              <td><div class="entity-cell"><span class="entity-avatar">{{ user.display_name.slice(0, 1) }}</span><div><strong>{{ user.display_name }}</strong><small class="mono">@{{ user.username }}</small></div></div></td>
              <td><span v-if="user.is_super_admin" class="status-chip pending">最高管理员</span><span v-else-if="user.is_platform_admin" class="status-chip info">服务器管理员</span><span v-else class="cell-note">普通用户</span></td>
              <td><div v-if="user.memberships.length" class="membership-list"><span v-for="item in user.memberships" :key="item.school_id" class="membership-pill">{{ item.school_name }} · {{ roleLabels[item.role] || item.role }}<small v-if="item.status !== 'active'">（已停用）</small></span></div><span v-else class="cell-note">—</span></td>
              <td><span class="status-chip" :class="user.status === 'active' ? 'approved' : 'rejected'">{{ user.status === 'active' ? '正常' : '已停用' }}</span></td>
              <td>{{ fmt(user.created_at) }}</td>
              <td><div class="row-actions">
                <button v-if="!user.is_platform_admin" class="ui-btn ui-btn-sm" :class="user.status === 'active' ? 'ui-btn-danger-ghost' : 'ui-btn-primary'" type="button" @click="askToggle(user)">{{ user.status === 'active' ? '停用' : '启用' }}</button>
                <span v-else class="cell-note">由最高管理员管理</span>
              </div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <ConfirmModal :open="!!target" :title="target?.status === 'active' ? '停用这个账号？' : '重新启用这个账号？'" :message="target?.status === 'active' ? `停用「${target?.display_name}」后，该账号将不能登录，现有会话也会立即失效。` : `启用「${target?.display_name}」后，该账号可以重新登录。`" :confirm-text="target?.status === 'active' ? '确认停用' : '确认启用'" :danger="target?.status === 'active'" :loading="acting" @confirm="confirmToggle" @cancel="target = null" />
  </div>
</template>