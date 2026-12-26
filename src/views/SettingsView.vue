<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../stores/auth'
import { notify } from '../composables/useToast'
import packageJson from '../../package.json'

const webVersion = packageJson.version

const router = useRouter()
const auth = useAuth()
const health = ref<'checking' | 'ok' | 'error'>('checking')
const database = ref<'checking' | 'ok' | 'error'>('checking')
const switchingId = ref<number | null>(null)
const loggingOut = ref(false)
const roleLabels: Record<string, string> = { owner: '学校管理员', admin: '学校管理员', teacher: '教师', student: '学生' }
const identityLabel = computed(() => auth.isSuperAdmin.value ? '最高管理员' : auth.isPlatformAdmin.value ? '服务器管理员' : '普通用户')
const activeRole = computed(() => {
  if (auth.isSuperAdmin.value) return '最高管理员'
  if (auth.isPlatformAdmin.value) return '服务器管理员'
  return roleLabels[auth.activeSchool.value?.role || ''] || '学校成员'
})
const sessionExpiry = computed(() => {
  // 会话过期时间由后端在 /auth/me 返回，页面只显示当前登录状态。
  return auth.user.value ? '当前会话由服务端安全校验' : '—'
})

async function checkHealth() {
  health.value = 'checking'; database.value = 'checking'
  try { const response = await fetch('/health'); health.value = response.ok ? 'ok' : 'error' } catch { health.value = 'error' }
  try { const response = await fetch('/health/database'); database.value = response.ok ? 'ok' : 'error' } catch { database.value = 'error' }
}
onMounted(checkHealth)
async function switchTo(id: number) {
  if (id === auth.activeSchool.value?.school_id || switchingId.value !== null) return
  switchingId.value = id
  try { await auth.selectSchool(id); notify('当前学校已切换', 'info') }
  catch (error) { notify(error instanceof Error ? error.message : '切换学校失败', 'error') }
  finally { switchingId.value = null }
}
async function doLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try { await auth.logout(); await router.push('/login'); notify('已安全退出', 'info') }
  catch (error) { notify(error instanceof Error ? error.message : '退出失败', 'error') }
  finally { loggingOut.value = false }
}
</script>

<template>
  <div class="management-page settings-page">
    <section class="page-heading">
      <div><div class="eyebrow">SETTINGS</div><h1>系统设置</h1><p>查看当前账号、所属学校和平台服务状态。</p></div>
    </section>
    <div class="settings-grid">
      <section class="content-card management-card">
        <div class="card-heading"><div><h3>账号信息</h3><p>当前登录的 CampusRelay 账号</p></div><span class="status-chip approved">已登录</span></div>
        <dl class="info-list">
          <div><dt>显示名称</dt><dd>{{ auth.user.value?.display_name || '—' }}</dd></div>
          <div><dt>登录账号</dt><dd class="mono">@{{ auth.user.value?.username || '—' }}</dd></div>
        <div><dt>平台身份</dt><dd>{{ identityLabel }}</dd></div>
          <div><dt>当前学校</dt><dd>{{ auth.activeSchool.value?.school_name || '未选择学校' }}</dd></div>
          <div><dt>当前角色</dt><dd>{{ activeRole }}</dd></div>
          <div><dt>登录状态</dt><dd>{{ sessionExpiry }}</dd></div>
        </dl>
        <div class="settings-actions"><button class="ui-btn ui-btn-danger-ghost" type="button" :disabled="loggingOut" @click="doLogout">{{ loggingOut ? '正在退出…' : '退出当前账号' }}</button></div>
      </section>

      <section class="content-card management-card">
        <div class="card-heading"><div><h3>服务状态</h3><p>实时检查后端与数据库</p></div><button class="ui-btn ui-btn-sm" type="button" :disabled="health === 'checking' || database === 'checking'" @click="checkHealth">重新检查</button></div>
        <ul class="health-list">
          <li><span class="health-orb" :class="health"></span><div><strong>CampusRelay API</strong><small>{{ health === 'ok' ? '服务运行正常' : health === 'checking' ? '正在检查…' : '暂时无法连接' }}</small></div></li>
          <li><span class="health-orb" :class="database"></span><div><strong>PostgreSQL 数据库</strong><small>{{ database === 'ok' ? '数据库连接正常' : database === 'checking' ? '正在检查…' : '数据库连接异常' }}</small></div></li>
        </ul>
        <div class="about-line"><span>CampusRelay Web</span><span>版本 {{ webVersion }}</span></div>
      </section>
    </div>

    <section v-if="auth.schools.value.length" class="content-card management-card school-membership-card">
      <div class="card-heading"><div><h3>我的学校</h3><p>一个账号可以加入多个学校，切换后管理对应学校的信息。</p></div></div>
      <div class="membership-cards">
        <button v-for="school in auth.schools.value" :key="school.school_id" class="membership-card" :class="{ current: auth.activeSchool.value?.school_id === school.school_id }" type="button" :disabled="switchingId !== null" @click="switchTo(school.school_id)">
          <span class="entity-avatar">{{ school.school_name.slice(0, 1) }}</span>
          <span><strong>{{ school.school_name }}</strong><small>{{ roleLabels[school.role] || school.role }}</small></span>
          <span class="membership-state">{{ auth.activeSchool.value?.school_id === school.school_id ? '当前学校' : switchingId === school.school_id ? '切换中…' : '切换 →' }}</span>
        </button>
      </div>
    </section>
  </div>
</template>