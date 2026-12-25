import '@fontsource-variable/manrope'
import { createApp } from 'vue'
import './style.css'
import './dark.css'
import App from './App.vue'
import UiSelect from './components/UiSelect.vue'
import UiCheckbox from './components/UiCheckbox.vue'
import UiRadio from './components/UiRadio.vue'
import UiComboBox from './components/UiComboBox.vue'
import router from './router'
import { startAutoTheme } from './composables/autoTheme'

startAutoTheme()
createApp(App).use(router).component('UiSelect', UiSelect).component('UiCheckbox', UiCheckbox).component('UiRadio', UiRadio).component('UiComboBox', UiComboBox).mount('#app')