import { defineConfig } from 'vite'

export default defineConfig({
    // Blender locks its working files while packing images on Windows.
    server: { watch: { ignored: ['**/studio/output/**', '**/studio/materials/**'] } },
    build: { target: 'es2022' }
})
