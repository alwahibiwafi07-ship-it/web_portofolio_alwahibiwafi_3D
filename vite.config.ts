import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    plugins: [react()],
    //siapkan library 3D dari awal, supaya tidak dimuat ulang di tengah jalan
    optimizeDeps: {
        include: ['three', '@react-three/fiber', '@react-three/drei'],
    },
})
