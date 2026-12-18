<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../stores/auth'
import { loadSchools, schoolStats } from '../stores/schools'
import { listClassrooms, listClassroomCreationRequests, listDevices, listPlatformUsers, listSchoolRegistrationRequests, listTeacherRegistrations } from '../api/campusrelay'
import type { Classroom, Device, ClassroomCreationRequest, SchoolRegistrationRequest, TeacherRegistration } from '../api/campusrelay'

const router = useRouter()
const auth = useAuth()
const loading = ref(true)
const loadError = ref('')
const registrations = ref<TeacherRegistration[]>([])
const classroomRequests = ref<ClassroomCreationRequest[]>([])
const schoolRegistrations = ref<SchoolRegistrationRequest[]>([])
const userTotal = ref(0)
const classrooms = ref<Classroom[]>([])
const devices = ref<Device[]>([])

const greeting = computed(() => {
  const hour = new Date().getHours()
  return hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好'
})
const displayName = computed(() => auth.user.value?.display_name || auth.user.value?.username || '')
const isPlatform = computed(() => auth.isPlatformAdmin.value)
const activeSchool = computed(() => auth.activeSchool.value)
const pending = computed(() => [
  ...registrations.value.map((item) => ({ id: `t-${item.request_id}`, kind: '教师注册', title: item.display_name, meta: `${item.school_name} · @${item.username}`, time: item.created_at })),
  ...classroomRequests.value.map((item) => ({ id: `c-${item.request_id}`, kind: '班级创建', title: item.class_name, meta: `${item.school_name} · ${item.display_name}`, time: item.created_at })),
  ...schoolRegistrations.value.map((item) => ({ id: `s-${item.request_id}`, kind: '学校注册', title: item.school_name, meta: `申请人 ${item.display_name} · @${item.username}`, time: item.created_at })),
].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, 6))
const pendingTotal = computed(() => registrations.value.length + classroomRequests.value.length + schoolRegistrations.value.length)

const quickLinks = computed(() => {
  if (isPlatform.value) return [
    { title: '学校管理', note: '创建与维护学校信息', icon: '▤', tone: 'purple', to: '/school-manage' },
    { title: '审核中心', note: '处理教师、班级与学校注册申请', icon: '✓', tone: 'orange', to: '/review-center' },
    auth.isSuperAdmin.value
      ? { title: '服务器管理员', note: '添加或移除服务器管理员', icon: '★', tone: 'blue', to: '/server-admins' }
      : { title: '账号管理', note: '查看账号与所属学校', icon: '♙', tone: 'blue', to: '/user-manage' },
  ]
  return [
    { title: '班级管理', note: '查看班级列表与班级代码', icon: '▦', tone: 'purple', to: '/class-manage' },
    { title: '设备管理', note: auth.canManageSchool.value ? '登记与绑定教室设备' : '设备由学校管理员维护', icon: '▣', tone: 'green', to: '/device-manage', hide: !auth.canManageSchool.value },
    { title: '消息中心', note: '向教室设备发送消息', icon: '✉', tone: 'blue', to: '/message-center' },
  ].filter((item) => !item.hide)
})

function fmt(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    if (isPlatform.value) {
      const [schoolResult, regResult, reqResult, schoolRegResult, usersResult] = await Promise.allSettled([
        loadSchools(true), listTeacherRegistrations('pending'), listClassroomCreationRequests('pending'), listSchoolRegistrationRequests('pending'), listPlatformUsers(),
      ])
      if (regResult.status === 'fulfilled') registrations.value = regResult.value.registrations
      if (reqResult.status === 'fulfilled') classroomRequests.value = reqResult.value.requests
      if (schoolRegResult.status === 'fulfilled') schoolRegistrations.value = schoolRegResult.value.requests
      if (usersResult.status === 'fulfilled') userTotal.value = usersResult.value.total
      const rejection = [schoolResult, regResult, reqResult, schoolRegResult, usersResult].find((item) => item.status === 'rejected')
      if (rejection?.status === 'rejected') throw rejection.reason
    }
    if (activeSchool.value) {
      classrooms.value = (await listClassrooms()).classrooms
      if (auth.canManageSchool.value) devices.value = (await listDevices()).devices
      else devices.value = []
    } else { classrooms.value = []; devices.value = [] }
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载总览数据失败'
  } finally { loading.value = false }
}

watch(() => [auth.activeSchool.value?.school_id, auth.isPlatformAdmin.value], load, { immediate: true })
</script>

