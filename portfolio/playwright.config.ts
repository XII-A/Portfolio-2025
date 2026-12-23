import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
    testDir: './tests',
    timeout: 60_000,
    workers: 2,
    expect: { timeout: 8_000 },
    reporter: 'list',
    use: {
        baseURL: 'http://127.0.0.1:4197',
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure'
    },
    webServer: {
        command: 'pnpm exec vite preview --host 127.0.0.1 --port 4197 --strictPort',
        url: 'http://127.0.0.1:4197',
        reuseExistingServer: false
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--enable-unsafe-swiftshader'] } }
        },
        {
            name: 'webkit',
            testIgnore: '**/*.chromium.spec.ts',
            use: { ...devices['iPhone 13'], browserName: 'webkit' }
        },
        { name: 'firefox', testIgnore: '**/*.chromium.spec.ts', use: { ...devices['Desktop Firefox'] } }
    ]
})
