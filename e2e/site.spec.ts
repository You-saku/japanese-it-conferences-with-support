import { expect, test, type Page } from '@playwright/test';
import conferences from '../src/data/conferences.json' with { type: 'json' };

// 設定ミスに気づけるよう、astro.config.mjs からは読まずに公開URLを直接書く
const PUBLIC_URL = 'https://you-saku.github.io/japanese-it-conferences-with-support/';

const metaContent = async (page: Page, selector: string) =>
	(await page.locator(selector).getAttribute('content')) ?? '';

test('ページと読み込むファイルに404がなく、一覧が表示される', async ({ page, baseURL }) => {
	const failures: string[] = [];
	const origin = new URL(baseURL!).origin;
	page.on('response', (response) => {
		if (response.url().startsWith(origin) && response.status() >= 400) {
			failures.push(`${response.status()} ${response.url()}`);
		}
	});
	page.on('pageerror', (error) => failures.push(error.message));

	const response = await page.goto('./', { waitUntil: 'networkidle' });
	expect(response?.status()).toBe(200);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await expect(page.locator('tbody tr')).toHaveCount(conferences.length);
	await expect(page.locator('[data-current-time]')).not.toHaveText('--');

	const brokenImages = await page
		.locator('img')
		.evaluateAll((images) =>
			(images as HTMLImageElement[]).filter((i) => !i.complete || !i.naturalWidth).map((i) => i.src),
		);
	expect(brokenImages).toEqual([]);
	expect(failures).toEqual([]);
});

test('faviconが取得できる', async ({ page, request }) => {
	await page.goto('./');
	const urls = await page
		.locator('link[rel="icon"], link[rel="apple-touch-icon"]')
		.evaluateAll((links) => (links as HTMLLinkElement[]).map((link) => link.href));
	expect(urls).toHaveLength(3);

	for (const url of urls) {
		const response = await request.get(url);
		expect(response.status(), url).toBe(200);
		expect(response.headers()['content-type'], url).toMatch(/^image\//);
	}
});

test('OGP画像が公開URLの絶対パスで、宣言どおりのサイズで取得できる', async ({ page, request }) => {
	await page.goto('./');
	const imageUrl = await metaContent(page, 'meta[property="og:image"]');
	expect(imageUrl.startsWith(PUBLIC_URL), `og:image: ${imageUrl}`).toBe(true);
	expect(await metaContent(page, 'meta[name="twitter:image"]')).toBe(imageUrl);
	expect(await metaContent(page, 'meta[name="twitter:card"]')).toBe('summary_large_image');
	expect(await metaContent(page, 'meta[property="og:url"]')).toBe(PUBLIC_URL);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', PUBLIC_URL);

	// 公開前のファイルを確認するため、同じパスをローカルから取得する
	const response = await request.get(new URL(imageUrl).pathname);
	expect(response.status()).toBe(200);
	expect(response.headers()['content-type']).toBe('image/png');
	const png = await response.body();
	expect(String(png.readUInt32BE(16))).toBe(await metaContent(page, 'meta[property="og:image:width"]'));
	expect(String(png.readUInt32BE(20))).toBe(await metaContent(page, 'meta[property="og:image:height"]'));
});

for (const width of [320, 390, 768]) {
	test(`幅${width}pxで画面からはみ出さず、表だけが横にスクロールする`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto('./');
		const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(pageWidth).toBeLessThanOrEqual(width);
		await expect(page.getByRole('link', { name: 'GitHubリポジトリを開く' })).toBeInViewport({ ratio: 1 });

		const lastHeader = page.locator('thead th').last();
		await lastHeader.scrollIntoViewIfNeeded();
		await expect(lastHeader).toBeInViewport({ ratio: 1 });
	});
}
