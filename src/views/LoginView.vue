<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '../api/client'
import { useAuth } from '../stores/auth'
import { notify } from '../composables/useToast'
import TurnstileWidget from '../components/TurnstileWidget.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const username = ref('')
const password = ref('')
const submitting = ref(false)
const errorMessage = ref('')
const serviceState = ref<'checking' | 'online' | 'offline'>('checking')
const turnstileRef = ref<InstanceType<typeof TurnstileWidget> | null>(null)
const turnstileToken = ref('')

function resetTurnstile() {
  turnstileToken.value = ''
  turnstileRef.value?.reset()
}
function onTurnstileError() {
  turnstileToken.value = ''
  errorMessage.value = '人机验证加载失败，请检查网络后刷新页面重试。'
}

onMounted(async () => {
  try {
    const response = await fetch('/health/database')
    serviceState.value = response.ok ? 'online' : 'offline'
  } catch { serviceState.value = 'offline' }
})

async function submit() {
  if (submitting.value) return
  errorMessage.value = ''
  if (!username.value.trim() || !password.value) {
    errorMessage.value = '请输入账号和密码。'
    return
  }
  if (!turnstileToken.value) { errorMessage.value = '请先完成人机验证。'; return }
  submitting.value = true
  try {
    await auth.login(username.value.trim(), password.value, turnstileToken.value)
    notify('登录成功，欢迎回来')
    const target = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/message-center'
    await router.replace(target)
  } catch (error) {
    resetTurnstile()
    if (error instanceof ApiError && error.status === 401) errorMessage.value = '账号或密码不正确。'
    else if (error instanceof ApiError && error.status === 403) errorMessage.value = '账号尚未加入可用学校，请联系学校或服务器管理员。'
    else errorMessage.value = error instanceof Error ? error.message : '登录失败，请稍后重试。'
  } finally { submitting.value = false }
}
</script>

<template>
  <div class="auth-page">
    <section class="auth-brand-panel">
      <div class="auth-brand-top"><span class="brand-mark">C</span><strong>CampusRelay</strong></div>
      <div class="auth-brand-copy">
        <span class="auth-kicker">校讯桥 · 让校园信息传递更可靠</span>
        <h1>连接每一间教室，<br />让重要消息准时抵达。</h1>
        <p>面向学校、教师与教室设备的互联网消息中转平台。登录后按你的身份进入相应工作台。</p>
      </div>
      <div class="auth-orbit orbit-one"></div><div class="auth-orbit orbit-two"></div>
      <div class="auth-brand-foot">CampusRelay Web · 全新管理端</div>
    </section>

    <section class="auth-form-panel">
      <div class="auth-card">
        <div class="auth-card-head">
          <span class="eyebrow">WELCOME BACK</span>
          <h2>登录管理控制台</h2>
          <p>使用教师账号或管理员账号继续。</p>
        </div>
        <form class="auth-form" @submit.prevent="submit">
          <div v-if="errorMessage" class="ui-alert error" role="alert">{{ errorMessage }}</div>
          <label class="ui-field"><span>登录账号</span>
            <input v-model="username" autocomplete="username" maxlength="32" placeholder="请输入账号" autofocus />
          </label>
          <label class="ui-field"><span>密码</span>
            <input v-model="password" type="password" autocomplete="current-password" maxlength="256" placeholder="请输入密码" />
          </label>
          <TurnstileWidget ref="turnstileRef" action="login" @verified="turnstileToken = $event" @expired="turnstileToken = ''" @error="onTurnstileError" />
          <button class="ui-btn ui-btn-primary auth-submit" type="submit" :disabled="submitting">{{ submitting ? '正在登录…' : '登录' }}</button>
        </form>
        <div class="auth-card-foot">还没有账号？<router-link to="/register">教师 / 学校注册</router-link></div>
        <div class="auth-service"><span class="service-dot" :class="serviceState"></span>{{ serviceState === 'online' ? '服务与数据库运行正常' : serviceState === 'offline' ? '暂时无法确认服务状态' : '正在检查服务状态…' }}</div>
      </div>
    </section>
  </div>
</template>