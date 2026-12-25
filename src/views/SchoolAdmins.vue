<script setup lang="ts">
import { passwordError } from '../utils/passwordPolicy'
import { computed, onMounted, reactive, ref } from 'vue'
import { addSchoolAdmin, listSchoolAdmins, removeSchoolAdmin, updateSchoolAdmin } from '../api/campusrelay'
import type { SchoolAdmin } from '../api/campusrelay'
import { listSchools } from '../api/schools'
import type { School } from '../stores/schools'
import { notify } from '../composables/useToast'
import AppModal from '../components/AppModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'

const admins = ref<SchoolAdmin[]>([])
const schools = ref<School[]>([])
const loading = ref(false)
const loadError = ref('')
const searchKeyword = ref('')
const schoolFilter = ref<'' | number>('')
const activeSchools = computed(() => schools.value.filter((school) => school.status === '正常'))
const filteredAdmins = computed(() => {
  const keyword = searchKeyword.value.trim().toLowerCase()
  return admins.value.filter((item) => {
    if (schoolFilter.value !== '' && item.school_id !== schoolFilter.value) return false
    if (!keyword) return true
    return `${item.display_name} ${item.username} ${item.school_name} ${item.school_code}`.toLowerCase().includes(keyword)
  })
})
const countBySchool = computed(() => {
  const counts = new Map<number, number>()
  for (const item of admins.value) counts.set(item.school_id, (counts.get(item.school_id) || 0) + 1)
  return counts
})
const coveredSchoolCount = computed(() => countBySchool.value.size)
function canRemove(item: SchoolAdmin) { return (countBySchool.value.get(item.school_id) || 0) > 1 }
function roleLabel(role: string) { return role === 'owner' ? '学校初始管理员' : '学校管理员' }
function fmt(value: string) { return new Date(value).toLocaleDateString('zh-CN') }

async function load() {
  loading.value = true; loadError.value = ''
  try {
    const [adminData, schoolData] = await Promise.all([listSchoolAdmins(), listSchools()])
    admins.value = adminData.admins; schools.value = schoolData
  } catch (error) { loadError.value = error instanceof Error ? error.message : '加载学校管理员失败' }
  finally { loading.value = false }
}
onMounted(load)

const addOpen = ref(false)
const addError = ref('')
const saving = ref(false)
const addForm = reactive<{ school_id: number | ''; username: string; display_name: string; password: string }>({ school_id: '', username: '', display_name: '', password: '' })
function openAdd() {
  Object.assign(addForm, { school_id: '', username: '', display_name: '', password: '' })
  addError.value = ''; addOpen.value = true
}
async function saveAdd() {
  if (saving.value) return
  if (!addForm.school_id) { addError.value = '请选择所属学校。'; return }
  if (addForm.username.trim().length < 3) { addError.value = '登录账号至少需要 3 个字符。'; return }
  if (addForm.password && passwordError(addForm.password)) { addError.value = passwordError(addForm.password); return }
  saving.value = true; addError.value = ''
  try {
    const data = await addSchoolAdmin({
      school_id: Number(addForm.school_id),
      username: addForm.username.trim(),
      display_name: addForm.display_name.trim() || undefined,
      password: addForm.password || undefined,
    })
    notify(data.message || '学校管理员已添加')
    addOpen.value = false; await load()
  } catch (error) { addError.value = error instanceof Error ? error.message : '添加学校管理员失败' }
  finally { saving.value = false }
}

