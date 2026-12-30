import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4286'

export default defineConfig({
    testDir: './tests',
    outputDir: '.playwright-output',
    workers: 2,
    use: { baseURL, reducedMotion: 'reduce' },
    webServer: {
        command: 'pnpm exec vite preview --host 127.0.0.1 --strictPort --port 4286',
        url: baseURL,
        reuseExistingServer: false
    },
    projects: [
        {
            name: 'chromium',
            use: { browserName: 'chromium', launchOptions: { args: ['--enable-unsafe-swiftshader'] } }
        },
        { name: 'webkit', use: { browserName: 'webkit' } },
        { name: 'firefox', use: { browserName: 'firefox' } }
    ]
})
