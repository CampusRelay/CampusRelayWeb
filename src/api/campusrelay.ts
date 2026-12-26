import { apiRequest } from './client'

/* ---------- 认证与学校 ---------- */
export interface AuthUser { user_id: number; username: string; display_name: string }
export interface SchoolChoice { school_id: number; school_name: string; school_code: string; role: string }
export interface SessionInfo {
  user: AuthUser
  schools: SchoolChoice[]
  active_school: SchoolChoice | null
  is_platform_admin: boolean
  is_super_admin: boolean
  session: { expires_at: string }
}

/* ---------- 审核中心 ---------- */
export interface RegistrationStart {
  status: 'auto_approved' | 'pending'
  request_id: string
  message: string
  user_id: number | null
  school_name: string
}
export function registerTeacher(data: { school_code: string; username: string; display_name: string; password: string; turnstile_token: string }) {
  return apiRequest<RegistrationStart>('/auth/register', { method: 'POST', body: JSON.stringify(data) })
}
export function getRegistrationStatus(requestId: string) {
  return apiRequest<{ status: 'pending' | 'auto_approved' | 'approved' | 'rejected'; request_id: string; username: string; reviewed_at: string | null }>(`/auth/registration-status/${encodeURIComponent(requestId)}`)
}
export interface RegistrationRegion {
  code: string; name: string; cityCode: string; provinceCode: string; province: string; city: string; zipCode: string
}
export function listRegistrationRegions() {
  return apiRequest<{ status: string; regions: RegistrationRegion[] }>('/auth/registration-regions')
}
export interface SchoolRegistrationStart {
  status: 'pending'
  request_id: string
  school_name: string
  postcode: string
  message: string
}
export function registerSchool(data: { school_name: string; district_code: string; address: string; contact: string; phone: string; username: string; display_name: string; password: string; turnstile_token: string }) {
  return apiRequest<SchoolRegistrationStart>('/auth/school-register', { method: 'POST', body: JSON.stringify(data) })
}
export interface SchoolRegistrationStatus {
  request_id: string
  school_name: string
  address: string
  contact: string
  phone: string
  username: string
  display_name: string
  district_code: string | null
  postcode: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  reviewed_at: string | null
  review_note: string | null
  user_id: number | null
  school_id: number | null
  school_code: string | null
}
export function getSchoolRegistrationStatus(requestId: string) {
  return apiRequest<SchoolRegistrationStatus>(`/auth/school-registration-status/${encodeURIComponent(requestId)}`)
}

export type RequestStatus = 'pending' | 'auto_approved' | 'approved' | 'rejected'
export interface TeacherRegistration {
  request_id: string
  school_id: number
  school_name: string
  username: string
  display_name: string
  status: RequestStatus
  request_date: string
  created_at: string
  reviewed_at: string | null
  review_note: string | null
  user_id: number | null
}
export async function listTeacherRegistrations(status = 'pending') {
  return apiRequest<{ total: number; registrations: TeacherRegistration[] }>(
    `/platform/teacher-registrations?status=${status}&limit=200`,
  )
}
export function approveTeacherRegistration(id: string) {
  return apiRequest(`/platform/teacher-registrations/${encodeURIComponent(id)}/approve`, { method: 'POST' })
}
export function rejectTeacherRegistration(id: string, reason: string) {
  return apiRequest(`/platform/teacher-registrations/${encodeURIComponent(id)}/reject`, {
    method: 'POST', body: JSON.stringify({ reason }),
  })
}
export interface SchoolRegistrationRequest extends SchoolRegistrationStatus {
  reviewed_by_user_id: number | null
}
export function listSchoolRegistrationRequests(status = 'pending') {
  return apiRequest<{ total: number; requests: SchoolRegistrationRequest[] }>(`/platform/school-registration-requests?status=${status}&limit=200`)
}
export function approveSchoolRegistration(id: string) {
  return apiRequest<{ status: string; message: string; user_id: number; school_id: number; school_code: string }>(`/platform/school-registration-requests/${encodeURIComponent(id)}/approve`, { method: 'POST' })
}
export function rejectSchoolRegistration(id: string, reason: string) {
  return apiRequest(`/platform/school-registration-requests/${encodeURIComponent(id)}/reject`, {
    method: 'POST', body: JSON.stringify({ reason }),
  })
}

