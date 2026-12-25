<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../stores/auth'
import { listClassrooms, listClassroomMessages, listMessageSenderNames, sendClassroomMessage } from '../api/campusrelay'
import type { Classroom, ClassroomMessage } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import AppModal from '../components/AppModal.vue'

const router = useRouter()
const auth = useAuth()
const activeSchool = computed(() => auth.activeSchool.value)
const canSend = computed(() => auth.canTeach.value)
const classrooms = ref<Classroom[]>([])
const selectedId = ref<number | ''>('')
const messages = ref<ClassroomMessage[]>([])
const loadingClasses = ref(false)
const loadingMessages = ref(false)
const loadError = ref('')
const title = ref('')
const senderName = ref('')
const senderNameHistory = ref<string[]>([])
const content = ref('')
const messageType = ref('text')
const durationSeconds = ref(5)
const requiresConfirmation = ref(false)
const lastClassroomId = ref<number | null>(null)
const sending = ref(false)
const formError = ref('')

const selectedClassroom = computed(() => classrooms.value.find((item) => item.id === selectedId.value) || null)
const deliveryTotal = (message: ClassroomMessage) => Object.values(message.deliveries || {}).reduce((sum, count) => sum + count, 0)

async function loadSenderNames() {
  try {
    const data = await listMessageSenderNames()
    senderNameHistory.value = data.names.length ? data.names : [data.default_name]
    senderName.value = data.default_name || auth.user.value?.display_name || ''
    lastClassroomId.value = data.last_classroom_id ?? null
    if (lastClassroomId.value && classrooms.value.some((item) => item.id === lastClassroomId.value)) selectedId.value = lastClassroomId.value
  } catch {
    if (!senderName.value) senderName.value = auth.user.value?.display_name || ''
  }
}
watch(() => activeSchool.value?.school_id, () => { lastClassroomId.value = null; loadSenderNames() }, { immediate: true })
const messageTypeLabels: Record<string, string> = { text: '普通通知', notice: '重要通知', reminder: '紧急通知' }
const messageTypeOptions = [{ value: 'text', label: '普通通知（顶部横幅）' }, { value: 'notice', label: '重要通知（全屏）' }, { value: 'reminder', label: '紧急通知（全屏）' }]
const durationOptions = [5, 6, 7, 8, 9, 10].map(sec => ({ value: sec, label: sec + ' 秒' }))
const senderNameOptions = computed(() => senderNameHistory.value.map((name, i) => ({ value: name, label: name, description: i === 0 ? '上次使用' : '' })))
const classOptions = computed(() => classrooms.value.map(item => {
  const state = item.device_status === 'online' ? '在线' : item.device_status === 'offline' ? '离线' : '未绑定'
  return { value: item.id, label: item.name, description: (item.id === lastClassroomId.value ? '上次使用 · ' : '') + state, dot: item.device_status || 'unbound' }
}))
function deliveryChips(message: ClassroomMessage) {
  const counts = message.deliveries || {}
  const confirmed = message.confirmed_count || 0
  const delivered = (counts.acknowledged || 0) + (counts.delivered || 0) - confirmed
  const chips: { label: string; count: number; kind: string }[] = []
  if (confirmed > 0) chips.push({ label: '已确认', count: confirmed, kind: 'acknowledged' })
  if (delivered > 0) chips.push({ label: '已送达', count: delivered, kind: 'delivered' })
  if (counts.pending) chips.push({ label: '待送达', count: counts.pending, kind: 'pending' })
  if (counts.failed) chips.push({ label: '失败', count: counts.failed, kind: 'failed' })
  return chips
}
watch(messageType, (value) => { if (value === 'text') requiresConfirmation.value = false })
function fmt(value: string) { return new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }

async function loadClasses() {
  if (!activeSchool.value || !canSend.value) { classrooms.value = []; selectedId.value = ''; messages.value = []; return }
  loadingClasses.value = true; loadError.value = ''
  try {
    const data = await listClassrooms()
    classrooms.value = data.classrooms
    if (!data.classrooms.some((item) => item.id === selectedId.value)) selectedId.value = data.classrooms.find((item) => item.id === lastClassroomId.value)?.id ?? data.classrooms[0]?.id ?? ''
    if (!selectedId.value) messages.value = []
  } catch (error) { loadError.value = error instanceof Error ? error.message : '加载班级失败' }
  finally { loadingClasses.value = false }
}
async function loadMessages() {
  if (!selectedId.value) { messages.value = []; return }
  loadingMessages.value = true; loadError.value = ''
  try { messages.value = (await listClassroomMessages(Number(selectedId.value))).messages }
  catch (error) { loadError.value = error instanceof Error ? error.message : '加载消息失败'; messages.value = [] }
  finally { loadingMessages.value = false }
}
watch(() => activeSchool.value?.school_id, loadClasses, { immediate: true })
watch(selectedId, loadMessages)

