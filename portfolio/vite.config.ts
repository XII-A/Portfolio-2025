import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const domain = process.env['VERCEL_PROJECT_PRODUCTION_URL']
export default defineConfig({
    plugins: [
        react(),
        {
            name: 'social-image',
            transformIndexHtml(html) {
                return domain ? html.replace('content="/share.jpg"', `content="https://${domain}/share.jpg"`) : html
            }
        }
    ],
    build: {
        rollupOptions: {
            output: {
                // Keep the renderer and maths library independently cacheable.
                // Both are loaded only when a WebGL 2 context exists.
                manualChunks(id) {
                    if (id.endsWith('/three/build/three.core.js')) return 'three-core'
                    if (id.endsWith('/three/build/three.module.js')) return 'three-renderer'
                }
            }
        }
    }
})
