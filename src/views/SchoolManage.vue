
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  schools,
  schoolStats,
  loading,
  loadError,
  loadSchools,
} from '../stores/schools'
import type { School, SchoolStatus } from '../stores/schools'
import {
  createSchool as createSchoolApi,
  updateSchool as updateSchoolApi,
  deleteSchool as deleteSchoolApi,
} from '../api/schools'

type DialogType = 'form' | 'confirm' | null

const searchText = ref('')
const statusFilter = ref('全部')

const filteredSchools = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()

  return schools.value.filter((school) => {
    const matchesKeyword = !keyword || [
      school.name,
      school.code,
      school.address,
      school.contact,
      school.phone,
    ].some((value) => value.toLowerCase().includes(keyword))

    const matchesStatus = statusFilter.value === '全部'
      || school.status === statusFilter.value

    return matchesKeyword && matchesStatus
  })
})

const dialogType = ref<DialogType>(null)
const dialogTitle = ref('')
const editingId = ref<number | null>(null)
const pendingDelete = ref<School | null>(null)
const formError = ref('')
const toastMessage = ref('')
const toastType = ref<'success' | 'error'>('success')

const isSaving = ref(false)
const isDeleting = ref(false)

let toastTimer: ReturnType<typeof setTimeout> | undefined

const emptyForm = () => ({
  name: '',
  code: '',
  address: '',
  contact: '',
  phone: '',
  status: '正常' as SchoolStatus,
  isTestSchool: false,
  testCodeSuffix: '',
})

const schoolForm = ref(emptyForm())

function generateTestSuffix() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
}

function onTestSchoolChange() {
  if (schoolForm.value.isTestSchool && !schoolForm.value.testCodeSuffix.trim()) {
    schoolForm.value.testCodeSuffix = generateTestSuffix()
  }
}

function regenerateTestSuffix() {
  schoolForm.value.testCodeSuffix = generateTestSuffix()
}

function isTestSchoolCode(code: string) {
  return /^TEST-/i.test(code)
}

function showToast(
  message: string,
  type: 'success' | 'error' = 'success',
) {
  toastMessage.value = message
  toastType.value = type

  if (toastTimer) {
    clearTimeout(toastTimer)
  }

  toastTimer = setTimeout(() => {
    toastMessage.value = ''
  }, 2600)
}

function openCreateDialog() {
  editingId.value = null
  schoolForm.value = emptyForm()
  formError.value = ''
  dialogTitle.value = '添加学校'
  dialogType.value = 'form'
}

function openEditDialog(school: School) {
  const testSchool = isTestSchoolCode(school.code)
  editingId.value = school.id
  schoolForm.value = {
    name: school.name,
    code: school.code,
    address: school.address,
    contact: school.contact,
    phone: school.phone,
    status: school.status,
    isTestSchool: testSchool,
    testCodeSuffix: testSchool ? school.code.slice(5) : '',
  }

  formError.value = ''
  dialogTitle.value = '编辑学校'
  dialogType.value = 'form'
}

function closeDialog() {
  if (isSaving.value || isDeleting.value) return

  dialogType.value = null
  pendingDelete.value = null
  formError.value = ''
}

async function saveSchool() {
  if (isSaving.value) return

  const name = schoolForm.value.name.trim()
  const testSuffix = schoolForm.value.testCodeSuffix.trim()
  const code = schoolForm.value.isTestSchool ? `TEST-${testSuffix}` : schoolForm.value.code.trim()

  if (!name || !code) {
    formError.value = '请填写学校名称和学校注册码。'
    return
  }
  if (schoolForm.value.isTestSchool && !/^[A-Za-z0-9]{8}$/.test(testSuffix)) {
    formError.value = '测试学校注册码格式应为 TEST- 后加 8 位字母或数字，后 8 位可由管理员自定义。'
    return
  }

  const payload = {
    name,
    code,
    address: schoolForm.value.address,
    contact: schoolForm.value.contact,
    phone: schoolForm.value.phone,
    status: schoolForm.value.status,
  }

  isSaving.value = true
  formError.value = ''

  try {
    if (editingId.value !== null) {
      const updatedSchool = await updateSchoolApi(
        editingId.value,
        payload,
      )

      const index = schools.value.findIndex(
        (school) => school.id === updatedSchool.id,
      )

      if (index !== -1) {
        schools.value[index] = updatedSchool
      } else {
        schools.value.unshift(updatedSchool)
      }

      dialogType.value = null
      pendingDelete.value = null
      showToast('学校信息已更新')
    } else {
      const createdSchool = await createSchoolApi(payload)

      schools.value.unshift(createdSchool)

      dialogType.value = null
      pendingDelete.value = null
      showToast('学校添加成功')
    }
  } catch (error) {
    formError.value = error instanceof Error
      ? error.message
      : '保存学校信息失败，请稍后重试。'
  } finally {
    isSaving.value = false
  }
}

