<script setup lang="ts">
withDefaults(defineProps<{ modelValue?: boolean; disabled?: boolean }>(), { modelValue: false, disabled: false })
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void; (e: 'change', value: boolean): void }>()
function onChange(event: Event) {
  const value = (event.target as HTMLInputElement).checked
  emit('update:modelValue', value); emit('change', value)
}
</script>
<template>
  <label class="cr-checkbox" :class="{ disabled }">
    <input type="checkbox" :checked="modelValue" :disabled="disabled" @change="onChange" />
    <span class="cr-box" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.2 8.4l3 3 6.6-7" /></svg></span>
    <span class="cr-label"><slot /></span>
  </label>
</template>
<style scoped>
.cr-checkbox { display: inline-flex; align-items: center; gap: 7px; cursor: pointer; color: var(--text); font-size: inherit; }
.cr-checkbox input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.cr-box { display: inline-grid; place-items: center; width: 17px; height: 17px; border: 1.5px solid var(--border); border-radius: 5px; background: var(--surface); transition: .15s; }
.cr-box svg { width: 12px; height: 12px; fill: none; stroke: #fff; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
.cr-checkbox input:checked + .cr-box { border-color: var(--primary); background: var(--primary); }
.cr-checkbox input:checked + .cr-box svg { opacity: 1; }
.cr-checkbox input:focus-visible + .cr-box { box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 22%, transparent); }
.cr-checkbox.disabled { opacity: .55; cursor: not-allowed; }
</style>
