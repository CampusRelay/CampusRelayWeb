import { createApp } from 'vue'
import './style.css'
import './dark.css'
import App from './App.vue'
import router from './router'
import { startAutoTheme } from './composables/autoTheme'

startAutoTheme()
createApp(App).use(router).mount('#app')