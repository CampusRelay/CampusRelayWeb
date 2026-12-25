<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useAuth } from '../stores/auth'
import { listSchoolOrdinaryUsers, removeSchoolOrdinaryUser, updateSchoolOrdinaryUserDisplayName } from '../api/campusrelay'
import type { SchoolOrdinaryUser } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import AppModal from '../components/AppModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'

const auth = useAuth()
const activeSchool = computed(() => auth.activeSchool.value)
const canManage = computed(() => auth.canManageSchool.value)
const users = ref<SchoolOrdinaryUser[]>([])
const query = ref('')
const loading = ref(false)
const loadError = ref('')
const editTarget = ref<SchoolOrdinaryUser | null>(null)
const editName = ref('')
const editSaving = ref(false)
const editError = ref('')
const deleteTarget = ref<SchoolOrdinaryUser | null>(null)
const acting = ref(false)
const roleLabels: Record<string, string> = { teacher: '教师', student: '学生' }

async function load() {
  if (!activeSchool.value || !canManage.value) { users.value = []; return }
  loading.value = true; loadError.value = ''
  try { users.value = (await listSchoolOrdinaryUsers(query.value.trim())).users }
  catch (error) { loadError.value = error instanceof Error ? error.message : '加载普通用户失败' }
  finally { loading.value = false }
}
watch(() => activeSchool.value?.school_id, load, { immediate: true })
onMounted(load)
function openEdit(user: SchoolOrdinaryUser) { editTarget.value = user; editName.value = user.display_name; editError.value = '' }
async function saveEdit() {
  if (!editTarget.value || editSaving.value) return
  const name = editName.value.trim()
  if (!name) { editError.value = '显示名称不能为空。'; return }
  editSaving.value = true; editError.value = ''
  try { await updateSchoolOrdinaryUserDisplayName(editTarget.value.id, name); notify('显示名称已修改'); editTarget.value = null; await load() }
  catch (error) { editError.value = error instanceof Error ? error.message : '修改显示名称失败' }
  finally { editSaving.value = false }
}
async function confirmDelete() {
  if (!deleteTarget.value || acting.value) return
  acting.value = true
  try { await removeSchoolOrdinaryUser(deleteTarget.value.id); notify('普通用户已从本校移除'); deleteTarget.value = null; await load() }
  catch (error) { notify(error instanceof Error ? error.message : '删除普通用户失败', 'error') }
  finally { acting.value = false }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">ORDINARY USERS</div><h1>普通用户管理</h1><p>管理当前学校的普通用户：只可修改显示名称（注册姓名）或移除账号；不会改动登录用户名与角色。</p></div>
    </section>
    <div v-if="!activeSchool" class="context-notice"><div><strong>还没有进入学校</strong><p>请先在页面顶部选择一所学校。</p></div></div>
    <div v-else-if="!canManage" class="context-notice"><div><strong>需要管理员权限</strong><p>普通用户管理仅对学校管理员、服务器管理员和最高管理员开放。</p></div></div>
    <section v-else class="content-card management-card">
      <div class="list-heading">
        <div><h3>{{ activeSchool.school_name }} · 普通用户</h3><p>共 {{ users.length }} 位 · 修改后显示名称会立即用于网页与通知</p></div>
        <form class="inline-search" @submit.prevent="load"><label class="search-box"><span>⌕</span><input v-model="query" placeholder="搜索姓名或登录账号" /></label><button class="ui-btn" type="submit" :disabled="loading">搜索</button></form>
      </div>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
      <div class="table-scroll"><table class="data-table">
        <thead><tr><th>用户</th><th>角色</th><th>状态</th><th>创建时间</th><th class="align-right">操作</th></tr></thead>
        <tbody>
          <tr v-if="loading && !users.length"><td colspan="5"><div class="table-empty">正在加载普通用户…</div></td></tr>
          <tr v-else-if="!users.length"><td colspan="5"><div class="table-empty">当前学校还没有普通用户</div></td></tr>
          <tr v-for="user in users" :key="user.id">
            <td><div class="entity-cell"><span class="entity-avatar">{{ user.display_name.slice(0, 1) }}</span><div><strong>{{ user.display_name }}</strong><small class="mono">@{{ user.username }}</small></div></div></td>
            <td>{{ roleLabels[user.membership_role] || user.membership_role }}</td>
            <td><span class="status-chip" :class="user.status === 'active' ? 'approved' : 'rejected'">{{ user.status === 'active' ? '正常' : '已停用' }}</span></td>
            <td>{{ new Date(user.created_at).toLocaleDateString('zh-CN') }}</td>
            <td><div class="row-actions"><button class="ui-btn ui-btn-sm" type="button" @click="openEdit(user)">修改显示名称</button><button class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="deleteTarget = user">删除用户</button></div></td>
          </tr>
        </tbody>
      </table></div>
    </section>
    <AppModal v-if="editTarget" title="修改普通用户显示名称" :subtitle="`@${editTarget.username} · 只修改显示名称，登录账号不变。`" @close="editTarget = null">
      <div v-if="editError" class="ui-alert error">{{ editError }}</div>
      <label class="ui-field"><span>显示名称</span><input v-model="editName" maxlength="100" placeholder="请输入显示名称" /></label>
      <template #footer><button class="ui-btn" type="button" :disabled="editSaving" @click="editTarget = null">取消</button><button class="ui-btn ui-btn-primary" type="button" :disabled="editSaving || !editName.trim()" @click="saveEdit">{{ editSaving ? '正在保存…' : '保存名称' }}</button></template>
    </AppModal>
    <ConfirmModal :open="!!deleteTarget" title="删除这个普通用户？" :message="`将「${deleteTarget?.display_name || ''}」(@${deleteTarget?.username || ''}) 从本校移除；该账号的所有登录会话会立即失效，历史记录保留。`" confirm-text="确认删除" danger :loading="acting" @confirm="confirmDelete" @cancel="deleteTarget = null" />
  </div>
</template>
