import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/app/shared'),
      '@core': resolve(__dirname, 'src/app/core'),
      '@layouts': resolve(__dirname, 'src/app/layouts'),
      '@features': resolve(__dirname, 'src/app/features'),
    },
  },
  test: {
    globals: true,
    pool: 'threads',
    poolOptions: {
      threads: {
        isolate: false,
      },
    },
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