const editOpen = ref(false)
const editError = ref('')
const editing = ref<SchoolAdmin | null>(null)
const editForm = reactive({ username: '', display_name: '', password: '' })
function openEdit(item: SchoolAdmin) {
  editing.value = item
  editForm.username = item.username; editForm.display_name = item.display_name; editForm.password = ''
  editError.value = ''; editOpen.value = true
}
async function saveEdit() {
  if (saving.value) return
  const current = editing.value
  if (!current) return
  if (editForm.username.trim().length < 3) { editError.value = '登录账号至少需要 3 个字符。'; return }
  if (!editForm.display_name.trim()) { editError.value = '请填写显示名称。'; return }
  if (editForm.password && passwordError(editForm.password)) { editError.value = passwordError(editForm.password); return }
  saving.value = true; editError.value = ''
  try {
    const payload: { username: string; display_name: string; password?: string } = { username: editForm.username.trim(), display_name: editForm.display_name.trim() }
    if (editForm.password) payload.password = editForm.password
    const data = await updateSchoolAdmin(current.membership_id, payload)
    notify(data.message || '学校管理员信息已更新')
    editOpen.value = false; editing.value = null; await load()
  } catch (error) { editError.value = error instanceof Error ? error.message : '修改学校管理员失败' }
  finally { saving.value = false }
}

