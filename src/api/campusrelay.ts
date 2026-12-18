import { apiRequest } from './client'

/* ---------- 认证与学校 ---------- */
export interface AuthUser { user_id: number; username: string; display_name: string }
export interface SchoolChoice { school_id: number; school_name: string; role: string }
export interface SessionInfo {
  user: AuthUser
  schools: SchoolChoice[]
  active_school: SchoolChoice | null
  is_platform_admin: boolean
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
export function registerTeacher(data: { school_name: string; join_code: string; username: string; display_name: string; password: string }) {
  return apiRequest<RegistrationStart>('/auth/register', { method: 'POST', body: JSON.stringify(data) })
}
export function getRegistrationStatus(requestId: string) {
  return apiRequest<{ status: 'pending' | 'auto_approved' | 'approved' | 'rejected'; request_id: string; username: string; reviewed_at: string | null }>(`/auth/registration-status/${encodeURIComponent(requestId)}`)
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
export interface ClassroomCreationRequest {
  request_id: string
  school_id: number
  school_name: string
  user_id: number
  display_name: string
  class_name: string
  status: RequestStatus
  request_date: string
  created_at: string
  reviewed_at: string | null
  review_note: string | null
  classroom_id: number | null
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
export async function listClassroomCreationRequests(status = 'pending') {
  return apiRequest<{ total: number; requests: ClassroomCreationRequest[] }>(
    `/platform/classroom-creation-requests?status=${status}&limit=200`,
  )
}
export function approveClassroomCreation(id: string) {
  return apiRequest(`/platform/classroom-creation-requests/${encodeURIComponent(id)}/approve`, { method: 'POST' })
}
export function rejectClassroomCreation(id: string, reason: string) {
  return apiRequest(`/platform/classroom-creation-requests/${encodeURIComponent(id)}/reject`, {
    method: 'POST', body: JSON.stringify({ reason }),
  })
}

/* ---------- 学校注册码 ---------- */
export interface JoinCodeState { school_id: number; has_code: boolean; is_active: boolean; created_at: string | null; revoked_at: string | null; code?: string }
export function getJoinCode(schoolId: number) {
  return apiRequest<JoinCodeState>(`/platform/schools/${schoolId}/join-code`)
}
export function createJoinCode(schoolId: number) {
  return apiRequest<JoinCodeState>(`/platform/schools/${schoolId}/join-code`, { method: 'POST' })
}
export function rotateJoinCode(schoolId: number) {
  return apiRequest<JoinCodeState>(`/platform/schools/${schoolId}/join-code/rotate`, { method: 'POST' })
}
export function revokeJoinCode(schoolId: number) {
  return apiRequest(`/platform/schools/${schoolId}/join-code/revoke`, { method: 'POST' })
}

/* ---------- 班级与成员 ---------- */
export interface Classroom { id: number; name: string; code: string; grade: string | null; status: string; created_at: string }
export function listClassrooms(includeInactive = false) {
  return apiRequest<{ total: number; classrooms: Classroom[] }>(`/school/classrooms?include_inactive=${includeInactive}`)
}
export function createClassroomRequest(class_name: string) {
  return apiRequest<{ status: RequestStatus; request_id: string; classroom_id: number | null; message: string }>('/school/classrooms', {
    method: 'POST', body: JSON.stringify({ class_name }),
  })
}
export function updateClassroom(id: number, data: { name?: string; grade?: string | null }) {
  return apiRequest(`/school/classrooms/${id}`, { method: 'PATCH', body: JSON.stringify(data) })
}
export function deactivateClassroom(id: number) {
  return apiRequest(`/school/classrooms/${id}`, { method: 'DELETE' })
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
  id: number; serial_number: string; name: string; device_type: string; status: string;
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
  id: number; title: string | null; content: string; message_type: string; status: string; created_at: string;
  deliveries: Record<string, number>
}
export function listClassroomMessages(classroomId: number, limit = 50) {
  return apiRequest<{ total: number; messages: ClassroomMessage[] }>(`/school/classrooms/${classroomId}/messages?limit=${limit}`)
}
export function sendClassroomMessage(classroomId: number, data: { title: string | null; content: string; message_type: string }) {
  return apiRequest<{ message_id: number; delivery_count: number; created_at: string }>(`/school/classrooms/${classroomId}/messages`, {
    method: 'POST', body: JSON.stringify(data),
  })
}

/* ---------- 平台账号 ---------- */
export interface PlatformUser {
  id: number; username: string; display_name: string; status: string; is_platform_admin: boolean; created_at: string;
  memberships: { school_id: number; school_name: string; role: string; status: string }[]
}
export function listPlatformUsers(query = '') {
  return apiRequest<{ total: number; users: PlatformUser[] }>(`/platform/users?query=${encodeURIComponent(query)}&limit=200`)
}
export function updatePlatformUserStatus(userId: number, status: 'active' | 'inactive') {
  return apiRequest(`/platform/users/${userId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
}
