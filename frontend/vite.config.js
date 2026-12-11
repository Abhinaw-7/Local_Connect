import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const proxyConfig = {
  '/api': {
    target: 'http://localhost:5000',
    changeOrigin: false,
  },
  '/uploads': {
    target: 'http://localhost:5000',
    changeOrigin: false,
  },
  '/socket.io': {
    target: 'http://localhost:5000',
    ws: true,
    changeOrigin: false,
  },
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: true,
    proxy: proxyConfig,
  },
  preview: {
    host: true,
    allowedHosts: true,
    proxy: proxyConfig,
  },
})