function openDeleteDialog(school: School) {
  pendingDelete.value = school
  dialogType.value = 'confirm'
}

async function deleteSchool() {
  if (!pendingDelete.value || isDeleting.value) return

  const schoolId = pendingDelete.value.id
  const name = pendingDelete.value.name

  isDeleting.value = true

  try {
    await deleteSchoolApi(schoolId)

    schools.value = schools.value.filter(
      (school) => school.id !== schoolId,
    )

    dialogType.value = null
    pendingDelete.value = null

    showToast(`已删除学校「${name}」`)
  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : '删除学校失败，请稍后重试。',
      'error',
    )
  } finally {
    isDeleting.value = false
  }
}

function clearFilters() {
  searchText.value = ''
  statusFilter.value = '全部'
}

function retryLoad() {
  loadSchools(true).catch((error: unknown) => {
    showToast(
      error instanceof Error
        ? `学校数据加载失败：${error.message}`
        : '学校数据加载失败，请检查后端服务。',
      'error',
    )
  })
}

onMounted(() => {
  loadSchools().catch((error: unknown) => {
    showToast(
      error instanceof Error
        ? `学校数据加载失败：${error.message}`
        : '学校数据加载失败，请检查后端服务。',
      'error',
    )
  })
})
</script>

<template>
  <div class="school-page">
    <section class="page-heading">
      <div>
        <div class="eyebrow">SCHOOL MANAGEMENT</div>
        <h1>学校管理</h1>
        <p>管理平台接入的学校信息。</p>
      </div>

      <button
        class="primary-button"
        type="button"
        @click="openCreateDialog"
      >
        <span>＋</span>
        添加学校
      </button>
    </section>

    <section class="school-summary">
      <div class="summary-item">
        <span class="summary-icon purple">▤</span>
        <div>
          <small>学校总数</small>
          <strong>{{ schoolStats.total }}</strong>
        </div>
      </div>

      <div class="summary-divider"></div>

      <div class="summary-item">
        <span class="summary-icon green">✓</span>
        <div>
          <small>正常运行</small>
          <strong>{{ schoolStats.active }}</strong>
        </div>
      </div>

      <div class="summary-divider"></div>

      <div class="summary-item">
        <span class="summary-icon red">Ⅱ</span>
        <div>
          <small>已停用</small>
          <strong>{{ schoolStats.disabled }}</strong>
        </div>
      </div>
    </section>

    <section class="content-card school-list-card">
      <div class="list-heading">
        <div>
          <h3>学校列表</h3>
          <p>共 {{ filteredSchools.length }} 所学校</p>
        </div>

        <div class="list-tools">
          <label class="search-box">
            <span>⌕</span>
            <input
              v-model="searchText"
              type="text"
              placeholder="搜索学校名称、代码、地址或联系人..."
            />
            <button
              v-if="searchText"
              class="clear-search"
              type="button"
              aria-label="清除搜索"
              @click="searchText = ''"
            >
              ×
            </button>
          </label>

          <select
            v-model="statusFilter"
            class="filter-select"
            aria-label="按学校状态筛选"
          >
            <option value="全部">全部状态</option>
            <option value="正常">正常</option>
            <option value="停用">停用</option>
          </select>
        </div>
      </div>

      <div v-if="loadError" class="load-error">
        <div>
          <strong>学校数据加载失败</strong>
          <p>{{ loadError }}</p>
        </div>
        <button
          type="button"
          class="retry-button"
          :disabled="loading"
          @click="retryLoad"
        >
          {{ loading ? '正在加载...' : '重新加载' }}
        </button>
      </div>

      <div class="table-scroll">
        <table class="school-table">
          <thead>
            <tr>
              <th>学校信息</th>
              <th>学校注册码</th>
              <th>所在地区</th>
              <th>联系人</th>
              <th>状态</th>
              <th>创建时间</th>
              <th class="action-column">操作</th>
            </tr>
          </thead>

          <tbody>
            <tr v-if="loading && schools.length === 0">
              <td colspan="7">
                <div class="empty-state">
                  <span class="loading-spinner"></span>
                  <strong>正在加载学校数据...</strong>
                  <p>请稍候。</p>
                </div>
              </td>
            </tr>

            <tr
              v-for="school in filteredSchools"
              v-else
              :key="school.id"
            >
              <td>
                <div class="school-identity">
                  <div class="school-avatar">
                    {{ school.name.slice(0, 1) }}
                  </div>
                  <strong>{{ school.name }}</strong>
                  <span v-if="isTestSchoolCode(school.code)" class="test-school-tag">测试学校</span>
                </div>
              </td>

              <td>
                <span class="code-text">{{ school.code }}</span>
              </td>

              <td>{{ school.address || '—' }}</td>

              <td>
                <div class="contact-cell">
                  <strong>{{ school.contact || '—' }}</strong>
                  <small>{{ school.phone || '' }}</small>
                </div>
              </td>

              <td>
                <span
                  class="status-pill"
                  :class="school.status === '正常'
                    ? 'status-active'
                    : 'status-disabled'"
                >
                  <span class="status-dot"></span>
                  {{ school.status }}
                </span>
              </td>

              <td>
                <span class="date-text">
                  {{ school.createdAt || '—' }}
                </span>
              </td>

              <td>
                <div class="row-actions">
                  <button
                    type="button"
                    class="action-button edit-button"
                    @click="openEditDialog(school)"
                  >
                    <span>✎</span>
                    编辑
                  </button>

                  <button
                    type="button"
                    class="action-button delete-button"
                    @click="openDeleteDialog(school)"
                  >
                    <span>⌫</span>
                    删除
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!loading && filteredSchools.length === 0">
              <td colspan="7">
                <div class="empty-state">
                  <span class="empty-icon">⌕</span>

                  <strong>
                    {{ schools.length === 0
                      ? '暂时还没有学校'
                      : '没有找到符合条件的学校' }}
                  </strong>

                  <p>
                    {{ schools.length === 0
                      ? '点击右上角的添加学校，创建第一所学校。'
                      : '尝试更换搜索关键词或筛选条件。' }}
                  </p>

                  <button
                    v-if="searchText || statusFilter !== '全部'"
                    type="button"
                    class="text-button"
                    @click="clearFilters"
                  >
                    清除筛选条件
                  </button>

                  <button
                    v-else
                    type="button"
                    class="text-button"
                    @click="openCreateDialog"
                  >
                    添加学校
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <Transition name="toast">
      <div
        v-if="toastMessage"
        class="toast-message"
        :class="`toast-${toastType}`"
      >
        <span class="toast-symbol">
          {{ toastType === 'success' ? '✓' : '!' }}
        </span>
        <span>{{ toastMessage }}</span>
      </div>
    </Transition>

    <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="dialogType"
        class="dialog-overlay"
        @click.self="closeDialog"
        @keydown.esc="closeDialog"
      >
        <section
          v-if="dialogType === 'form'"
          class="dialog-panel form-dialog"
          role="dialog"
          aria-modal="true"
          :aria-label="dialogTitle"
        >
          <div class="dialog-heading">
            <div>
              <span class="dialog-eyebrow">SCHOOL INFORMATION</span>
              <h2>{{ dialogTitle }}</h2>
              <p>填写学校基本信息，带 * 的项目为必填项。</p>
            </div>

            <button
              type="button"
              class="dialog-close"
              aria-label="关闭"
              @click="closeDialog"
            >
              ×
            </button>
          </div>

          <form class="school-form" @submit.prevent="saveSchool">
            <label class="form-field">
              <span>学校名称 <b>*</b></span>
              <input
                v-model="schoolForm.name"
                type="text"
                maxlength="60"
                required
                placeholder="请输入学校名称"
              />
            </label>

            <label class="test-school-choice">
              <input v-model="schoolForm.isTestSchool" type="checkbox" @change="onTestSchoolChange" />
              <span>
                <strong>设为测试学校</strong>
                <small>注册码格式为 TEST-xxxxxxxx，后 8 位可由管理员自定义。</small>
              </span>
            </label>

            <div v-if="schoolForm.isTestSchool" class="form-field">
              <span>测试学校注册码 <b>*</b></span>
              <div class="test-code-editor">
                <span class="test-code-prefix">TEST-</span>
                <input
                  v-model="schoolForm.testCodeSuffix"
                  type="text"
                  maxlength="8"
                  required
                  aria-label="测试学校注册码后 8 位"
                  placeholder="8 位字母或数字"
                />
                <button type="button" class="test-code-random" @click="regenerateTestSuffix">随机生成</button>
              </div>
              <small class="test-code-hint">可自定义后 8 位；格式为 TEST- + 8 位字母或数字。</small>
            </div>

            <label v-else class="form-field">
              <span>学校注册码 <b>*</b></span>
              <input
                v-model="schoolForm.code"
                type="text"
                maxlength="50"
                required
                placeholder="例如：SCH-52840001（教师用它加入学校）"
              />
            </label>

            <label class="form-field">
              <span>所在地区</span>
              <input
                v-model="schoolForm.address"
                type="text"
                maxlength="100"
                placeholder="请输入所在地区"
              />
            </label>

            <div class="form-row">
              <label class="form-field">
                <span>联系人</span>
                <input
                  v-model="schoolForm.contact"
                  type="text"
                  maxlength="30"
                  placeholder="联系人姓名"
                />
              </label>

              <label class="form-field">
                <span>联系电话</span>
                <input
                  v-model="schoolForm.phone"
                  type="text"
                  maxlength="30"
                  placeholder="联系电话"
                />
              </label>
            </div>

            <label class="form-field">
              <span>学校状态</span>
              <select v-model="schoolForm.status">
                <option value="正常">正常</option>
                <option value="停用">停用</option>
              </select>
            </label>

            <Transition name="inline-error">
              <div v-if="formError" class="form-error">
                {{ formError }}
              </div>
            </Transition>

            <div class="dialog-actions">
              <button
                type="button"
                class="dialog-cancel-button"
                :disabled="isSaving"
                @click="closeDialog"
              >
                取消
              </button>

              <button
                type="submit"
                class="dialog-primary-button"
                :disabled="isSaving"
              >
                {{ isSaving
                  ? '正在保存...'
                  : editingId === null
                    ? '创建学校'
                    : '保存修改' }}
              </button>
            </div>
          </form>
        </section>

        <section
          v-else-if="dialogType === 'confirm'"
          class="dialog-panel confirm-dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-title"
        >
          <div class="confirm-icon">!</div>

          <button
            type="button"
            class="dialog-close confirm-close"
            aria-label="关闭"
            :disabled="isDeleting"
            @click="closeDialog"
          >
            ×
          </button>

          <h2 id="delete-title">确定删除这所学校？</h2>

          <p>
            你即将删除学校
            <strong>「{{ pendingDelete?.name }}」</strong>。
            此操作无法撤销，请确认是否继续。
          </p>

          <div class="dialog-actions confirm-actions">
            <button
              type="button"
              class="dialog-cancel-button"
              :disabled="isDeleting"
              @click="closeDialog"
            >
              取消
            </button>

            <button
              type="button"
              class="dialog-delete-button"
              :disabled="isDeleting"
              @click="deleteSchool"
            >
              {{ isDeleting ? '正在删除...' : '确认删除' }}
            </button>
          </div>
        </section>
      </div>
    </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.school-page {
  width: 100%;
  min-width: 0;
  color: var(--text-primary, #202534);
}

.page-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 26px;
}