<template>
  <div class="dashboard-page">
    <section class="page-heading">
      <div>
        <div class="eyebrow">OVERVIEW</div>
        <h1>{{ greeting }}，{{ displayName }}</h1>
        <p>{{ activeSchool ? `当前正在查看「${activeSchool.school_name}」` : '这里是 CampusRelay 校讯桥的工作概览。' }}</p>
      </div>
      <div class="date-label">{{ new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) }}</div>
    </section>

    <section class="welcome-panel dashboard-welcome">
      <div>
        <span class="welcome-label">CAMPUSRELAY</span>
        <h2>{{ isPlatform ? '让学校与教室保持顺畅连接' : '让每一条通知都准确抵达教室' }}</h2>
        <p>{{ isPlatform ? '从审核、学校到账号，在一个工作台里完成平台管理。' : '管理班级、设备和消息，实时掌握当前学校的运行情况。' }}</p>
      </div>
      <div class="welcome-decoration">C</div>
    </section>

    <div v-if="loadError" class="ui-alert error dashboard-alert">{{ loadError }} <button type="button" @click="load">重试</button></div>

    <section v-if="isPlatform" class="stats-grid">
      <article class="stat-card"><div class="stat-top"><span>学校总数</span><span class="stat-icon purple">▤</span></div><strong>{{ schoolStats.total }}</strong><small>已接入平台的学校</small></article>
      <article class="stat-card"><div class="stat-top"><span>正常运行的学校</span><span class="stat-icon green">✓</span></div><strong>{{ schoolStats.active }}</strong><small>可用于教学管理</small></article>
      <article class="stat-card"><div class="stat-top"><span>平台账号</span><span class="stat-icon blue">♙</span></div><strong>{{ userTotal }}</strong><small>当前账号总数</small></article>
      <article class="stat-card"><div class="stat-top"><span>待审核事项</span><span class="stat-icon orange">◷</span></div><strong>{{ pendingTotal }}</strong><small>教师、班级与学校注册申请</small></article>
    </section>

    <section v-else class="stats-grid">
      <article class="stat-card"><div class="stat-top"><span>班级总数</span><span class="stat-icon purple">▦</span></div><strong>{{ classrooms.length }}</strong><small>{{ activeSchool?.school_name || '当前学校' }}</small></article>
      <article class="stat-card"><div class="stat-top"><span>启用班级</span><span class="stat-icon green">✓</span></div><strong>{{ classrooms.filter((item) => item.status === 'active').length }}</strong><small>正常教学的班级</small></article>
      <article v-if="auth.canManageSchool.value" class="stat-card"><div class="stat-top"><span>已接入设备</span><span class="stat-icon blue">▣</span></div><strong>{{ devices.length }}</strong><small>当前绑定班级的设备</small></article>
      <article v-else class="stat-card"><div class="stat-top"><span>教师身份</span><span class="stat-icon blue">♙</span></div><strong>{{ displayName.slice(0, 4) }}</strong><small>任课教师</small></article>
      <article class="stat-card"><div class="stat-top"><span>学校状态</span><span class="stat-icon green">●</span></div><strong class="stat-word">正常</strong><small>{{ activeSchool?.role === 'teacher' ? '教师账号已激活' : '学校管理员账号' }}</small></article>
    </section>

    <section class="dashboard-grid">
      <article class="content-card activity-card">
        <div class="card-heading"><div><h3>{{ isPlatform ? '待处理审核' : '近期班级' }}</h3><p>{{ isPlatform ? '需要服务器管理员确认的最新申请' : '当前学校最近创建的班级' }}</p></div>
          <button v-if="isPlatform" class="text-action" type="button" @click="router.push('/review-center')">查看全部 →</button>
          <span v-else class="muted-label">{{ classrooms.length }} 个班级</span>
        </div>
        <div v-if="loading" class="compact-empty">正在加载数据…</div>
        <div v-else-if="isPlatform && !pending.length" class="compact-empty"><strong>目前没有待审核事项</strong><span>新的教师、班级或学校注册申请会出现在这里。</span></div>
        <div v-else-if="isPlatform" class="activity-list">
          <div v-for="item in pending" :key="item.id" class="activity-item">
            <span class="activity-marker" :class="item.kind === '教师注册' ? 'purple-marker' : item.kind === '学校注册' ? 'orange-marker' : 'blue-marker'"></span>
            <div><strong>{{ item.kind }} · {{ item.title }}</strong><p>{{ item.meta }}</p></div><time>{{ fmt(item.time) }}</time>
          </div>
        </div>
        <div v-else-if="!classrooms.length" class="compact-empty"><strong>还没有班级</strong><span>前往班级管理创建或申请你的第一个班级。</span></div>
        <div v-else class="activity-list">
          <div v-for="item in classrooms.slice(0, 5)" :key="item.id" class="activity-item">
            <span class="activity-marker green-marker"></span><div><strong>{{ item.name }}</strong><p>{{ item.grade || '未设置年级' }} · {{ item.status === 'active' ? '正常' : '已停用' }}</p></div><time>{{ fmt(item.created_at) }}</time>
          </div>
        </div>
      </article>

      <article class="content-card shortcuts-card">
        <div class="card-heading"><div><h3>快捷入口</h3><p>快速进入常用功能</p></div></div>
        <button v-for="item in quickLinks" :key="item.to" class="shortcut-item" type="button" @click="router.push(item.to)">
          <span class="shortcut-icon" :class="item.tone">{{ item.icon }}</span>
          <span><strong>{{ item.title }}</strong><small>{{ item.note }}</small></span><span class="shortcut-arrow">›</span>
        </button>
      </article>
    </section>
  </div>
</template>