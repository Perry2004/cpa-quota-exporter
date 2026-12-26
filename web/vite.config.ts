import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	base: process.env.VITE_BASE_PATH || '/',
	plugins: [react(), tailwindcss()],
	resolve: {
		alias: {
			'@': path.resolve(import.meta.dirname, './src'),
		},
	},
	server: {
		proxy: {
			'/metrics': {
				target: process.env.METRICS_PROXY_TARGET || 'http://127.0.0.1:9108',
				changeOrigin: true,
			},
		},
	},
});
