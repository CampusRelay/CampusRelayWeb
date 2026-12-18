<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { loadSchools, schools, loading as schoolsLoading } from '../stores/schools'
import type { School } from '../stores/schools'
import { createJoinCode, getJoinCode, revokeJoinCode, rotateJoinCode } from '../api/campusrelay'
import type { JoinCodeState } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import ConfirmModal from '../components/ConfirmModal.vue'

const states = reactive<Record<number, JoinCodeState>>({})
const revealed = reactive<Record<number, string>>({})
const busyId = ref<number | null>(null)
const searchText = ref('')
const pendingConfirm = ref<{ type: 'rotate' | 'revoke'; school: School } | null>(null)

const filteredSchools = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return schools.value.filter((school) => !keyword || school.name.toLowerCase().includes(keyword) || school.code.toLowerCase().includes(keyword))
})
const activeCodes = computed(() => Object.values(states).filter((item) => item?.is_active).length)

async function loadStates() {
  await Promise.allSettled(schools.value.map(async (school) => {
    try { states[school.id] = await getJoinCode(school.id) }
    catch (error) { notify(`${school.name}：${error instanceof Error ? error.message : '注册码状态加载失败'}`, 'error') }
  }))
}
async function reload() { await loadSchools(true); await loadStates() }
onMounted(async () => { try { await reload() } catch (error) { notify(error instanceof Error ? error.message : '学校数据加载失败', 'error') } })

async function generate(school: School) {
  if (busyId.value !== null) return
  busyId.value = school.id
  try {
    const data = await createJoinCode(school.id)
    states[school.id] = { ...data, has_code: true, revoked_at: null }
    revealed[school.id] = data.code || ''
    notify('教师注册码已生成，请及时复制保存', 'success')
  } catch (error) { notify(error instanceof Error ? error.message : '生成注册码失败', 'error') }
  finally { busyId.value = null }
}

function askConfirm(type: 'rotate' | 'revoke', school: School) { pendingConfirm.value = { type, school } }
async function confirmAction() {
  if (!pendingConfirm.value || busyId.value !== null) return
  const { type, school } = pendingConfirm.value
  busyId.value = school.id
  try {
    if (type === 'rotate') {
      const data = await rotateJoinCode(school.id)
      states[school.id] = { ...data, has_code: true, revoked_at: null }
      revealed[school.id] = data.code || ''
      notify('注册码已重置，旧注册码立即失效', 'success')
    } else {
      await revokeJoinCode(school.id)
      states[school.id] = { school_id: school.id, has_code: true, is_active: false, created_at: states[school.id]?.created_at || null, revoked_at: new Date().toISOString() }
      delete revealed[school.id]
      notify('注册码已撤销，教师暂时不能通过注册码加入', 'info')
    }
    pendingConfirm.value = null
  } catch (error) { notify(error instanceof Error ? error.message : '操作失败', 'error') }
  finally { busyId.value = null }
}

async function copyCode(school: School) {
  const code = revealed[school.id]
  if (!code) return
  try { await navigator.clipboard.writeText(code); notify('注册码已复制', 'success') }
  catch { notify('浏览器不允许自动复制，请手动选中注册码复制', 'error') }
}

function fmt(value?: string | null) { return value ? new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—' }
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">TEACHER JOIN CODE</div><h1>教师注册码</h1><p>教师使用学校名称和注册码自行注册。每所学校同一时间只有一个有效注册码。</p></div>
      <button class="ui-btn" type="button" :disabled="schoolsLoading" @click="reload">{{ schoolsLoading ? '加载中…' : '刷新' }}</button>
    </section>

    <div class="ui-alert info"><strong>安全提示</strong><span>注册码只在生成或重置后显示一次，平台不会保存明文。请通过可靠渠道交给学校负责人；不要公开张贴。</span></div>

    <section class="mini-stats">
      <div><span>学校总数</span><strong>{{ schools.length }}</strong></div>
      <div><span>启用中的注册码</span><strong>{{ activeCodes }}</strong></div>
      <div><span>尚未启用</span><strong>{{ Math.max(schools.length - activeCodes, 0) }}</strong></div>
    </section>

    <section class="content-card management-card">
      <div class="list-heading"><div><h3>按学校管理注册码</h3><p>重置会立即使旧注册码失效。</p></div>
        <label class="search-box"><span>⌕</span><input v-model="searchText" placeholder="搜索学校名称或代码" /></label>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>学校</th><th>注册码状态</th><th>最近生成</th><th>最近撤销</th><th class="align-right">操作</th></tr></thead>
          <tbody>
            <tr v-if="schoolsLoading && !schools.length"><td colspan="5"><div class="table-empty">正在加载学校…</div></td></tr>
            <tr v-else-if="!filteredSchools.length"><td colspan="5"><div class="table-empty">没有匹配的学校</div></td></tr>
            <tr v-for="school in filteredSchools" :key="school.id">
              <td><div class="entity-cell"><span class="entity-avatar">{{ school.name.slice(0, 1) }}</span><div><strong>{{ school.name }}</strong><small>{{ school.code }} · {{ school.status }}</small></div></div></td>
              <td>
                <template v-if="school.status !== '正常'"><span class="status-chip muted">学校已停用</span></template>
                <template v-else-if="revealed[school.id]"><div class="code-reveal"><code>{{ revealed[school.id] }}</code><button type="button" @click="copyCode(school)">复制</button></div></template>
                <template v-else-if="states[school.id]?.is_active"><span class="status-chip success">启用中</span><small class="cell-note">明文仅生成时可见</small></template>
                <template v-else><span class="status-chip muted">未启用</span></template>
              </td>
              <td>{{ fmt(states[school.id]?.created_at) }}</td>
              <td>{{ fmt(states[school.id]?.revoked_at) }}</td>
              <td><div class="row-actions">
                <template v-if="school.status === '正常'">
                  <button v-if="!states[school.id]?.is_active" class="ui-btn ui-btn-primary ui-btn-sm" type="button" :disabled="busyId === school.id" @click="generate(school)">{{ busyId === school.id ? '处理中…' : '生成' }}</button>
                  <template v-else>
                    <button class="ui-btn ui-btn-sm" type="button" :disabled="busyId === school.id" @click="askConfirm('rotate', school)">重置</button>
                    <button class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" :disabled="busyId === school.id" @click="askConfirm('revoke', school)">撤销</button>
                  </template>
                </template><span v-else class="cell-note">—</span>
              </div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <ConfirmModal
      :open="!!pendingConfirm"
      :title="pendingConfirm?.type === 'rotate' ? '重置教师注册码？' : '撤销教师注册码？'"
      :message="pendingConfirm?.type === 'rotate' ? `为「${pendingConfirm?.school.name}」生成新的注册码，旧注册码将立即失效。` : `撤销「${pendingConfirm?.school.name}」的注册码后，教师暂时无法通过注册码注册。`"
      :confirm-text="pendingConfirm?.type === 'rotate' ? '确认重置' : '确认撤销'"
      :danger="pendingConfirm?.type === 'revoke'"
      :loading="busyId !== null"
      @confirm="confirmAction" @cancel="pendingConfirm = null"
    />
  </div>
</template>
