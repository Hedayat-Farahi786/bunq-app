import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],

    server: {
      port: 3000,
      host: true,
      // Proxy all /api calls to the Express backend.
      // This means the browser never needs to know the backend port,
      // and CORS is never an issue in development.
      proxy: {
        '/api': {
          target:      `http://localhost:${env.PORT || 3001}`,
          changeOrigin: true,
          secure:       false,
        },
      },
    },

    build: {
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            charts: ['recharts'],
            motion: ['framer-motion'],
          },
        },
      },
    },

    // Expose VITE_ prefixed env vars to the frontend.
    // Backend secrets (ANTHROPIC_API_KEY, etc.) are NOT prefixed with VITE_
    // and therefore never bundled into client code.
    envPrefix: 'VITE_',
  }
})