/* ---------- 班级与成员 ---------- */
export interface Classroom { id: number; name: string; code: string; grade: string | null; status: string; device_status?: 'online' | 'offline' | 'unbound'; device_name?: string | null; created_at: string }
export function listClassrooms(includeInactive = false) {
  return apiRequest<{ total: number; classrooms: Classroom[] }>(`/school/classrooms?include_inactive=${includeInactive}`)
}
export function createClassroom(class_name: string) {
  return apiRequest<{ status: string; classroom_id: number; message: string }>('/school/classrooms', {
    method: 'POST', body: JSON.stringify({ class_name }),
  })
}
export function updateClassroom(id: number, data: { name?: string; grade?: string | null }) {
  return apiRequest(`/school/classrooms/${id}`, { method: 'PATCH', body: JSON.stringify(data) })
}
export function deactivateClassroom(id: number) {
  return apiRequest(`/school/classrooms/${id}`, { method: 'DELETE' })
}
export function deleteClassroom(id: number) {
  return apiRequest<{ status: string; message: string; unbound_devices: number }>(`/school/classrooms/${id}/delete`, { method: 'POST' })
}


/* ---------- 设备 ---------- */
export interface Device {
  id: number; serial_number: string; name: string; device_type: string; status: string; online: boolean;
  classroom_id: number | null; classroom_name: string | null; bound_at: string | null; last_seen_at: string | null
}
export interface DeviceEnrollmentCode { code: string; expires_at: string; school_id: number; school_name: string }
export function createDeviceEnrollmentCode() {
  return apiRequest<DeviceEnrollmentCode>('/school/devices/enrollment-codes', { method: 'POST' })
}
export function listDevices() {
  return apiRequest<{ total: number; devices: Device[] }>('/school/devices')
}
export function registerDevice(data: { serial_number: string; name: string; device_type: string; classroom_id: number }) {
  return apiRequest('/school/devices', { method: 'POST', body: JSON.stringify(data) })
}
export function bindDevice(deviceId: number, classroom_id: number) {
  return apiRequest(`/school/devices/${deviceId}/bind`, { method: 'POST', body: JSON.stringify({ classroom_id }) })
}
export function unbindDevice(deviceId: number) {
  return apiRequest(`/school/devices/${deviceId}/unbind`, { method: 'POST' })
}

/* ---------- 消息 ---------- */
export interface ClassroomMessage {
  id: number; title: string | null; sender_name: string | null; content: string; message_type: string; duration_seconds: number; status: string; created_at: string;
  deliveries: Record<string, number>; requires_confirmation?: boolean; confirmed_count?: number
}
export function listMessageSenderNames() {
  return apiRequest<{ status: string; default_name: string; names: string[]; last_classroom_id?: number | null }>('/school/messages/sender-names')
}
export function listClassroomMessages(classroomId: number, limit = 50) {
  return apiRequest<{ total: number; messages: ClassroomMessage[] }>(`/school/classrooms/${classroomId}/messages?limit=${limit}`)
}
export function sendClassroomMessage(classroomId: number, data: { title: string | null; sender_name: string; content: string; message_type: string; duration_seconds: number; requires_confirmation?: boolean }) {
  return apiRequest<{ message_id: number; sender_name: string; delivery_count: number; duration_seconds: number; created_at: string }>(`/school/classrooms/${classroomId}/messages`, {
    method: 'POST', body: JSON.stringify(data),
  })
}

