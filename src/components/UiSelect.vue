<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

type Value = string | number | null | undefined
interface Option { value: Value; label: string; description?: string; dot?: string; disabled?: boolean }

const props = withDefaults(defineProps<{
  modelValue?: Value
  options: Option[]
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
}>(), { modelValue: '', placeholder: '请选择', disabled: false, ariaLabel: '选择' })
const emit = defineEmits<{ (e: 'update:modelValue', value: Value): void; (e: 'change', value: Value): void }>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const selected = computed(() => props.options.find(i => i.value === props.modelValue))
function toggle() { if (!props.disabled) open.value = !open.value }
function choose(option: Option) {
  if (option.disabled) return
  emit('update:modelValue', option.value)
  emit('change', option.value)
  open.value = false
  nextTick(() => trigger.value?.focus())
}
function onDocument(event: PointerEvent) {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') { open.value = false; trigger.value?.focus() }
  if ((event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') && document.activeElement === trigger.value) { event.preventDefault(); open.value = true }
}
onMounted(() => document.addEventListener('pointerdown', onDocument))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocument))
</script>

<template>
  <div ref="root" class="cr-select" :class="{ disabled, open }" @keydown="onKeydown">
    <button ref="trigger" type="button" class="cr-select-trigger" :disabled="disabled" :aria-label="ariaLabel" aria-haspopup="listbox" :aria-expanded="open" @click="toggle">
      <span v-if="selected" class="cr-select-value">
        <i v-if="selected.dot" class="cr-dot" :class="'cr-dot-' + selected.dot"></i>
        <span class="cr-select-main">{{ selected.label }}<small v-if="selected.description">{{ selected.description }}</small></span>
      </span>
      <span v-else class="cr-select-placeholder">{{ placeholder }}</span>
      <span class="cr-chevron" aria-hidden="true">⌄</span>
    </button>
    <Transition name="cr-pop">
      <div v-if="open" class="cr-select-menu" role="listbox" :aria-label="ariaLabel">
        <button v-for="option in options" :key="String(option.value)" type="button" role="option" :aria-selected="option.value === modelValue" :disabled="option.disabled" :class="['cr-select-option', { selected: option.value === modelValue }]" @click="choose(option)">
          <i v-if="option.dot" class="cr-dot" :class="'cr-dot-' + option.dot"></i>
          <span>{{ option.label }}<small v-if="option.description">{{ option.description }}</small></span>
          <span v-if="option.value === modelValue" class="cr-check">✓</span>
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.cr-select { position: relative; width: 100%; color: var(--text); font: inherit; }
.cr-select-trigger { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 42px; padding: 8px 12px; border: 1px solid var(--field-border); border-radius: 11px; background: var(--field-bg); color: var(--field-text); font: inherit; text-align: left; cursor: pointer; transition: border-color .16s, box-shadow .16s; }
.cr-select-trigger:hover, .cr-select.open .cr-select-trigger { border-color: var(--primary); }
.cr-select.open .cr-select-trigger { background: var(--field-focus-bg); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent); }
.cr-select-trigger:disabled { cursor: not-allowed; opacity: .55; }
.cr-select-value { display: flex; align-items: center; gap: 8px; min-width: 0; }
.cr-select-main { display: flex; align-items: baseline; gap: 8px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cr-select-main small, .cr-select-option small { margin-left: 8px; color: var(--muted); font-size: 11px; font-weight: 500; }
.cr-select-placeholder { color: var(--muted); }
.cr-chevron { color: var(--muted); font-size: 17px; line-height: 1; transition: transform .16s; }
.cr-select.open .cr-chevron { transform: rotate(180deg); }
.cr-select-menu { position: absolute; z-index: 90; top: calc(100% + 6px); left: 0; right: 0; max-height: 290px; overflow: auto; padding: 6px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); box-shadow: var(--shadow); }
.cr-select-option { display: flex; align-items: center; gap: 7px; width: 100%; padding: 9px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.cr-select-option:hover, .cr-select-option.selected { background: color-mix(in srgb, var(--primary) 10%, transparent); }
.cr-select-option:disabled { opacity: .45; cursor: not-allowed; }
.cr-select-option > span:not(.cr-check) { flex: 1; }
.cr-check { color: var(--primary); font-weight: 800; }
.cr-dot { display: inline-block; flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; background: #a8b3c5; }
.cr-dot-online { background: #27ad74; box-shadow: 0 0 0 3px rgba(39,173,116,.14); }
.cr-dot-offline { background: #e55b5b; box-shadow: 0 0 0 3px rgba(229,91,91,.13); }
.cr-dot-unbound { background: #a2adbc; box-shadow: 0 0 0 3px rgba(162,173,188,.15); }
.cr-pop-enter-active, .cr-pop-leave-active { transition: opacity .12s ease, transform .12s ease; }
.cr-pop-enter-from, .cr-pop-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
