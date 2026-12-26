<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAuth } from '../stores/auth'
import { bindDevice, createDeviceEnrollmentCode, deleteDevice, listClassrooms, listDevices, unbindDevice } from '../api/campusrelay'
import type { Classroom, Device } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import AppModal from '../components/AppModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'

const auth = useAuth()
const activeSchool = computed(() => auth.activeSchool.value)
const canManage = computed(() => auth.canManageSchool.value)
const devices = ref<Device[]>([])
const classrooms = ref<Classroom[]>([])
const loading = ref(false)
const loadError = ref('')
const searchText = ref('')
const bindTarget = ref<Device | null>(null)
const bindClassroomId = ref<number | ''>('')
const unbindTarget = ref<Device | null>(null)
const deleteTarget = ref<Device | null>(null)
const acting = ref(false)
const enrollmentCode = ref('')
const enrollmentExpiry = ref('')
const codeLoading = ref(false)
function deviceState(item: Device) { return !item.classroom_id ? 'unbound' : item.online ? 'online' : 'offline' }
function deviceStateLabel(item: Device) { return deviceState(item) === 'online' ? '在线' : deviceState(item) === 'offline' ? '离线' : '未绑定' }

const activeClassrooms = computed(() => classrooms.value.filter((item) => item.status === 'active'))
const boundCount = computed(() => devices.value.filter((item) => item.classroom_id !== null).length)
const onlineCount = computed(() => devices.value.filter((item) => item.online).length)
const visibleDevices = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return devices.value.filter((item) => !keyword || `${item.name} ${item.classroom_name || ''}`.toLowerCase().includes(keyword))
})
const typeLabels: Record<string, string> = { display: '显示设备', computer: '教室电脑', projector: '投影设备', audio: '音频设备', other: '其他设备' }
function fmt(value?: string | null) { return value ? new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—' }
async function createEnrollmentCode() {
  if (codeLoading.value) return
  codeLoading.value = true
  try {
    const data = await createDeviceEnrollmentCode()
    enrollmentCode.value = data.code
    enrollmentExpiry.value = data.expires_at
    notify('设备安装码已生成，请复制到教室客户端使用')
  } catch (error) { notify(error instanceof Error ? error.message : '生成安装码失败', 'error') }
  finally { codeLoading.value = false }
}
async function copyEnrollmentCode() {
  if (!enrollmentCode.value) return
  try { await navigator.clipboard.writeText(enrollmentCode.value); notify('已复制设备安装码', 'info') }
  catch { notify('复制失败，请手动选择安装码复制', 'error') }
}

async function load() {
  if (!activeSchool.value || !canManage.value) { devices.value = []; classrooms.value = []; return }
  loading.value = true; loadError.value = ''
  try {
    const [deviceData, classData] = await Promise.all([listDevices(), listClassrooms()])
    devices.value = deviceData.devices; classrooms.value = classData.classrooms
  } catch (error) { loadError.value = error instanceof Error ? error.message : '加载设备失败' }
  finally { loading.value = false }
}
watch(() => activeSchool.value?.school_id, () => { enrollmentCode.value = ''; enrollmentExpiry.value = ''; load() }, { immediate: true })
let refreshTimer: number | undefined
onMounted(() => { refreshTimer = window.setInterval(async () => {
  if (!activeSchool.value || !canManage.value) return
  try { devices.value = (await listDevices()).devices } catch { /* 下次刷新重试 */ }
}, 10000) })
onBeforeUnmount(() => { if (refreshTimer !== undefined) window.clearInterval(refreshTimer) })

async function confirmDelete() {
  if (!deleteTarget.value || acting.value) return
  acting.value = true
  try { await deleteDevice(deleteTarget.value.id); notify('设备已删除'); deleteTarget.value = null; await load() }
  catch (error) { notify(error instanceof Error ? error.message : '删除设备失败', 'error') }
  finally { acting.value = false }
}
function openBind(device: Device) { bindTarget.value = device; bindClassroomId.value = '' }
async function confirmBind() {
  if (!bindTarget.value || !bindClassroomId.value || acting.value) return
  acting.value = true
  try { await bindDevice(bindTarget.value.id, Number(bindClassroomId.value)); notify('设备已绑定班级'); bindTarget.value = null; await load() }
  catch (error) { notify(error instanceof Error ? error.message : '绑定设备失败', 'error') }
  finally { acting.value = false }
}
async function confirmUnbind() {
  if (!unbindTarget.value || acting.value) return
  acting.value = true
  try { await unbindDevice(unbindTarget.value.id); notify('设备已解除绑定，可在本页重新绑定', 'info'); unbindTarget.value = null; await load() }
  catch (error) { notify(error instanceof Error ? error.message : '解绑设备失败', 'error') }
  finally { acting.value = false }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">CLASSROOM DEVICES</div><h1>设备管理</h1><p>首次连接教室客户端时，需要使用学校成员生成的“设备安装码”。6 位字母数字安装码 15 分钟内有效且只能使用一次；设备注册后会自动绑定班级，设备密钥只保存在教室电脑本机。普通用户可以生成安装码，设备列表与绑定操作由学校管理员管理。</p></div>
    </section>
    <div v-if="!activeSchool" class="context-notice"><div><strong>还没有进入学校</strong><p>请在页面顶部的「学校工作台」下拉框选择一所学校。</p></div></div>
    <template v-else>
      <div v-if="!canManage" class="context-notice"><div><strong>普通用户权限</strong><p>你可以为当前学校生成一次性设备安装码。设备列表、绑定、解绑和删除仅学校管理员可用。</p></div></div>
      <section v-if="canManage" class="mini-stats"><div><span>设备总数</span><strong>{{ devices.length }}</strong></div><div><span>已绑定班级</span><strong>{{ boundCount }}</strong></div><div><span>待绑定</span><strong>{{ devices.length - boundCount }}</strong></div><div><span>在线设备</span><strong>{{ onlineCount }}</strong></div></section>
      <section class="content-card management-card enrollment-card">
        <div class="list-heading">
          <div><h3>添加新设备</h3><p>点击生成设备安装码，然后到教室客户端的「设备安装码」中输入。6 位字母数字安装码 15 分钟内有效、仅可使用一次，注册成功后立即失效。</p></div>
          <button class="ui-btn ui-btn-primary" type="button" :disabled="codeLoading" @click="createEnrollmentCode">{{ codeLoading ? '正在生成…' : '生成设备安装码' }}</button>
        </div>
        <div v-if="enrollmentCode" class="enrollment-code-box">
          <div><span class="cell-note">一次性设备安装码</span><code class="enrollment-code">{{ enrollmentCode }}</code><small class="cell-note">到期时间：{{ fmt(enrollmentExpiry) }}</small></div>
          <button class="ui-btn" type="button" @click="copyEnrollmentCode">复制安装码</button>
        </div>
      </section>
      <section v-if="canManage" class="content-card management-card">
        <div class="list-heading"><div><h3>{{ activeSchool.school_name }} · 设备列表</h3><p>显示 {{ visibleDevices.length }} 台设备 · 在线状态每 10 秒刷新</p></div><label class="search-box"><span>⌕</span><input v-model="searchText" placeholder="搜索设备名称或班级" /></label></div>
        <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
        <div class="table-scroll"><table class="data-table">
          <thead><tr><th>设备</th><th>类型</th><th>绑定班级</th><th>在线状态</th><th>最近连接</th><th class="align-right">操作</th></tr></thead>
          <tbody>
            <tr v-if="loading && !devices.length"><td colspan="6"><div class="table-empty">正在加载设备…</div></td></tr>
            <tr v-else-if="!visibleDevices.length"><td colspan="6"><div class="table-empty">还没有设备。请点击上方「生成设备安装码」，再在教室客户端的「设备安装码」中输入并填写班级名称。</div></td></tr>
            <tr v-for="item in visibleDevices" :key="item.id">
              <td><div class="entity-cell"><span class="entity-avatar square">▣</span><div><strong>{{ item.name }}</strong></div></div></td>
              <td>{{ typeLabels[item.device_type] || item.device_type }}</td>
              <td><span v-if="item.classroom_name" class="status-chip info">{{ item.classroom_name }}</span><span v-else class="status-chip muted">未绑定</span><small v-if="item.bound_at" class="cell-note">绑定于 {{ fmt(item.bound_at) }}</small></td>
              <td><span class="status-chip" :class="deviceState(item) === 'online' ? 'approved' : deviceState(item) === 'offline' ? 'rejected' : 'muted'"><span class="device-state-dot" :class="deviceState(item)"></span>{{ deviceStateLabel(item) }}</span><small v-if="item.status !== 'active'" class="cell-note">设备已停用</small></td>
              <td>{{ item.last_seen_at ? fmt(item.last_seen_at) : '尚未连接' }}</td>
              <td><div class="row-actions"><button v-if="!item.classroom_id" class="ui-btn ui-btn-primary ui-btn-sm" type="button" @click="openBind(item)">绑定班级</button><button v-else class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="unbindTarget = item">解除绑定</button><button class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="deleteTarget = item">删除设备</button></div></td>
            </tr>
          </tbody>
        </table></div>
      </section>
    </template>

    <AppModal v-if="bindTarget" :title="`绑定 ${bindTarget.name}`" subtitle="选择要绑定的启用班级。" @close="bindTarget = null">
      <label class="ui-field"><span>目标班级</span><UiSelect v-model="bindClassroomId" :options="activeClassrooms.map(item => ({ value: item.id, label: item.name, dot: item.device_status || 'unbound', description: item.device_status === 'online' ? '在线' : item.device_status === 'offline' ? '离线' : '未绑定' }))" placeholder="请选择班级" /></label>
      <template #footer><button class="ui-btn" type="button" :disabled="acting" @click="bindTarget = null">取消</button><button class="ui-btn ui-btn-primary" type="button" :disabled="acting || !bindClassroomId" @click="confirmBind">{{ acting ? '正在绑定…' : '确认绑定' }}</button></template>
    </AppModal>
    <ConfirmModal :open="!!deleteTarget" title="删除这个设备？" :message="`「${deleteTarget?.name || ''}」将被删除并解除班级绑定，当前连接会断开，历史投递记录仍会保留。`" confirm-text="确认删除" danger :loading="acting" @confirm="confirmDelete" @cancel="deleteTarget = null" />
    <ConfirmModal :open="!!unbindTarget" title="解除设备绑定？" :message="`「${unbindTarget?.name || ''}」将不再接收当前班级的消息。解绑后可以在设备列表中重新绑定其他班级。`" confirm-text="确认解绑" danger :loading="acting" @confirm="confirmUnbind" @cancel="unbindTarget = null" />
  </div>
</template>
<style scoped>
.device-state-dot { display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:5px; background:#a2adbc; }
.device-state-dot.online { background:#27ad74; }
.device-state-dot.offline { background:#e55b5b; }
.device-state-dot.unbound { background:#a2adbc; }
.enrollment-code-box { display:flex; align-items:center; justify-content:space-between; gap:16px; margin-top:16px; padding:14px 16px; border:1px solid #cbd6ff; border-radius:12px; background:#f5f7ff; }
.enrollment-code-box > div { display:flex; flex-direction:column; gap:5px; min-width:0; }
.enrollment-code { font-family:ui-monospace, SFMono-Regular, Consolas, monospace; font-size:28px; line-height:1.4; letter-spacing:0.28em; word-break:break-all; text-transform:uppercase; color:#243c8d; }
</style>
