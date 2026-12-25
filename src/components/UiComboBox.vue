<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
interface Option { value: string; label: string; description?: string }
const props = withDefaults(defineProps<{ modelValue?: string; options: Option[]; placeholder?: string; maxlength?: number; disabled?: boolean }>(), { modelValue: '', placeholder: '请输入或选择', maxlength: 100, disabled: false })
const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()
const open = ref(false); const root = ref<HTMLElement | null>(null)
function choose(option: Option) { emit('update:modelValue', option.label); open.value = false }
function onDocument(event: PointerEvent) { if (root.value && !root.value.contains(event.target as Node)) open.value = false }
onMounted(() => document.addEventListener('pointerdown', onDocument))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocument))
</script>

<template>
  <div ref="root" class="cr-combo">
    <div class="cr-combo-control" :class="{ open, disabled }">
      <input :value="modelValue" :placeholder="placeholder" :maxlength="maxlength" :disabled="disabled" autocomplete="off" @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)" @focus="open = true" @keydown.escape="open = false" @keydown.arrow-down.prevent="open = true" />
      <button type="button" tabindex="-1" aria-label="显示历史发送人名称" :disabled="disabled || !options.length" @click="open = !open">⌄</button>
    </div>
    <Transition name="cr-combo-pop">
      <div v-if="open && options.length" class="cr-combo-menu" role="listbox">
        <button v-for="option in options" :key="option.value" type="button" role="option" :aria-selected="option.label === modelValue" :class="['cr-combo-option', { selected: option.label === modelValue }]" @click="choose(option)">
          <span>{{ option.label }}<small v-if="option.description">{{ option.description }}</small></span><span v-if="option.label === modelValue" class="cr-combo-check">✓</span>
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.cr-combo { position: relative; width: 100%; }
.cr-combo-control { display: flex; align-items: center; gap: 4px; width: 100%; min-height: 42px; padding: 0 7px 0 12px; border: 1px solid var(--field-border); border-radius: 11px; background: var(--field-bg); transition: border-color .16s, box-shadow .16s; }
.cr-combo-control:focus-within, .cr-combo-control.open { border-color: var(--primary); background: var(--field-focus-bg); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent); }
.cr-combo-control input { flex: 1; min-width: 0; padding: 8px 0; border: 0; outline: none; background: transparent; color: var(--field-text); font: inherit; }
.cr-combo-control button { width: 28px; height: 28px; border: 0; border-radius: 7px; background: transparent; color: var(--muted); font-size: 17px; cursor: pointer; }
.cr-combo-control button:hover { background: color-mix(in srgb, var(--primary) 10%, transparent); color: var(--primary); }
.cr-combo-control.disabled { opacity: .55; }
.cr-combo-menu { position: absolute; z-index: 90; top: calc(100% + 6px); left: 0; right: 0; max-height: 270px; overflow: auto; padding: 6px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); box-shadow: var(--shadow); }
.cr-combo-option { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 9px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.cr-combo-option:hover, .cr-combo-option.selected { background: color-mix(in srgb, var(--primary) 10%, transparent); }
.cr-combo-option small { margin-left: 8px; color: var(--muted); font-size: 11px; }
.cr-combo-check { color: var(--primary); font-weight: 800; }
.cr-combo-pop-enter-active, .cr-combo-pop-leave-active { transition: opacity .12s, transform .12s; }
.cr-combo-pop-enter-from, .cr-combo-pop-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
