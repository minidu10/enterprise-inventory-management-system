import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development, /api calls are forwarded to the ASP.NET Core API (see src/Inventory.Api/Properties/launchSettings.json).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5020',
      '/health': 'http://localhost:5020',
    },
  },
})
