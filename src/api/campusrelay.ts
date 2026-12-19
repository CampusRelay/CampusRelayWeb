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
export interface Classroom { id: number; name: string; code: string; grade: string | null; status: string; created_at: string }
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
export interface SchoolMember { user_id: number; username: string; display_name: string; role: string; status: string; joined_at: string }
export function listSchoolMembers(status = 'active') {
  return apiRequest<{ total: number; members: SchoolMember[] }>(`/school/members?status=${status}`)
}
export interface ClassroomMember { user_id: number; username: string; display_name: string; role: string; status: string; joined_at: string }
export function listClassroomMembers(classroomId: number) {
  return apiRequest<{ total: number; members: ClassroomMember[] }>(`/school/classrooms/${classroomId}/members`)
}
export function addClassroomMember(classroomId: number, data: { user_id: number; role: string }) {
  return apiRequest(`/school/classrooms/${classroomId}/members`, { method: 'POST', body: JSON.stringify(data) })
}
export function updateClassroomMember(classroomId: number, userId: number, data: { role?: string; status?: string }) {
  return apiRequest(`/school/classrooms/${classroomId}/members/${userId}`, { method: 'PATCH', body: JSON.stringify(data) })
}
export function removeClassroomMember(classroomId: number, userId: number) {
  return apiRequest(`/school/classrooms/${classroomId}/members/${userId}`, { method: 'DELETE' })
}
export interface JoinRequest {
  request_id: string; user_id: number; username: string; display_name: string; requested_role: string;
  request_status: string; created_at: string; reviewed_at: string | null; review_note: string | null
}
export function listClassroomJoinRequests(classroomId: number, status = 'pending') {
  return apiRequest<{ total: number; requests: JoinRequest[] }>(`/school/classrooms/${classroomId}/join-requests?status_filter=${status}`)
}
export function reviewClassroomJoinRequest(classroomId: number, requestId: string, decision: 'approved' | 'rejected', review_note?: string) {
  return apiRequest(`/school/classrooms/${classroomId}/join-requests/${encodeURIComponent(requestId)}/review`, {
    method: 'POST', body: JSON.stringify({ decision, review_note: review_note || null }),
  })
}

/* ---------- 设备 ---------- */
export interface Device {
  id: number; serial_number: string; name: string; device_type: string; status: string; online: boolean;
  classroom_id: number | null; classroom_name: string | null; bound_at: string | null; last_seen_at: string | null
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
  id: number; title: string | null; content: string; message_type: string; duration_seconds: number; status: string; created_at: string;
  deliveries: Record<string, number>
}
export function listClassroomMessages(classroomId: number, limit = 50) {
  return apiRequest<{ total: number; messages: ClassroomMessage[] }>(`/school/classrooms/${classroomId}/messages?limit=${limit}`)
}
export function sendClassroomMessage(classroomId: number, data: { title: string | null; content: string; message_type: string; duration_seconds: number }) {
  return apiRequest<{ message_id: number; delivery_count: number; duration_seconds: number; created_at: string }>(`/school/classrooms/${classroomId}/messages`, {
    method: 'POST', body: JSON.stringify(data),
  })
}

/* ---------- 平台账号 ---------- */
export interface PlatformUser {
  id: number; username: string; display_name: string; status: string; is_platform_admin: boolean; is_super_admin: boolean; created_at: string;
  memberships: { school_id: number; school_name: string; role: string; status: string }[]
}
export function listPlatformUsers(query = '') {
  return apiRequest<{ total: number; users: PlatformUser[] }>(`/platform/users?query=${encodeURIComponent(query)}&limit=200`)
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