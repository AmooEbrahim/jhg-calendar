import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import dts from 'vite-plugin-dts';

export default defineConfig({
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
    plugins: [
        vue(),
        dts({
            include: ['src'],
            exclude: ['src/data'],
            entryRoot: 'src',
            bundleTypes: true,
            tsconfigPath: './tsconfig.json',
        }),
    ],
    build: {
        lib: {
            entry: {
                index: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
                core: fileURLToPath(new URL('./src/core/index.ts', import.meta.url)),
            },
            formats: ['es'],
            fileName: (_format, entryName) => `${entryName}.js`,
            cssFileName: 'style',
        },
        rollupOptions: {
            external: ['vue', '@internationalized/date'],
        },
    },
});
