<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAuth } from '../stores/auth'
import { addClassroomMember, listClassroomJoinRequests, listClassroomMembers, listClassrooms, listSchoolMembers, removeClassroomMember, reviewClassroomJoinRequest, updateClassroomMember } from '../api/campusrelay'
import type { Classroom, ClassroomMember, JoinRequest, SchoolMember } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import AppModal from '../components/AppModal.vue'

const auth = useAuth()
const activeSchool = computed(() => auth.activeSchool.value)
const canView = computed(() => auth.canTeach.value)
const canManage = computed(() => auth.canManageSchool.value)
const classrooms = ref<Classroom[]>([])
const selectedId = ref<number | ''>('')
const members = ref<ClassroomMember[]>([])
const joinRequests = ref<JoinRequest[]>([])
const schoolMembers = ref<SchoolMember[]>([])
const loadingClasses = ref(false)
const loading = ref(false)
const loadError = ref('')
const actingId = ref<string | number | null>(null)
const addOpen = ref(false)
const addUserId = ref<number | ''>('')
const addRole = ref('teacher')
const addError = ref('')
const adding = ref(false)

const roleLabels: Record<string, string> = { owner: '学校管理员', admin: '学校管理员', teacher: '教师', student: '学生', parent: '家长' }
const selectedClassroom = computed(() => classrooms.value.find((item) => item.id === selectedId.value) || null)
const candidates = computed(() => schoolMembers.value.filter((candidate) => !members.value.some((member) => member.user_id === candidate.user_id && member.status === 'active')))
function fmt(value: string) { return new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }

async function loadClasses() {
  if (!activeSchool.value || !canView.value) { classrooms.value = []; selectedId.value = ''; return }
  loadingClasses.value = true; loadError.value = ''
  try {
    classrooms.value = (await listClassrooms()).classrooms
    if (!classrooms.value.some((item) => item.id === selectedId.value)) selectedId.value = classrooms.value[0]?.id || ''
    if (!classrooms.value.length) { members.value = []; joinRequests.value = [] }
    if (canManage.value) schoolMembers.value = (await listSchoolMembers('active')).members
    else schoolMembers.value = []
  } catch (error) { loadError.value = error instanceof Error ? error.message : '加载班级失败' }
  finally { loadingClasses.value = false }
}
async function loadClassData() {
  if (!selectedId.value) { members.value = []; joinRequests.value = []; return }
  loading.value = true; loadError.value = ''
  try {
    const [memberData, requestData] = await Promise.all([listClassroomMembers(Number(selectedId.value)), listClassroomJoinRequests(Number(selectedId.value), 'pending')])
    members.value = memberData.members; joinRequests.value = requestData.requests
  } catch (error) { loadError.value = error instanceof Error ? error.message : '加载成员失败' }
  finally { loading.value = false }
}
watch(() => activeSchool.value?.school_id, loadClasses, { immediate: true })
watch(selectedId, loadClassData)

