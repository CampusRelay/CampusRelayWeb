<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { deletePlatformOrdinaryUser, listPlatformUsers, updatePlatformUserDisplayName, updatePlatformUserStatus } from '../api/campusrelay'
import type { PlatformUser, PlatformUserCategory } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import ConfirmModal from '../components/ConfirmModal.vue'
import AppModal from '../components/AppModal.vue'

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
const editTarget = ref<PlatformUser | null>(null); const editName = ref(''); const editSaving = ref(false); const editError = ref(''); const deleteTarget = ref<PlatformUser | null>(null)
function isOrdinaryUser(user: PlatformUser) { return !user.is_platform_admin && !user.memberships.some(item => item.status === 'active' && ['owner', 'admin'].includes(item.role)) }
function openEdit(user: PlatformUser) { editTarget.value = user; editName.value = user.display_name; editError.value = '' }
async function saveEdit() {
  if (!editTarget.value || editSaving.value) return
  const name = editName.value.trim()
  if (!name) { editError.value = '显示名称不能为空。'; return }
  editSaving.value = true; editError.value = ''
  try { await updatePlatformUserDisplayName(editTarget.value.id, name); notify('显示名称已修改'); editTarget.value = null; await load() }
  catch (error) { editError.value = error instanceof Error ? error.message : '修改显示名称失败' }
  finally { editSaving.value = false }
}
async function confirmDelete() {
  if (!deleteTarget.value || acting.value) return
  acting.value = true
  try { await deletePlatformOrdinaryUser(deleteTarget.value.id); notify('普通用户已删除'); deleteTarget.value = null; await load() }
  catch (error) { notify(error instanceof Error ? error.message : '删除普通用户失败', 'error') }
  finally { acting.value = false }
}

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
        <form class="inline-search" @submit.prevent="load"><UiSelect v-model="category" class="filter-select" aria-label="按账号类别筛选" title="三个分类不含学校 owner 和最高管理员" :options="categoryOptions.map(option => ({ value: option.value, label: option.label }))" @change="load" /><label class="search-box"><span>⌕</span><input v-model="query" placeholder="搜索姓名或登录账号" /></label><button class="ui-btn" type="submit" :disabled="loading">搜索</button></form>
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
                <button v-if="isOrdinaryUser(user)" class="ui-btn ui-btn-sm" type="button" @click="openEdit(user)">修改显示名称</button>
                <button v-if="isOrdinaryUser(user)" class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="deleteTarget = user">删除用户</button>
                <span v-if="user.is_platform_admin" class="cell-note">由最高管理员管理</span>
              </div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <AppModal v-if="editTarget" title="修改普通用户显示名称" :subtitle="`@${editTarget.username} · 只修改显示名称，登录账号不变。`" @close="editTarget = null">
      <div v-if="editError" class="ui-alert error">{{ editError }}</div>
      <label class="ui-field"><span>显示名称</span><input v-model="editName" maxlength="100" placeholder="请输入显示名称" /></label>
      <template #footer><button class="ui-btn" type="button" :disabled="editSaving" @click="editTarget = null">取消</button><button class="ui-btn ui-btn-primary" type="button" :disabled="editSaving || !editName.trim()" @click="saveEdit">{{ editSaving ? '正在保存…' : '保存名称' }}</button></template>
    </AppModal>
    <ConfirmModal :open="!!deleteTarget" title="删除这个普通用户？" :message="`删除「${deleteTarget?.display_name || ''}」(@${deleteTarget?.username || ''}) 后，该账号将不能再登录，现有会话立即失效；历史投递和审计记录保留。`" confirm-text="确认删除" danger :loading="acting" @confirm="confirmDelete" @cancel="deleteTarget = null" />
    <ConfirmModal :open="!!target" :title="target?.status === 'active' ? '停用这个账号？' : '重新启用这个账号？'" :message="target?.status === 'active' ? `停用「${target?.display_name}」后，该账号将不能登录，现有会话也会立即失效。` : `启用「${target?.display_name}」后，该账号可以重新登录。`" :confirm-text="target?.status === 'active' ? '确认停用' : '确认启用'" :danger="target?.status === 'active'" :loading="acting" @confirm="confirmToggle" @cancel="target = null" />
  </div>
</template>