.eyebrow {
  margin-bottom: 8px;
  color: #8189a0;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.5px;
}

.page-heading h1 {
  margin: 0;
  color: var(--text-primary, #202534);
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.5px;
}

.page-heading p {
  margin: 8px 0 0;
  color: var(--text-secondary, #8991a4);
  font-size: 13px;
}

.primary-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 17px;
  border: 0;
  border-radius: 8px;
  background: #6558d3;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, transform 0.2s;
}

.primary-button:hover {
  background: #5548c1;
  transform: translateY(-1px);
}

.primary-button span {
  font-size: 18px;
  line-height: 1;
}

.school-summary {
  display: grid;
  grid-template-columns: 1fr 1px 1fr 1px 1fr;
  align-items: center;
  gap: 22px;
  margin-bottom: 22px;
  padding: 22px 25px;
  border: 1px solid var(--border-color, #eceef3);
  border-radius: 12px;
  background: var(--card-background, #fff);
}

.summary-item {
  display: flex;
  align-items: center;
  gap: 14px;
}

.summary-icon {
  display: flex;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  font-size: 19px;
  font-weight: 600;
}

.summary-icon.purple {
  background: #f0edff;
  color: #7060d9;
}

.summary-icon.green {
  background: #e9f8f0;
  color: #2ca66c;
}

.summary-icon.red {
  background: #fff0ef;
  color: #e16b66;
}

.summary-item div {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.summary-item small {
  color: var(--text-secondary, #8991a4);
  font-size: 12px;
}

.summary-item strong {
  color: var(--text-primary, #202534);
  font-size: 23px;
  font-weight: 700;
  line-height: 1;
}

.summary-divider {
  width: 1px;
  height: 38px;
  background: var(--border-color, #eceef3);
}

.content-card {
  overflow: hidden;
  border: 1px solid var(--border-color, #eceef3);
  border-radius: 12px;
  background: var(--card-background, #fff);
}

.list-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 21px 23px;
}

.list-heading h3 {
  margin: 0;
  color: var(--text-primary, #202534);
  font-size: 15px;
  font-weight: 700;
}

.list-heading p {
  margin: 6px 0 0;
  color: var(--text-secondary, #9299aa);
  font-size: 12px;
}

.list-tools {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search-box {
  display: flex;
  width: 270px;
  height: 36px;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border: 1px solid var(--border-color, #e8eaf0);
  border-radius: 7px;
  background: var(--input-background, #fff);
  color: #9299aa;
}

.search-box:focus-within {
  border-color: #9186e4;
}

.search-box > span {
  font-size: 19px;
}

.search-box input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text-primary, #202534);
  font-size: 12px;
}

.search-box input::placeholder {
  color: #a5abba;
}

.clear-search {
  padding: 0;
  border: 0;
  background: transparent;
  color: #9299aa;
  font-size: 18px;
  cursor: pointer;
}

.filter-select {
  height: 36px;
  padding: 0 27px 0 11px;
  border: 1px solid var(--border-color, #e8eaf0);
  border-radius: 7px;
  outline: none;
  background: var(--input-background, #fff);
  color: var(--text-primary, #444b5d);
  font-size: 12px;
  cursor: pointer;
}

.load-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin: 0 23px 16px;
  padding: 13px 15px;
  border: 1px solid #f4d3d0;
  border-radius: 8px;
  background: #fff8f7;
}

.load-error strong {
  color: #bd514c;
  font-size: 13px;
}

.load-error p {
  margin: 5px 0 0;
  color: #9d7774;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.retry-button {
  flex-shrink: 0;
  padding: 7px 12px;
  border: 1px solid #e6b7b3;
  border-radius: 6px;
  background: #fff;
  color: #bd514c;
  font-size: 12px;
  cursor: pointer;
}

.retry-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.school-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  white-space: nowrap;
}

.school-table thead {
  background: var(--table-header-background, #f8f9fc);
}

.school-table th {
  height: 43px;
  padding: 0 17px;
  color: var(--text-secondary, #858da0);
  font-size: 11px;
  font-weight: 600;
}

.school-table td {
  height: 67px;
  padding: 9px 17px;
  border-top: 1px solid var(--border-color, #f0f1f5);
  color: var(--text-primary, #4b5263);
  font-size: 12px;
}

.school-table tbody tr {
  transition: background 0.15s;
}

.school-table tbody tr:hover {
  background: var(--table-hover-background, #fafaff);
}

.school-identity {
  display: flex;
  align-items: center;
  gap: 10px;
}

.school-avatar {
  display: flex;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #eeecff;
  color: #6558d3;
  font-size: 14px;
  font-weight: 700;
}

.school-identity strong {
  color: var(--text-primary, #343b4b);
  font-size: 12px;
  font-weight: 600;
}

.code-text {
  color: #7770bb;
  font-family: Consolas, monospace;
  font-size: 12px;
}

.contact-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.contact-cell strong {
  color: var(--text-primary, #4b5263);
  font-size: 12px;
  font-weight: 500;
}

.contact-cell small {
  color: var(--text-secondary, #9aa1b0);
  font-size: 11px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border-radius: 20px;
  font-size: 11px;
}

.status-active {
  background: #eaf8f0;
  color: #299b61;
}

.status-disabled {
  background: #fff0ef;
  color: #d76b65;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.date-text {
  color: var(--text-secondary, #9299aa);
  font-size: 11px;
}

.action-column {
  min-width: 130px;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.action-button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 0;
  border: 0;
  background: transparent;
  font-size: 12px;
  cursor: pointer;
}

.edit-button {
  color: #6558d3;
}

.delete-button {
  color: #d66d68;
}

.action-button:hover {
  opacity: 0.7;
}

.empty-state {
  display: flex;
  min-height: 205px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 25px;
  text-align: center;
}

.empty-icon {
  display: flex;
  width: 43px;
  height: 43px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #f2f1fc;
  color: #8176d5;
  font-size: 23px;
}

.empty-state strong {
  color: var(--text-primary, #454c5c);
  font-size: 13px;
}

.empty-state p {
  margin: 0;
  color: var(--text-secondary, #969eae);
  font-size: 12px;
}

.text-button {
  margin-top: 3px;
  padding: 5px 8px;
  border: 0;
  background: transparent;
  color: #6558d3;
  font-size: 12px;
  cursor: pointer;
}

.loading-spinner {
  width: 25px;
  height: 25px;
  border: 3px solid #e9e6fc;
  border-top-color: #7060d9;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.toast-message {
  position: fixed;
  z-index: 1100;
  top: 25px;
  right: 25px;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(420px, calc(100vw - 32px));
  padding: 13px 17px;
  border: 1px solid var(--border-color, #eceef3);
  border-radius: 9px;
  background: var(--card-background, #fff);
  color: var(--text-primary, #343b4b);
  box-shadow: 0 8px 30px rgb(30 35 60 / 10%);
  font-size: 13px;
  overflow-wrap: anywhere;
}

.toast-symbol {
  display: flex;
  width: 21px;
  height: 21px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #e8f7ee;
  color: #26985e;
  font-weight: 700;
}

.toast-error .toast-symbol {
  background: #fff0ef;
  color: #d65d57;
}

.dialog-overlay {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgb(24 28 43 / 42%);
  backdrop-filter: blur(3px);
}

.dialog-panel {
  position: relative;
  width: 100%;
  max-width: 490px;
  max-height: min(90vh, 760px);
  overflow-y: auto;
  border: 1px solid var(--border-color, #eceef3);
  border-radius: 13px;
  background: var(--card-background, #fff);
  box-shadow: 0 18px 65px rgb(20 24 45 / 18%);
}

.form-dialog {
  padding: 25px 27px 24px;
}

.dialog-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 23px;
}

.dialog-eyebrow {
  color: #9188d2;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.2px;
}

.dialog-heading h2 {
  margin: 8px 0 6px;
  color: var(--text-primary, #303747);
  font-size: 20px;
}

.dialog-heading p {
  margin: 0;
  color: var(--text-secondary, #9299aa);
  font-size: 12px;
}

.dialog-close {
  display: flex;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 7px;
  background: var(--table-header-background, #f4f5f8);
  color: var(--text-secondary, #858da0);
  font-size: 21px;
  cursor: pointer;
}

.dialog-close:hover {
  background: #eceaf9;
  color: #6558d3;
}

.school-form {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.form-field {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 7px;
}

.form-field > span {
  color: var(--text-primary, #454c5c);
  font-size: 12px;
  font-weight: 600;
}

.form-field b {
  color: #dc6660;
  font-weight: 600;
}

.form-field input,
.form-field select {
  width: 100%;
  height: 39px;
  box-sizing: border-box;
  padding: 0 11px;
  border: 1px solid var(--border-color, #e6e8ef);
  border-radius: 7px;
  outline: none;
  background: var(--input-background, #fff);
  color: var(--text-primary, #343b4b);
  font-size: 12px;
  transition: border-color 0.2s;
}

.form-field input:focus,
.form-field select:focus {
  border-color: #8175db;
}

.form-field input::placeholder {
  color: #adb3c0;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 13px;
}

.form-error {
  padding: 10px 12px;
  border: 1px solid #f2d2cf;
  border-radius: 7px;
  background: #fff6f5;
  color: #c45b55;
  font-size: 12px;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 7px;
}

.dialog-actions button {
  min-width: 90px;
  height: 37px;
  padding: 0 15px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s, background 0.2s;
}

.dialog-actions button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.dialog-cancel-button {
  border: 1px solid var(--border-color, #e5e7ed);
  background: var(--card-background, #fff);
  color: var(--text-secondary, #737b8e);
}

.dialog-cancel-button:hover:not(:disabled) {
  background: var(--table-header-background, #f7f8fa);
}

.dialog-primary-button {
  border: 0;
  background: #6558d3;
  color: #fff;
}

.dialog-primary-button:hover:not(:disabled) {
  background: #5548c1;
}

.confirm-dialog {
  max-width: 390px;
  padding: 30px;
  text-align: center;
}

.confirm-icon {
  display: flex;
  width: 48px;
  height: 48px;
  align-items: center;
  justify-content: center;
  margin: 0 auto 17px;
  border-radius: 50%;
  background: #fff1e9;
  color: #df8b48;
  font-size: 24px;
  font-weight: 700;
}

.confirm-close {
  position: absolute;
  top: 17px;
  right: 17px;
}

.confirm-dialog h2 {
  margin: 0 0 12px;
  color: var(--text-primary, #303747);
  font-size: 18px;
}

.confirm-dialog p {
  margin: 0;
  color: var(--text-secondary, #858da0);
  font-size: 12px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}

.confirm-dialog p strong {
  color: var(--text-primary, #454c5c);
}

.confirm-actions {
  justify-content: center;
  margin-top: 24px;
}

.dialog-delete-button {
  border: 0;
  background: #d85e58;
  color: #fff;
}

.dialog-delete-button:hover:not(:disabled) {
  background: #c94e48;
}

.toast-enter-active,
.toast-leave-active,
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .dialog-panel,
.modal-leave-to .dialog-panel {
  transform: translateY(10px) scale(0.98);
}

@media (max-width: 900px) {
  .list-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .list-tools {
    width: 100%;
  }

  .search-box {
    flex: 1;
  }
}

@media (max-width: 600px) {
  .page-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .school-summary {
    grid-template-columns: 1fr;
    gap: 17px;
    padding: 18px;
  }

  .summary-divider {
    width: 100%;
    height: 1px;
  }

  .list-heading {
    padding: 17px;
  }

  .list-tools {
    align-items: stretch;
    flex-direction: column;
  }

  .search-box {
    width: auto;
    min-height: 36px;
  }

  .filter-select {
    width: 100%;
  }

  .form-row {
    grid-template-columns: 1fr;
  }

  .form-dialog {
    padding: 21px 18px;
  }

  .confirm-dialog {
    padding: 27px 20px;
  }

  .toast-message {
    top: 12px;
    right: 12px;
  }
}

.test-school-choice { display: flex; align-items: flex-start; gap: 9px; padding: 10px 12px; border: 1px solid #e7eaf2; border-radius: 8px; background: #f8f9fd; cursor: pointer; }
.test-school-choice input { margin-top: 3px; accent-color: #5969dc; }
.test-school-choice > span { display: flex; flex-direction: column; gap: 2px; }
.test-school-choice strong { color: #445066; font-size: 12px; }
.test-school-choice small { color: #8b95a6; font-size: 10px; line-height: 1.5; }
.test-code-editor { display: flex; align-items: stretch; gap: 6px; }
.test-code-editor > input { flex: 1; min-width: 0; }
.test-code-prefix { display: flex; align-items: center; padding: 0 10px; border: 1px solid #e2e6ef; border-radius: 8px; background: #f1f3f8; color: #5969dc; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 13px; font-weight: 700; }
.test-code-random { display: inline-flex; align-items: center; padding: 0 10px; border: 1px solid #dce2f7; border-radius: 8px; background: #f0f2ff; color: #5263d4; font-size: 11px; font-weight: 600; white-space: nowrap; cursor: pointer; }
.test-code-hint { color: #8b95a6; font-size: 10px; line-height: 1.5; }
.test-school-tag { display: inline-flex; flex-shrink: 0; margin-left: 5px; padding: 2px 6px; border: 1px solid #dce2f7; border-radius: 5px; background: #f0f2ff; color: #5263d4; font-size: 10px; font-weight: 600; white-space: nowrap; }
</style>