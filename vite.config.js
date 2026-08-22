import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 외부 도구가 쓰는 .omc 폴더는 감시에서 제외 (불필요한 리로드 방지)
    watch: { ignored: ['**/.omc/**'] },
  },
  test: {
    // 순수 함수만 테스트하므로 DOM이 필요 없다
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
