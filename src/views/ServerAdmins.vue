<script setup lang="ts">
import { passwordError } from '../utils/passwordPolicy'
import { computed, onMounted, reactive, ref } from 'vue'
import { addPlatformAdmin, listPlatformAdmins, removePlatformAdmin } from '../api/campusrelay'
import type { PlatformAdmin } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import AppModal from '../components/AppModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'

const admins = ref<PlatformAdmin[]>([])
const loading = ref(false)
const loadError = ref('')
const addOpen = ref(false)
const addError = ref('')
const saving = ref(false)
const removeTarget = ref<PlatformAdmin | null>(null)
const removing = ref(false)
const form = reactive({ username: '', display_name: '', password: '' })
const serverCount = computed(() => admins.value.filter((item) => !item.is_super_admin).length)

async function load() {
  loading.value = true; loadError.value = ''
  try { admins.value = (await listPlatformAdmins()).admins }
  catch (error) { loadError.value = error instanceof Error ? error.message : '加载服务器管理员失败' }
  finally { loading.value = false }
}
onMounted(load)
function fmt(value: string) { return new Date(value).toLocaleDateString('zh-CN') }
function openAdd() { Object.assign(form, { username: '', display_name: '', password: '' }); addError.value = ''; addOpen.value = true }

async function save() {
  if (saving.value) return
  const username = form.username.trim()
  if (username.length < 3) { addError.value = '登录账号至少需要 3 个字符。'; return }
  if (form.password && passwordError(form.password)) { addError.value = passwordError(form.password); return }
  saving.value = true; addError.value = ''
  try {
    const data = await addPlatformAdmin({
      username,
      display_name: form.display_name.trim() || undefined,
      password: form.password || undefined,
    })
    notify(data.created ? '服务器管理员账号已创建' : '已有账号已设为服务器管理员')
    addOpen.value = false; await load()
  } catch (error) { addError.value = error instanceof Error ? error.message : '添加服务器管理员失败' }
  finally { saving.value = false }
}

async function confirmRemove() {
  if (!removeTarget.value || removing.value) return
  removing.value = true
  try {
    await removePlatformAdmin(removeTarget.value.user_id)
    notify('已移除服务器管理员身份', 'info')
    removeTarget.value = null; await load()
  } catch (error) { notify(error instanceof Error ? error.message : '移除服务器管理员失败', 'error') }
  finally { removing.value = false }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">SERVER ADMINISTRATORS</div><h1>服务器管理员</h1><p>最高管理员可以添加或移除服务器管理员。服务器管理员可以审核学校注册、访问并操作全部学校。</p></div>
      <button class="primary-button" type="button" @click="openAdd"><span>＋</span>添加服务器管理员</button>
    </section>

    <div class="ui-alert info"><span><strong>权限说明：</strong>服务器管理员拥有学校管理员的全部权限，并可跨学校操作。只有最高管理员可以添加或移除服务器管理员。</span></div>
    <section class="mini-stats">
      <div><span>最高管理员</span><strong>{{ admins.filter((item) => item.is_super_admin).length }}</strong></div>
      <div><span>服务器管理员</span><strong>{{ serverCount }}</strong></div>
      <div><span>管理员总数</span><strong>{{ admins.length }}</strong></div>
    </section>

    <section class="content-card management-card">
      <div class="list-heading"><div><h3>管理员团队</h3><p>按权限从高到低排列</p></div><button class="ui-btn ui-btn-sm" type="button" :disabled="loading" @click="load">{{ loading ? '加载中…' : '刷新' }}</button></div>
      <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
      <div class="table-scroll"><table class="data-table">
        <thead><tr><th>管理员</th><th>级别</th><th>账号状态</th><th>加入时间</th><th class="align-right">操作</th></tr></thead>
        <tbody>
          <tr v-if="loading && !admins.length"><td colspan="5"><div class="table-empty">正在加载管理员团队…</div></td></tr>
          <tr v-else-if="!admins.length"><td colspan="5"><div class="table-empty">暂无管理员</div></td></tr>
          <tr v-for="admin in admins" :key="admin.user_id">
            <td><div class="entity-cell"><span class="entity-avatar" :class="{ owner: admin.is_super_admin }">{{ admin.display_name.slice(0, 1) }}</span><div><strong>{{ admin.display_name }}</strong><small class="mono">@{{ admin.username }}</small></div></div></td>
            <td><span class="status-chip" :class="admin.is_super_admin ? 'pending' : 'info'">{{ admin.is_super_admin ? '最高管理员' : '服务器管理员' }}</span></td>
            <td><span class="status-chip" :class="admin.status === 'active' ? 'approved' : 'rejected'">{{ admin.status === 'active' ? '正常' : '已停用' }}</span></td>
            <td>{{ fmt(admin.created_at) }}</td>
            <td><div class="row-actions"><span v-if="admin.is_super_admin" class="cell-note">最高管理员不可移除</span><button v-else class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="removeTarget = admin">移除</button></div></td>
          </tr>
        </tbody>
      </table></div>
    </section>

    <AppModal v-if="addOpen" title="添加服务器管理员" subtitle="输入已有账号的用户名可直接提升；填写显示名称和密码则会创建新账号。" @close="addOpen = false">
      <div v-if="addError" class="ui-alert error">{{ addError }}</div>
      <label class="ui-field"><span>登录账号</span><input v-model="form.username" maxlength="32" autocomplete="off" placeholder="已有用户名或新管理员用户名" /></label>
      <div class="ui-form-grid two"><label class="ui-field"><span>显示名称</span><input v-model="form.display_name" maxlength="100" placeholder="创建新账号时填写" /></label><label class="ui-field"><span>初始密码</span><input v-model="form.password" type="password" maxlength="256" autocomplete="new-password" placeholder="创建新账号时至少 6 位，同时包含英文字母和数字" /></label></div>
      <p class="form-hint">如果账号已存在，会保留原密码与原姓名，只新增服务器管理员权限；如果是新账号，显示名称和至少 6 位、同时包含英文字母和数字的密码为必填。</p>
      <template #footer><button class="ui-btn" type="button" :disabled="saving" @click="addOpen = false">取消</button><button class="ui-btn ui-btn-primary" type="button" :disabled="saving" @click="save">{{ saving ? '正在添加…' : '添加服务器管理员' }}</button></template>
    </AppModal>
    <ConfirmModal :open="!!removeTarget" title="移除服务器管理员？" :message="`将移除「${removeTarget?.display_name || ''}」的服务器管理员身份，不会删除其普通账号或学校成员身份。`" confirm-text="确认移除" danger :loading="removing" @confirm="confirmRemove" @cancel="removeTarget = null" />
  </div>
</template>
