<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { loadTurnstile } from '../composables/turnstile'
import type { TurnstileApi } from '../composables/turnstile'

const props = withDefaults(defineProps<{ action: string; siteKey?: string }>(), {
  siteKey: '0x4AAAAAAG3nnlpuJyTV9BGm',
})
const emit = defineEmits<{ (event: 'verified', token: string): void; (event: 'expired'): void; (event: 'error'): void }>()
const host = ref<HTMLDivElement | null>(null)
const failed = ref(false)
let api: TurnstileApi | null = null
let widgetId: string | null = null
let disposed = false

onMounted(async () => {
  try {
    const loaded = await loadTurnstile()
    if (disposed || !host.value) return
    api = loaded
    widgetId = loaded.render(host.value, {
      sitekey: props.siteKey,
      action: props.action,
      theme: 'light',
      language: 'zh-cn',
      callback: (token: string) => emit('verified', token),
      'expired-callback': () => emit('expired'),
      'error-callback': () => emit('error'),
    })
  } catch {
    if (!disposed) { failed.value = true; emit('error') }
  }
})

onBeforeUnmount(() => {
  disposed = true
  if (api && widgetId) api.remove(widgetId)
  widgetId = null
})

function reset() {
  if (!api || !widgetId) return
  api.reset(widgetId)
}

defineExpose({ reset })
</script>

<template>
  <div class="turnstile-block">
    <div ref="host" class="turnstile-host" aria-label="Cloudflare 人机验证"></div>
    <p v-if="failed" class="turnstile-failed" role="alert">人机验证加载失败，请检查网络后刷新页面重试。</p>
  </div>
</template>

<style scoped>
.turnstile-block { display: flex; flex-direction: column; align-items: center; margin: 2px 0 12px; min-height: 65px; }
.turnstile-host { width: 100%; max-width: 300px; min-height: 65px; display: flex; justify-content: center; }
.turnstile-failed { margin: 0; padding: 10px 12px; border-radius: 8px; background: rgba(217, 79, 79, .08); color: #a33e3e; font-size: 13px; text-align: center; }
</style>
