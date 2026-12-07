import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { versionAssets } from './src/assetVersion';

const { version } = JSON.parse(readFileSync(`${__dirname}/../package.json`, 'utf8')) as { version: string };

/** tab.html asks for build/tab.js and build/tab.css with the version - see assetVersion.ts */
const assetVersion: Plugin = {
    name: 'objectradar-asset-version',
    transformIndexHtml: { order: 'post', handler: html => versionAssets(html, version) },
};

// builds the admin tab into admin/tab.html + admin/build/ - fixed file names, no hash (see assetVersion.ts)
export default defineConfig({
    root: __dirname,
    base: './',
    plugins: [react(), assetVersion],
    build: {
        outDir: '../admin',
        emptyOutDir: false,
        assetsDir: 'build',
        rollupOptions: {
            input: { tab: `${__dirname}/tab.html` },
            output: {
                entryFileNames: 'build/[name].js',
                chunkFileNames: 'build/[name].js',
                assetFileNames: 'build/[name][extname]',
            },
        },
        chunkSizeWarningLimit: 2000,
    },
});
