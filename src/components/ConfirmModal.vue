<script setup lang="ts">
import AppModal from './AppModal.vue'
withDefaults(defineProps<{ open: boolean; title: string; message: string; confirmText?: string; danger?: boolean; loading?: boolean }>(), { confirmText: '确认', danger: false, loading: false })
const emit = defineEmits<{ confirm: []; cancel: [] }>()
</script>
<template>
  <AppModal v-if="open" :title="title" @close="emit('cancel')">
    <p class="confirm-copy">{{ message }}</p>
    <template #footer>
      <button class="ui-btn" type="button" :disabled="loading" @click="emit('cancel')">取消</button>
      <button class="ui-btn" :class="danger ? 'ui-btn-danger' : 'ui-btn-primary'" type="button" :disabled="loading" @click="emit('confirm')">{{ loading ? '处理中...' : confirmText }}</button>
    </template>
  </AppModal>
</template>
