import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// 仅代理后端接口路径；匹配边界避免误伤 /school-manage 等前端路由。
const backend = { target: 'http://127.0.0.1:8000', changeOrigin: true }
const apiPaths = '^/(?:api|auth|platform|school|devices|classroom|health)(?:/|$)'

export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: { [apiPaths]: backend },
  },
})
