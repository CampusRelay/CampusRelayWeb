<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  approveClassroomCreation, approveSchoolRegistration, approveTeacherRegistration,
  listClassroomCreationRequests, listSchoolRegistrationRequests, listTeacherRegistrations,
  rejectClassroomCreation, rejectSchoolRegistration, rejectTeacherRegistration,
} from '../api/campusrelay'
import type { ClassroomCreationRequest, SchoolRegistrationRequest, TeacherRegistration } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import AppModal from '../components/AppModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'

type Tab = 'teacher' | 'classroom' | 'school'
type ActionTarget = { kind: Tab; requestId: string; label: string }
const tab = ref<Tab>('teacher')
const statusFilter = ref('pending')
const loading = ref(true)
const loadError = ref('')
const teachers = ref<TeacherRegistration[]>([])
const classrooms = ref<ClassroomCreationRequest[]>([])
const schoolRequests = ref<SchoolRegistrationRequest[]>([])
const acting = ref(false)
const confirmTarget = ref<ActionTarget | null>(null)
const rejectTarget = ref<ActionTarget | null>(null)
const rejectReason = ref('')

const kindLabels: Record<Tab, string> = { teacher: '教师注册', classroom: '班级创建', school: '学校注册' }
const tabTitles: Record<Tab, string> = { teacher: '教师注册申请', classroom: '班级创建申请', school: '学校注册申请' }
const currentRows = computed(() => {
  if (tab.value === 'teacher') return teachers.value
  if (tab.value === 'classroom') return classrooms.value
  return schoolRequests.value
})
const currentTitle = computed(() => tabTitles[tab.value])
const statusLabel: Record<string, string> = { pending: '待审核', auto_approved: '自动通过', approved: '已通过', rejected: '已拒绝' }
const confirmMessage = computed(() => {
  const target = confirmTarget.value
  if (!target) return ''
  if (target.kind === 'teacher') return `通过「${target.label}」的教师注册申请后，会立即创建教师账号并加入对应学校。`
  if (target.kind === 'classroom') return `通过「${target.label}」的班级创建申请后，会立即创建对应班级。`
  return `通过「${target.label}」的学校注册申请后，会创建学校、生成学校注册码，并把申请人设为学校管理员。`
})
function fmt(value: string) { return new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }

async function load() {
  loading.value = true; loadError.value = ''
  try {
    const schoolPromise = statusFilter.value === 'auto_approved'
      ? Promise.resolve({ requests: [] as SchoolRegistrationRequest[] })
      : listSchoolRegistrationRequests(statusFilter.value)
    const [teacherData, classData, schoolData] = await Promise.all([
      listTeacherRegistrations(statusFilter.value), listClassroomCreationRequests(statusFilter.value), schoolPromise,
    ])
    teachers.value = teacherData.registrations; classrooms.value = classData.requests; schoolRequests.value = schoolData.requests
  } catch (error) { loadError.value = error instanceof Error ? error.message : '加载审核数据失败' }
  finally { loading.value = false }
}
onMounted(load)
function switchTab(next: Tab) {
  tab.value = next
  if (next === 'school' && statusFilter.value === 'auto_approved') { statusFilter.value = 'pending'; load() }
}

