import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl =
    process.env.VITE_API_URL || env.VITE_API_URL || 'http://localhost:8080'
  const isLocalDev = command === 'serve' && mode === 'development'

  return {
    plugins: isLocalDev
      ? [react(), tailwindcss(), basicSsl()]
      : [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: apiUrl,
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
    },
  }
})
