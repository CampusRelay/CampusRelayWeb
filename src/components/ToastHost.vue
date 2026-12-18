<script setup lang="ts">
import { dismissToast, toasts } from '../composables/useToast'
</script>

<template>
  <div class="toast-stack" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="item in toasts" :key="item.id" class="toast-item" :class="item.type">
        <span class="toast-dot"></span>
        <span>{{ item.message }}</span>
        <button type="button" aria-label="关闭提示" @click="dismissToast(item.id)">×</button>
      </div>
    </TransitionGroup>
  </div>
</template>
