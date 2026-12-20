<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../stores/auth'
import { loadSchools, schools, loading as schoolsLoading } from '../stores/schools'
import { notify } from '../composables/useToast'

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const switching = ref(false)
const loggingOut = ref(false)
const mobileNavOpen = ref(false)

const activePage = computed(() => String(route.meta.title || '总览'))
const activeSchool = computed(() => auth.activeSchool.value)
const isPlatform = computed(() => auth.isPlatformAdmin.value)
const isSuper = computed(() => auth.isSuperAdmin.value)

interface NavItem { name: string; icon: string; path: string }
interface NavGroup { label: string; items: NavItem[] }

const navGroups = computed<NavGroup[]>(() => {
  const groups: NavGroup[] = []
  if (isPlatform.value) {
    groups.push({ label: '平台管理', items: [
      { name: '总览', icon: '◫', path: '/dashboard' },
      { name: '学校管理', icon: '▤', path: '/school-manage' },
      { name: '学校管理员', icon: '♛', path: '/school-admins' },
      { name: '审核中心', icon: '✓', path: '/review-center' },
      { name: '账号管理', icon: '♙', path: '/user-manage' },
      { name: '操作审计', icon: '◈', path: '/audit-logs' },
      ...(isSuper.value ? [{ name: '服务器管理员', icon: '★', path: '/server-admins' }] : []),
    ] })
  }
  if (activeSchool.value) {
    const items: NavItem[] = []
    if (isPlatform.value || ['owner', 'admin', 'teacher'].includes(activeSchool.value.role)) {
      items.push({ name: '班级管理', icon: '▦', path: '/class-manage' })
    }
    if (isPlatform.value || ['owner', 'admin'].includes(activeSchool.value.role)) {
      items.push({ name: '设备管理', icon: '▣', path: '/device-manage' })
      items.push({ name: '诊断日志', icon: '☷', path: '/device-diagnostics' })
    }
    if (!isPlatform.value && ['owner', 'admin'].includes(activeSchool.value.role)) {
      items.push({ name: '操作审计', icon: '◈', path: '/audit-logs' })
    }
    if (isPlatform.value || ['owner', 'admin', 'teacher'].includes(activeSchool.value.role)) {
      items.push({ name: '消息中心', icon: '✉', path: '/message-center' })
    }
    if (items.length) groups.push({ label: activeSchool.value.school_name, items })
  }
  groups.push({ label: '个人', items: [
    ...(isPlatform.value ? [] : [{ name: '总览', icon: '◫', path: '/dashboard' }]),
    { name: '系统设置', icon: '⚙', path: '/settings' },
    { name: '更新日志', icon: '◷', path: '/changelog' },
  ] })
  return groups
})

const availableSchools = computed(() => {
  if (isPlatform.value) {
    return schools.value
      .filter((school) => school.status === '正常')
      .map((school) => ({ id: school.id, name: school.name }))
  }
  return auth.schools.value.map((school) => ({ id: school.school_id, name: school.school_name }))
})

const roleText = computed(() => {
  if (isPlatform.value) {
    const label = isSuper.value ? '最高管理员' : '服务器管理员'
    return activeSchool.value ? `${label} · 学校视图` : label
  }
  const role = activeSchool.value?.role || ''
  return ({ owner: '学校管理员', admin: '学校管理员', teacher: '教师', student: '学生' } as Record<string, string>)[role] || '学校成员'
})

const avatarText = computed(() => (auth.user.value?.display_name || auth.user.value?.username || 'C').slice(0, 1).toUpperCase())

watch(() => route.fullPath, () => { mobileNavOpen.value = false })

watch(isPlatform, async (value) => {
  if (!value) return
  try { await loadSchools() } catch { /* 学校管理页会显示具体错误 */ }
}, { immediate: true })

async function onSchoolChange(event: Event) {
  const select = event.target as HTMLSelectElement
  const schoolId = Number(select.value)
  if (!schoolId || schoolId === activeSchool.value?.school_id) return
  switching.value = true
  try {
    await auth.selectSchool(schoolId)
    notify(`已切换到 ${activeSchool.value?.school_name || '所选学校'}`, 'info')
  } catch (error) {
    select.value = String(activeSchool.value?.school_id || '')
    notify(error instanceof Error ? error.message : '切换学校失败', 'error')
  } finally { switching.value = false }
}

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await auth.logout()
    await router.push({ name: 'login' })
    notify('已安全退出', 'info')
  } catch (error) {
    notify(error instanceof Error ? error.message : '退出登录失败', 'error')
  } finally { loggingOut.value = false }
}
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar console-sidebar" :class="{ 'mobile-open': mobileNavOpen }">
      <div class="brand">
        <div class="brand-mark">C</div>
        <div class="brand-copy">
          <strong>CampusRelay</strong>
          <span>校讯桥管理控制台</span>
        </div>
      </div>

      <div class="sidebar-scroll">
        <div v-for="group in navGroups" :key="group.label" class="nav-group">
          <div class="nav-caption">{{ group.label }}</div>
          <nav class="nav-list">
            <router-link
              v-for="item in group.items" :key="item.path" :to="item.path"
              class="nav-item" :class="{ active: route.path === item.path }"
              @click="mobileNavOpen = false"
            >
              <span class="nav-icon">{{ item.icon }}</span>
              <span>{{ item.name }}</span>
              <span v-if="route.path === item.path" class="nav-indicator"></span>
            </router-link>
          </nav>
        </div>
        <div v-if="activeSchool?.school_code" class="sidebar-school-code"><span>学校注册码</span><strong>{{ activeSchool.school_code }}</strong></div>
      </div>

      <div class="sidebar-bottom">
        <div class="connection-status">
          <span class="connection-dot"></span>
          <span>线上服务 · 已连接</span>
        </div>
        <div class="sidebar-user">
          <div class="user-avatar">{{ avatarText }}</div>
          <div class="user-info">
            <strong>{{ auth.user.value?.display_name || auth.user.value?.username }}</strong>
            <span>{{ roleText }}</span>
          </div>
          <button class="logout-button" type="button" title="退出登录" :disabled="loggingOut" @click="handleLogout">
            {{ loggingOut ? '…' : '退出' }}
          </button>
        </div>
      </div>
    </aside>
    <button v-if="mobileNavOpen" class="sidebar-backdrop" type="button" aria-label="关闭导航菜单" @click="mobileNavOpen = false"></button>

    <main class="main-area">
      <header class="topbar">
        <div class="topbar-left">
          <button class="mobile-menu-button" type="button" aria-label="打开导航菜单" @click="mobileNavOpen = true">☰</button>
          <div class="breadcrumb">
            <span>CampusRelay</span>
            <span class="breadcrumb-separator">/</span>
            <strong>{{ activePage }}</strong>
          </div>
        </div>

        <div class="topbar-right">
          <label v-if="availableSchools.length" class="school-switcher">
            <span class="switcher-label">{{ isPlatform ? '学校工作台' : '当前学校' }}</span>
            <select
              :value="activeSchool?.school_id || ''"
              :disabled="switching || schoolsLoading"
              aria-label="选择当前学校"
              @change="onSchoolChange"
            >
              <option v-if="isPlatform && !activeSchool" value="" disabled>选择学校</option>
              <option v-for="school in availableSchools" :key="school.id" :value="school.id">{{ school.name }}</option>
            </select>
          </label>
          <div class="environment-label">
            <span class="environment-dot"></span>
            线上服务
          </div>
          <div class="topbar-avatar">{{ avatarText }}</div>
        </div>
      </header>

      <div class="page-content">
        <router-view />
      </div>
    </main>
  </div>
</template>