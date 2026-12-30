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
			(images as HTMLImageElement[])
				.filter((i) => !i.complete || !i.naturalWidth)
				.map((i) => i.src),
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
	expect(String(png.readUInt32BE(16))).toBe(
		await metaContent(page, 'meta[property="og:image:width"]'),
	);
	expect(String(png.readUInt32BE(20))).toBe(
		await metaContent(page, 'meta[property="og:image:height"]'),
	);
});

for (const width of [320, 390, 768]) {
	test(`幅${width}pxで画面からはみ出さず、表だけが横にスクロールする`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto('./');
		const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(pageWidth).toBeLessThanOrEqual(width);
		await expect(page.getByRole('link', { name: 'GitHubリポジトリを開く' })).toBeInViewport({
			ratio: 1,
		});
		await expect(page.locator('[data-theme-toggle]')).toBeInViewport({ ratio: 1 });

		const lastHeader = page.locator('thead th').last();
		await lastHeader.scrollIntoViewIfNeeded();
		await expect(lastHeader).toBeInViewport({ ratio: 1 });
	});
}

for (const colorScheme of ['light', 'dark'] as const) {
	test(`${colorScheme}モードで背景が切り替わり、文字を読めるコントラストがある`, async ({
		page,
	}) => {
		await page.emulateMedia({ colorScheme });
		await page.goto('./');

		const { pageLuminance, ratios } = await page.evaluate(() => {
			const rgb = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
			const luminance = (color: string) => {
				const [r, g, b] = rgb(color).map((v) => {
					const c = v / 255;
					return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
				});
				return 0.2126 * r + 0.7152 * g + 0.0722 * b;
			};
			const backgroundOf = (element: Element | null): string => {
				if (!element) return 'rgb(255, 255, 255)';
				const color = getComputedStyle(element).backgroundColor;
				return rgb(color)[3] === 0 ? backgroundOf(element.parentElement) : color;
			};
			const selectors = [
				'.eyebrow',
				'h1',
				'.lead',
				'.current-time-label',
				'.current-time',
				'h2',
				'th',
				'td',
				'td a',
			];
			return {
				pageLuminance: luminance(getComputedStyle(document.body).backgroundColor),
				ratios: selectors.map((selector) => {
					const element = document.querySelector(selector)!;
					const [light, dark] = [
						luminance(getComputedStyle(element).color),
						luminance(backgroundOf(element)),
					].sort((a, b) => b - a);
					return { selector, ratio: (light + 0.05) / (dark + 0.05) };
				}),
			};
		});

		expect(pageLuminance > 0.5).toBe(colorScheme === 'light');
		// WCAG AA
		expect(ratios.filter(({ ratio }) => ratio < 4.5)).toEqual([]);
	});
}

test('ボタンでテーマを切り替えられ、再読み込みしても保持される', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('./');
	const html = page.locator('html');
	await expect(html).toHaveAttribute('data-theme', 'light');

	await page.getByRole('button', { name: 'ダークモードに切り替える' }).click();
	await expect(html).toHaveAttribute('data-theme', 'dark');
	await page.reload();
	await expect(html).toHaveAttribute('data-theme', 'dark');

	// OSと同じ設定に戻すと、再びOSの変更に追従する
	await page.getByRole('button', { name: 'ライトモードに切り替える' }).click();
	await expect(html).toHaveAttribute('data-theme', 'light');
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(html).toHaveAttribute('data-theme', 'dark');
});