/* ---------- 平台账号 ---------- */
export interface PlatformUser {
  id: number; username: string; display_name: string; status: string; is_platform_admin: boolean; is_super_admin: boolean; created_at: string;
  memberships: { school_id: number; school_name: string; role: string; status: string }[]
}
export type PlatformUserCategory = 'all' | 'server_admin' | 'school_admin' | 'ordinary'
export function listPlatformUsers(query = '', category: PlatformUserCategory = 'all') {
  return apiRequest<{ total: number; users: PlatformUser[] }>(`/platform/users?query=${encodeURIComponent(query)}&category=${category}&limit=200`)
}
export function updatePlatformUserStatus(userId: number, status: 'active' | 'inactive') {
  return apiRequest(`/platform/users/${userId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
}

/* ---------- 服务器管理员（仅最高管理员可管理） ---------- */
export interface PlatformAdmin {
  user_id: number; username: string; display_name: string; status: string; is_super_admin: boolean; created_at: string
}
export function listPlatformAdmins() {
  return apiRequest<{ total: number; admins: PlatformAdmin[] }>('/platform/admins')
}
export function addPlatformAdmin(data: { username: string; display_name?: string; password?: string }) {
  return apiRequest<{ status: string; message: string; admin: PlatformAdmin; created: boolean }>('/platform/admins', { method: 'POST', body: JSON.stringify(data) })
}
export function removePlatformAdmin(userId: number) {
  return apiRequest(`/platform/admins/${userId}`, { method: 'DELETE' })
}

/* ---------- 学校管理员（最高管理员 / 服务器管理员可管理） ---------- */
export interface SchoolAdmin {
  membership_id: number
  user_id: number
  username: string
  display_name: string
  user_status: string
  school_id: number
  school_name: string
  school_code: string
  school_status: string
  role: string
  joined_at: string
}
export function listSchoolAdmins() {
  return apiRequest<{ status: string; total: number; admins: SchoolAdmin[] }>('/platform/school-admins')
}
export function addSchoolAdmin(data: { school_id: number; username: string; display_name?: string; password?: string }) {
  return apiRequest<{ status: string; message: string; admin: SchoolAdmin; created: boolean }>('/platform/school-admins', { method: 'POST', body: JSON.stringify(data) })
}
export function updateSchoolAdmin(membershipId: number, data: { username?: string; display_name?: string; password?: string }) {
  return apiRequest<{ status: string; message: string; admin: SchoolAdmin }>(`/platform/school-admins/${membershipId}`, { method: 'PATCH', body: JSON.stringify(data) })
}
export function removeSchoolAdmin(membershipId: number) {
  return apiRequest(`/platform/school-admins/${membershipId}`, { method: 'DELETE' })
}
/* ---------- 操作审计与设备诊断 ---------- */
export interface AuditLog { id: number; actor_name: string; school_id: number | null; school_name: string | null; category: string; action: string; detail: string; created_at: string }
export function listAuditLogs(query = '', category = '', limit = 150) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (query) params.set('query', query)
  if (category) params.set('category', category)
  return apiRequest<{ status: string; total: number; logs: AuditLog[] }>(`/api/audit-logs?${params.toString()}`)
}
export interface DeviceDiagnosticReport { id: number; device_id: number; device_name: string; classroom_name: string | null; app_version: string; logs: string; reported_at: string; online: boolean }
export function listDeviceDiagnostics(limit = 100) {
  return apiRequest<{ status: string; total: number; reports: DeviceDiagnosticReport[] }>(`/school/device-diagnostics?limit=${limit}`)
}
/* ---------- 学校普通用户管理（三种管理员可用） ---------- */
export interface SchoolOrdinaryUser { id: number; username: string; display_name: string; status: string; membership_role: string; created_at: string }
export function listSchoolOrdinaryUsers(query = '') {
  return apiRequest<{ status: string; total: number; users: SchoolOrdinaryUser[] }>(`/school/users?query=${encodeURIComponent(query)}`)
}
export function updateSchoolOrdinaryUserDisplayName(userId: number, display_name: string) {
  return apiRequest<{ status: string; user_id: number; display_name: string }>(`/school/users/${userId}/display-name`, { method: 'PATCH', body: JSON.stringify({ display_name }) })
}
export function removeSchoolOrdinaryUser(userId: number) {
  return apiRequest<{ status: string; message: string }>(`/school/users/${userId}`, { method: 'DELETE' })
}
export function updatePlatformUserDisplayName(userId: number, display_name: string) {
  return apiRequest<{ status: string; user_id: number; display_name: string }>(`/platform/users/${userId}/display-name`, { method: 'PATCH', body: JSON.stringify({ display_name }) })
}
export function deletePlatformOrdinaryUser(userId: number) {
  return apiRequest<{ status: string; message: string }>(`/platform/users/${userId}`, { method: 'DELETE' })
}

export function deleteDevice(deviceId: number) {
  return apiRequest<{ status: string; message: string }>(`/school/devices/${deviceId}`, { method: 'DELETE' })
}
