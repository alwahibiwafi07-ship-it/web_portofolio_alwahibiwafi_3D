import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    plugins: [react()],
    //siapkan library 3D dari awal, supaya halaman tidak dimuat ulang di tengah jalan saat pengembangan
    optimizeDeps: {
        include: ['three', 'postprocessing', 'n8ao', 'lenis', 'react-dom/client'],
    },
    server: { port: 5173 },
})
