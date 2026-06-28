import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiKey = env.DIFY_API_KEY

  if (!apiKey) {
    console.warn('\n[警告] 未检测到 DIFY_API_KEY，请在 .env 文件中配置（参考 .env.example）\n')
  }

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        // 所有 Dify API 请求经此代理转发，避免浏览器 CORS，并在服务端注入 API Key
        '/dify-api': {
          target: 'https://api.dify.ai/v1',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/dify-api/, ''),
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              // 注入鉴权头，API Key 不进入前端 bundle
              proxyReq.setHeader('Authorization', `Bearer ${apiKey}`)
            })
          },
        },
      },
    },
  }
})
