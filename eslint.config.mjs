// @ts-check
import eslint from '@eslint/js';
import astro from 'eslint-plugin-astro';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// 書式はPrettierに任せ、ESLintでは問題のあるコードだけを検出する
export default defineConfig([
	globalIgnores(['dist/', '.astro/', 'test-results/', 'playwright-report/']),
	eslint.configs.recommended,
	tseslint.configs.recommended,
	astro.configs.recommended,
	{
		files: ['**/*.{mjs,mts,ts}'],
		languageOptions: { globals: globals.node },
	},
	{
		// Astroファイル内の<script>はブラウザで動く
		files: ['**/*.astro', '**/*.astro/*.{js,ts}'],
		languageOptions: { globals: globals.browser },
	},
]);