function openAdd() { addUserId.value = ''; addRole.value = 'teacher'; addError.value = ''; addOpen.value = true }
function syncRole() {
  const candidate = schoolMembers.value.find((item) => item.user_id === addUserId.value)
  if (!candidate) return
  addRole.value = ['owner', 'admin', 'teacher'].includes(candidate.role) ? 'teacher' : candidate.role
}
async function submitAdd() {
  if (adding.value || !selectedId.value) return
  if (!addUserId.value) { addError.value = '请选择一位学校成员。'; return }
  adding.value = true; addError.value = ''
  try {
    await addClassroomMember(Number(selectedId.value), { user_id: Number(addUserId.value), role: addRole.value })
    notify('成员已添加进班级'); addOpen.value = false; await loadClassData()
  } catch (error) { addError.value = error instanceof Error ? error.message : '添加成员失败' }
  finally { adding.value = false }
}
async function toggleStatus(member: ClassroomMember) {
  if (actingId.value !== null || !selectedId.value) return
  actingId.value = member.user_id
  try {
    const next = member.status === 'active' ? 'inactive' : 'active'
    if (next === 'inactive') await removeClassroomMember(Number(selectedId.value), member.user_id)
    else await updateClassroomMember(Number(selectedId.value), member.user_id, { status: next })
    notify(next === 'active' ? '成员已重新启用' : '成员已从班级停用', 'info'); await loadClassData()
  } catch (error) { notify(error instanceof Error ? error.message : '更新成员状态失败', 'error') }
  finally { actingId.value = null }
}
async function review(request: JoinRequest, decision: 'approved' | 'rejected') {
  if (actingId.value !== null || !selectedId.value) return
  actingId.value = request.request_id
  try {
    await reviewClassroomJoinRequest(Number(selectedId.value), request.request_id, decision)
    notify(decision === 'approved' ? '已通过入班申请' : '已拒绝入班申请', decision === 'approved' ? 'success' : 'info'); await loadClassData()
  } catch (error) { notify(error instanceof Error ? error.message : '审核入班申请失败', 'error') }
  finally { actingId.value = null }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">CLASSROOM MEMBERS</div><h1>成员管理</h1><p>管理每个班级的教师、学生与家长，并处理学生或家长提交的入班申请。</p></div>
    </section>
    <div v-if="!activeSchool" class="context-notice"><div><strong>还没有进入学校</strong><p>请在页面顶部的「学校工作台」下拉框选择一所学校。</p></div></div>
    <div v-else-if="!canView" class="context-notice"><div><strong>当前身份不能查看班级成员</strong><p>成员管理面向教师、学校管理员与服务器管理员开放。</p></div></div>
    <template v-else>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="loadClasses">重试</button></div>
      <div v-if="!loadingClasses && !classrooms.length" class="context-notice"><div><strong>还没有启用中的班级</strong><p>先到班级管理创建一个班级，再回来添加成员。</p></div></div>
      <template v-else>
        <div class="message-toolbar"><div><span class="toolbar-label">当前班级</span><select v-model="selectedId" class="ui-select class-select"><option v-for="item in classrooms" :key="item.id" :value="item.id">{{ item.name }}</option></select></div><button v-if="canManage" class="ui-btn ui-btn-primary" type="button" @click="openAdd">＋ 添加成员</button></div>
        <div class="member-layout">
          <section class="content-card management-card">
            <div class="list-heading"><div><h3>{{ selectedClassroom?.name || '班级成员' }}</h3><p>共 {{ members.length }} 条成员记录，其中启用 {{ members.filter((item) => item.status === 'active').length }} 人</p></div><button class="ui-btn ui-btn-sm" type="button" :disabled="loading" @click="loadClassData">刷新</button></div>
            <div v-if="loading && !members.length" class="table-empty">正在加载成员…</div>
            <div v-else-if="!members.length" class="table-empty">这个班级还没有成员。</div>
            <div v-else class="table-scroll"><table class="data-table">
              <thead><tr><th>成员</th><th>班级角色</th><th>状态</th><th>加入时间</th><th v-if="canManage" class="align-right">操作</th></tr></thead>
              <tbody><tr v-for="member in members" :key="member.user_id">
                <td><div class="entity-cell"><span class="entity-avatar">{{ member.display_name.slice(0, 1) }}</span><div><strong>{{ member.display_name }}</strong><small class="mono">@{{ member.username }}</small></div></div></td>
                <td><span class="status-chip info">{{ roleLabels[member.role] || member.role }}</span></td>
                <td><span class="status-chip" :class="member.status === 'active' ? 'approved' : 'muted'">{{ member.status === 'active' ? '启用中' : '已停用' }}</span></td><td>{{ fmt(member.joined_at) }}</td>
                <td v-if="canManage"><div class="row-actions"><button class="ui-btn ui-btn-sm" :class="member.status === 'active' ? 'ui-btn-danger-ghost' : 'ui-btn-primary'" type="button" :disabled="actingId === member.user_id" @click="toggleStatus(member)">{{ member.status === 'active' ? '停用' : '启用' }}</button></div></td>
              </tr></tbody>
            </table></div>
          </section>
          <aside class="content-card member-side-card">
            <div class="card-heading"><div><h3>入班申请</h3><p>等待处理的申请 {{ joinRequests.length }} 条</p></div></div>
            <div v-if="loading && !joinRequests.length" class="compact-empty">正在加载…</div>
            <div v-else-if="!joinRequests.length" class="compact-empty"><strong>暂无待审核申请</strong><span>学生或家长使用班级代码申请入班后会出现在这里。</span></div>
            <div v-else class="join-request-list">
              <article v-for="request in joinRequests" :key="request.request_id" class="join-request">
                <div><strong>{{ request.display_name }}</strong><small class="mono">@{{ request.username }} · 申请{{ roleLabels[request.requested_role] || request.requested_role }}</small><time>{{ fmt(request.created_at) }}</time></div>
                <div class="row-actions"><button class="ui-btn ui-btn-primary ui-btn-sm" type="button" :disabled="actingId === request.request_id" @click="review(request, 'approved')">通过</button><button class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" :disabled="actingId === request.request_id" @click="review(request, 'rejected')">拒绝</button></div>
              </article>
            </div>
          </aside>
        </div>
      </template>
    </template>

    <AppModal v-if="addOpen" title="添加班级成员" :subtitle="`添加到「${selectedClassroom?.name || ''}」`" @close="addOpen = false">
      <div v-if="addError" class="ui-alert error">{{ addError }}</div>
      <label class="ui-field"><span>选择本校成员</span><select v-model="addUserId" @change="syncRole"><option value="" disabled>请选择成员</option><option v-for="item in candidates" :key="item.user_id" :value="item.user_id">{{ item.display_name }}（@{{ item.username }}） · {{ roleLabels[item.role] || item.role }}</option></select></label>
      <p v-if="!candidates.length" class="form-hint">本校所有已启用成员都已加入当前班级。</p>
      <label class="ui-field"><span>班级角色</span><select v-model="addRole"><option value="teacher">教师</option><option value="student">学生</option><option value="parent">家长</option></select></label>
      <p class="form-hint">可选择本校已激活的教师、学生或家长加入班级。</p>
      <template #footer><button class="ui-btn" type="button" :disabled="adding" @click="addOpen = false">取消</button><button class="ui-btn ui-btn-primary" type="button" :disabled="adding || !addUserId" @click="submitAdd">{{ adding ? '正在添加…' : '添加到班级' }}</button></template>
    </AppModal>
  </div>
</template>