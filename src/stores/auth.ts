import { computed, ref } from 'vue'
import { apiRequest, ApiError } from '../api/client'
import type { AuthUser, SchoolChoice, SessionInfo } from '../api/campusrelay'

const user = ref<AuthUser | null>(null)
const schools = ref<SchoolChoice[]>([])
const activeSchool = ref<SchoolChoice | null>(null)
const isPlatformAdmin = ref(false)
const isSuperAdmin = ref(false)
const checked = ref(false)
const sessionError = ref('')
let pending: Promise<void> | null = null

function clearSession() {
  try { sessionStorage.removeItem('campusrelay_session_token') } catch { /* ignore */ }
  user.value = null
  schools.value = []
  activeSchool.value = null
  isPlatformAdmin.value = false
  isSuperAdmin.value = false
}

async function loadSession(): Promise<void> {
  try {
    const info = await apiRequest<SessionInfo>('/auth/me')
    user.value = info.user
    schools.value = info.schools
    activeSchool.value = info.active_school
    isPlatformAdmin.value = info.is_platform_admin
    isSuperAdmin.value = info.is_super_admin
    sessionError.value = ''
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) clearSession()
    else sessionError.value = error instanceof Error ? error.message : '无法读取登录状态'
  } finally {
    checked.value = true
  }
}

export function ensureSession(): Promise<void> {
  if (checked.value) return Promise.resolve()
  if (!pending) pending = loadSession().finally(() => { pending = null })
  return pending
}

export async function login(username: string, password: string, turnstileToken: string): Promise<void> {
  const result = await apiRequest<{ session_token?: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password, turnstile_token: turnstileToken }),
  })
  if (result.session_token) {
    try { sessionStorage.setItem('campusrelay_session_token', result.session_token) } catch { /* Cookie 仍可兜底 */ }
  }
  await loadSession()
  if (!user.value) throw new ApiError('登录状态未建立，请检查浏览器 Cookie/存储设置后重试。', 401)
}

export async function selectSchool(schoolId: number): Promise<void> {
  await apiRequest('/auth/select-school', { method: 'POST', body: JSON.stringify({ school_id: schoolId }) })
  await loadSession()
}

export async function logout(): Promise<void> {
  try { await apiRequest('/auth/logout', { method: 'POST' }) } finally { clearSession() }
}

export function useAuth() {
  return {
    user, schools, activeSchool, isPlatformAdmin, isSuperAdmin, checked, sessionError,
    isAuthenticated: computed(() => user.value !== null),
    canManageSchool: computed(() => isPlatformAdmin.value || ['owner', 'admin'].includes(activeSchool.value?.role || '')),
    canTeach: computed(() => isPlatformAdmin.value || ['owner', 'admin', 'teacher'].includes(activeSchool.value?.role || '')),
    ensureSession, loadSession, login, selectSchool, logout,
  }
}