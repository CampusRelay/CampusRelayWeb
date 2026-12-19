<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useAuth } from '../stores/auth'
import { createClassroom, deactivateClassroom, deleteClassroom, listClassrooms, updateClassroom } from '../api/campusrelay'
import type { Classroom } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import AppModal from '../components/AppModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'

const auth = useAuth()
const activeSchool = computed(() => auth.activeSchool.value)
const canManage = computed(() => auth.canManageSchool.value)
const classrooms = ref<Classroom[]>([])
const loading = ref(false)
const loadError = ref('')
const searchText = ref('')
const showInactive = ref(true)
const editorOpen = ref(false)
const editingId = ref<number | null>(null)
const editingName = ref('')
const form = reactive({ name: '', grade: '' })
const formError = ref('')
const saving = ref(false)
const deactivateTarget = ref<Classroom | null>(null)
const deleteTarget = ref<Classroom | null>(null)
const acting = ref(false)
const deleting = ref(false)

const visibleClassrooms = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return classrooms.value.filter((item) => (showInactive.value || item.status === 'active') && (!keyword || `${item.name} ${item.grade || ''} ${item.code}`.toLowerCase().includes(keyword)))
})
const activeCount = computed(() => classrooms.value.filter((item) => item.status === 'active').length)
const inactiveCount = computed(() => classrooms.value.length - activeCount.value)

async function load() {
  if (!activeSchool.value) { classrooms.value = []; loading.value = false; return }
  loading.value = true; loadError.value = ''
  try { classrooms.value = (await listClassrooms(true)).classrooms }
  catch (error) { loadError.value = error instanceof Error ? error.message : '加载班级失败'; classrooms.value = [] }
  finally { loading.value = false }
}
watch(() => activeSchool.value?.school_id, load, { immediate: true })

function openCreate() { editingId.value = null; editingName.value = ''; form.name = ''; form.grade = ''; formError.value = ''; editorOpen.value = true }
function openEdit(item: Classroom) { editingId.value = item.id; editingName.value = item.name; form.name = item.name; form.grade = item.grade || ''; formError.value = ''; editorOpen.value = true }
function fmt(value?: string | null) { return value ? new Date(value).toLocaleDateString('zh-CN') : '—' }

async function save() {
  if (saving.value) return
  const name = form.name.trim()
  if (!name) { formError.value = '请填写班级名称。'; return }
  saving.value = true; formError.value = ''
  try {
    if (editingId.value !== null) {
      await updateClassroom(editingId.value, { name, grade: form.grade.trim() || null })
      notify('班级信息已更新')
      editorOpen.value = false; await load()
    } else {
      const data = await createClassroom(name)
      notify(data.message || '班级已创建')
      editorOpen.value = false; await load()
    }
  } catch (error) { formError.value = error instanceof Error ? error.message : '保存班级失败' }
  finally { saving.value = false }
}

async function confirmDeactivate() {
  if (!deactivateTarget.value || acting.value) return
  acting.value = true
  try { await deactivateClassroom(deactivateTarget.value.id); notify('班级已停用', 'info'); deactivateTarget.value = null; await load() }
  catch (error) { notify(error instanceof Error ? error.message : '停用班级失败', 'error') }
  finally { acting.value = false }
}
async function confirmDelete() {
  if (!deleteTarget.value || deleting.value) return
  deleting.value = true
  try {
    const data = await deleteClassroom(deleteTarget.value.id)
    notify(data.message || '班级已删除', 'info')
    deleteTarget.value = null; await load()
  } catch (error) { notify(error instanceof Error ? error.message : '删除班级失败', 'error') }
  finally { deleting.value = false }
}
async function copyCode(code: string) {
  try { await navigator.clipboard.writeText(code); notify('班级代码已复制') }
  catch { notify('复制失败，请手动选中复制', 'error') }
}
</script>

