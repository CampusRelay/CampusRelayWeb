import { createRouter, createWebHistory } from 'vue-router'
import AdminLayout from '../components/AdminLayout.vue'
import { ensureSession, useAuth } from '../stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('../views/LoginView.vue'), meta: { public: true, title: '登录' } },
    { path: '/register', name: 'register', component: () => import('../views/RegisterView.vue'), meta: { public: true, title: '注册' } },
    {
      path: '/', component: AdminLayout, redirect: '/message-center',
      children: [
        { path: 'dashboard', name: 'dashboard', component: () => import('../views/Dashboard.vue'), meta: { title: '总览' } },
        { path: 'school-manage', name: 'school-manage', component: () => import('../views/SchoolManage.vue'), meta: { title: '学校管理', platformOnly: true } },
        { path: 'school-admins', name: 'school-admins', component: () => import('../views/SchoolAdmins.vue'), meta: { title: '学校管理员', platformOnly: true } },
        { path: 'server-admins', name: 'server-admins', component: () => import('../views/ServerAdmins.vue'), meta: { title: '服务器管理员', superOnly: true } },
        { path: 'review-center', name: 'review-center', component: () => import('../views/ReviewCenter.vue'), meta: { title: '审核中心', platformOnly: true } },
        { path: 'user-manage', name: 'user-manage', component: () => import('../views/UserManage.vue'), meta: { title: '账号管理', platformOnly: true } },
        { path: 'school-users', name: 'school-users', component: () => import('../views/SchoolUsersView.vue'), meta: { title: '普通用户管理', schoolAdminOnly: true } },
        { path: 'audit-logs', name: 'audit-logs', component: () => import('../views/AuditLogView.vue'), meta: { title: '操作审计日志', schoolAdminOnly: true } },
        { path: 'class-manage', name: 'class-manage', component: () => import('../views/ClassroomManage.vue'), meta: { title: '班级管理' } },
        { path: 'device-manage', name: 'device-manage', component: () => import('../views/DeviceManage.vue'), meta: { title: '设备管理' } },
        { path: 'device-diagnostics', name: 'device-diagnostics', component: () => import('../views/DeviceDiagnosticsView.vue'), meta: { title: '诊断日志', schoolAdminOnly: true } },
        { path: 'message-center', name: 'message-center', component: () => import('../views/MessageCenter.vue'), meta: { title: '消息中心' } },
        { path: 'settings', name: 'settings', component: () => import('../views/SettingsView.vue'), meta: { title: '系统设置' } },
        { path: 'changelog', name: 'changelog', component: () => import('../views/ChangelogView.vue'), meta: { title: '更新日志' } },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/message-center' },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuth()
  if (to.meta.public) {
    if (to.name === 'login' && auth.isAuthenticated.value) return { name: 'message-center' }
    return true
  }
  await ensureSession()
  if (!auth.isAuthenticated.value) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.platformOnly && !auth.isPlatformAdmin.value) return { name: 'message-center' }
  if (to.meta.superOnly && !auth.isSuperAdmin.value) return { name: 'message-center' }
  if (to.meta.schoolAdminOnly && !auth.canManageSchool.value) return { name: 'message-center' }
  return true
})

router.afterEach((to) => {
  document.title = `${String(to.meta.title || '管理控制台')} · CampusRelay`
})

export default router