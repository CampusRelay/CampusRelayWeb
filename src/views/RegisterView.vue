<script setup lang="ts">
import { passwordError } from '../utils/passwordPolicy'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ApiError } from '../api/client'
import { getRegistrationStatus, getSchoolRegistrationStatus, listRegistrationRegions, registerSchool, registerTeacher } from '../api/campusrelay'
import type { RegistrationRegion } from '../api/campusrelay'
import { notify } from '../composables/useToast'
import TurnstileWidget from '../components/TurnstileWidget.vue'

type RegisterMode = 'teacher' | 'school'
type ResultStatus = 'pending' | 'auto_approved' | 'approved' | 'rejected'
interface RegisterResult {
  kind: RegisterMode
  requestId: string
  status: ResultStatus
  message: string
  schoolName: string
  schoolCode?: string | null
  schoolPostcode?: string | null
  reviewNote?: string | null
}

const mode = ref<RegisterMode>('teacher')
const teacherForm = reactive({ school_code: '', username: '', display_name: '', password: '', confirm: '' })
const schoolForm = reactive({ school_name: '', address: '', contact: '', phone: '', username: '', display_name: '', password: '', confirm: '' })
const submitting = ref(false)
const checking = ref(false)
const errorMessage = ref('')
const result = ref<RegisterResult | null>(null)
const teacherTurnstileRef = ref<InstanceType<typeof TurnstileWidget> | null>(null)
const schoolTurnstileRef = ref<InstanceType<typeof TurnstileWidget> | null>(null)
const turnstileToken = ref('')
const regions = ref<RegistrationRegion[]>([])
const regionsLoading = ref(false)
const regionsError = ref('')
const provinceCode = ref('')
const cityCode = ref('')
const districtCode = ref('')
const provinceOptions = computed(() => { const seen = new Set<string>(); const out: { code: string; name: string }[] = []; for (const item of regions.value) { if (!seen.has(item.provinceCode)) { seen.add(item.provinceCode); out.push({ code: item.provinceCode, name: item.province }) } } return out })
const cityOptions = computed(() => { const seen = new Set<string>(); const out: { code: string; name: string }[] = []; for (const item of regions.value) { if (item.provinceCode !== provinceCode.value || seen.has(item.cityCode)) continue; seen.add(item.cityCode); out.push({ code: item.cityCode, name: item.city }) } return out })
const districtOptions = computed(() => regions.value.filter((item) => item.provinceCode === provinceCode.value && item.cityCode === cityCode.value).map((item) => ({ code: item.code, name: item.name })))
const selectedRegion = computed(() => regions.value.find((item) => item.code === districtCode.value) || null)
const postcodePreview = computed(() => selectedRegion.value?.zipCode || '')
watch(provinceCode, () => { cityCode.value = ''; districtCode.value = '' })
watch(cityCode, () => { districtCode.value = '' })
async function loadRegions() {
  regionsLoading.value = true; regionsError.value = ''
  try { regions.value = (await listRegistrationRegions()).regions }
  catch (error) { regionsError.value = error instanceof Error ? error.message : '加载地区数据失败' }
  finally { regionsLoading.value = false }
}
onMounted(loadRegions)

watch(mode, () => { errorMessage.value = ''; turnstileToken.value = '' })

function resetTurnstile() {
  turnstileToken.value = ''
  if (mode.value === 'teacher') teacherTurnstileRef.value?.reset()
  else schoolTurnstileRef.value?.reset()
}
function onTurnstileError() {
  turnstileToken.value = ''
  errorMessage.value = '人机验证加载失败，请检查网络后刷新页面重试。'
}

