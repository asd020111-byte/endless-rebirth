const { defineConfig, devices } = require('@playwright/test');

const requestedPort = process.env.ASTRAL_TEST_PORT;
const port = Number(requestedPort ?? 5173);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw Error('ASTRAL_TEST_PORT must be an integer from 1024 to 65535');
}
const baseURL = `http://127.0.0.1:${port}`;
const preview = process.env.ASTRAL_TEST_DIST === '1';

module.exports = defineConfig({
  testDir: './tests',
  webServer: process.env.ASTRAL_TEST_SERVER_READY === '1' ? undefined : {
    command: `node node_modules/vite/bin/vite.js ${preview ? 'preview' : ''} --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI && !requestedPort && !preview,
  },
  use: { baseURL },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
