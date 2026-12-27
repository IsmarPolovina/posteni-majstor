import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The browser talks to one address; /api calls are passed on to Node.
    proxy: { '/api': 'http://localhost:4000' },
  },
})