interface PendingMessage { classroomId: number; classroomName: string; senderName: string; title: string | null; content: string; messageType: string; durationSeconds: number; requiresConfirmation: boolean }
const confirmOpen = ref(false)
const confirmLocked = ref(true)
const confirmError = ref('')
const pendingMessage = ref<PendingMessage | null>(null)
let confirmTimer: ReturnType<typeof setTimeout> | undefined

function openConfirm() {
  if (sending.value || !selectedId.value) return
  formError.value = ''
  const body = content.value.trim()
  const sender = senderName.value.trim()
  if (!sender) { formError.value = '请填写发送人名称。'; return }
  if (!body) { formError.value = '请填写消息内容。'; return }
  pendingMessage.value = {
    classroomId: Number(selectedId.value),
    classroomName: selectedClassroom.value?.name || '所选班级',
    senderName: sender,
    title: title.value.trim() || null,
    content: body,
    messageType: messageType.value,
    durationSeconds: durationSeconds.value,
    requiresConfirmation: messageType.value !== 'text' && requiresConfirmation.value,
  }
  confirmError.value = ''
  confirmLocked.value = true
  confirmOpen.value = true
  if (confirmTimer) clearTimeout(confirmTimer)
  confirmTimer = setTimeout(() => { confirmLocked.value = false }, 1000)
}
function closeConfirm() {
  if (sending.value) return
  confirmOpen.value = false
  if (confirmTimer) clearTimeout(confirmTimer)
  confirmTimer = undefined
}
async function confirmSend() {
  if (sending.value || confirmLocked.value || !pendingMessage.value) return
  sending.value = true
  confirmError.value = ''
  try {
    const payload = pendingMessage.value
    const data = await sendClassroomMessage(payload.classroomId, { title: payload.title, sender_name: payload.senderName, content: payload.content, message_type: payload.messageType, duration_seconds: payload.durationSeconds, requires_confirmation: payload.requiresConfirmation })
    if (data.delivery_count > 0) notify(`消息已入队，将投递到 ${data.delivery_count} 台设备`)
    else notify('消息已保存，但当前班级没有已绑定的可用设备', 'info')
    confirmOpen.value = false
    pendingMessage.value = null
    title.value = ''; content.value = ''; messageType.value = 'text'; durationSeconds.value = 5; requiresConfirmation.value = false; senderName.value = payload.senderName; await loadSenderNames(); await loadMessages()
  } catch (error) { confirmError.value = error instanceof Error ? error.message : '发送消息失败' }
  finally { sending.value = false }
}
onBeforeUnmount(() => { if (confirmTimer) clearTimeout(confirmTimer) })
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">MESSAGE CENTER</div><h1>消息中心</h1><p>向班级绑定的教室设备发送通知，并查看每次消息的投递情况。</p></div>
    </section>
    <div v-if="!activeSchool" class="context-notice"><div><strong>还没有进入学校</strong><p>请在页面顶部的「学校工作台」下拉框选择一所学校。</p></div></div>
    <div v-else-if="!canSend" class="context-notice"><div><strong>当前身份不能发送班级消息</strong><p>消息中心面向教师、学校管理员与服务器管理员开放。</p></div></div>
    <template v-else>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="loadClasses">重试</button></div>
      <div v-if="!loadingClasses && !classrooms.length" class="context-notice"><div><strong>还没有可发送消息的班级</strong><p>请在教室客户端「设置」中填写学校与班级名称，提交后会自动添加到班级列表。</p></div><button class="ui-btn" type="button" @click="router.push('/class-manage')">查看班级管理</button></div>
      <template v-else>
        <div class="message-toolbar">
          <div class="class-picker"><span class="toolbar-label">发送到班级</span><UiSelect v-model="selectedId" :options="classOptions" :disabled="loadingClasses" aria-label="发送到班级" placeholder="请选择班级" /></div>
          <span v-if="selectedClassroom" class="cell-note">班级代码 {{ selectedClassroom.code.slice(0, 16) }}…</span>
        </div>
        <section class="content-card management-card compose-card">
          <div class="card-heading"><div><h3>发布新消息</h3><p>提交后消息进入队列，并会通知当前在线的已绑定设备。</p></div></div>
          <div v-if="formError" class="ui-alert error">{{ formError }}</div>
          <label class="ui-field"><span>发送人名称</span><UiComboBox v-model="senderName" :options="senderNameOptions" :maxlength="50" placeholder="将显示在客户端通知上的发送人名称" /><small class="field-count">默认是账号显示名称；发送成功后会记住最新填写的名称，下拉可选本账号用过的名称。</small></label>
          <div class="ui-form-grid two"><label class="ui-field"><span>消息标题（可选）</span><input v-model="title" maxlength="200" autocomplete="off" placeholder="例如：明天早读安排" /></label><label class="ui-field"><span>通知等级</span><UiSelect v-model="messageType" :options="messageTypeOptions" aria-label="通知等级" /></label></div>
          <label class="ui-field"><span>通知显示秒数</span><UiSelect :model-value="durationSeconds" :options="durationOptions" aria-label="通知显示秒数" @update:model-value="durationSeconds = Number($event)" /></label>
          <div class="confirmation-option"><UiCheckbox v-if="messageType !== 'text'" v-model="requiresConfirmation">客户端确认收到</UiCheckbox><span class="field-count">{{ messageType === 'text' ? '普通通知无需客户端确认，网页端显示已送达。' : '开启后客户端全屏通知倒计时结束才可点击「确认」，网页端将显示已确认。' }}</span></div>
          <label class="ui-field"><span>消息内容</span><textarea v-model="content" rows="5" maxlength="10000" autocomplete="off" placeholder="输入要向教室设备发送的内容…"></textarea><small class="field-count">{{ content.length }} / 10000</small></label>
          <div class="form-actions"><span class="form-hint">将发送到：{{ selectedClassroom?.name || '未选择班级' }}</span><button class="ui-btn ui-btn-primary" type="button" :disabled="sending || !selectedId" @click="openConfirm">发送消息</button></div>
        </section>
        <section class="content-card management-card">
          <div class="list-heading"><div><h3>消息记录</h3><p>{{ selectedClassroom?.name || '所选班级' }} · 最近 {{ messages.length }} 条 · 超过 45 天自动清理</p></div><button class="ui-btn ui-btn-sm" type="button" :disabled="loadingMessages || !selectedId" @click="loadMessages">{{ loadingMessages ? '加载中…' : '刷新' }}</button></div>
          <div v-if="loadingMessages && !messages.length" class="table-empty">正在加载消息…</div>
          <div v-else-if="!messages.length" class="table-empty">这个班级还没有发送过消息。</div>
          <div v-else class="message-list">
            <article v-for="item in messages" :key="item.id" class="message-item">
              <header><div><span class="status-chip muted">{{ item.sender_name || '发送人' }} · {{ messageTypeLabels[item.message_type] || item.message_type }} · {{ item.duration_seconds }} 秒</span><h4>{{ item.title || '无标题消息' }}</h4></div><time>{{ fmt(item.created_at) }}</time></header>
              <p>{{ item.content }}</p>
              <footer><span class="delivery-summary">{{ deliveryTotal(item) ? '投递记录' : '发送时未发现已绑定设备' }}<template v-if="item.requires_confirmation"> · 要求客户端确认</template></span><div v-if="deliveryTotal(item)" class="delivery-chips"><span v-for="chip in deliveryChips(item)" :key="chip.kind" class="delivery-chip" :class="chip.kind">{{ chip.label }} {{ chip.count }}</span></div></footer>
            </article>
          </div>
        </section>
      </template>
    </template>
    <AppModal v-if="confirmOpen && pendingMessage" title="确认发送消息" subtitle="请核对班级和消息内容；确认按钮需等待 1 秒后生效。" @close="closeConfirm">
      <div v-if="confirmError" class="ui-alert error">{{ confirmError }}</div>
      <dl class="message-confirm-meta">
        <div><dt>发送班级</dt><dd><strong>{{ pendingMessage.classroomName }}</strong></dd></div>
        <div><dt>消息标题</dt><dd>{{ pendingMessage.title || '无标题消息' }}</dd></div>
        <div><dt>发送人名称</dt><dd>{{ pendingMessage.senderName }}</dd></div>
        <div><dt>通知等级</dt><dd>{{ messageTypeLabels[pendingMessage.messageType] || pendingMessage.messageType }}</dd></div>
        <div><dt>显示秒数</dt><dd>{{ pendingMessage.durationSeconds }} 秒</dd></div>
        <div><dt>客户端确认</dt><dd>{{ pendingMessage.requiresConfirmation ? '需要点击确认' : '不需要' }}</dd></div>
      </dl>
      <div class="message-confirm-content">{{ pendingMessage.content }}</div>
      <template #footer>
        <button class="ui-btn" type="button" :disabled="sending" @click="closeConfirm">取消</button>
        <button class="ui-btn ui-btn-primary" type="button" :disabled="confirmLocked || sending" @click="confirmSend">{{ sending ? '正在发送…' : confirmLocked ? '请等待 1 秒…' : '确认发送' }}</button>
      </template>
    </AppModal>
  </div>
</template>
<style scoped>
.confirmation-option { display:flex; flex-direction:column; align-items:flex-start; gap:8px; margin:0 0 16px; padding:12px 14px; border:1px solid color-mix(in srgb, var(--primary) 14%, transparent); border-radius:12px; background:color-mix(in srgb, var(--primary) 5%, transparent); line-height:1.7; }
.confirmation-option :deep(.cr-checkbox) { font-size:14px; font-weight:600; line-height:1.7; }
.confirmation-option .field-count { align-self:flex-start; margin:0; max-width:none; color:var(--muted); font-size:12px; font-weight:400; line-height:1.7; white-space:normal; }
</style>
