<script setup lang="ts">
import { reactive, ref } from 'vue'
import { ApiError } from '../api/client'
import { getRegistrationStatus, registerTeacher } from '../api/campusrelay'
import { notify } from '../composables/useToast'

const form = reactive({ school_name: '', join_code: '', username: '', display_name: '', password: '', confirm: '' })
const submitting = ref(false)
const checking = ref(false)
const errorMessage = ref('')
const result = ref<{ requestId: string; status: string; message: string; schoolName: string } | null>(null)

function validate(): string {
  if (!form.school_name.trim()) return '请填写学校名称。'
  if (form.join_code.trim().length !== 6) return '请输入学校提供的 6 位教师注册码。'
  if (form.username.trim().length < 3) return '登录账号至少需要 3 个字符。'
  if (!form.display_name.trim()) return '请填写姓名。'
  if (form.password.length < 12) return '密码至少需要 12 个字符。'
  if (form.password !== form.confirm) return '两次输入的密码不一致。'
  return ''
}

async function submit() {
  if (submitting.value) return
  errorMessage.value = validate()
  if (errorMessage.value) return
  submitting.value = true
  try {
    const data = await registerTeacher({
      school_name: form.school_name.trim(), join_code: form.join_code.trim(), username: form.username.trim(),
      display_name: form.display_name.trim(), password: form.password,
    })
    result.value = { requestId: data.request_id, status: data.status, message: data.message, schoolName: data.school_name }
    notify(data.status === 'auto_approved' ? '注册成功，账号已激活' : '申请已提交，等待审核')
  } catch (error) {
    errorMessage.value = error instanceof ApiError ? error.message : error instanceof Error ? error.message : '提交失败，请稍后重试。'
  } finally { submitting.value = false }
}

async function refreshStatus() {
  if (!result.value || checking.value) return
  checking.value = true
  try {
    const data = await getRegistrationStatus(result.value.requestId)
    result.value.status = data.status
    notify('已刷新审核状态', 'info')
  } catch (error) { notify(error instanceof Error ? error.message : '查询失败', 'error') }
  finally { checking.value = false }
}

const statusCopy: Record<string, { title: string; text: string }> = {
  auto_approved: { title: '账号已经激活', text: '注册成功，现在可以使用刚设置的账号登录。' },
  pending: { title: '申请已提交，等待审核', text: '今日自动注册名额已经用完。学校或平台管理员会尽快审核这份申请。' },
  approved: { title: '审核已通过', text: '账号现已激活，可以前往登录。' },
  rejected: { title: '申请未通过', text: '本次注册申请未通过，请核对信息或联系学校管理员。' },
}
</script>

<template>
  <div class="auth-page register-page">
    <section class="auth-brand-panel">
      <div class="auth-brand-top"><span class="brand-mark">C</span><strong>CampusRelay</strong></div>
      <div class="auth-brand-copy">
        <span class="auth-kicker">教师账号 · 自助注册</span>
        <h1>加入你的学校，<br />开始管理班级与消息。</h1>
        <p>每校每日前 10 个符合条件的注册会自动激活；超出名额的申请由平台管理员审核。</p>
      </div>
      <div class="auth-orbit orbit-one"></div><div class="auth-orbit orbit-two"></div>
      <div class="auth-brand-foot">请向学校管理员获取教师注册码</div>
    </section>

    <section class="auth-form-panel">
      <div class="auth-card register-card">
        <template v-if="!result">
          <div class="auth-card-head">
            <span class="eyebrow">CREATE ACCOUNT</span><h2>教师注册</h2><p>填写学校信息和账号资料。</p>
          </div>
          <form class="auth-form" @submit.prevent="submit">
            <div v-if="errorMessage" class="ui-alert error" role="alert">{{ errorMessage }}</div>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>学校名称</span><input v-model="form.school_name" maxlength="100" placeholder="请输入学校全称" /></label>
              <label class="ui-field"><span>教师注册码</span><input v-model="form.join_code" maxlength="6" autocomplete="off" placeholder="6 位注册码" /></label>
            </div>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>登录账号</span><input v-model="form.username" maxlength="32" autocomplete="username" placeholder="3–32 个字符" /></label>
              <label class="ui-field"><span>姓名</span><input v-model="form.display_name" maxlength="60" placeholder="在平台中显示的名称" /></label>
            </div>
            <div class="ui-form-grid two">
              <label class="ui-field"><span>密码</span><input v-model="form.password" type="password" autocomplete="new-password" maxlength="256" placeholder="至少 12 个字符" /></label>
              <label class="ui-field"><span>确认密码</span><input v-model="form.confirm" type="password" autocomplete="new-password" maxlength="256" placeholder="再次输入密码" /></label>
            </div>
            <p class="form-hint">学校名称和注册码须与平台提供的信息一致；注册码区分大小写。</p>
            <button class="ui-btn ui-btn-primary auth-submit" type="submit" :disabled="submitting">{{ submitting ? '正在提交…' : '提交注册申请' }}</button>
          </form>
          <div class="auth-card-foot">已有账号？<router-link to="/login">返回登录</router-link></div>
        </template>
        <template v-else>
          <div class="register-result">
            <div class="result-icon" :class="result.status">{{ result.status === 'pending' ? '…' : result.status === 'rejected' ? '×' : '✓' }}</div>
            <h2>{{ statusCopy[result.status]?.title || '申请状态已更新' }}</h2>
            <p>{{ statusCopy[result.status]?.text || result.message }}</p>
            <dl class="result-details">
              <div><dt>学校</dt><dd>{{ result.schoolName }}</dd></div>
              <div><dt>申请编号</dt><dd class="mono">{{ result.requestId }}</dd></div>
            </dl>
            <div class="result-actions">
              <button v-if="result.status === 'pending'" class="ui-btn" type="button" :disabled="checking" @click="refreshStatus">{{ checking ? '正在查询…' : '刷新审核状态' }}</button>
              <router-link v-if="result.status === 'auto_approved' || result.status === 'approved'" class="ui-btn ui-btn-primary" to="/login">前往登录</router-link>
              <router-link v-else class="ui-btn" to="/login">返回登录</router-link>
            </div>
          </div>
        </template>
      </div>
    </section>
  </div>
</template>