function approve(target: ActionTarget) { confirmTarget.value = target }
async function confirmApprove() {
  if (!confirmTarget.value || acting.value) return
  acting.value = true
  const target = confirmTarget.value
  try {
    if (target.kind === 'teacher') {
      await approveTeacherRegistration(target.requestId)
      notify(`已通过：${target.label}`)
    } else if (target.kind === 'classroom') {
      await approveClassroomCreation(target.requestId)
      notify(`已通过：${target.label}`)
    } else {
      const data = await approveSchoolRegistration(target.requestId)
      notify(`已通过：${target.label}，学校注册码 ${data.school_code}`)
    }
    confirmTarget.value = null; await load()
  } catch (error) { notify(error instanceof Error ? error.message : '审核操作失败', 'error') }
  finally { acting.value = false }
}
function openReject(target: ActionTarget) { rejectTarget.value = target; rejectReason.value = '' }
async function submitReject() {
  if (!rejectTarget.value || acting.value) return
  acting.value = true; const target = rejectTarget.value
  try {
    const reason = rejectReason.value.trim() || '管理员拒绝申请'
    if (target.kind === 'teacher') await rejectTeacherRegistration(target.requestId, reason)
    else if (target.kind === 'classroom') await rejectClassroomCreation(target.requestId, reason)
    else await rejectSchoolRegistration(target.requestId, reason)
    notify(`已拒绝：${target.label}`, 'info'); rejectTarget.value = null; await load()
  } catch (error) { notify(error instanceof Error ? error.message : '审核操作失败', 'error') }
  finally { acting.value = false }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">REVIEW CENTER</div><h1>审核中心</h1><p>审核教师注册、班级创建申请，以及必须由服务器管理员人工审核的学校注册申请。</p></div>
      <button class="ui-btn" type="button" :disabled="loading" @click="load">刷新列表</button>
    </section>

    <div class="segmented-tabs">
      <button type="button" :class="{ active: tab === 'teacher' }" @click="switchTab('teacher')">教师注册</button>
      <button type="button" :class="{ active: tab === 'classroom' }" @click="switchTab('classroom')">班级创建申请</button>
      <button type="button" :class="{ active: tab === 'school' }" @click="switchTab('school')">学校注册</button>
    </div>

    <div v-if="tab === 'school'" class="ui-alert info"><span><strong>人工审核：</strong>学校注册申请通过后，系统才会创建学校、生成学校注册码，并把申请人设为该校的学校管理员。</span></div>
    <section class="content-card management-card">
      <div class="list-heading">
        <div><h3>{{ currentTitle }}</h3><p>当前筛选下共 {{ currentRows.length }} 条记录</p></div>
        <select v-model="statusFilter" class="ui-select" @change="load">
          <option value="pending">待审核</option><option value="approved">已通过</option><option value="rejected">已拒绝</option><option v-if="tab !== 'school'" value="auto_approved">自动通过</option><option value="all">全部</option>
        </select>
      </div>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
      <div class="table-scroll">
        <table v-if="tab === 'teacher'" class="data-table">
          <thead><tr><th>教师</th><th>学校</th><th>登录账号</th><th>申请日期</th><th>状态</th><th>审核备注</th><th class="align-right">操作</th></tr></thead>
          <tbody>
            <tr v-if="loading && !teachers.length"><td colspan="7"><div class="table-empty">正在加载教师注册申请…</div></td></tr>
            <tr v-else-if="!teachers.length"><td colspan="7"><div class="table-empty">当前筛选下没有教师注册申请</div></td></tr>
            <tr v-for="item in teachers" :key="item.request_id">
              <td><div class="entity-cell"><span class="entity-avatar">{{ item.display_name.slice(0, 1) }}</span><div><strong>{{ item.display_name }}</strong><small>提交于 {{ fmt(item.created_at) }}</small></div></div></td>
              <td>{{ item.school_name }}</td><td><span class="mono">@{{ item.username }}</span></td><td>{{ item.request_date }}</td>
              <td><span class="status-chip" :class="item.status">{{ statusLabel[item.status] || item.status }}</span></td>
              <td class="note-cell">{{ item.review_note || '—' }}</td>
              <td><div v-if="item.status === 'pending'" class="row-actions"><button class="ui-btn ui-btn-primary ui-btn-sm" type="button" @click="approve({ kind: 'teacher', requestId: item.request_id, label: item.display_name })">通过</button><button class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="openReject({ kind: 'teacher', requestId: item.request_id, label: item.display_name })">拒绝</button></div><span v-else class="cell-note">已处理</span></td>
            </tr>
          </tbody>
        </table>
        <table v-else-if="tab === 'classroom'" class="data-table">
          <thead><tr><th>班级名称</th><th>学校</th><th>申请人</th><th>申请日期</th><th>状态</th><th>审核备注</th><th class="align-right">操作</th></tr></thead>
          <tbody>
            <tr v-if="loading && !classrooms.length"><td colspan="7"><div class="table-empty">正在加载班级创建申请…</div></td></tr>
            <tr v-else-if="!classrooms.length"><td colspan="7"><div class="table-empty">当前筛选下没有班级创建申请</div></td></tr>
            <tr v-for="item in classrooms" :key="item.request_id">
              <td><strong>{{ item.class_name }}</strong></td><td>{{ item.school_name }}</td><td>{{ item.display_name }}</td><td>{{ item.request_date }}</td>
              <td><span class="status-chip" :class="item.status">{{ statusLabel[item.status] || item.status }}</span></td>
              <td class="note-cell">{{ item.review_note || '—' }}</td>
              <td><div v-if="item.status === 'pending'" class="row-actions"><button class="ui-btn ui-btn-primary ui-btn-sm" type="button" @click="approve({ kind: 'classroom', requestId: item.request_id, label: item.class_name })">通过</button><button class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="openReject({ kind: 'classroom', requestId: item.request_id, label: item.class_name })">拒绝</button></div><span v-else class="cell-note">已处理</span></td>
            </tr>
          </tbody>
        </table>
        <table v-else class="data-table">
          <thead><tr><th>学校</th><th>申请人</th><th>联系方式</th><th>申请时间</th><th>状态</th><th>审核备注</th><th class="align-right">操作</th></tr></thead>
          <tbody>
            <tr v-if="loading && !schoolRequests.length"><td colspan="7"><div class="table-empty">正在加载学校注册申请…</div></td></tr>
            <tr v-else-if="!schoolRequests.length"><td colspan="7"><div class="table-empty">当前筛选下没有学校注册申请</div></td></tr>
            <tr v-for="item in schoolRequests" :key="item.request_id">
              <td><div class="entity-cell"><span class="entity-avatar square">{{ item.school_name.slice(0, 1) }}</span><div><strong>{{ item.school_name }}</strong><small>{{ item.address || '未填写地址' }}</small><small v-if="item.school_code" class="mono">注册码：{{ item.school_code }}</small></div></div></td>
              <td><strong>{{ item.display_name }}</strong><br /><span class="mono cell-note">@{{ item.username }}</span></td>
              <td>{{ item.contact || '—' }}<span v-if="item.phone" class="cell-note">{{ item.phone }}</span></td>
              <td>{{ fmt(item.created_at) }}</td>
              <td><span class="status-chip" :class="item.status">{{ statusLabel[item.status] || item.status }}</span></td>
              <td class="note-cell">{{ item.review_note || '—' }}</td>
              <td><div v-if="item.status === 'pending'" class="row-actions"><button class="ui-btn ui-btn-primary ui-btn-sm" type="button" @click="approve({ kind: 'school', requestId: item.request_id, label: item.school_name })">通过</button><button class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="openReject({ kind: 'school', requestId: item.request_id, label: item.school_name })">拒绝</button></div><span v-else class="cell-note">已处理</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <ConfirmModal :open="!!confirmTarget" title="确认通过申请？" :message="confirmMessage" confirm-text="确认通过" :loading="acting" @confirm="confirmApprove" @cancel="confirmTarget = null" />
    <AppModal v-if="rejectTarget" :title="`拒绝${kindLabels[rejectTarget.kind]}申请`" :subtitle="rejectTarget.label" @close="rejectTarget = null">
      <label class="ui-field"><span>拒绝原因（可选）</span><textarea v-model="rejectReason" maxlength="200" rows="4" placeholder="填写给申请人的说明"></textarea></label>
      <template #footer><button class="ui-btn" type="button" :disabled="acting" @click="rejectTarget = null">取消</button><button class="ui-btn ui-btn-danger" type="button" :disabled="acting" @click="submitReject">{{ acting ? '正在提交…' : '确认拒绝' }}</button></template>
    </AppModal>
  </div>
</template>
