<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
const props = withDefaults(defineProps<{ title: string; subtitle?: string; wide?: boolean }>(), { subtitle: '', wide: false })
const emit = defineEmits<{ close: [] }>()
function onKey(event: KeyboardEvent) { if (event.key === 'Escape') emit('close') }
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div class="ui-modal-backdrop" @mousedown.self="emit('close')">
        <section class="ui-modal" :class="{ wide: props.wide }" role="dialog" aria-modal="true" :aria-label="props.title">
          <header class="ui-modal-head">
            <div>
              <h2>{{ props.title }}</h2>
              <p v-if="props.subtitle">{{ props.subtitle }}</p>
            </div>
            <button class="ui-icon-button" type="button" aria-label="关闭" @click="emit('close')">×</button>
          </header>
          <div class="ui-modal-body"><slot /></div>
          <footer v-if="$slots.footer" class="ui-modal-foot"><slot name="footer" /></footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
