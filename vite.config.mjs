import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    watch: {
      ignored: [
        '**/.dev-queue', '**/.dev-queue/**',
        '**/.art-factory', '**/.art-factory/**',
        '**/test-results', '**/test-results/**',
        '**/playwright-report', '**/playwright-report/**',
      ],
    },
  },
});