<template>
  <div class="management-page">
    <section class="page-heading">
      <div><div class="eyebrow">CLASSROOMS</div><h1>班级管理</h1><p>管理员可新建、编辑、停用或删除班级，并查看班级代码；通过教室客户端配置的班级也会自动加入列表。</p></div>
      <button v-if="activeSchool && canManage" class="primary-button" type="button" @click="openCreate"><span>＋</span>新建班级</button>
    </section>

    <div v-if="!activeSchool" class="context-notice"><div><strong>还没有进入学校</strong><p>请在页面顶部的「学校工作台」下拉框选择一所学校。</p></div></div>
    <template v-else>
      <div v-if="!canManage" class="ui-alert info"><span>当前账号仅可查看班级列表；新建、编辑、停用和删除由管理员操作。</span></div>
      <section class="mini-stats"><div><span>班级总数</span><strong>{{ classrooms.length }}</strong></div><div><span>启用中</span><strong>{{ activeCount }}</strong></div><div><span>已停用</span><strong>{{ inactiveCount }}</strong></div></section>
      <section class="content-card management-card">
        <div class="list-heading">
          <div><h3>{{ activeSchool.school_name }} · 班级列表</h3><p>显示 {{ visibleClassrooms.length }} 个班级{{ canManage ? ' · 管理员可管理' : '' }}</p></div>
          <div class="list-tools"><label class="search-box"><span>⌕</span><input v-model="searchText" placeholder="搜索班级名称、年级或代码" /></label><label class="check-label"><input v-model="showInactive" type="checkbox" /> 显示已停用</label></div>
        </div>
        <div v-if="loadError" class="ui-alert error"><span>{{ loadError }}</span><button type="button" @click="load">重试</button></div>
        <div class="table-scroll"><table class="data-table">
          <thead><tr><th>班级</th><th>班级代码</th><th>年级</th><th>状态</th><th>创建时间</th><th v-if="canManage" class="align-right">操作</th></tr></thead>
          <tbody>
            <tr v-if="loading && !classrooms.length"><td :colspan="canManage ? 6 : 5"><div class="table-empty">正在加载班级…</div></td></tr>
            <tr v-else-if="!visibleClassrooms.length"><td :colspan="canManage ? 6 : 5"><div class="table-empty">暂无符合条件的班级</div></td></tr>
            <tr v-for="item in visibleClassrooms" :key="item.id">
              <td><div class="entity-cell"><span class="entity-avatar square">{{ item.name.slice(0, 1) }}</span><div><strong>{{ item.name }}</strong><small class="mono">{{ item.code }}</small></div></div></td>
              <td><button class="copy-code" type="button" title="复制班级代码" @click="copyCode(item.code)">{{ item.code.slice(0, 16) }}… <span>复制</span></button></td>
              <td>{{ item.grade || '—' }}</td><td><span class="status-chip" :class="item.status === 'active' ? 'approved' : 'muted'">{{ item.status === 'active' ? '启用中' : '已停用' }}</span></td><td>{{ fmt(item.created_at) }}</td>
              <td v-if="canManage"><div class="row-actions"><button class="ui-btn ui-btn-sm" type="button" @click="openEdit(item)">编辑</button><button v-if="item.status === 'active'" class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="deactivateTarget = item">停用</button><button class="ui-btn ui-btn-danger-ghost ui-btn-sm" type="button" @click="deleteTarget = item">删除</button></div></td>
            </tr>
          </tbody>
        </table></div>
      </section>
    </template>

    <AppModal v-if="editorOpen" :title="editingId !== null ? '编辑班级' : '新建班级'" :subtitle="editingId !== null ? editingName : '创建后立即生效，可继续在班级列表中编辑、停用或删除。'" @close="editorOpen = false">
      <div v-if="formError" class="ui-alert error">{{ formError }}</div>
      <label class="ui-field"><span>班级名称</span><input v-model="form.name" maxlength="80" placeholder="例如：高一（1）班" @keyup.enter="save" /></label>
      <label v-if="editingId !== null" class="ui-field"><span>年级（可选）</span><input v-model="form.grade" maxlength="50" placeholder="例如：高一" /></label>
      <template #footer><button class="ui-btn" type="button" :disabled="saving" @click="editorOpen = false">取消</button><button class="ui-btn ui-btn-primary" type="button" :disabled="saving" @click="save">{{ saving ? '正在保存…' : editingId !== null ? '保存修改' : '创建班级' }}</button></template>
    </AppModal>
    <ConfirmModal :open="!!deactivateTarget" title="停用这个班级？" :message="`停用「${deactivateTarget?.name || ''}」后，它不会再出现在可发送消息和绑定设备的班级中。已经存在的历史消息和成员记录会保留。`" confirm-text="确认停用" danger :loading="acting" @confirm="confirmDeactivate" @cancel="deactivateTarget = null" />
    <ConfirmModal :open="!!deleteTarget" title="删除这个班级？" :message="`删除「${deleteTarget?.name || ''}」后，班级会从列表消失，绑定它的教室客户端会保持在线但收不到消息。请在客户端重新提交学校和班级信息后，才会添加回班级列表并恢复接收。历史消息和成员记录会保留。`" confirm-text="确认删除班级" danger :loading="deleting" @confirm="confirmDelete" @cancel="deleteTarget = null" />
  </div>
</template>