function validateTeacher(): string {
  if (!teacherForm.school_code.trim()) return '请输入学校提供的学校注册码。'
  if (teacherForm.username.trim().length < 3) return '登录账号至少需要 3 个字符。'
  if (!teacherForm.display_name.trim()) return '请填写姓名。'
  if (passwordError(teacherForm.password)) return passwordError(teacherForm.password)
  if (teacherForm.password !== teacherForm.confirm) return '两次输入的密码不一致。'
  return ''
}
function validateSchool(): string {
  if (!schoolForm.school_name.trim()) return '请填写学校名称。'
  if (!provinceCode.value || !cityCode.value || !districtCode.value) return '请选择学校所在省份、城市和区县。'
  if (!postcodePreview.value) return '未找到该区县的邮政编码，请重新选择区县。'
  if (schoolForm.username.trim().length < 3) return '管理员登录账号至少需要 3 个字符。'
  if (!schoolForm.display_name.trim()) return '请填写管理员姓名。'
  if (passwordError(schoolForm.password)) return passwordError(schoolForm.password)
  if (schoolForm.password !== schoolForm.confirm) return '两次输入的密码不一致。'
  return ''
}
function readableError(error: unknown, fallback: string) {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

async function submitTeacher() {
  if (submitting.value) return
  errorMessage.value = validateTeacher()
  if (errorMessage.value) return
  if (!turnstileToken.value) { errorMessage.value = '请先完成人机验证。'; return }
  submitting.value = true
  try {
    const data = await registerTeacher({
      school_code: teacherForm.school_code.trim(),
      username: teacherForm.username.trim(),
      display_name: teacherForm.display_name.trim(),
      password: teacherForm.password,
      turnstile_token: turnstileToken.value,
    })
    result.value = { kind: 'teacher', requestId: data.request_id, status: data.status, message: data.message, schoolName: data.school_name }
    notify(data.status === 'auto_approved' ? '注册成功，账号已激活' : '申请已提交，等待审核')
  } catch (error) { resetTurnstile(); errorMessage.value = readableError(error, '提交失败，请稍后重试。') }
  finally { submitting.value = false }
}

async function submitSchool() {
  if (submitting.value) return
  errorMessage.value = validateSchool()
  if (errorMessage.value) return
  if (!turnstileToken.value) { errorMessage.value = '请先完成人机验证。'; return }
  submitting.value = true
  try {
    const data = await registerSchool({
      school_name: schoolForm.school_name.trim(),
      district_code: districtCode.value,
      address: schoolForm.address.trim(),
      contact: schoolForm.contact.trim(),
      phone: schoolForm.phone.trim(),
      username: schoolForm.username.trim(),
      display_name: schoolForm.display_name.trim(),
      password: schoolForm.password,
      turnstile_token: turnstileToken.value,
    })
    result.value = { kind: 'school', requestId: data.request_id, status: data.status, message: data.message, schoolName: data.school_name, schoolPostcode: data.postcode }
    notify('学校注册申请已提交，等待服务器管理员审核')
  } catch (error) { resetTurnstile(); errorMessage.value = readableError(error, '提交失败，请稍后重试。') }
  finally { submitting.value = false }
}

async function refreshStatus() {
  if (!result.value || checking.value) return
  checking.value = true
  try {
    if (result.value.kind === 'teacher') {
      const data = await getRegistrationStatus(result.value.requestId)
      result.value.status = data.status
      result.value.message = data.status === 'approved' ? '注册申请已经通过审核。' : result.value.message
    } else {
      const data = await getSchoolRegistrationStatus(result.value.requestId)
      result.value.status = data.status
      result.value.schoolCode = data.school_code
      result.value.schoolPostcode = data.postcode
      result.value.reviewNote = data.review_note
      result.value.message = data.status === 'approved'
        ? '学校注册申请已通过，学校和管理员账号均已创建。'
        : data.status === 'rejected' ? '学校注册申请未通过审核。' : '学校注册申请等待服务器管理员审核。'
    }
    notify('已刷新审核状态', 'info')
  } catch (error) { notify(readableError(error, '查询失败'), 'error') }
  finally { checking.value = false }
}

function resetResult() { result.value = null; errorMessage.value = ''; turnstileToken.value = '' }

const resultTitle = computed(() => {
  const value = result.value
  if (!value) return ''
  if (value.kind === 'school') {
    if (value.status === 'approved') return '学校注册已通过'
    if (value.status === 'rejected') return '学校注册未通过'
    return '学校注册申请已提交'
  }
  if (value.status === 'pending') return '申请已提交，等待审核'
  if (value.status === 'rejected') return '申请未通过'
  if (value.status === 'approved') return '审核已通过'
  return '账号已经激活'
})
const resultText = computed(() => {
  const value = result.value
  if (!value) return ''
  if (value.kind === 'school') {
    if (value.status === 'pending') return '学校注册必须人工审核。服务器管理员通过后，系统才会创建学校并激活管理员账号。'
    if (value.status === 'approved') return '学校和管理员账号已经创建，你现在是该校的学校管理员，可以前往登录。'
    return value.reviewNote ? `审核备注：${value.reviewNote}` : '本次学校注册申请未通过，请核对信息后重新提交或联系管理员。'
  }
  if (value.status === 'auto_approved') return '注册成功，现在可以使用刚设置的账号登录。'
  if (value.status === 'pending') return '今日自动注册名额已经用完。服务器管理员会尽快审核这份申请。'
  if (value.status === 'approved') return '账号现已激活，可以前往登录。'
  return '本次教师注册申请未通过，请核对信息或联系学校管理员。'
})
const canLogin = computed(() => result.value !== null && ['auto_approved', 'approved'].includes(result.value.status))
</script>

<template>
  <div class="auth-page register-page">
    <section class="auth-brand-panel">
      <div class="auth-brand-top"><span class="brand-mark">C</span><strong>CampusRelay</strong></div>
      <div class="auth-brand-copy">
        <span class="auth-kicker">校讯桥 · 账号注册</span>
        <h1>加入你的学校，<br />或创建一所新学校。</h1>
        <p>教师凭学校注册码加入学校；创建学校必须经过服务器管理员人工审核。</p>
      </div>
      <div class="auth-orbit orbit-one"></div><div class="auth-orbit orbit-two"></div>
      <div class="auth-brand-foot">学校注册审核通过后，申请人即成为该校的学校管理员</div>
    </section>

    <section class="auth-form-panel">
      <div class="auth-card register-card">
        <template v-if="!result">
          <div class="auth-card-head">
            <span class="eyebrow">CREATE ACCOUNT</span><h2>注册校讯桥账号</h2><p>选择与你对应的注册入口。</p>
          </div>
          <div class="segmented-tabs auth-tabs">
            <button type="button" :class="{ active: mode === 'teacher' }" @click="mode = 'teacher'">教师注册</button>
            <button type="button" :class="{ active: mode === 'school' }" @click="mode = 'school'">学校注册</button>
          </div>

          <form v-if="mode === 'teacher'" class="auth-form" @submit.prevent="submitTeacher">
            <div class="ui-alert info"><span>输入学校提供的<strong>学校注册码</strong>即可加入，无需填写学校名称。</span></div>
            <div v-if="errorMessage" class="ui-alert error" role="alert">{{ errorMessage }}</div>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>学校注册码</span><input v-model="teacherForm.school_code" maxlength="50" autocomplete="off" placeholder="请输入学校注册码" /></label>
              <label class="ui-field"><span>登录账号</span><input v-model="teacherForm.username" maxlength="32" autocomplete="username" placeholder="3–32 个字符" /></label>
            </div>
            <label class="ui-field"><span>姓名</span><input v-model="teacherForm.display_name" maxlength="60" placeholder="在平台中显示的名称" /></label>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>密码</span><input v-model="teacherForm.password" type="password" autocomplete="new-password" maxlength="256" placeholder="至少 6 位，同时包含英文字母和数字" /></label>
              <label class="ui-field"><span>确认密码</span><input v-model="teacherForm.confirm" type="password" autocomplete="new-password" maxlength="256" placeholder="再次输入密码" /></label>
            </div>
            <p class="form-hint">每校每日前 10 个符合条件的教师注册会自动激活，其余申请由管理员审核。</p>
            <TurnstileWidget ref="teacherTurnstileRef" action="register_teacher" @verified="turnstileToken = $event" @expired="turnstileToken = ''" @error="onTurnstileError" />
            <button class="ui-btn ui-btn-primary auth-submit" type="submit" :disabled="submitting">{{ submitting ? '正在提交…' : '提交教师注册' }}</button>
          </form>

          <form v-else class="auth-form" @submit.prevent="submitSchool">
            <div class="ui-alert info"><span>学校注册<strong>必须人工审核</strong>；审核通过后，你将成为这所学校的学校管理员。</span></div>
            <div v-if="errorMessage" class="ui-alert error" role="alert">{{ errorMessage }}</div>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>学校名称</span><input v-model="schoolForm.school_name" maxlength="150" placeholder="请输入学校全称" /></label>
              <label class="ui-field"><span>联系人</span><input v-model="schoolForm.contact" maxlength="30" placeholder="选填" /></label>
            </div>
            <div v-if="regionsError" class="ui-alert error"><span>{{ regionsError }} <button type="button" @click="loadRegions">重试</button></span></div>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>学校所在省份</span><UiSelect v-model="provinceCode" :disabled="regionsLoading" :placeholder="regionsLoading ? '正在加载地区…' : '请选择省份'" :options="provinceOptions.map(item => ({ value: item.code, label: item.name }))" aria-label="学校所在省份" /></label>
              <label class="ui-field"><span>地市</span><UiSelect v-model="cityCode" :disabled="!provinceCode" placeholder="请选择地市" :options="cityOptions.map(item => ({ value: item.code, label: item.name }))" aria-label="地市" /></label>
              <label class="ui-field"><span>区县</span><UiSelect v-model="districtCode" :disabled="!cityCode" placeholder="请选择区县" :options="districtOptions.map(item => ({ value: item.code, label: item.name }))" aria-label="区县" /></label>
              <label class="ui-field"><span>自动匹配邮政编码（不可修改）</span><input :value="postcodePreview" readonly aria-readonly="true" placeholder="选择区县后自动显示" /></label>
            </div>
            <p class="form-hint">邮政编码由所选区县自动匹配，不能手动修改；学校注册码将在审核通过后按「SCH-邮编+2位学校顺序」生成。台湾金门县等暂不支持的个别区县不在列表中。</p>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>联系电话</span><input v-model="schoolForm.phone" maxlength="30" placeholder="选填" /></label>
              <label class="ui-field"><span>街道 / 详细地址（选填）</span><input v-model="schoolForm.address" maxlength="100" placeholder="例如：南头镇南和东路 93 号" /></label>
            </div>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>管理员登录账号</span><input v-model="schoolForm.username" maxlength="32" autocomplete="username" placeholder="3–32 个字符" /></label>
              <label class="ui-field"><span>管理员姓名</span><input v-model="schoolForm.display_name" maxlength="60" placeholder="学校管理员姓名" /></label>
            </div>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>密码</span><input v-model="schoolForm.password" type="password" autocomplete="new-password" maxlength="256" placeholder="至少 6 位，同时包含英文字母和数字" /></label>
              <label class="ui-field"><span>确认密码</span><input v-model="schoolForm.confirm" type="password" autocomplete="new-password" maxlength="256" placeholder="再次输入密码" /></label>
            </div>
            <p class="form-hint">提交申请不会立即创建学校或账号；服务器管理员审核通过后才会生效。学校注册码由系统在审核通过时生成。</p>
            <TurnstileWidget ref="schoolTurnstileRef" action="register_school" @verified="turnstileToken = $event" @expired="turnstileToken = ''" @error="onTurnstileError" />
            <button class="ui-btn ui-btn-primary auth-submit" type="submit" :disabled="submitting">{{ submitting ? '正在提交…' : '提交学校注册申请' }}</button>
          </form>
          <div class="auth-card-foot">已有账号？<router-link to="/login">返回登录</router-link></div>
        </template>

        <template v-else>
          <div class="register-result">
            <div class="result-icon" :class="result.status">{{ result.status === 'pending' ? '…' : result.status === 'rejected' ? '×' : '✓' }}</div>
            <h2>{{ resultTitle }}</h2>
            <p>{{ resultText }}</p>
            <dl class="result-details">
              <div><dt>学校</dt><dd>{{ result.schoolName }}</dd></div>
              <div v-if="result.kind === 'school' && result.schoolPostcode"><dt>区县邮编</dt><dd class="mono">{{ result.schoolPostcode }}</dd></div>
              <div v-if="result.kind === 'school'"><dt>学校注册码</dt><dd class="mono">{{ result.schoolCode || '审核通过后生成' }}</dd></div>
              <div><dt>申请编号</dt><dd class="mono">{{ result.requestId }}</dd></div>
            </dl>
            <div class="result-actions">
              <button v-if="result.status === 'pending'" class="ui-btn" type="button" :disabled="checking" @click="refreshStatus">{{ checking ? '正在查询…' : '刷新审核状态' }}</button>
              <router-link v-if="canLogin" class="ui-btn ui-btn-primary" to="/login">前往登录</router-link>
              <button v-if="result.status === 'rejected'" class="ui-btn" type="button" @click="resetResult">重新填写</button>
              <router-link v-if="!canLogin" class="ui-btn" to="/login">返回登录</router-link>
            </div>
          </div>
        </template>
      </div>
    </section>
  </div>
</template>