const removeTarget = ref<SchoolAdmin | null>(null)
const removing = ref(false)
async function confirmRemove() {
  if (!removeTarget.value || removing.value) return
  removing.value = true
  try {
    await removeSchoolAdmin(removeTarget.value.membership_id)
    notify('已删除学校管理员身份，账号本身仍然保留', 'info')
    removeTarget.value = null; await load()
  } catch (error) { notify(error instanceof Error ? error.message : '删除学校管理员失败', 'error') }
  finally { removing.value = false }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">SCHOOL ADMINISTRATORS</div><h1>学校管理员</h1><p>由服务器管理员和最高管理员统一管理各所学校的学校管理员，支持添加、修改与删除。每所学校至少保留一名学校管理员。</p></div>
      <button class="primary-button" type="button" @click="openAdd"><span>＋</span>添加学校管理员</button>
    </section>

    <div class="ui-alert info"><span><strong>权限说明：</strong>学校管理员负责管理本校的班级、设备、成员与消息；这里可以管理不同学校的管理员，但不能删除每所学校的最后一名管理员。</span></div>
    <section class="mini-stats">
      <div><span>学校管理员</span><strong>{{ admins.length }}</strong></div>
      <div><span>覆盖学校</span><strong>{{ coveredSchoolCount }}</strong></div>
      <div><span>平台学校数</span><strong>{{ schools.length }}</strong></div>
    </section>

    <section class="content-card management-card">
      <div class="list-heading">
        <div><h3>学校管理员列表</h3><p>显示 {{ filteredAdmins.length }} 名 · 按学校查看和管理</p></div>
        <div class="list-tools">
          <UiSelect v-model="schoolFilter" aria-label="按学校筛选" :options="[{ value: '', label: '全部学校' }, ...schools.map(school => ({ value: school.id, label: school.name }))]" @change="load" />
          <label class="search-box"><span>⌕</span><input v-model="searchKeyword" placeholder="搜索姓名、账号或学校" /></label>
          <button class="ui-btn ui-btn-sm" type="button" :disabled="loading" @click="load">{{ loading ? '加载中…' : '刷新' }}</button>
        </div>
      </div>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
      <div class="table-scroll"><table class="data-table">
        <thead><tr><th>管理员</th><th>所属学校</th><th>身份</th><th>加入时间</th><th class="align-right">操作</th></tr></thead>
        <tbody>
          <tr v-if="loading && !admins.length"><td colspan="5"><div class="table-empty">正在加载学校管理员…</div></td></tr>
          <tr v-else-if="!filteredAdmins.length"><td colspan="5"><div class="table-empty">当前筛选下没有学校管理员。</div></td></tr>
          <tr v-for="item in filteredAdmins" :key="item.membership_id">
            <td><div class="entity-cell"><span class="entity-avatar">{{ item.display_name.slice(0, 1) }}</span><div><strong>{{ item.display_name }}</strong><small class="mono">@{{ item.username }}</small><small v-if="item.user_status !== 'active'" class="cell-note">账号已停用</small></div></div></td>
            <td><strong>{{ item.school_name }}</strong><small class="mono cell-note">{{ item.school_code }}</small></td>
            <td><span class="status-chip" :class="item.role === 'owner' ? 'pending' : 'info'">{{ roleLabel(item.role) }}</span></td>
            <td>{{ fmt(item.joined_at) }}</td>
            <td><div class="row-actions"><button class="ui-btn ui-btn-sm" type="button" @click="openEdit(item)">修改</button><button v-if="canRemove(item)" class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="removeTarget = item">删除</button><span v-else class="cell-note">至少保留一名</span></div></td>
          </tr>
        </tbody>
      </table></div>
    </section>

    <AppModal v-if="addOpen" title="添加学校管理员" subtitle="填写已有用户名可以直接提升为该校的学校管理员；填写显示名称和密码则会创建新账号。" @close="addOpen = false">
      <div v-if="addError" class="ui-alert error">{{ addError }}</div>
      <label class="ui-field"><span>所属学校</span><UiSelect v-model="addForm.school_id" placeholder="请选择学校" :options="activeSchools.map(school => ({ value: school.id, label: school.name + ' · ' + school.code }))" aria-label="所属学校" /></label>
      <label class="ui-field"><span>登录账号</span><input v-model="addForm.username" maxlength="32" autocomplete="off" placeholder="已有用户名或新管理员用户名" /></label>
      <div class="ui-form-grid two"><label class="ui-field"><span>显示名称</span><input v-model="addForm.display_name" maxlength="100" placeholder="创建新账号时填写" /></label><label class="ui-field"><span>初始密码</span><input v-model="addForm.password" type="password" maxlength="256" autocomplete="new-password" placeholder="创建新账号时至少 6 位，同时包含英文字母和数字" /></label></div>
      <p class="form-hint">如果账号已存在，会保留原密码与姓名，只在选定学校新增学校管理员身份；如果是新账号，显示名称和至少 6 位、同时包含英文字母和数字的密码为必填。</p>
      <template #footer><button class="ui-btn" type="button" :disabled="saving" @click="addOpen = false">取消</button><button class="ui-btn ui-btn-primary" type="button" :disabled="saving" @click="saveAdd">{{ saving ? '正在添加…' : '添加学校管理员' }}</button></template>
    </AppModal>

    <AppModal v-if="editOpen && editing" :title="`修改学校管理员`" :subtitle="`${editing.school_name} · @${editing.username}`" @close="editOpen = false">
      <div v-if="editError" class="ui-alert error">{{ editError }}</div>
      <label class="ui-field"><span>登录账号</span><input v-model="editForm.username" maxlength="32" autocomplete="off" /></label>
      <label class="ui-field"><span>显示名称</span><input v-model="editForm.display_name" maxlength="100" /></label>
      <label class="ui-field"><span>新密码（可选）</span><input v-model="editForm.password" type="password" maxlength="256" autocomplete="new-password" placeholder="不修改请留空；填写则至少 6 位，同时包含英文字母和数字" /></label>
      <p class="form-hint">修改密码后，该管理员现有的登录会话会立即失效，需要重新登录。</p>
      <template #footer><button class="ui-btn" type="button" :disabled="saving" @click="editOpen = false">取消</button><button class="ui-btn ui-btn-primary" type="button" :disabled="saving" @click="saveEdit">{{ saving ? '正在保存…' : '保存修改' }}</button></template>
    </AppModal>

    <ConfirmModal :open="!!removeTarget" title="删除这个学校管理员？" :message="`将删除「${removeTarget?.display_name || ''}」在「${removeTarget?.school_name || ''}」的学校管理员身份。账号本身不会删除，其他学校身份也不受影响。`" confirm-text="确认删除" danger :loading="removing" @confirm="confirmRemove" @cancel="removeTarget = null" />
  </div>
</template>
