import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Lets browser tools show the real code. It is already public on GitHub.
  build: { sourcemap: true },
})
