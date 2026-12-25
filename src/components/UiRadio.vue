<script setup lang="ts">
withDefaults(defineProps<{ modelValue?: string | number; value: string | number; name?: string; disabled?: boolean }>(), { disabled: false })
const emit = defineEmits<{ (e: 'update:modelValue', value: string | number): void }>()
</script>
<template>
  <label class="cr-radio" :class="{ disabled }">
    <input type="radio" :name="name" :checked="modelValue === value" :disabled="disabled" @change="emit('update:modelValue', value)" />
    <span class="cr-ring" aria-hidden="true"></span>
    <span><slot /></span>
  </label>
</template>
<style scoped>
.cr-radio { display: inline-flex; align-items: center; gap: 7px; cursor: pointer; }
.cr-radio input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.cr-ring { width: 17px; height: 17px; border: 1.5px solid var(--border); border-radius: 50%; background: var(--surface); display: inline-grid; place-items: center; }
.cr-radio input:checked + .cr-ring { border-color: var(--primary); }
.cr-radio input:checked + .cr-ring::after { content: ''; width: 9px; height: 9px; border-radius: 50%; background: var(--primary); }
.cr-radio input:focus-visible + .cr-ring { box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 22%, transparent); }
</style>
