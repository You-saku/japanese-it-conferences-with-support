import { defineConfig, devices } from '@playwright/test';

// 本番(GitHub Pages)と同じサブパスで配信して確認する
const pageUrl = 'http://localhost:4329/japanese-it-conferences-with-support/';

export default defineConfig({
	testDir: './e2e',
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? [['list'], ['github']] : 'list',
	use: { baseURL: pageUrl, trace: 'retain-on-failure' },
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: 'pnpm build && pnpm preview --port 4329',
		// ページのパスを待つとbaseの設定ミスがタイムアウトになるため、ポートだけを待つ
		port: 4329,
		reuseExistingServer: false,
	},
});
